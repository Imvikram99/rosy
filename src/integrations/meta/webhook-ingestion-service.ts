import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { enqueueReliableJob } from "@/lib/queue/bullmq";
import { resolveWorkspaceIdForMetaAccount } from "./connection-resolver";
import {
  buildMetaPayloadFailureDedupeKey,
  buildMetaRawEventDedupeKey,
} from "./dedupe";
import {
  MetaPayloadValidationError,
  MetaUnsupportedPayloadError,
} from "./errors";
import { parseMetaWebhookPayload } from "./webhook-parser";
import type {
  MetaIngestionSummary,
  ParsedMetaWebhookEvent,
  StoredMetaInvalidPayload,
} from "./types";
import { toStoredMetaWebhookEventPayload } from "./types";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, unknown>;
}

function inferExternalAccountId(payload: unknown): string | null {
  const root = asRecord(payload);
  if (!root) {
    return null;
  }

  const entries = Array.isArray(root.entry) ? root.entry : [];
  const firstEntry = asRecord(entries[0]);
  const entryId = firstEntry?.id;
  return typeof entryId === "string" && entryId.length > 0 ? entryId : null;
}

function summarizeError(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`.slice(0, 1000);
  }

  return String(error).slice(0, 1000);
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    !!error &&
    typeof error === "object" &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

function emptySummary(): MetaIngestionSummary {
  return {
    received: 0,
    queued: 0,
    duplicates: 0,
    unsupported: 0,
    deadLettered: 0,
  };
}

function invalidPayloadRecord(
  kind: "unsupported" | "malformed",
  reason: string,
  payload: unknown,
): StoredMetaInvalidPayload {
  return {
    schemaVersion: 1,
    kind,
    reason,
    rawPayload: payload,
  };
}

async function createRawEventRecord(
  event: ParsedMetaWebhookEvent,
  headersJson: Record<string, string>,
): Promise<{
  id: string;
  workspaceId: string | null;
}> {
  const workspaceId = await resolveWorkspaceIdForMetaAccount(event.externalAccountId);
  const dedupeKey = buildMetaRawEventDedupeKey(event);

  const created = await prisma.rawWebhookEvent.create({
    data: {
      workspaceId,
      provider: "META",
      externalAccountId: event.externalAccountId,
      providerEventId: event.providerEventId,
      dedupeKey,
      payloadJson: toStoredMetaWebhookEventPayload(event) as unknown as Prisma.InputJsonValue,
      headersJson: headersJson as Prisma.InputJsonValue,
      normalizationStatus: "pending",
    },
    select: {
      id: true,
      workspaceId: true,
    },
  });

  return {
    id: created.id,
    workspaceId: created.workspaceId,
  };
}

async function persistInvalidPayload(
  rawBody: string,
  payload: unknown,
  headersJson: Record<string, string>,
  kind: "unsupported" | "malformed",
  reason: string,
): Promise<MetaIngestionSummary> {
  const summary = emptySummary();
  summary.received = 1;

  const externalAccountId = inferExternalAccountId(payload);
  const workspaceId = await resolveWorkspaceIdForMetaAccount(externalAccountId);
  const dedupeKey = buildMetaPayloadFailureDedupeKey(rawBody, kind);

  try {
    await prisma.rawWebhookEvent.create({
      data: {
        workspaceId,
        provider: "META",
        externalAccountId,
        providerEventId: null,
        dedupeKey,
        payloadJson: invalidPayloadRecord(
          kind,
          reason,
          payload,
        ) as unknown as Prisma.InputJsonValue,
        headersJson: headersJson as Prisma.InputJsonValue,
        normalizationStatus: kind === "unsupported" ? "unsupported" : "dead_letter",
        errorMessage: reason.slice(0, 1000),
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      summary.duplicates = 1;
      return summary;
    }

    throw error;
  }

  if (kind === "unsupported") {
    summary.unsupported = 1;
  } else {
    summary.deadLettered = 1;
  }

  return summary;
}

export class MetaWebhookIngestionService {
  async ingest(
    rawBody: string,
    headersJson: Record<string, string>,
  ): Promise<MetaIngestionSummary> {
    let payload: unknown;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      throw new MetaPayloadValidationError("Webhook request body is not valid JSON.");
    }

    let parsedEvents: ParsedMetaWebhookEvent[];
    try {
      parsedEvents = parseMetaWebhookPayload(payload);
    } catch (error) {
      if (error instanceof MetaUnsupportedPayloadError) {
        return persistInvalidPayload(
          rawBody,
          payload,
          headersJson,
          "unsupported",
          error.message,
        );
      }

      if (error instanceof MetaPayloadValidationError) {
        return persistInvalidPayload(
          rawBody,
          payload,
          headersJson,
          "malformed",
          error.message,
        );
      }

      throw error;
    }

    const summary = emptySummary();
    summary.received = parsedEvents.length;

    for (const event of parsedEvents) {
      let rawEventId = "";
      let rawEventWorkspaceId: string | null = null;

      try {
        const created = await createRawEventRecord(event, headersJson);
        rawEventId = created.id;
        rawEventWorkspaceId = created.workspaceId;
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          summary.duplicates += 1;
          continue;
        }

        throw error;
      }

      try {
        await enqueueReliableJob(
          "meta_webhook_normalize",
          "normalize_meta_raw_event",
          { rawWebhookEventId: rawEventId },
          {
            jobId: `meta-normalize:${rawEventId}`,
            context: {
              workspaceId: rawEventWorkspaceId ?? undefined,
            },
          },
        );

        await prisma.rawWebhookEvent.update({
          where: { id: rawEventId },
          data: { normalizationStatus: "queued", errorMessage: null },
        });
        summary.queued += 1;
      } catch (error) {
        summary.deadLettered += 1;
        const errorMessage = `Queue enqueue failed: ${summarizeError(error)}`;

        await prisma.rawWebhookEvent.update({
          where: { id: rawEventId },
          data: {
            normalizationStatus: "dead_letter",
            errorMessage,
          },
        });

        logger.error(
          {
            rawWebhookEventId: rawEventId,
            error: summarizeError(error),
          },
          "Failed to enqueue Meta webhook normalization job.",
        );
      }
    }

    return summary;
  }
}

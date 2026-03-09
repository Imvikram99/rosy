import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { hydrateMetaReceiveCapabilities } from "@/integrations/meta/capabilities";
import { resolveWorkspaceIdForMetaAccount } from "@/integrations/meta/connection-resolver";
import { buildMetaInboundEventDedupeKey } from "@/integrations/meta/dedupe";
import type { MetaInboundEventType } from "@/integrations/meta/types";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";

const storedSupportedPayloadSchema = z.object({
  schemaVersion: z.literal(1),
  kind: z.literal("supported"),
  eventType: z.enum(["dm", "comment", "comment_reply"]),
  providerEventId: z.string().min(1),
  externalAccountId: z.string().nullable(),
  externalThreadId: z.string().nullable(),
  externalMessageId: z.string().nullable(),
  externalUserId: z.string().nullable(),
  occurredAtIso: z.string().min(1),
  text: z.string().nullable(),
  sourcePath: z.string().min(1),
  rawEvent: z.record(z.unknown()),
});

type StoredSupportedPayload = z.infer<typeof storedSupportedPayloadSchema>;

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

function defaultPriorityForEventType(eventType: MetaInboundEventType): number {
  if (eventType === "dm") {
    return 2;
  }

  return 3;
}

async function markRawEventDeadLetter(
  rawWebhookEventId: string,
  workspaceId: string | null,
  reason: string,
): Promise<void> {
  await prisma.rawWebhookEvent.update({
    where: { id: rawWebhookEventId },
    data: {
      workspaceId,
      normalizationStatus: "dead_letter",
      normalizedAt: new Date(),
      errorMessage: reason,
    },
  });

  if (workspaceId) {
    await prisma.auditEvent.create({
      data: {
        workspaceId,
        eventName: "meta_webhook_dead_lettered",
        actorType: "WORKER",
        actorId: null,
        metadataJson: {
          rawWebhookEventId,
          reason,
        } as Prisma.InputJsonValue,
      },
    });
  }
}

function validateStoredPayload(payload: unknown): StoredSupportedPayload {
  const parsed = storedSupportedPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Error(`Stored payload schema mismatch: ${parsed.error.message}`);
  }

  return parsed.data;
}

function parseOccurredAt(occurredAtIso: string): Date {
  const occurredAt = new Date(occurredAtIso);
  if (Number.isNaN(occurredAt.getTime())) {
    throw new Error(`Invalid occurredAt timestamp: ${occurredAtIso}`);
  }

  return occurredAt;
}

export class MetaInboundNormalizationService {
  async normalizeRawWebhookEvent(rawWebhookEventId: string): Promise<void> {
    const raw = await prisma.rawWebhookEvent.findUnique({
      where: { id: rawWebhookEventId },
    });

    if (!raw) {
      logger.warn({ rawWebhookEventId }, "Raw webhook event not found.");
      return;
    }

    if (raw.normalizationStatus === "normalized") {
      return;
    }

    if (raw.normalizationStatus === "unsupported") {
      return;
    }

    let payload: StoredSupportedPayload;
    try {
      payload = validateStoredPayload(raw.payloadJson);
    } catch (error) {
      const reason = summarizeError(error);
      await markRawEventDeadLetter(raw.id, raw.workspaceId, reason);
      return;
    }

    const workspaceId =
      raw.workspaceId ??
      (await resolveWorkspaceIdForMetaAccount(payload.externalAccountId));

    if (!workspaceId) {
      await markRawEventDeadLetter(
        raw.id,
        null,
        "Unable to map external account to a connected workspace.",
      );
      return;
    }

    const occurredAt = parseOccurredAt(payload.occurredAtIso);
    const inboundDedupeKey = buildMetaInboundEventDedupeKey({
      eventType: payload.eventType,
      externalAccountId: payload.externalAccountId,
      providerEventId: payload.providerEventId,
    });

    try {
      await prisma.$transaction(async (tx) => {
        const inboundEvent = await tx.inboundEvent.upsert({
          where: {
            dedupeKey: inboundDedupeKey,
          },
          create: {
            workspaceId,
            rawWebhookEventId: raw.id,
            provider: "META",
            providerEventId: payload.providerEventId,
            eventType: payload.eventType,
            externalAccountId: payload.externalAccountId,
            externalThreadId: payload.externalThreadId,
            externalMessageId: payload.externalMessageId,
            externalUserId: payload.externalUserId,
            payloadJson: payload.rawEvent as Prisma.InputJsonValue,
            occurredAt,
            dedupeKey: inboundDedupeKey,
          },
          update: {
            rawWebhookEventId: raw.id,
            payloadJson: payload.rawEvent as Prisma.InputJsonValue,
            occurredAt,
          },
        });

        let conversationItem = await tx.conversationItem.findUnique({
          where: {
            inboundEventId: inboundEvent.id,
          },
        });

        let conversationCreated = false;
        if (!conversationItem) {
          try {
            conversationItem = await tx.conversationItem.create({
              data: {
                workspaceId,
                inboundEventId: inboundEvent.id,
                status: "NEW",
                priority: defaultPriorityForEventType(payload.eventType),
                requiresApproval: true,
                metadataJson: {
                  sourcePlatform: "instagram",
                  sourceEventType: payload.eventType,
                  sourceAccountId: payload.externalAccountId,
                  sourceTextSnapshot: payload.text,
                  providerEventId: payload.providerEventId,
                  sourcePath: payload.sourcePath,
                } as Prisma.InputJsonValue,
              },
            });

            conversationCreated = true;
          } catch (error) {
            if (!isUniqueConstraintError(error)) {
              throw error;
            }

            conversationItem = await tx.conversationItem.findUnique({
              where: {
                inboundEventId: inboundEvent.id,
              },
            });
          }
        }

        await tx.rawWebhookEvent.update({
          where: { id: raw.id },
          data: {
            workspaceId,
            normalizationStatus: "normalized",
            normalizedAt: new Date(),
            errorMessage: null,
          },
        });

        if (conversationItem && conversationCreated) {
          await tx.auditEvent.create({
            data: {
              workspaceId,
              conversationItemId: conversationItem.id,
              eventName: "meta_inbound_event_normalized",
              actorType: "WORKER",
              actorId: null,
              metadataJson: {
                rawWebhookEventId: raw.id,
                inboundEventId: inboundEvent.id,
                providerEventId: payload.providerEventId,
                eventType: payload.eventType,
              } as Prisma.InputJsonValue,
            },
          });
        }
      });
    } catch (error) {
      const reason = summarizeError(error);
      await markRawEventDeadLetter(raw.id, workspaceId, reason);
      logger.error(
        {
          rawWebhookEventId: raw.id,
          workspaceId,
          error: reason,
        },
        "Meta inbound normalization failed.",
      );
      return;
    }

    await hydrateMetaReceiveCapabilities(
      workspaceId,
      payload.externalAccountId,
      payload.eventType,
    );
  }
}

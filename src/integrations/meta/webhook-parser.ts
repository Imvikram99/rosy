import { MetaPayloadValidationError, MetaUnsupportedPayloadError } from "./errors";
import type { ParsedMetaWebhookEvent } from "./types";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, unknown>;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function parseUnixSeconds(value: unknown): Date | null {
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number.parseInt(value, 10)
        : Number.NaN;

  if (!Number.isFinite(numeric) || numeric <= 0) {
    return null;
  }

  const date = new Date(numeric * 1000);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseUnixMilliseconds(value: unknown): Date | null {
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number.parseInt(value, 10)
        : Number.NaN;

  if (!Number.isFinite(numeric) || numeric <= 0) {
    return null;
  }

  const date = new Date(numeric);
  return Number.isNaN(date.getTime()) ? null : date;
}

function buildDmEvent(
  event: Record<string, unknown>,
  entryIndex: number,
  eventIndex: number,
  entryAccountId: string | null,
  entryOccurredAt: Date,
): ParsedMetaWebhookEvent | null {
  const message = asRecord(event.message);
  const sender = asRecord(event.sender);
  const recipient = asRecord(event.recipient);

  const providerEventId = asString(message?.mid);
  if (!providerEventId) {
    return null;
  }

  const senderId = asString(sender?.id);
  const recipientId = asString(recipient?.id);
  const occurredAt = parseUnixMilliseconds(event.timestamp) ?? entryOccurredAt;
  const externalThreadId =
    recipientId && senderId ? `${recipientId}:${senderId}` : recipientId ?? senderId;

  return {
    eventType: "dm",
    providerEventId,
    externalAccountId: entryAccountId ?? recipientId,
    externalThreadId: externalThreadId ?? providerEventId,
    externalMessageId: providerEventId,
    externalUserId: senderId,
    occurredAt,
    text: asString(message?.text),
    sourcePath: `entry[${entryIndex}].messaging[${eventIndex}]`,
    rawEvent: event,
  };
}

function buildCommentEvent(
  change: Record<string, unknown>,
  entryIndex: number,
  eventIndex: number,
  entryAccountId: string | null,
  entryOccurredAt: Date,
): ParsedMetaWebhookEvent | null {
  if (asString(change.field) !== "comments") {
    return null;
  }

  const value = asRecord(change.value);
  const from = asRecord(value?.from);
  const media = asRecord(value?.media);
  const commentId = asString(value?.id);

  if (!commentId) {
    return null;
  }

  const parentId = asString(value?.parent_id);
  const eventType = parentId ? "comment_reply" : "comment";

  return {
    eventType,
    providerEventId: commentId,
    externalAccountId: entryAccountId,
    externalThreadId: asString(media?.id) ?? parentId ?? commentId,
    externalMessageId: commentId,
    externalUserId: asString(from?.id),
    occurredAt: parseUnixSeconds(value?.created_time) ?? entryOccurredAt,
    text: asString(value?.text),
    sourcePath: `entry[${entryIndex}].changes[${eventIndex}]`,
    rawEvent: change,
  };
}

export function parseMetaWebhookPayload(payload: unknown): ParsedMetaWebhookEvent[] {
  const root = asRecord(payload);
  if (!root) {
    throw new MetaPayloadValidationError("Meta webhook payload must be a JSON object.");
  }

  if (asString(root.object) !== "instagram") {
    throw new MetaPayloadValidationError(
      "Meta webhook payload object must be 'instagram'.",
    );
  }

  const entries = Array.isArray(root.entry) ? root.entry : null;
  if (!entries || entries.length === 0) {
    throw new MetaPayloadValidationError(
      "Meta webhook payload must include at least one entry.",
    );
  }

  const parsed: ParsedMetaWebhookEvent[] = [];

  entries.forEach((entry, entryIndex) => {
    const entryRecord = asRecord(entry);
    if (!entryRecord) {
      return;
    }

    const entryAccountId = asString(entryRecord.id);
    const entryOccurredAt = parseUnixSeconds(entryRecord.time) ?? new Date();

    const messaging = Array.isArray(entryRecord.messaging) ? entryRecord.messaging : [];
    messaging.forEach((event, eventIndex) => {
      const eventRecord = asRecord(event);
      if (!eventRecord) {
        return;
      }

      const parsedEvent = buildDmEvent(
        eventRecord,
        entryIndex,
        eventIndex,
        entryAccountId,
        entryOccurredAt,
      );

      if (parsedEvent) {
        parsed.push(parsedEvent);
      }
    });

    const changes = Array.isArray(entryRecord.changes) ? entryRecord.changes : [];
    changes.forEach((change, eventIndex) => {
      const changeRecord = asRecord(change);
      if (!changeRecord) {
        return;
      }

      const parsedEvent = buildCommentEvent(
        changeRecord,
        entryIndex,
        eventIndex,
        entryAccountId,
        entryOccurredAt,
      );

      if (parsedEvent) {
        parsed.push(parsedEvent);
      }
    });
  });

  if (parsed.length === 0) {
    throw new MetaUnsupportedPayloadError(
      "No supported Instagram DM or comment events were found in the payload.",
    );
  }

  return parsed;
}

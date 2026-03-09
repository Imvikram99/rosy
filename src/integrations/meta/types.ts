export type MetaInboundEventType = "dm" | "comment" | "comment_reply";

export interface ParsedMetaWebhookEvent {
  eventType: MetaInboundEventType;
  providerEventId: string;
  externalAccountId: string | null;
  externalThreadId: string | null;
  externalMessageId: string | null;
  externalUserId: string | null;
  occurredAt: Date;
  text: string | null;
  sourcePath: string;
  rawEvent: Record<string, unknown>;
}

export interface StoredMetaWebhookEventPayload {
  schemaVersion: 1;
  kind: "supported";
  eventType: MetaInboundEventType;
  providerEventId: string;
  externalAccountId: string | null;
  externalThreadId: string | null;
  externalMessageId: string | null;
  externalUserId: string | null;
  occurredAtIso: string;
  text: string | null;
  sourcePath: string;
  rawEvent: Record<string, unknown>;
}

export interface StoredMetaInvalidPayload {
  schemaVersion: 1;
  kind: "unsupported" | "malformed";
  reason: string;
  rawPayload: unknown;
}

export interface MetaIngestionSummary {
  received: number;
  queued: number;
  duplicates: number;
  unsupported: number;
  deadLettered: number;
}

export function toStoredMetaWebhookEventPayload(
  parsed: ParsedMetaWebhookEvent,
): StoredMetaWebhookEventPayload {
  return {
    schemaVersion: 1,
    kind: "supported",
    eventType: parsed.eventType,
    providerEventId: parsed.providerEventId,
    externalAccountId: parsed.externalAccountId,
    externalThreadId: parsed.externalThreadId,
    externalMessageId: parsed.externalMessageId,
    externalUserId: parsed.externalUserId,
    occurredAtIso: parsed.occurredAt.toISOString(),
    text: parsed.text,
    sourcePath: parsed.sourcePath,
    rawEvent: parsed.rawEvent,
  };
}

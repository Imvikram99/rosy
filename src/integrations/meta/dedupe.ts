import { createHash } from "node:crypto";
import type { MetaInboundEventType, ParsedMetaWebhookEvent } from "./types";

function sha256(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

export function buildMetaRawEventDedupeKey(event: ParsedMetaWebhookEvent): string {
  const base = [
    "meta",
    "raw",
    event.externalAccountId ?? "unknown_account",
    event.eventType,
    event.providerEventId,
  ].join(":");

  return `meta_raw_${sha256(base)}`;
}

export function buildMetaInboundEventDedupeKey(input: {
  eventType: MetaInboundEventType;
  externalAccountId: string | null;
  providerEventId: string;
}): string {
  const base = [
    "meta",
    "inbound",
    input.externalAccountId ?? "unknown_account",
    input.eventType,
    input.providerEventId,
  ].join(":");

  return `meta_inbound_${sha256(base)}`;
}

export function buildMetaPayloadFailureDedupeKey(
  rawBody: string,
  kind: "unsupported" | "malformed",
): string {
  return `meta_${kind}_${sha256(rawBody)}`;
}

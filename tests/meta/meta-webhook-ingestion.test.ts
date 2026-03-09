import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";

import {
  buildMetaInboundEventDedupeKey,
  buildMetaRawEventDedupeKey,
} from "../../src/integrations/meta/dedupe";
import {
  MetaPayloadValidationError,
  MetaSignatureVerificationError,
  MetaUnsupportedPayloadError,
} from "../../src/integrations/meta/errors";
import { parseMetaWebhookPayload } from "../../src/integrations/meta/webhook-parser";
import { verifyMetaWebhookSignatureOrThrow } from "../../src/integrations/meta/webhook-signature";

test("parseMetaWebhookPayload extracts supported DM and comment events", () => {
  const payload = {
    object: "instagram",
    entry: [
      {
        id: "ig_account_1",
        time: 1_709_894_400,
        messaging: [
          {
            sender: { id: "ig_user_1" },
            recipient: { id: "ig_account_1" },
            timestamp: 1_709_894_401_000,
            message: {
              mid: "m_mid_1",
              text: "How much is this?",
            },
          },
        ],
        changes: [
          {
            field: "comments",
            value: {
              id: "comment_1",
              text: "Interested",
              from: { id: "ig_user_2" },
              media: { id: "media_7" },
              created_time: "1709894402",
            },
          },
        ],
      },
    ],
  };

  const events = parseMetaWebhookPayload(payload);

  assert.equal(events.length, 2);
  assert.equal(events[0]?.eventType, "dm");
  assert.equal(events[0]?.providerEventId, "m_mid_1");
  assert.equal(events[0]?.externalAccountId, "ig_account_1");

  assert.equal(events[1]?.eventType, "comment");
  assert.equal(events[1]?.providerEventId, "comment_1");
  assert.equal(events[1]?.externalThreadId, "media_7");
});

test("parseMetaWebhookPayload throws unsupported for valid but unsupported payloads", () => {
  const payload = {
    object: "instagram",
    entry: [
      {
        id: "ig_account_1",
        time: 1_709_894_400,
        changes: [
          {
            field: "story_insights",
            value: {
              id: "metric_1",
            },
          },
        ],
      },
    ],
  };

  assert.throws(
    () => parseMetaWebhookPayload(payload),
    (error) => error instanceof MetaUnsupportedPayloadError,
  );
});

test("parseMetaWebhookPayload throws malformed for invalid envelopes", () => {
  assert.throws(
    () => parseMetaWebhookPayload({ object: "instagram" }),
    (error) => error instanceof MetaPayloadValidationError,
  );
});

test("meta dedupe keys are deterministic and event specific", () => {
  const parsedEvent = {
    eventType: "dm" as const,
    providerEventId: "msg_1",
    externalAccountId: "acct_1",
    externalThreadId: "thread_1",
    externalMessageId: "msg_1",
    externalUserId: "user_1",
    occurredAt: new Date("2026-03-09T00:00:00.000Z"),
    text: "hello",
    sourcePath: "entry[0].messaging[0]",
    rawEvent: {},
  };

  const keyA = buildMetaRawEventDedupeKey(parsedEvent);
  const keyB = buildMetaRawEventDedupeKey(parsedEvent);
  const keyC = buildMetaRawEventDedupeKey({
    ...parsedEvent,
    providerEventId: "msg_2",
  });

  assert.equal(keyA, keyB);
  assert.notEqual(keyA, keyC);

  const inboundKeyA = buildMetaInboundEventDedupeKey({
    eventType: "dm",
    externalAccountId: "acct_1",
    providerEventId: "msg_1",
  });
  const inboundKeyB = buildMetaInboundEventDedupeKey({
    eventType: "dm",
    externalAccountId: "acct_1",
    providerEventId: "msg_1",
  });

  assert.equal(inboundKeyA, inboundKeyB);
});

test("verifyMetaWebhookSignatureOrThrow accepts valid signatures and rejects invalid", () => {
  const previousSecret = process.env.META_APP_SECRET;
  const previousSkip = process.env.META_WEBHOOK_SKIP_SIGNATURE_VERIFICATION;

  process.env.META_APP_SECRET = "test_meta_secret";
  process.env.META_WEBHOOK_SKIP_SIGNATURE_VERIFICATION = "false";

  const body = JSON.stringify({ hello: "world" });
  const digest = createHmac("sha256", process.env.META_APP_SECRET)
    .update(body, "utf8")
    .digest("hex");
  const signatureHeader = `sha256=${digest}`;

  assert.doesNotThrow(() =>
    verifyMetaWebhookSignatureOrThrow(body, signatureHeader),
  );

  assert.throws(
    () => verifyMetaWebhookSignatureOrThrow(body, "sha256=deadbeef"),
    (error) => error instanceof MetaSignatureVerificationError,
  );

  if (previousSecret === undefined) {
    delete process.env.META_APP_SECRET;
  } else {
    process.env.META_APP_SECRET = previousSecret;
  }

  if (previousSkip === undefined) {
    delete process.env.META_WEBHOOK_SKIP_SIGNATURE_VERIFICATION;
  } else {
    process.env.META_WEBHOOK_SKIP_SIGNATURE_VERIFICATION = previousSkip;
  }
});

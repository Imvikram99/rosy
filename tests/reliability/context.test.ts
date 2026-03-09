import assert from "node:assert/strict";
import test from "node:test";

import {
  extractRequestIds,
  getObservabilityContext,
  runWithObservabilityContext,
} from "../../src/observability/context";

test("extractRequestIds uses provided headers", () => {
  const headers = new Headers({
    "x-request-id": "req_123",
    "x-correlation-id": "corr_456",
  });

  const ids = extractRequestIds(headers);

  assert.equal(ids.requestId, "req_123");
  assert.equal(ids.correlationId, "corr_456");
});

test("extractRequestIds falls back correlation to request id", () => {
  const headers = new Headers({
    "x-request-id": "req_only",
  });

  const ids = extractRequestIds(headers);

  assert.equal(ids.requestId, "req_only");
  assert.equal(ids.correlationId, "req_only");
});

test("runWithObservabilityContext merges nested context", async () => {
  await runWithObservabilityContext(
    {
      requestId: "req_root",
      correlationId: "corr_root",
      workspaceId: "ws_1",
    },
    async () => {
      const root = getObservabilityContext();
      assert.equal(root?.requestId, "req_root");
      assert.equal(root?.workspaceId, "ws_1");

      await runWithObservabilityContext(
        {
          conversationItemId: "conv_99",
        },
        async () => {
          const nested = getObservabilityContext();
          assert.equal(nested?.requestId, "req_root");
          assert.equal(nested?.correlationId, "corr_root");
          assert.equal(nested?.workspaceId, "ws_1");
          assert.equal(nested?.conversationItemId, "conv_99");
        },
      );

      const final = getObservabilityContext();
      assert.equal(final?.conversationItemId, undefined);
    },
  );
});

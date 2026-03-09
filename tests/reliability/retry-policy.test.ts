import assert from "node:assert/strict";
import test from "node:test";

import {
  NonRetryableError,
  computeRetryDelayMs,
  getRetryDecision,
  isRetryableError,
} from "../../src/lib/queue/retry-policy";

test("isRetryableError returns true for retryable status", () => {
  const error = {
    status: 503,
  };

  assert.equal(isRetryableError(error), true);
});

test("isRetryableError returns false for NonRetryableError", () => {
  const error = new NonRetryableError("validation failed", "VALIDATION");

  assert.equal(isRetryableError(error), false);
});

test("computeRetryDelayMs grows with attempts and applies cap", () => {
  const firstDelay = computeRetryDelayMs(
    1,
    {
      maxAttempts: 5,
      baseDelayMs: 100,
      maxDelayMs: 1_000,
      backoffFactor: 2,
      jitterRatio: 0,
    },
    () => 0,
  );

  const thirdDelay = computeRetryDelayMs(
    3,
    {
      maxAttempts: 5,
      baseDelayMs: 100,
      maxDelayMs: 1_000,
      backoffFactor: 2,
      jitterRatio: 0,
    },
    () => 0,
  );

  const cappedDelay = computeRetryDelayMs(
    10,
    {
      maxAttempts: 10,
      baseDelayMs: 500,
      maxDelayMs: 1_000,
      backoffFactor: 2,
      jitterRatio: 0,
    },
    () => 0,
  );

  assert.equal(firstDelay, 100);
  assert.equal(thirdDelay, 400);
  assert.equal(cappedDelay, 1_000);
});

test("getRetryDecision stops retries at max attempts", () => {
  const decision = getRetryDecision({
    error: new Error("temporary timeout"),
    attemptNumber: 3,
    maxAttempts: 3,
  });

  assert.equal(decision.shouldRetry, false);
  assert.equal(decision.reason, "retry_limit_reached");
});

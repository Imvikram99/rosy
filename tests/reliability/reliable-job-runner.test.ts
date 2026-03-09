import assert from "node:assert/strict";
import test from "node:test";

import { InMemoryDeadLetterStore } from "../../src/lib/queue/dead-letter-store";
import { runReliableJob } from "../../src/lib/queue/reliable-job-runner";
import { NonRetryableError } from "../../src/lib/queue/retry-policy";

test("runReliableJob returns completed when processor succeeds", async () => {
  const deadLetters = new InMemoryDeadLetterStore();
  let scheduleCalled = false;

  const outcome = await runReliableJob(
    {
      id: "job_1",
      name: "workflow.retry",
      queueName: "workflow_retry",
      payload: { hello: "world" },
      attemptsMade: 0,
      maxAttempts: 3,
      requestId: "req_1",
      correlationId: "corr_1",
    },
    async () => {
      return;
    },
    {
      deadLetters,
      scheduleRetry: async () => {
        scheduleCalled = true;
      },
    },
  );

  assert.equal(outcome.status, "completed");
  assert.equal(scheduleCalled, false);
  assert.equal((await deadLetters.list()).length, 0);
});

test("runReliableJob schedules retry for retryable failure", async () => {
  const deadLetters = new InMemoryDeadLetterStore();
  let scheduled: { nextAttempt: number; delayMs: number } | null = null;

  const outcome = await runReliableJob(
    {
      id: "job_2",
      name: "workflow.retry",
      queueName: "workflow_retry",
      payload: { hello: "world" },
      attemptsMade: 0,
      maxAttempts: 3,
      requestId: "req_2",
      correlationId: "corr_2",
    },
    async () => {
      throw new Error("temporary timeout");
    },
    {
      deadLetters,
      scheduleRetry: async (input) => {
        scheduled = {
          nextAttempt: input.nextAttempt,
          delayMs: input.delayMs,
        };
      },
      random: () => 0,
    },
  );

  assert.equal(outcome.status, "retry_scheduled");
  assert.deepEqual(scheduled, {
    nextAttempt: 2,
    delayMs: 1_000,
  });
  assert.equal((await deadLetters.list()).length, 0);
});

test("runReliableJob dead-letters non retryable failure", async () => {
  const deadLetters = new InMemoryDeadLetterStore();

  const outcome = await runReliableJob(
    {
      id: "job_3",
      name: "workflow.retry",
      queueName: "workflow_retry",
      payload: { hello: "world" },
      attemptsMade: 0,
      maxAttempts: 3,
      requestId: "req_3",
      correlationId: "corr_3",
      workspaceId: "ws_3",
      conversationItemId: "conv_3",
    },
    async () => {
      throw new NonRetryableError("unsupported payload");
    },
    {
      deadLetters,
      scheduleRetry: async () => {
        throw new Error("should not schedule retry");
      },
    },
  );

  assert.equal(outcome.status, "dead_lettered");

  const records = await deadLetters.list();
  assert.equal(records.length, 1);
  assert.equal(records[0]?.workspaceId, "ws_3");
  assert.equal(records[0]?.conversationItemId, "conv_3");
  assert.equal(records[0]?.reason, "non_retryable_error");
});

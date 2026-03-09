import { randomUUID } from "node:crypto";

import { logError, logInfo, logWarn } from "@/lib/logger";
import type { DeadLetterStore } from "@/lib/queue/dead-letter-store";
import type { QueueName } from "@/lib/queue/queue-names";
import {
  DEFAULT_RETRY_POLICY,
  getRetryDecision,
  type RetryPolicy,
} from "@/lib/queue/retry-policy";
import { runWithObservabilityContext } from "@/observability/context";

export interface ReliableJob<Payload = unknown> {
  id: string;
  name: string;
  queueName: QueueName;
  payload: Payload;
  attemptsMade: number;
  maxAttempts: number;
  requestId?: string;
  correlationId?: string;
  workspaceId?: string;
  conversationItemId?: string;
  workflowRunId?: string;
}

export interface RetryScheduleInput<Payload = unknown> {
  job: ReliableJob<Payload>;
  nextAttempt: number;
  delayMs: number;
  error: unknown;
}

export interface ReliableJobContext {
  attemptNumber: number;
  maxAttempts: number;
  jobId: string;
  queueName: QueueName;
  requestId: string;
  correlationId: string;
}

export interface ReliableRunnerOptions<Payload = unknown> {
  deadLetters: DeadLetterStore;
  scheduleRetry: (input: RetryScheduleInput<Payload>) => Promise<void>;
  retryPolicy?: RetryPolicy;
  random?: () => number;
  now?: () => Date;
  onDeadLetter?: (input: {
    job: ReliableJob<Payload>;
    deadLetterId: string;
    error: unknown;
  }) => Promise<void>;
}

export type ReliableJobOutcome =
  | {
      status: "completed";
      attemptNumber: number;
    }
  | {
      status: "retry_scheduled";
      attemptNumber: number;
      nextAttempt: number;
      delayMs: number;
    }
  | {
      status: "dead_lettered";
      attemptNumber: number;
      deadLetterId: string;
    };

function stringifyError(error: unknown): {
  name?: string;
  message?: string;
  stack?: string;
} {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
    };
  }

  return {
    message: String(error),
  };
}

export async function runReliableJob<Payload>(
  job: ReliableJob<Payload>,
  processor: (payload: Payload, context: ReliableJobContext) => Promise<void>,
  options: ReliableRunnerOptions<Payload>,
): Promise<ReliableJobOutcome> {
  const requestId = job.requestId ?? randomUUID();
  const correlationId = job.correlationId ?? requestId;
  const attemptNumber = job.attemptsMade + 1;
  const retryPolicy = options.retryPolicy ?? DEFAULT_RETRY_POLICY;
  const now = options.now ?? (() => new Date());

  return runWithObservabilityContext(
    {
      requestId,
      correlationId,
      workspaceId: job.workspaceId,
      conversationItemId: job.conversationItemId,
      workflowRunId: job.workflowRunId,
      queueName: job.queueName,
      jobId: job.id,
      jobName: job.name,
      attempt: attemptNumber,
    },
    async () => {
      try {
        await processor(job.payload, {
          attemptNumber,
          maxAttempts: job.maxAttempts,
          jobId: job.id,
          queueName: job.queueName,
          requestId,
          correlationId,
        });

        logInfo("queue.job.completed", {
          queueName: job.queueName,
          jobName: job.name,
          jobId: job.id,
          attemptNumber,
        });

        return {
          status: "completed",
          attemptNumber,
        };
      } catch (error) {
        const decision = getRetryDecision({
          error,
          attemptNumber,
          maxAttempts: job.maxAttempts,
          policy: retryPolicy,
          random: options.random,
        });

        if (decision.shouldRetry) {
          await options.scheduleRetry({
            job,
            nextAttempt: decision.nextAttempt,
            delayMs: decision.delayMs,
            error,
          });

          logWarn("queue.job.retry_scheduled", {
            queueName: job.queueName,
            jobName: job.name,
            jobId: job.id,
            attemptNumber,
            nextAttempt: decision.nextAttempt,
            delayMs: decision.delayMs,
            reason: decision.reason,
          });

          return {
            status: "retry_scheduled",
            attemptNumber,
            nextAttempt: decision.nextAttempt,
            delayMs: decision.delayMs,
          };
        }

        const errorDetails = stringifyError(error);
        const deadLetter = await options.deadLetters.put({
          queueName: job.queueName,
          jobName: job.name,
          jobId: job.id,
          payload: job.payload,
          attemptNumber,
          maxAttempts: job.maxAttempts,
          failedAt: now().toISOString(),
          reason: decision.reason,
          retryable: decision.reason === "retry_limit_reached",
          requestId,
          correlationId,
          workspaceId: job.workspaceId,
          conversationItemId: job.conversationItemId,
          workflowRunId: job.workflowRunId,
          errorName: errorDetails.name,
          errorMessage: errorDetails.message,
          errorStack: errorDetails.stack,
        });

        if (options.onDeadLetter) {
          await options.onDeadLetter({
            job,
            deadLetterId: deadLetter.id,
            error,
          });
        }

        logError("queue.job.dead_lettered", {
          queueName: job.queueName,
          jobName: job.name,
          jobId: job.id,
          attemptNumber,
          deadLetterId: deadLetter.id,
          reason: decision.reason,
          error: errorDetails,
        });

        return {
          status: "dead_lettered",
          attemptNumber,
          deadLetterId: deadLetter.id,
        };
      }
    },
  );
}

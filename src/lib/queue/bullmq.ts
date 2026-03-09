import { randomUUID } from "node:crypto";

import {
  Queue,
  Worker,
  type ConnectionOptions,
  type JobsOptions,
  type WorkerOptions,
} from "bullmq";

import { getEnv } from "@/lib/env";
import type { DeadLetterStore } from "@/lib/queue/dead-letter-store";
import { QUEUE_NAMES, type QueueName } from "@/lib/queue/queue-names";
import { runReliableJob } from "@/lib/queue/reliable-job-runner";
import { DEFAULT_RETRY_POLICY, type RetryPolicy } from "@/lib/queue/retry-policy";
import { getObservabilityContext } from "@/observability/context";

export interface ReliableQueuePayload<T = Record<string, unknown>> {
  data: T;
  context: {
    requestId: string;
    correlationId: string;
    workspaceId?: string;
    conversationItemId?: string;
    workflowRunId?: string;
    enqueuedAt: string;
  };
}

export interface EnqueueReliableJobInput {
  attempts?: number;
  delayMs?: number;
  jobId?: string;
  removeOnComplete?: JobsOptions["removeOnComplete"];
  removeOnFail?: JobsOptions["removeOnFail"];
  context?: Partial<ReliableQueuePayload["context"]>;
  retryPolicy?: RetryPolicy;
}

const queueByName = new Map<QueueName, Queue>();

let cachedConnectionOptions: ConnectionOptions | null = null;

function parseRedisConnection(): ConnectionOptions {
  if (cachedConnectionOptions) {
    return cachedConnectionOptions;
  }

  const redisUrl = new URL(getEnv().REDIS_URL);
  const dbFromPath = redisUrl.pathname && redisUrl.pathname !== "/" ? Number(redisUrl.pathname.slice(1)) : undefined;

  cachedConnectionOptions = {
    host: redisUrl.hostname,
    port: Number(redisUrl.port || "6379"),
    username: redisUrl.username || undefined,
    password: redisUrl.password || undefined,
    db: Number.isFinite(dbFromPath) ? dbFromPath : undefined,
    tls: redisUrl.protocol === "rediss:" ? {} : undefined,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  };

  return cachedConnectionOptions;
}

function defaultJobOptions(policy: RetryPolicy): JobsOptions {
  return {
    attempts: policy.maxAttempts,
    backoff: {
      type: "exponential",
      delay: policy.baseDelayMs,
    },
    removeOnComplete: 500,
    removeOnFail: false,
  };
}

export function getQueue(queueName: QueueName): Queue {
  const existing = queueByName.get(queueName);
  if (existing) {
    return existing;
  }

  const queue = new Queue(queueName, {
    connection: parseRedisConnection(),
  });

  queueByName.set(queueName, queue);
  return queue;
}

export async function enqueueReliableJob<T>(
  queueName: QueueName,
  jobName: string,
  data: T,
  input: EnqueueReliableJobInput = {},
): Promise<string> {
  const context = getObservabilityContext();
  const retryPolicy = input.retryPolicy ?? DEFAULT_RETRY_POLICY;
  const queue = getQueue(queueName);

  const payload: ReliableQueuePayload<T> = {
    data,
    context: {
      requestId: input.context?.requestId ?? context?.requestId ?? randomUUID(),
      correlationId:
        input.context?.correlationId ??
        context?.correlationId ??
        input.context?.requestId ??
        context?.requestId ??
        randomUUID(),
      workspaceId: input.context?.workspaceId ?? context?.workspaceId,
      conversationItemId: input.context?.conversationItemId ?? context?.conversationItemId,
      workflowRunId: input.context?.workflowRunId ?? context?.workflowRunId,
      enqueuedAt: new Date().toISOString(),
    },
  };

  const baseOptions = defaultJobOptions(retryPolicy);
  const job = await queue.add(jobName, payload, {
    ...baseOptions,
    attempts: input.attempts ?? baseOptions.attempts,
    delay: input.delayMs,
    jobId: input.jobId,
    removeOnComplete: input.removeOnComplete ?? baseOptions.removeOnComplete,
    removeOnFail: input.removeOnFail ?? baseOptions.removeOnFail,
  });

  return String(job.id);
}

export interface ReliableWorkerConfig<TPayload> {
  queueName: QueueName;
  processor: (payload: TPayload) => Promise<void>;
  deadLetters: DeadLetterStore;
  workerOptions?: Omit<WorkerOptions, "connection">;
  retryPolicy?: RetryPolicy;
}

export function createReliableWorker<TPayload>(
  config: ReliableWorkerConfig<TPayload>,
): Worker<ReliableQueuePayload<TPayload>> {
  return new Worker<ReliableQueuePayload<TPayload>>(
    config.queueName,
    async (job) => {
      await runReliableJob(
        {
          id: String(job.id),
          name: job.name,
          queueName: config.queueName,
          payload: job.data.data,
          attemptsMade: job.attemptsMade,
          maxAttempts: job.opts.attempts ?? (config.retryPolicy ?? DEFAULT_RETRY_POLICY).maxAttempts,
          requestId: job.data.context.requestId,
          correlationId: job.data.context.correlationId,
          workspaceId: job.data.context.workspaceId,
          conversationItemId: job.data.context.conversationItemId,
          workflowRunId: job.data.context.workflowRunId,
        },
        config.processor,
        {
          deadLetters: config.deadLetters,
          retryPolicy: config.retryPolicy,
          scheduleRetry: async ({ job: currentJob, nextAttempt, delayMs }) => {
            await enqueueReliableJob(config.queueName, currentJob.name, currentJob.payload, {
              attempts: currentJob.maxAttempts,
              delayMs,
              context: {
                requestId: currentJob.requestId,
                correlationId: currentJob.correlationId,
                workspaceId: currentJob.workspaceId,
                conversationItemId: currentJob.conversationItemId,
                workflowRunId: currentJob.workflowRunId,
              },
              jobId: `${currentJob.id}:retry:${nextAttempt}`,
            });
          },
        },
      );
    },
    {
      connection: parseRedisConnection(),
      ...(config.workerOptions ?? {}),
    },
  );
}

export async function getQueueDepths(): Promise<Record<QueueName, number>> {
  const output: Record<QueueName, number> = {} as Record<QueueName, number>;

  await Promise.all(
    QUEUE_NAMES.map(async (queueName) => {
      const queue = getQueue(queueName);
      const counts = await queue.getJobCounts("wait", "active", "delayed");
      output[queueName] = (counts.wait ?? 0) + (counts.active ?? 0) + (counts.delayed ?? 0);
    }),
  );

  return output;
}

export function getQueueConnectionOptions(): ConnectionOptions {
  return parseRedisConnection();
}

export async function closeQueueConnections(): Promise<void> {
  await Promise.all([...queueByName.values()].map((queue) => queue.close()));
  queueByName.clear();
}

import { Queue, type ConnectionOptions, type JobsOptions, type Job } from "bullmq";

import { getRedisConnection } from "@/lib/queue/redis-connection";
import {
  DEFAULT_JOB_OPTIONS,
  QUEUE_NAMES,
  type QueueName,
  type QueuePayloadMap
} from "@/lib/queue/job-names";

const queues = new Map<QueueName, Queue>();

function createQueue(name: QueueName): Queue {
  return new Queue(name, {
    // BullMQ and top-level ioredis can resolve to distinct type identities in monorepo-like installs.
    // Runtime object is compatible; cast keeps the foundation queue bootstrap usable across threads.
    connection: getRedisConnection() as unknown as ConnectionOptions,
    defaultJobOptions: DEFAULT_JOB_OPTIONS
  });
}

export function getQueue(name: QueueName): Queue {
  if (!queues.has(name)) {
    queues.set(name, createQueue(name));
  }

  return queues.get(name)!;
}

export function getAllQueues(): Queue[] {
  return QUEUE_NAMES.map((name) => getQueue(name));
}

export async function enqueueJob<TQueue extends QueueName>(
  queueName: TQueue,
  payload: QueuePayloadMap[TQueue],
  options?: JobsOptions
): Promise<Job<QueuePayloadMap[TQueue]>> {
  const queue = getQueue(queueName);

  return queue.add(queueName, payload, options);
}

export async function closeAllQueues(): Promise<void> {
  const instances = [...queues.values()];
  await Promise.all(instances.map((queue) => queue.close()));
  queues.clear();
}

import { Queue } from "bullmq";
import IORedis from "ioredis";

import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { logWarn } from "@/lib/logger";
import { getQueueConnectionOptions } from "@/lib/queue/bullmq";
import { QUEUE_NAMES } from "@/lib/queue/queue-names";

export type HealthStatus = "ok" | "degraded" | "down";

export interface HealthCheckResult {
  name: string;
  status: HealthStatus;
  latencyMs: number;
  message?: string;
  details?: Record<string, unknown>;
}

export interface HealthReport {
  status: HealthStatus;
  generatedAt: string;
  checks: HealthCheckResult[];
  queueDepths?: Record<string, number>;
}

type CheckExecutor = () => Promise<{ message?: string; details?: Record<string, unknown> }>;

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timeoutHandle: NodeJS.Timeout | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutHandle = setTimeout(() => {
      reject(new Error(`Health check timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timeoutHandle) {
      clearTimeout(timeoutHandle);
    }
  }
}

async function runCheck(
  name: string,
  execute: CheckExecutor,
  input?: { critical?: boolean; timeoutMs?: number },
): Promise<HealthCheckResult & { critical: boolean }> {
  const startedAt = Date.now();

  try {
    const result = await withTimeout(execute(), input?.timeoutMs ?? 2_000);

    return {
      name,
      status: "ok",
      latencyMs: Date.now() - startedAt,
      message: result.message,
      details: result.details,
      critical: Boolean(input?.critical),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    return {
      name,
      status: input?.critical ? "down" : "degraded",
      latencyMs: Date.now() - startedAt,
      message,
      critical: Boolean(input?.critical),
    };
  }
}

async function checkDatabase(): Promise<{ message: string }> {
  await prisma.$queryRawUnsafe("SELECT 1");
  return { message: "PostgreSQL reachable" };
}

async function checkRedis(): Promise<{ message: string }> {
  const redis = new IORedis(getEnv().REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableReadyCheck: false,
  });

  try {
    await redis.connect();
    const pong = await redis.ping();

    if (pong !== "PONG") {
      throw new Error(`Unexpected Redis ping response: ${pong}`);
    }

    return { message: "Redis reachable" };
  } finally {
    await redis.quit().catch(() => redis.disconnect());
  }
}

async function checkQueueDepths(): Promise<{
  message: string;
  details: { queueDepths: Record<string, number> };
}> {
  const queueDepths: Record<string, number> = {};
  const queueClients: Queue[] = [];

  try {
    for (const queueName of QUEUE_NAMES) {
      const queue = new Queue(queueName, {
        connection: getQueueConnectionOptions(),
      });

      queueClients.push(queue);
      const counts = await queue.getJobCounts("wait", "active", "delayed", "failed");
      queueDepths[queueName] =
        (counts.wait ?? 0) +
        (counts.active ?? 0) +
        (counts.delayed ?? 0) +
        (counts.failed ?? 0);
    }

    return {
      message: "Queue depths collected",
      details: {
        queueDepths,
      },
    };
  } finally {
    await Promise.all(queueClients.map((queue) => queue.close()));
  }
}

function summarizeStatus(checks: Array<HealthCheckResult & { critical: boolean }>): HealthStatus {
  if (checks.some((check) => check.critical && check.status === "down")) {
    return "down";
  }

  if (checks.some((check) => check.status !== "ok")) {
    return "degraded";
  }

  return "ok";
}

export async function runHealthChecks(): Promise<HealthReport> {
  const checks = await Promise.all([
    runCheck("database", checkDatabase, { critical: true }),
    runCheck("redis", checkRedis, { critical: true }),
    runCheck("queues", checkQueueDepths, { critical: false }),
  ]);

  const status = summarizeStatus(checks);
  const queueCheck = checks.find((check) => check.name === "queues");

  if (status !== "ok") {
    logWarn("health.check.degraded", {
      status,
      checks: checks.map((check) => ({
        name: check.name,
        status: check.status,
        message: check.message,
      })),
    });
  }

  return {
    status,
    generatedAt: new Date().toISOString(),
    checks: checks.map((check) => {
      const { critical, ...publicCheck } = check;
      void critical;
      return publicCheck;
    }),
    queueDepths:
      queueCheck?.details && "queueDepths" in queueCheck.details
        ? (queueCheck.details.queueDepths as Record<string, number>)
        : undefined,
  };
}

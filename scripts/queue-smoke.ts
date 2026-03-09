import { closeAllQueues, enqueueJob } from "@/lib/queue/queues";
import { closeRedisConnection } from "@/lib/queue/redis-connection";

async function main() {
  const job = await enqueueJob("workflow_retry", {
    reason: "foundation-smoke",
    context: {
      source: "scripts/queue-smoke.ts"
    }
  });

  console.log(`Enqueued workflow_retry job ${job.id}`);

  await closeAllQueues();
  await closeRedisConnection();
}

void main().catch(async (error: unknown) => {
  console.error("Queue smoke check failed", error);
  await closeAllQueues();
  await closeRedisConnection();
  process.exit(1);
});

import { prisma } from "@/lib/db";
import { logError, logInfo } from "@/lib/logger";
import { closeQueueConnections, createReliableWorker } from "@/lib/queue/bullmq";
import { InMemoryDeadLetterStore } from "@/lib/queue/dead-letter-store";
import {
  DEFAULT_DEAD_LETTER_REPROCESS_QUEUE,
  DEFAULT_WORKFLOW_RETRY_QUEUE,
} from "@/lib/queue/queue-names";
import { recordAuditEvent } from "@/lib/audit/record-audit-event";
import { MetaInboundNormalizationService } from "@/services/inbound-event/meta-inbound-normalization-service";

interface WorkflowRetryJobPayload {
  workspaceId: string;
  conversationItemId: string;
  workflowRunId?: string;
  replayRequestedBy?: string;
}

interface DeadLetterReprocessPayload {
  workspaceId: string;
  conversationItemId: string;
  deadLetterId: string;
}

interface MetaWebhookNormalizePayload {
  rawWebhookEventId: string;
}

const deadLetterStore = new InMemoryDeadLetterStore();
const metaInboundNormalization = new MetaInboundNormalizationService();

async function processWorkflowRetry(payload: WorkflowRetryJobPayload): Promise<void> {
  if (payload.workflowRunId) {
    await prisma.workflowRun.update({
      where: {
        id: payload.workflowRunId,
      },
      data: {
        state: "RETRYING",
        startedAt: new Date(),
        errorMessage: null,
      },
    });
  }

  await recordAuditEvent({
    workspaceId: payload.workspaceId,
    conversationItemId: payload.conversationItemId,
    eventName: "workflow_retry_started",
    actorType: "WORKER",
    actorId: "reliability-worker",
    metadata: {
      workflowRunId: payload.workflowRunId,
      replayRequestedBy: payload.replayRequestedBy,
      note: "Retry job accepted and handed off to workflow engine hooks.",
    },
  });
}

async function processDeadLetterReprocess(payload: DeadLetterReprocessPayload): Promise<void> {
  await recordAuditEvent({
    workspaceId: payload.workspaceId,
    conversationItemId: payload.conversationItemId,
    eventName: "dead_letter_reprocess_started",
    actorType: "WORKER",
    actorId: "reliability-worker",
    metadata: {
      deadLetterId: payload.deadLetterId,
      note: "Dead-letter item accepted for replay.",
    },
  });
}

async function processMetaWebhookNormalize(
  payload: MetaWebhookNormalizePayload,
): Promise<void> {
  await metaInboundNormalization.normalizeRawWebhookEvent(payload.rawWebhookEventId);
}

const retryWorker = createReliableWorker<WorkflowRetryJobPayload>({
  queueName: DEFAULT_WORKFLOW_RETRY_QUEUE,
  processor: processWorkflowRetry,
  deadLetters: deadLetterStore,
  workerOptions: {
    concurrency: 5,
  },
});

const deadLetterWorker = createReliableWorker<DeadLetterReprocessPayload>({
  queueName: DEFAULT_DEAD_LETTER_REPROCESS_QUEUE,
  processor: processDeadLetterReprocess,
  deadLetters: deadLetterStore,
  workerOptions: {
    concurrency: 2,
  },
});

const metaNormalizeWorker = createReliableWorker<MetaWebhookNormalizePayload>({
  queueName: "meta_webhook_normalize",
  processor: processMetaWebhookNormalize,
  deadLetters: deadLetterStore,
  workerOptions: {
    concurrency: 8,
  },
});

retryWorker.on("ready", () => {
  logInfo("worker.ready", {
    queueName: DEFAULT_WORKFLOW_RETRY_QUEUE,
  });
});

deadLetterWorker.on("ready", () => {
  logInfo("worker.ready", {
    queueName: DEFAULT_DEAD_LETTER_REPROCESS_QUEUE,
  });
});

metaNormalizeWorker.on("ready", () => {
  logInfo("worker.ready", {
    queueName: "meta_webhook_normalize",
  });
});

retryWorker.on("error", (error) => {
  logError("worker.error", {
    queueName: DEFAULT_WORKFLOW_RETRY_QUEUE,
    error: error.message,
  });
});

deadLetterWorker.on("error", (error) => {
  logError("worker.error", {
    queueName: DEFAULT_DEAD_LETTER_REPROCESS_QUEUE,
    error: error.message,
  });
});

metaNormalizeWorker.on("error", (error) => {
  logError("worker.error", {
    queueName: "meta_webhook_normalize",
    error: error.message,
  });
});

let shutdownStarted = false;

async function shutdown(signal: string): Promise<void> {
  if (shutdownStarted) {
    return;
  }

  shutdownStarted = true;

  logInfo("worker.shutdown", {
    signal,
  });

  await Promise.all([retryWorker.close(), deadLetterWorker.close(), metaNormalizeWorker.close()]);
  await closeQueueConnections();
  await prisma.$disconnect();
}

process.on("SIGINT", () => {
  void shutdown("SIGINT").finally(() => process.exit(0));
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM").finally(() => process.exit(0));
});

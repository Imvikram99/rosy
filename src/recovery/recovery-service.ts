import { type Prisma } from "@prisma/client";

import { recordAuditEvent } from "@/lib/audit/record-audit-event";
import { prisma } from "@/lib/db";
import { logInfo, logWarn } from "@/lib/logger";
import { enqueueReliableJob } from "@/lib/queue/bullmq";
import { DEFAULT_WORKFLOW_RETRY_QUEUE } from "@/lib/queue/queue-names";
import { getObservabilityContext } from "@/observability/context";

export interface FailureDashboardInput {
  workspaceId?: string;
  limit?: number;
}

export interface FailureDashboardItem {
  conversationItemId: string;
  workspaceId: string;
  status: "FAILED";
  lastActionAt: string;
  sourceEventType: string;
  externalThreadId?: string;
  externalMessageId?: string;
  latestWorkflowRunId?: string;
  latestWorkflowRunState?: string;
  latestWorkflowAttemptCount?: number;
  latestWorkflowError?: string;
}

export interface FailureDashboardResponse {
  generatedAt: string;
  summary: {
    failedConversationItems: number;
    deadLetterWorkflowRuns: number;
    retryingWorkflowRuns: number;
    failedWorkflowRuns: number;
  };
  items: FailureDashboardItem[];
}

export interface ReplayFailedWorkflowsInput {
  workspaceId?: string;
  conversationItemIds?: string[];
  limit?: number;
  dryRun?: boolean;
  actorId?: string;
}

export interface ReplayFailedWorkflowsResult {
  dryRun: boolean;
  requested: number;
  enqueued: number;
  skipped: number;
  failed: number;
  items: Array<{
    conversationItemId: string;
    workspaceId: string;
    queueJobId?: string;
    workflowRunId?: string;
    status: "enqueued" | "skipped" | "failed";
    reason?: string;
  }>;
}

function conversationFilter(input: {
  workspaceId?: string;
  conversationItemIds?: string[];
}): Prisma.ConversationItemWhereInput {
  const where: Prisma.ConversationItemWhereInput = {
    status: "FAILED",
  };

  if (input.workspaceId) {
    where.workspaceId = input.workspaceId;
  }

  if (input.conversationItemIds && input.conversationItemIds.length > 0) {
    where.id = {
      in: input.conversationItemIds,
    };
  }

  return where;
}

function workflowRunWorkspaceFilter(workspaceId?: string): Prisma.WorkflowRunWhereInput {
  if (!workspaceId) {
    return {};
  }

  return {
    conversationItem: {
      workspaceId,
    },
  };
}

export async function getFailureDashboard(
  input: FailureDashboardInput = {},
): Promise<FailureDashboardResponse> {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 200);

  const [items, failedConversationItems, deadLetterWorkflowRuns, retryingWorkflowRuns, failedWorkflowRuns] =
    await Promise.all([
      prisma.conversationItem.findMany({
        where: conversationFilter({ workspaceId: input.workspaceId }),
        take: limit,
        orderBy: {
          lastActionAt: "desc",
        },
        include: {
          inboundEvent: {
            select: {
              eventType: true,
              externalThreadId: true,
              externalMessageId: true,
            },
          },
          workflowRuns: {
            orderBy: {
              createdAt: "desc",
            },
            take: 1,
          },
        },
      }),
      prisma.conversationItem.count({
        where: conversationFilter({ workspaceId: input.workspaceId }),
      }),
      prisma.workflowRun.count({
        where: {
          ...workflowRunWorkspaceFilter(input.workspaceId),
          state: "DEAD_LETTER",
        },
      }),
      prisma.workflowRun.count({
        where: {
          ...workflowRunWorkspaceFilter(input.workspaceId),
          state: "RETRYING",
        },
      }),
      prisma.workflowRun.count({
        where: {
          ...workflowRunWorkspaceFilter(input.workspaceId),
          state: "FAILED",
        },
      }),
    ]);

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      failedConversationItems,
      deadLetterWorkflowRuns,
      retryingWorkflowRuns,
      failedWorkflowRuns,
    },
    items: items.map((item) => ({
      conversationItemId: item.id,
      workspaceId: item.workspaceId,
      status: "FAILED",
      lastActionAt: item.lastActionAt.toISOString(),
      sourceEventType: item.inboundEvent.eventType,
      externalThreadId: item.inboundEvent.externalThreadId ?? undefined,
      externalMessageId: item.inboundEvent.externalMessageId ?? undefined,
      latestWorkflowRunId: item.workflowRuns[0]?.id,
      latestWorkflowRunState: item.workflowRuns[0]?.state,
      latestWorkflowAttemptCount: item.workflowRuns[0]?.attemptCount,
      latestWorkflowError: item.workflowRuns[0]?.errorMessage ?? undefined,
    })),
  };
}

export async function replayFailedWorkflows(
  input: ReplayFailedWorkflowsInput = {},
): Promise<ReplayFailedWorkflowsResult> {
  const limit = Math.min(Math.max(input.limit ?? 25, 1), 100);
  const dryRun = Boolean(input.dryRun);

  const failedItems = await prisma.conversationItem.findMany({
    where: conversationFilter({
      workspaceId: input.workspaceId,
      conversationItemIds: input.conversationItemIds,
    }),
    take: limit,
    orderBy: {
      lastActionAt: "desc",
    },
    include: {
      workflowRuns: {
        orderBy: {
          createdAt: "desc",
        },
        take: 1,
      },
    },
  });

  const results: ReplayFailedWorkflowsResult["items"] = [];

  for (const failedItem of failedItems) {
    const latestRun = failedItem.workflowRuns[0];

    if (latestRun && ["QUEUED", "RUNNING", "RETRYING"].includes(latestRun.state)) {
      results.push({
        conversationItemId: failedItem.id,
        workspaceId: failedItem.workspaceId,
        status: "skipped",
        reason: `latest_workflow_run_${latestRun.state.toLowerCase()}`,
      });

      continue;
    }

    if (dryRun) {
      results.push({
        conversationItemId: failedItem.id,
        workspaceId: failedItem.workspaceId,
        status: "skipped",
        reason: "dry_run",
      });
      continue;
    }

    let replayRunId: string | undefined;

    try {
      const replayRun = await prisma.workflowRun.create({
        data: {
          conversationItemId: failedItem.id,
          workflowTemplateKey: latestRun?.workflowTemplateKey ?? "default_instagram_hubspot",
          state: "QUEUED",
          attemptCount: (latestRun?.attemptCount ?? 0) + 1,
        },
      });

      replayRunId = replayRun.id;

      const queueJobId = `workflow-retry:${failedItem.workspaceId}:${failedItem.id}:${replayRun.id}`;

      await enqueueReliableJob(
        DEFAULT_WORKFLOW_RETRY_QUEUE,
        "workflow.retry",
        {
          workspaceId: failedItem.workspaceId,
          conversationItemId: failedItem.id,
          workflowRunId: replayRun.id,
          replayRequestedBy: input.actorId ?? "recovery-tool",
        },
        {
          attempts: 1,
          jobId: queueJobId,
          context: {
            workspaceId: failedItem.workspaceId,
            conversationItemId: failedItem.id,
            workflowRunId: replayRun.id,
          },
        },
      );

      const context = getObservabilityContext();
      await recordAuditEvent({
        workspaceId: failedItem.workspaceId,
        conversationItemId: failedItem.id,
        eventName: "workflow_replay_enqueued",
        actorType: "WORKER",
        actorId: input.actorId ?? "recovery-tool",
        requestId: context?.requestId,
        correlationId: context?.correlationId,
        metadata: {
          queueJobId,
          workflowRunId: replayRun.id,
          previousWorkflowRunId: latestRun?.id,
        },
      });

      logInfo("recovery.workflow_replay_enqueued", {
        conversationItemId: failedItem.id,
        workspaceId: failedItem.workspaceId,
        workflowRunId: replayRun.id,
        queueJobId,
      });

      results.push({
        conversationItemId: failedItem.id,
        workspaceId: failedItem.workspaceId,
        queueJobId,
        workflowRunId: replayRun.id,
        status: "enqueued",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      if (replayRunId) {
        await prisma.workflowRun.update({
          where: {
            id: replayRunId,
          },
          data: {
            state: "FAILED",
            failedAt: new Date(),
            errorMessage: message,
          },
        });
      }

      logWarn("recovery.workflow_replay_failed", {
        conversationItemId: failedItem.id,
        workspaceId: failedItem.workspaceId,
        workflowRunId: replayRunId,
        error: message,
      });

      results.push({
        conversationItemId: failedItem.id,
        workspaceId: failedItem.workspaceId,
        workflowRunId: replayRunId,
        status: "failed",
        reason: message,
      });
    }
  }

  const enqueued = results.filter((entry) => entry.status === "enqueued").length;
  const skipped = results.filter((entry) => entry.status === "skipped").length;
  const failed = results.filter((entry) => entry.status === "failed").length;

  return {
    dryRun,
    requested: failedItems.length,
    enqueued,
    skipped,
    failed,
    items: results,
  };
}

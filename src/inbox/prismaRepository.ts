import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import type { WorkflowItemRepository } from "./repository";
import type {
  AssignItemInput,
  AuditTimelineEvent,
  ConversationItem,
  ConversationItemDetail,
  ConversationItemPriority,
  ConversationItemStatus,
  InboxListFilters,
  ManualTakeoverInput,
  TransitionStatusInput,
} from "./types";
import { NotFoundError, ValidationError } from "./errors";
import { workflowRunStateForStatus } from "./workflowState";

function asObject(value: Prisma.JsonValue | null | undefined): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }

  return value as Record<string, unknown>;
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

function mapStatus(status: string): ConversationItemStatus {
  switch (status) {
    case "CLASSIFIED":
      return "classified";
    case "AWAITING_APPROVAL":
      return "awaiting_approval";
    case "MANUAL_REVIEW":
      return "manual_review";
    case "READY_TO_SEND":
      return "ready_to_send";
    case "SENT":
      return "sent";
    case "QUALIFIED":
      return "qualified";
    case "CRM_SYNCED":
      return "crm_synced";
    case "FAILED":
      return "failed";
    case "CLOSED":
      return "closed";
    case "NEW":
    default:
      return "new";
  }
}

function toPrismaStatus(status: ConversationItemStatus) {
  switch (status) {
    case "classified":
      return "CLASSIFIED" as const;
    case "awaiting_approval":
      return "AWAITING_APPROVAL" as const;
    case "manual_review":
      return "MANUAL_REVIEW" as const;
    case "ready_to_send":
      return "READY_TO_SEND" as const;
    case "sent":
      return "SENT" as const;
    case "qualified":
      return "QUALIFIED" as const;
    case "crm_synced":
      return "CRM_SYNCED" as const;
    case "failed":
      return "FAILED" as const;
    case "closed":
      return "CLOSED" as const;
    case "new":
    default:
      return "NEW" as const;
  }
}

function mapPriority(priority: number): ConversationItemPriority {
  if (priority <= 1) {
    return "urgent";
  }

  if (priority === 2) {
    return "high";
  }

  if (priority === 3) {
    return "medium";
  }

  return "low";
}

function toPrismaPriority(priority: ConversationItemPriority): number {
  switch (priority) {
    case "urgent":
      return 1;
    case "high":
      return 2;
    case "medium":
      return 3;
    case "low":
    default:
      return 4;
  }
}

function extractContentSnapshot(
  metadataJson: Prisma.JsonValue | null,
  payloadJson: Prisma.JsonValue,
): string {
  const metadata = asObject(metadataJson);
  const payload = asObject(payloadJson);
  const rawEvent = asObject(payload?.rawEvent as Prisma.JsonValue | undefined);

  return (
    readString(metadata?.sourceTextSnapshot) ??
    readString(payload?.text) ??
    readString(payload?.message) ??
    readString(rawEvent?.text) ??
    readString(rawEvent?.message) ??
    ""
  );
}

function mapEventType(eventType: string): ConversationItem["eventType"] {
  if (eventType === "comment" || eventType === "comment_reply") {
    return eventType;
  }

  return "dm";
}

function buildAuditMessage(eventName: string, metadata: Record<string, unknown> | undefined): string {
  if (readString(metadata?.reason)) {
    return readString(metadata?.reason) ?? eventName;
  }

  if (readString(metadata?.assigneeUserId)) {
    return `Assigned to ${readString(metadata?.assigneeUserId)}.`;
  }

  if (readString(metadata?.nextStatus)) {
    return `Status changed to ${readString(metadata?.nextStatus)}.`;
  }

  if (readString(metadata?.status)) {
    return `Workflow state is ${readString(metadata?.status)}.`;
  }

  return eventName.replaceAll("_", " ");
}

function mapTimelineEvent(
  event: {
    id: string;
    workspaceId: string;
    conversationItemId: string | null;
    eventName: string;
    actorType: string;
    actorId: string | null;
    metadataJson: Prisma.JsonValue | null;
    createdAt: Date;
  },
): AuditTimelineEvent {
  const metadata = (asObject(event.metadataJson) ?? {}) as Record<
    string,
    string | number | boolean | null
  >;

  return {
    id: event.id,
    workspaceId: event.workspaceId,
    conversationItemId: event.conversationItemId ?? "",
    eventName: event.eventName,
    actorType: event.actorType === "USER" ? "operator" : "system",
    actorId: event.actorId,
    message: buildAuditMessage(event.eventName, asObject(event.metadataJson)),
    metadata,
    createdAt: event.createdAt.toISOString(),
  };
}

type ConversationItemRecord = Prisma.ConversationItemGetPayload<{
  include: {
    inboundEvent: true;
    workflowRuns: {
      orderBy: {
        updatedAt: "desc";
      };
      take: 1;
    };
  };
}>;

function mapConversationItem(record: ConversationItemRecord): ConversationItem {
  const metadata = asObject(record.metadataJson);
  const latestWorkflowRun = record.workflowRuns[0];
  const status = mapStatus(record.status);

  return {
    id: record.id,
    workspaceId: record.workspaceId,
    inboundEventId: record.inboundEventId,
    status,
    priority: mapPriority(record.priority),
    assignedUserId: record.assignedUserId,
    intentLabel: (record.intentLabel as ConversationItem["intentLabel"]) ?? "uncertain",
    intentConfidence:
      record.intentConfidence === null ? null : Number(record.intentConfidence.toString()),
    requiresApproval: record.requiresApproval,
    workflowRunState:
      latestWorkflowRun?.state
        ? ({
            QUEUED: "queued",
            RUNNING: "running",
            WAITING_FOR_APPROVAL: "waiting_for_approval",
            RETRYING: "retrying",
            COMPLETED: "completed",
            FAILED: "failed",
            DEAD_LETTER: "dead_letter",
          }[latestWorkflowRun.state] as ConversationItem["workflowRunState"])
        : workflowRunStateForStatus(status),
    sourceAccount:
      readString(metadata?.sourceAccountId) ?? record.inboundEvent.externalAccountId ?? "unknown",
    eventType: mapEventType(
      readString(metadata?.sourceEventType) ?? record.inboundEvent.eventType,
    ),
    externalThreadId: record.inboundEvent.externalThreadId ?? "",
    externalMessageId: record.inboundEvent.externalMessageId ?? "",
    externalUserId: record.inboundEvent.externalUserId ?? "",
    contentSnapshot: extractContentSnapshot(record.metadataJson, record.inboundEvent.payloadJson),
    occurredAt: record.inboundEvent.occurredAt.toISOString(),
    lastActionAt: record.lastActionAt.toISOString(),
    createdAt: record.createdAt.toISOString(),
  };
}

function buildWhere(workspaceId: string, filters: InboxListFilters): Prisma.ConversationItemWhereInput {
  return {
    workspaceId,
    ...(filters.status ? { status: toPrismaStatus(filters.status) } : {}),
    ...(filters.priority ? { priority: toPrismaPriority(filters.priority) } : {}),
    ...(filters.intentLabel ? { intentLabel: filters.intentLabel } : {}),
    ...(typeof filters.minConfidence === "number"
      ? { intentConfidence: { gte: filters.minConfidence } }
      : {}),
  };
}

async function updateConversationItemInWorkspace(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  conversationItemId: string,
  data: Prisma.ConversationItemUncheckedUpdateManyInput,
): Promise<void> {
  const result = await tx.conversationItem.updateMany({
    where: {
      id: conversationItemId,
      workspaceId,
    },
    data,
  });

  if (result.count === 0) {
    throw new NotFoundError(`Conversation item ${conversationItemId} was not found.`);
  }
}

export class PrismaWorkflowItemRepository implements WorkflowItemRepository {
  async listItems(
    workspaceId: string,
    filters: InboxListFilters = {},
  ): Promise<ConversationItemDetail["item"][]> {
    const records = await prisma.conversationItem.findMany({
      where: buildWhere(workspaceId, filters),
      include: {
        inboundEvent: true,
        workflowRuns: {
          orderBy: {
            updatedAt: "desc",
          },
          take: 1,
        },
      },
      orderBy: [{ priority: "asc" }, { lastActionAt: "desc" }],
    });

    return records.map(mapConversationItem);
  }

  async getItemById(workspaceId: string, conversationItemId: string): Promise<ConversationItemDetail | null> {
    const record = await prisma.conversationItem.findFirst({
      where: {
        id: conversationItemId,
        workspaceId,
      },
      include: {
        inboundEvent: true,
        workflowRuns: {
          orderBy: {
            updatedAt: "desc",
          },
          take: 1,
        },
        auditEvents: {
          orderBy: {
            createdAt: "asc",
          },
        },
      },
    });

    if (!record) {
      return null;
    }

    return {
      item: mapConversationItem(record),
      timeline: record.auditEvents.map(mapTimelineEvent),
    };
  }

  async assignItem(workspaceId: string, input: AssignItemInput): Promise<ConversationItemDetail> {
    await prisma.$transaction(async (tx) => {
      const membership = await tx.workspaceMembership.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId,
            userId: input.assigneeUserId,
          },
        },
        select: {
          id: true,
        },
      });

      if (!membership) {
        throw new ValidationError("Assignee must belong to the selected workspace.");
      }

      await updateConversationItemInWorkspace(tx, workspaceId, input.conversationItemId, {
        assignedUserId: input.assigneeUserId,
        lastActionAt: new Date(),
      });

      await tx.auditEvent.create({
        data: {
          workspaceId,
          conversationItemId: input.conversationItemId,
          eventName: "conversation_item_assigned",
          actorType: "USER",
          actorId: input.actorUserId,
          metadataJson: {
            assigneeUserId: input.assigneeUserId,
          },
        },
      });
    });

    return this.getItemById(workspaceId, input.conversationItemId) as Promise<ConversationItemDetail>;
  }

  async manualTakeover(workspaceId: string, input: ManualTakeoverInput): Promise<ConversationItemDetail> {
    await prisma.$transaction(async (tx) => {
      await updateConversationItemInWorkspace(tx, workspaceId, input.conversationItemId, {
        status: "MANUAL_REVIEW",
        requiresApproval: true,
        lastActionAt: new Date(),
      });

      await tx.auditEvent.create({
        data: {
          workspaceId,
          conversationItemId: input.conversationItemId,
          eventName: "manual_takeover_requested",
          actorType: "USER",
          actorId: input.actorUserId,
          metadataJson: {
            reason: input.reason ?? null,
            status: "manual_review",
          },
        },
      });
    });

    return this.getItemById(workspaceId, input.conversationItemId) as Promise<ConversationItemDetail>;
  }

  async transitionStatus(workspaceId: string, input: TransitionStatusInput): Promise<ConversationItemDetail> {
    await prisma.$transaction(async (tx) => {
      await updateConversationItemInWorkspace(tx, workspaceId, input.conversationItemId, {
        status: toPrismaStatus(input.nextStatus),
        requiresApproval:
          input.nextRequiresApproval ??
          (input.nextStatus === "awaiting_approval" || input.nextStatus === "manual_review"),
        lastActionAt: new Date(),
      });

      const latestWorkflowRun = await tx.workflowRun.findFirst({
        where: {
          conversationItemId: input.conversationItemId,
        },
        orderBy: {
          updatedAt: "desc",
        },
      });

      if (latestWorkflowRun && input.nextWorkflowRunState) {
        await tx.workflowRun.update({
          where: {
            id: latestWorkflowRun.id,
          },
          data: {
            state:
              input.nextWorkflowRunState === "queued"
                ? "QUEUED"
                : input.nextWorkflowRunState === "running"
                  ? "RUNNING"
                  : input.nextWorkflowRunState === "waiting_for_approval"
                    ? "WAITING_FOR_APPROVAL"
                    : input.nextWorkflowRunState === "retrying"
                      ? "RETRYING"
                      : input.nextWorkflowRunState === "completed"
                        ? "COMPLETED"
                        : input.nextWorkflowRunState === "failed"
                          ? "FAILED"
                          : "DEAD_LETTER",
          },
        });
      }

      await tx.auditEvent.create({
        data: {
          workspaceId,
          conversationItemId: input.conversationItemId,
          eventName: "conversation_item_status_changed",
          actorType: "USER",
          actorId: input.actorUserId,
          metadataJson: {
            nextStatus: input.nextStatus,
            reason: input.reason ?? null,
          },
        },
      });
    });

    return this.getItemById(workspaceId, input.conversationItemId) as Promise<ConversationItemDetail>;
  }
}

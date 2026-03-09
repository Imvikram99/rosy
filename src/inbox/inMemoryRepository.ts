import { NotFoundError } from "./errors";
import { buildFixtureTimelineMap, conversationItemFixtures } from "./fixtures";
import { getOperatorName } from "./operators";
import type {
  AssignItemInput,
  AuditTimelineEvent,
  ConversationItem,
  ConversationItemDetail,
  InboxListFilters,
  ManualTakeoverInput,
  TransitionStatusInput,
} from "./types";
import { prioritySortWeight } from "./workflowState";
import type { WorkflowItemRepository } from "./repository";

interface InMemoryWorkflowState {
  itemsById: Map<string, ConversationItem>;
  timelineByItemId: Map<string, AuditTimelineEvent[]>;
}

const globalState = globalThis as typeof globalThis & {
  __rosyInboxWorkflowState?: InMemoryWorkflowState;
};

function cloneItem(item: ConversationItem): ConversationItem {
  return { ...item };
}

function cloneTimelineEvent(event: AuditTimelineEvent): AuditTimelineEvent {
  return { ...event, metadata: { ...event.metadata } };
}

function createInitialState(): InMemoryWorkflowState {
  const itemsById = new Map<string, ConversationItem>();
  for (const fixture of conversationItemFixtures) {
    itemsById.set(fixture.id, cloneItem(fixture));
  }

  const timelineByItemId = buildFixtureTimelineMap();
  return { itemsById, timelineByItemId };
}

function getState(): InMemoryWorkflowState {
  if (!globalState.__rosyInboxWorkflowState) {
    globalState.__rosyInboxWorkflowState = createInitialState();
  }

  return globalState.__rosyInboxWorkflowState;
}

function nowIso(): string {
  return new Date().toISOString();
}

function createAuditEvent(
  item: ConversationItem,
  eventName: string,
  actorId: string | null,
  message: string,
  metadata: Record<string, string | number | boolean | null>,
): AuditTimelineEvent {
  return {
    id: `ae_${Date.now()}_${Math.floor(Math.random() * 100000)}`,
    workspaceId: item.workspaceId,
    conversationItemId: item.id,
    eventName,
    actorType: actorId ? "operator" : "system",
    actorId,
    message,
    metadata,
    createdAt: nowIso(),
  };
}

function getItemOrThrow(
  state: InMemoryWorkflowState,
  workspaceId: string,
  conversationItemId: string,
): ConversationItem {
  const item = state.itemsById.get(conversationItemId);
  if (!item || item.workspaceId !== workspaceId) {
    throw new NotFoundError(`Conversation item ${conversationItemId} was not found.`);
  }

  return item;
}

function buildDetail(state: InMemoryWorkflowState, item: ConversationItem): ConversationItemDetail {
  const timeline = state.timelineByItemId.get(item.id) ?? [];
  const sortedTimeline = [...timeline].sort((a, b) => {
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  return {
    item: cloneItem(item),
    timeline: sortedTimeline.map(cloneTimelineEvent),
  };
}

function appendTimelineEvent(state: InMemoryWorkflowState, event: AuditTimelineEvent): void {
  const current = state.timelineByItemId.get(event.conversationItemId) ?? [];
  current.push(event);
  state.timelineByItemId.set(event.conversationItemId, current);
}

export class InMemoryWorkflowItemRepository implements WorkflowItemRepository {
  async listItems(
    workspaceId: string,
    filters: InboxListFilters = {},
  ): Promise<ConversationItemDetail["item"][]> {
    const state = getState();
    let items = Array.from(state.itemsById.values()).filter((item) => item.workspaceId === workspaceId);

    if (filters.status) {
      items = items.filter((item) => item.status === filters.status);
    }

    if (filters.priority) {
      items = items.filter((item) => item.priority === filters.priority);
    }

    if (filters.intentLabel) {
      items = items.filter((item) => item.intentLabel === filters.intentLabel);
    }

    if (typeof filters.minConfidence === "number") {
      items = items.filter((item) => {
        return (item.intentConfidence ?? 0) >= filters.minConfidence!;
      });
    }

    items.sort((a, b) => {
      const priorityDiff = prioritySortWeight(b.priority) - prioritySortWeight(a.priority);
      if (priorityDiff !== 0) {
        return priorityDiff;
      }

      return new Date(b.lastActionAt).getTime() - new Date(a.lastActionAt).getTime();
    });

    return items.map(cloneItem);
  }

  async getItemById(workspaceId: string, conversationItemId: string): Promise<ConversationItemDetail | null> {
    const state = getState();
    const item = state.itemsById.get(conversationItemId);
    if (!item || item.workspaceId !== workspaceId) {
      return null;
    }

    return buildDetail(state, item);
  }

  async assignItem(workspaceId: string, input: AssignItemInput): Promise<ConversationItemDetail> {
    const state = getState();
    const item = getItemOrThrow(state, workspaceId, input.conversationItemId);

    item.assignedUserId = input.assigneeUserId;
    item.lastActionAt = nowIso();

    appendTimelineEvent(
      state,
      createAuditEvent(
        item,
        "item_assigned",
        input.actorUserId,
        `Assigned to ${getOperatorName(input.assigneeUserId)}.`,
        {
          assigned_user_id: input.assigneeUserId,
          actor_user_id: input.actorUserId,
        },
      ),
    );

    return buildDetail(state, item);
  }

  async manualTakeover(
    workspaceId: string,
    input: ManualTakeoverInput,
  ): Promise<ConversationItemDetail> {
    const state = getState();
    const item = getItemOrThrow(state, workspaceId, input.conversationItemId);

    item.status = "manual_review";
    item.workflowRunState = "waiting_for_approval";
    item.requiresApproval = true;
    item.assignedUserId = input.actorUserId;
    item.lastActionAt = nowIso();

    appendTimelineEvent(
      state,
      createAuditEvent(
        item,
        "manual_takeover_marked",
        input.actorUserId,
        "Operator took ownership for manual handling.",
        {
          reason: input.reason ?? "",
        },
      ),
    );

    return buildDetail(state, item);
  }

  async transitionStatus(
    workspaceId: string,
    input: TransitionStatusInput,
  ): Promise<ConversationItemDetail> {
    const state = getState();
    const item = getItemOrThrow(state, workspaceId, input.conversationItemId);

    const previousStatus = item.status;
    item.status = input.nextStatus;
    item.workflowRunState = input.nextWorkflowRunState ?? item.workflowRunState;
    item.requiresApproval = input.nextRequiresApproval ?? item.requiresApproval;
    item.lastActionAt = nowIso();

    appendTimelineEvent(
      state,
      createAuditEvent(
        item,
        "status_transitioned",
        input.actorUserId,
        `Status changed from ${previousStatus} to ${input.nextStatus}.`,
        {
          from_status: previousStatus,
          to_status: input.nextStatus,
          reason: input.reason ?? "",
        },
      ),
    );

    return buildDetail(state, item);
  }
}

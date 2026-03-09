import { ConflictError, NotFoundError, ValidationError } from "./errors";
import { PrismaWorkflowItemRepository } from "./prismaRepository";
import type { WorkflowItemRepository } from "./repository";
import type {
  ConversationItemDetail,
  ConversationItemStatus,
  InboxListFilters,
} from "./types";
import {
  canTransitionStatus,
  requiresApprovalForStatus,
  workflowRunStateForStatus,
} from "./workflowState";

export class WorkflowItemService {
  constructor(private readonly repository: WorkflowItemRepository) {}

  async listItems(
    workspaceId: string,
    filters: InboxListFilters = {},
  ): Promise<ConversationItemDetail["item"][]> {
    return this.repository.listItems(workspaceId, filters);
  }

  async getItemDetail(
    workspaceId: string,
    conversationItemId: string,
  ): Promise<ConversationItemDetail | null> {
    return this.repository.getItemById(workspaceId, conversationItemId);
  }

  async assignItem(
    workspaceId: string,
    conversationItemId: string,
    assigneeUserId: string,
    actorUserId: string,
  ): Promise<ConversationItemDetail> {
    if (!assigneeUserId.trim()) {
      throw new ValidationError(`Unknown assignee ${assigneeUserId}.`);
    }

    if (!actorUserId.trim()) {
      throw new ValidationError(`Unknown actor ${actorUserId}.`);
    }

    const existing = await this.repository.getItemById(workspaceId, conversationItemId);
    if (!existing) {
      throw new NotFoundError(`Conversation item ${conversationItemId} was not found.`);
    }

    if (existing.item.status === "closed") {
      throw new ConflictError("Closed items cannot be reassigned.");
    }

    return this.repository.assignItem(workspaceId, {
      conversationItemId,
      assigneeUserId,
      actorUserId,
    });
  }

  async markManualTakeover(
    workspaceId: string,
    conversationItemId: string,
    actorUserId: string,
    reason?: string,
  ): Promise<ConversationItemDetail> {
    if (!actorUserId.trim()) {
      throw new ValidationError(`Unknown actor ${actorUserId}.`);
    }

    const existing = await this.repository.getItemById(workspaceId, conversationItemId);
    if (!existing) {
      throw new NotFoundError(`Conversation item ${conversationItemId} was not found.`);
    }

    if (existing.item.status === "closed") {
      throw new ConflictError("Closed items cannot be moved to manual takeover.");
    }

    return this.repository.manualTakeover(workspaceId, {
      conversationItemId,
      actorUserId,
      reason,
    });
  }

  async transitionStatus(
    workspaceId: string,
    conversationItemId: string,
    nextStatus: ConversationItemStatus,
    actorUserId: string,
    reason?: string,
  ): Promise<ConversationItemDetail> {
    if (!actorUserId.trim()) {
      throw new ValidationError(`Unknown actor ${actorUserId}.`);
    }

    const existing = await this.repository.getItemById(workspaceId, conversationItemId);
    if (!existing) {
      throw new NotFoundError(`Conversation item ${conversationItemId} was not found.`);
    }

    if (!canTransitionStatus(existing.item.status, nextStatus)) {
      throw new ConflictError(
        `Invalid status transition from ${existing.item.status} to ${nextStatus}.`,
      );
    }

    return this.repository.transitionStatus(workspaceId, {
      conversationItemId,
      actorUserId,
      nextStatus,
      reason,
      nextWorkflowRunState: workflowRunStateForStatus(nextStatus),
      nextRequiresApproval: requiresApprovalForStatus(nextStatus),
    });
  }

}

export const workflowItemService = new WorkflowItemService(new PrismaWorkflowItemRepository());

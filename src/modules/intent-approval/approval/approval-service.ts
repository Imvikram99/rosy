import {
  ApprovalActionRepository,
  ApprovalQueueRepository,
  AuditEventRepository,
  Clock,
  ConversationItemRepository,
  DraftReplyRepository,
  IdGenerator,
  OutboundMessageGateway,
} from "../domain/repositories";
import { ApprovalAction, ApprovalQueueItem, ConversationItem } from "../domain/types";

export interface ApproveInput {
  workspaceId: string;
  conversationItemId: string;
  actorUserId: string;
}

export interface EditAndSendInput extends ApproveInput {
  editedText: string;
  reason?: string;
}

export interface RejectInput extends ApproveInput {
  reason: string;
}

function textHash(text: string): string {
  let hash = 2166136261;

  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash +=
      (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }

  return `h${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

export class ApprovalService {
  constructor(
    private readonly queue: ApprovalQueueRepository,
    private readonly conversationItems: ConversationItemRepository,
    private readonly drafts: DraftReplyRepository,
    private readonly actions: ApprovalActionRepository,
    private readonly auditEvents: AuditEventRepository,
    private readonly outboundGateway: OutboundMessageGateway,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
  ) {}

  listQueue(
    workspaceId: string,
    options?: { limit?: number; cursor?: string },
  ): Promise<ApprovalQueueItem[]> {
    return this.queue.list(workspaceId, options);
  }

  async approve(input: ApproveInput): Promise<{ status: ConversationItem["status"] }> {
    const item = await this.requireConversationItem(
      input.workspaceId,
      input.conversationItemId,
    );
    const draft = await this.requirePendingDraft(input.workspaceId, input.conversationItemId);

    try {
      const sendResult = await this.outboundGateway.send({
        workspaceId: input.workspaceId,
        channel: item.channel,
        externalThreadId: item.externalThreadId,
        externalMessageId: item.externalMessageId,
        text: draft.suggestedText,
      });

      const nowIso = this.clock.nowIso();
      await this.drafts.update(input.workspaceId, draft.id, {
        finalText: draft.suggestedText,
        approvalStatus: "sent",
        updatedAt: nowIso,
        generationContext: {
          ...draft.generationContext,
          providerMessageId: sendResult.providerMessageId,
          deliveredAt: sendResult.deliveredAt,
          sentTextHash: textHash(draft.suggestedText),
        },
      });

      await this.conversationItems.updateStatus(
        input.workspaceId,
        input.conversationItemId,
        "sent",
        nowIso,
      );

      await this.recordAction({
        workspaceId: input.workspaceId,
        conversationItemId: input.conversationItemId,
        draftReplyId: draft.id,
        action: "approve",
        actorUserId: input.actorUserId,
        createdAt: nowIso,
      });

      await this.auditEvents.create({
        id: this.idGenerator.nextId("audit"),
        workspaceId: input.workspaceId,
        conversationItemId: input.conversationItemId,
        eventName: "draft_approved_and_sent",
        actorType: "user",
        actorId: input.actorUserId,
        metadata: {
          draftId: draft.id,
          textHash: textHash(draft.suggestedText),
          providerMessageId: sendResult.providerMessageId,
        },
        createdAt: nowIso,
      });

      return { status: "sent" };
    } catch (error) {
      const nowIso = this.clock.nowIso();
      await this.conversationItems.updateStatus(
        input.workspaceId,
        input.conversationItemId,
        "failed",
        nowIso,
      );

      await this.auditEvents.create({
        id: this.idGenerator.nextId("audit"),
        workspaceId: input.workspaceId,
        conversationItemId: input.conversationItemId,
        eventName: "send_failed_after_approval",
        actorType: "system",
        metadata: {
          draftId: draft.id,
          error: error instanceof Error ? error.message : String(error),
        },
        createdAt: nowIso,
      });

      throw error;
    }
  }

  async editAndSend(
    input: EditAndSendInput,
  ): Promise<{ status: ConversationItem["status"] }> {
    const item = await this.requireConversationItem(
      input.workspaceId,
      input.conversationItemId,
    );
    const draft = await this.requirePendingDraft(input.workspaceId, input.conversationItemId);

    const editedText = input.editedText.trim();

    if (!editedText) {
      throw new Error("Edited text cannot be empty.");
    }

    try {
      const sendResult = await this.outboundGateway.send({
        workspaceId: input.workspaceId,
        channel: item.channel,
        externalThreadId: item.externalThreadId,
        externalMessageId: item.externalMessageId,
        text: editedText,
      });

      const nowIso = this.clock.nowIso();
      await this.drafts.update(input.workspaceId, draft.id, {
        source: "manual",
        finalText: editedText,
        approvalStatus: "sent",
        updatedAt: nowIso,
        generationContext: {
          ...draft.generationContext,
          editedBy: input.actorUserId,
          editReason: input.reason,
          providerMessageId: sendResult.providerMessageId,
          deliveredAt: sendResult.deliveredAt,
          sentTextHash: textHash(editedText),
        },
      });

      await this.conversationItems.updateStatus(
        input.workspaceId,
        input.conversationItemId,
        "sent",
        nowIso,
      );

      await this.recordAction({
        workspaceId: input.workspaceId,
        conversationItemId: input.conversationItemId,
        draftReplyId: draft.id,
        action: "edit_and_send",
        actorUserId: input.actorUserId,
        reason: input.reason,
        editedText,
        createdAt: nowIso,
      });

      await this.auditEvents.create({
        id: this.idGenerator.nextId("audit"),
        workspaceId: input.workspaceId,
        conversationItemId: input.conversationItemId,
        eventName: "draft_edited_and_sent",
        actorType: "user",
        actorId: input.actorUserId,
        metadata: {
          draftId: draft.id,
          originalTextHash: textHash(draft.suggestedText),
          finalTextHash: textHash(editedText),
          providerMessageId: sendResult.providerMessageId,
        },
        createdAt: nowIso,
      });

      return { status: "sent" };
    } catch (error) {
      const nowIso = this.clock.nowIso();
      await this.conversationItems.updateStatus(
        input.workspaceId,
        input.conversationItemId,
        "failed",
        nowIso,
      );

      await this.auditEvents.create({
        id: this.idGenerator.nextId("audit"),
        workspaceId: input.workspaceId,
        conversationItemId: input.conversationItemId,
        eventName: "send_failed_after_edit",
        actorType: "system",
        metadata: {
          draftId: draft.id,
          error: error instanceof Error ? error.message : String(error),
        },
        createdAt: nowIso,
      });

      throw error;
    }
  }

  async reject(input: RejectInput): Promise<{ status: ConversationItem["status"] }> {
    const draft = await this.requirePendingDraft(input.workspaceId, input.conversationItemId);
    const nowIso = this.clock.nowIso();

    await this.drafts.update(input.workspaceId, draft.id, {
      approvalStatus: "rejected",
      updatedAt: nowIso,
      generationContext: {
        ...draft.generationContext,
        rejectedBy: input.actorUserId,
        rejectReason: input.reason,
      },
    });

    await this.conversationItems.updateStatus(
      input.workspaceId,
      input.conversationItemId,
      "manual_review",
      nowIso,
    );

    await this.recordAction({
      workspaceId: input.workspaceId,
      conversationItemId: input.conversationItemId,
      draftReplyId: draft.id,
      action: "reject",
      actorUserId: input.actorUserId,
      reason: input.reason,
      createdAt: nowIso,
    });

    await this.auditEvents.create({
      id: this.idGenerator.nextId("audit"),
      workspaceId: input.workspaceId,
      conversationItemId: input.conversationItemId,
      eventName: "draft_rejected",
      actorType: "user",
      actorId: input.actorUserId,
      metadata: {
        draftId: draft.id,
        reason: input.reason,
      },
      createdAt: nowIso,
    });

    return { status: "manual_review" };
  }

  private async requireConversationItem(
    workspaceId: string,
    conversationItemId: string,
  ): Promise<ConversationItem> {
    const item = await this.conversationItems.getById(workspaceId, conversationItemId);

    if (!item) {
      throw new Error(`Conversation item not found: ${conversationItemId}`);
    }

    return item;
  }

  private async requirePendingDraft(workspaceId: string, conversationItemId: string) {
    const draft = await this.drafts.getLatestPendingByConversationItemId(
      workspaceId,
      conversationItemId,
    );

    if (!draft) {
      throw new Error(
        `Pending draft not found for conversation item: ${conversationItemId}`,
      );
    }

    return draft;
  }

  private async recordAction(
    input: Omit<ApprovalAction, "id"> & { workspaceId: string },
  ) {
    await this.actions.create({
      id: this.idGenerator.nextId("approval"),
      conversationItemId: input.conversationItemId,
      draftReplyId: input.draftReplyId,
      action: input.action,
      actorUserId: input.actorUserId,
      reason: input.reason,
      editedText: input.editedText,
      createdAt: input.createdAt,
    });

    await this.auditEvents.create({
      id: this.idGenerator.nextId("audit"),
      workspaceId: input.workspaceId,
      conversationItemId: input.conversationItemId,
      eventName: "approval_action_recorded",
      actorType: "user",
      actorId: input.actorUserId,
      metadata: {
        action: input.action,
        draftReplyId: input.draftReplyId,
        editedTextHash: input.editedText ? textHash(input.editedText) : undefined,
        reason: input.reason,
      },
      createdAt: input.createdAt,
    });
  }
}

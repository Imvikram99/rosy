import {
  ApprovalAction,
  ApprovalQueueItem,
  AuditEvent,
  BrandVoiceSettings,
  ConversationItem,
  DraftReply,
  IntentClassification,
  IntentLabel,
  ReplyTemplate,
} from "./types";

export interface ConversationItemRepository {
  getById(workspaceId: string, id: string): Promise<ConversationItem | null>;
  updateClassification(
    workspaceId: string,
    id: string,
    update: {
      intentLabel: IntentLabel;
      intentConfidence: number;
      requiresApproval: boolean;
      status: ConversationItem["status"];
      updatedAt: string;
    },
  ): Promise<ConversationItem>;
  updateStatus(
    workspaceId: string,
    id: string,
    status: ConversationItem["status"],
    updatedAt: string,
  ): Promise<ConversationItem>;
}

export interface IntentClassificationRepository {
  create(classification: IntentClassification): Promise<IntentClassification>;
  getLatestByConversationItemId(
    workspaceId: string,
    conversationItemId: string,
  ): Promise<IntentClassification | null>;
}

export interface BrandVoiceRepository {
  getByWorkspaceId(workspaceId: string): Promise<BrandVoiceSettings | null>;
  upsert(settings: BrandVoiceSettings): Promise<BrandVoiceSettings>;
}

export interface ReplyTemplateRepository {
  getActiveTemplate(
    workspaceId: string,
    intentLabel: IntentLabel,
  ): Promise<ReplyTemplate | null>;
  listByWorkspaceId(workspaceId: string): Promise<ReplyTemplate[]>;
  upsert(template: ReplyTemplate): Promise<ReplyTemplate>;
}

export interface DraftReplyRepository {
  create(draft: DraftReply): Promise<DraftReply>;
  update(
    workspaceId: string,
    draftId: string,
    patch: Partial<DraftReply> & { updatedAt: string },
  ): Promise<DraftReply>;
  getLatestPendingByConversationItemId(
    workspaceId: string,
    conversationItemId: string,
  ): Promise<DraftReply | null>;
}

export interface ApprovalActionRepository {
  create(action: ApprovalAction): Promise<ApprovalAction>;
}

export interface ApprovalQueueRepository {
  list(
    workspaceId: string,
    options?: { limit?: number; cursor?: string },
  ): Promise<ApprovalQueueItem[]>;
}

export interface AuditEventRepository {
  create(event: AuditEvent): Promise<AuditEvent>;
}

export interface LlmClient {
  classifyIntent(input: {
    text: string;
    allowedLabels: IntentLabel[];
    promptVersion: string;
  }): Promise<
    | {
        label: IntentLabel;
        confidence: number;
        reason: string;
        modelName: string;
      }
    | null
  >;

  generateReplyDraft(input: {
    prompt: string;
    promptVersion: string;
    maxCharacters: number;
  }): Promise<
    | {
        text: string;
        modelName: string;
      }
    | null
  >;
}

export interface OutboundMessageGateway {
  send(input: {
    workspaceId: string;
    channel: ConversationItem["channel"];
    externalThreadId: string;
    externalMessageId?: string;
    text: string;
  }): Promise<{
    providerMessageId: string;
    deliveredAt: string;
  }>;
}

export interface IdGenerator {
  nextId(prefix: string): string;
}

export interface Clock {
  nowIso(): string;
}

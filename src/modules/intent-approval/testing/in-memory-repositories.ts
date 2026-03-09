import {
  ApprovalActionRepository,
  ApprovalQueueRepository,
  AuditEventRepository,
  BrandVoiceRepository,
  Clock,
  ConversationItemRepository,
  DraftReplyRepository,
  IdGenerator,
  IntentClassificationRepository,
  LlmClient,
  OutboundMessageGateway,
  ReplyTemplateRepository,
} from "../domain/repositories";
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
} from "../domain/types";

interface InMemoryStore {
  conversationItems: Map<string, ConversationItem>;
  classifications: IntentClassification[];
  drafts: DraftReply[];
  brandVoiceByWorkspace: Map<string, BrandVoiceSettings>;
  templates: ReplyTemplate[];
  approvalActions: ApprovalAction[];
  auditEvents: AuditEvent[];
  sentMessages: Array<{
    workspaceId: string;
    threadId: string;
    text: string;
    providerMessageId: string;
    deliveredAt: string;
  }>;
}

function key(workspaceId: string, id: string): string {
  return `${workspaceId}:${id}`;
}

export function createInMemoryStore(seed?: {
  conversationItems?: ConversationItem[];
  classifications?: IntentClassification[];
  drafts?: DraftReply[];
  brandVoice?: BrandVoiceSettings[];
  templates?: ReplyTemplate[];
  approvalActions?: ApprovalAction[];
  auditEvents?: AuditEvent[];
}): InMemoryStore {
  return {
    conversationItems: new Map(
      (seed?.conversationItems ?? []).map((item) => [
        key(item.workspaceId, item.id),
        item,
      ]),
    ),
    classifications: [...(seed?.classifications ?? [])],
    drafts: [...(seed?.drafts ?? [])],
    brandVoiceByWorkspace: new Map(
      (seed?.brandVoice ?? []).map((voice) => [voice.workspaceId, voice]),
    ),
    templates: [...(seed?.templates ?? [])],
    approvalActions: [...(seed?.approvalActions ?? [])],
    auditEvents: [...(seed?.auditEvents ?? [])],
    sentMessages: [],
  };
}

export class InMemoryConversationItemRepository
  implements ConversationItemRepository
{
  constructor(private readonly store: InMemoryStore) {}

  async getById(workspaceId: string, id: string): Promise<ConversationItem | null> {
    return this.store.conversationItems.get(key(workspaceId, id)) ?? null;
  }

  async updateClassification(
    workspaceId: string,
    id: string,
    update: {
      intentLabel: IntentLabel;
      intentConfidence: number;
      requiresApproval: boolean;
      status: ConversationItem["status"];
      updatedAt: string;
    },
  ): Promise<ConversationItem> {
    const recordKey = key(workspaceId, id);
    const existing = this.store.conversationItems.get(recordKey);
    if (!existing) {
      throw new Error(`Conversation item not found: ${recordKey}`);
    }

    const next: ConversationItem = {
      ...existing,
      intentLabel: update.intentLabel,
      intentConfidence: update.intentConfidence,
      requiresApproval: update.requiresApproval,
      status: update.status,
      updatedAt: update.updatedAt,
    };

    this.store.conversationItems.set(recordKey, next);
    return next;
  }

  async updateStatus(
    workspaceId: string,
    id: string,
    status: ConversationItem["status"],
    updatedAt: string,
  ): Promise<ConversationItem> {
    const recordKey = key(workspaceId, id);
    const existing = this.store.conversationItems.get(recordKey);
    if (!existing) {
      throw new Error(`Conversation item not found: ${recordKey}`);
    }

    const next = { ...existing, status, updatedAt };
    this.store.conversationItems.set(recordKey, next);
    return next;
  }
}

export class InMemoryIntentClassificationRepository
  implements IntentClassificationRepository
{
  constructor(private readonly store: InMemoryStore) {}

  async create(classification: IntentClassification): Promise<IntentClassification> {
    this.store.classifications.push(classification);
    return classification;
  }

  async getLatestByConversationItemId(
    workspaceId: string,
    conversationItemId: string,
  ): Promise<IntentClassification | null> {
    const itemKey = key(workspaceId, conversationItemId);
    const found = this.store.classifications
      .filter((item) => {
        const candidateKey = `${workspaceId}:${item.conversationItemId}`;
        return candidateKey === itemKey;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

    return found ?? null;
  }
}

export class InMemoryBrandVoiceRepository implements BrandVoiceRepository {
  constructor(private readonly store: InMemoryStore) {}

  async getByWorkspaceId(workspaceId: string): Promise<BrandVoiceSettings | null> {
    return this.store.brandVoiceByWorkspace.get(workspaceId) ?? null;
  }

  async upsert(settings: BrandVoiceSettings): Promise<BrandVoiceSettings> {
    this.store.brandVoiceByWorkspace.set(settings.workspaceId, settings);
    return settings;
  }
}

export class InMemoryReplyTemplateRepository implements ReplyTemplateRepository {
  constructor(private readonly store: InMemoryStore) {}

  async getActiveTemplate(
    workspaceId: string,
    intentLabel: IntentLabel,
  ): Promise<ReplyTemplate | null> {
    return (
      this.store.templates.find(
        (template) =>
          template.workspaceId === workspaceId &&
          template.intentLabel === intentLabel &&
          template.active,
      ) ?? null
    );
  }

  async listByWorkspaceId(workspaceId: string): Promise<ReplyTemplate[]> {
    return this.store.templates
      .filter((template) => template.workspaceId === workspaceId)
      .sort((left, right) => left.name.localeCompare(right.name));
  }

  async upsert(template: ReplyTemplate): Promise<ReplyTemplate> {
    const index = this.store.templates.findIndex((entry) => entry.id === template.id);
    if (index >= 0) {
      this.store.templates[index] = template;
    } else {
      this.store.templates.push(template);
    }

    return template;
  }
}

export class InMemoryDraftReplyRepository implements DraftReplyRepository {
  constructor(private readonly store: InMemoryStore) {}

  async create(draft: DraftReply): Promise<DraftReply> {
    this.store.drafts.push(draft);
    return draft;
  }

  async update(
    _workspaceId: string,
    draftId: string,
    patch: Partial<DraftReply> & { updatedAt: string },
  ): Promise<DraftReply> {
    const index = this.store.drafts.findIndex((draft) => draft.id === draftId);

    if (index < 0) {
      throw new Error(`Draft not found: ${draftId}`);
    }

    const current = this.store.drafts[index];
    const next: DraftReply = {
      ...current,
      ...patch,
      generationContext: {
        ...current.generationContext,
        ...(patch.generationContext ?? {}),
      },
      updatedAt: patch.updatedAt,
    };

    this.store.drafts[index] = next;
    return next;
  }

  async getLatestPendingByConversationItemId(
    _workspaceId: string,
    conversationItemId: string,
  ): Promise<DraftReply | null> {
    const pending = this.store.drafts
      .filter(
        (draft) =>
          draft.conversationItemId === conversationItemId &&
          draft.approvalStatus === "pending",
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

    return pending ?? null;
  }
}

export class InMemoryApprovalActionRepository implements ApprovalActionRepository {
  constructor(private readonly store: InMemoryStore) {}

  async create(action: ApprovalAction): Promise<ApprovalAction> {
    this.store.approvalActions.push(action);
    return action;
  }
}

export class InMemoryAuditEventRepository implements AuditEventRepository {
  constructor(private readonly store: InMemoryStore) {}

  async create(event: AuditEvent): Promise<AuditEvent> {
    this.store.auditEvents.push(event);
    return event;
  }
}

export class InMemoryApprovalQueueRepository implements ApprovalQueueRepository {
  constructor(private readonly store: InMemoryStore) {}

  async list(
    workspaceId: string,
    options?: { limit?: number; cursor?: string },
  ): Promise<ApprovalQueueItem[]> {
    const limit = options?.limit ?? 50;

    const conversationItems = [...this.store.conversationItems.values()]
      .filter(
        (item) =>
          item.workspaceId === workspaceId && item.status === "awaiting_approval",
      )
      .slice(0, limit);

    const queueItems: ApprovalQueueItem[] = [];

    for (const item of conversationItems) {
      const classification = this.store.classifications
        .filter((entry) => entry.conversationItemId === item.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

      const draftReply = this.store.drafts
        .filter(
          (draft) =>
            draft.conversationItemId === item.id && draft.approvalStatus === "pending",
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

      if (classification && draftReply) {
        queueItems.push({
          conversationItem: item,
          classification,
          draftReply,
        });
      }
    }

    return queueItems;
  }
}

export class SequenceIdGenerator implements IdGenerator {
  private sequence = 0;

  nextId(prefix: string): string {
    this.sequence += 1;
    return `${prefix}_${String(this.sequence).padStart(6, "0")}`;
  }
}

export class FixedClock implements Clock {
  constructor(private timestamp = "2026-03-09T00:00:00.000Z") {}

  nowIso(): string {
    return this.timestamp;
  }

  set(timestamp: string) {
    this.timestamp = timestamp;
  }
}

export class StubLlmClient implements LlmClient {
  constructor(
    private readonly behavior: {
      classifyIntent?: (input: {
        text: string;
        allowedLabels: IntentLabel[];
        promptVersion: string;
      }) => Promise<
        | {
            label: IntentLabel;
            confidence: number;
            reason: string;
            modelName: string;
          }
        | null
      >;
      generateReplyDraft?: (input: {
        prompt: string;
        promptVersion: string;
        maxCharacters: number;
      }) => Promise<{ text: string; modelName: string } | null>;
    } = {},
  ) {}

  classifyIntent(input: {
    text: string;
    allowedLabels: IntentLabel[];
    promptVersion: string;
  }): ReturnType<LlmClient["classifyIntent"]> {
    if (this.behavior.classifyIntent) {
      return this.behavior.classifyIntent(input);
    }

    return Promise.resolve({
      label: "uncertain",
      confidence: 0.3,
      reason: "Default stub output.",
      modelName: "stub-llm",
    });
  }

  generateReplyDraft(input: {
    prompt: string;
    promptVersion: string;
    maxCharacters: number;
  }): ReturnType<LlmClient["generateReplyDraft"]> {
    if (this.behavior.generateReplyDraft) {
      return this.behavior.generateReplyDraft(input);
    }

    const response = "Thanks for reaching out. Can you share a bit more so we can help?";
    return Promise.resolve({
      text: response.slice(0, input.maxCharacters),
      modelName: "stub-llm",
    });
  }
}

export class StubOutboundMessageGateway implements OutboundMessageGateway {
  constructor(private readonly store: InMemoryStore, private readonly clock: Clock) {}

  async send(input: {
    workspaceId: string;
    channel: ConversationItem["channel"];
    externalThreadId: string;
    externalMessageId?: string;
    text: string;
  }): Promise<{
    providerMessageId: string;
    deliveredAt: string;
  }> {
    const providerMessageId = `provider_${Math.random().toString(36).slice(2, 10)}`;
    const deliveredAt = this.clock.nowIso();

    this.store.sentMessages.push({
      workspaceId: input.workspaceId,
      threadId: input.externalThreadId,
      text: input.text,
      providerMessageId,
      deliveredAt,
    });

    return {
      providerMessageId,
      deliveredAt,
    };
  }
}

export function readStore(store: InMemoryStore): InMemoryStore {
  return store;
}

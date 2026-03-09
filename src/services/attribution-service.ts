import type {
  AttributionRepository,
  AuditEventRepository,
  ConversationItemRepository,
  CrmSyncRepository,
} from '../domain/repositories';

export interface AttributionListItem {
  attributionRecordId: string;
  conversationItemId: string;
  sourceEventType: string;
  sourceTextSnapshot: string;
  intentLabel: string;
  crmContactId: string;
  crmNoteId?: string;
  attributionStatus: string;
  createdAt: string;
}

export interface AttributionDetail {
  attributionRecordId: string;
  conversationItemId: string;
  sourceEventType: string;
  sourceTextSnapshot: string;
  sourceAccountId: string;
  intentLabel: string;
  crmContactId: string;
  crmNoteId?: string;
  attributionStatus: string;
  syncRecords: Array<{
    operation: string;
    status: string;
    targetObjectType: string;
    targetObjectId: string;
    attemptedAt: string;
    errorMessage?: string;
  }>;
  auditTrail: Array<{
    eventName: string;
    actorType: string;
    actorId: string;
    createdAt: string;
    metadataJson: Record<string, unknown>;
  }>;
}

export class AttributionService {
  private readonly attributionRecords: AttributionRepository;
  private readonly conversations: ConversationItemRepository;
  private readonly crmSyncRecords: CrmSyncRepository;
  private readonly auditEvents: AuditEventRepository;

  constructor(dependencies: {
    attributionRecords: AttributionRepository;
    conversations: ConversationItemRepository;
    crmSyncRecords: CrmSyncRepository;
    auditEvents: AuditEventRepository;
  }) {
    this.attributionRecords = dependencies.attributionRecords;
    this.conversations = dependencies.conversations;
    this.crmSyncRecords = dependencies.crmSyncRecords;
    this.auditEvents = dependencies.auditEvents;
  }

  async listItems(workspaceId: string): Promise<AttributionListItem[]> {
    const [records, conversations] = await Promise.all([
      this.attributionRecords.listByWorkspaceId(workspaceId),
      this.conversations.listByWorkspaceId(workspaceId),
    ]);

    const conversationById = new Map(conversations.map((item) => [item.id, item]));

    const items: AttributionListItem[] = [];

    for (const record of records) {
      const conversation = conversationById.get(record.conversationItemId);
      if (!conversation) {
        continue;
      }

      items.push({
        attributionRecordId: record.id,
        conversationItemId: conversation.id,
        sourceEventType: conversation.sourceEventType,
        sourceTextSnapshot: conversation.sourceTextSnapshot,
        intentLabel: conversation.intentLabel,
        crmContactId: record.crmContactId,
        crmNoteId: record.crmNoteId,
        attributionStatus: record.attributionStatus,
        createdAt: record.createdAt.toISOString(),
      });
    }

    return items;
  }

  async getItemById(workspaceId: string, attributionRecordId: string): Promise<AttributionDetail | null> {
    const record = await this.attributionRecords.getById(workspaceId, attributionRecordId);
    if (!record) {
      return null;
    }

    const [conversation, syncRecords, auditTrail] = await Promise.all([
      this.conversations.getById(workspaceId, record.conversationItemId),
      this.crmSyncRecords.listByConversationItemId(workspaceId, record.conversationItemId),
      this.auditEvents.listByConversationItemId(workspaceId, record.conversationItemId),
    ]);

    if (!conversation) {
      return null;
    }

    return {
      attributionRecordId: record.id,
      conversationItemId: conversation.id,
      sourceEventType: conversation.sourceEventType,
      sourceTextSnapshot: conversation.sourceTextSnapshot,
      sourceAccountId: conversation.sourceAccountId,
      intentLabel: conversation.intentLabel,
      crmContactId: record.crmContactId,
      crmNoteId: record.crmNoteId,
      attributionStatus: record.attributionStatus,
      syncRecords: syncRecords.map((syncRecord) => ({
        operation: syncRecord.operation,
        status: syncRecord.status,
        targetObjectType: syncRecord.targetObjectType,
        targetObjectId: syncRecord.targetObjectId,
        attemptedAt: syncRecord.attemptedAt.toISOString(),
        errorMessage: syncRecord.errorMessage,
      })),
      auditTrail: auditTrail.map((event) => ({
        eventName: event.eventName,
        actorType: event.actorType,
        actorId: event.actorId,
        createdAt: event.createdAt.toISOString(),
        metadataJson: event.metadataJson,
      })),
    };
  }
}

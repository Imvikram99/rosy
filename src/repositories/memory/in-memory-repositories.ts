import type {
  AttributionRepository,
  AuditEventRepository,
  ContactMappingRepository,
  ConversationItemRepository,
  CrmSyncRepository,
  IntegrationConnectionRepository,
  QualificationRecordRepository,
} from '../../domain/repositories';
import type {
  AttributionRecord,
  AuditEvent,
  ContactMapping,
  ConversationItem,
  CrmSyncRecord,
  IntegrationConnection,
  QualificationRecord,
} from '../../domain/types';
import {
  fixtureConversationItems,
  fixtureHubSpotConnection,
  fixtureQualificationRecords,
} from '../../fixtures/conversation-items';

function workspaceKey(workspaceId: string, entityId: string): string {
  return `${workspaceId}:${entityId}`;
}

export class InMemoryIntegrationConnectionRepository implements IntegrationConnectionRepository {
  private readonly byWorkspaceAndProvider = new Map<string, IntegrationConnection>();

  async getActiveHubSpotConnection(workspaceId: string): Promise<IntegrationConnection | null> {
    const key = workspaceKey(workspaceId, 'hubspot');
    const connection = this.byWorkspaceAndProvider.get(key);

    if (!connection || connection.status !== 'active') {
      return null;
    }

    return connection;
  }

  async upsertHubSpotConnection(connection: IntegrationConnection): Promise<IntegrationConnection> {
    const key = workspaceKey(connection.workspaceId, 'hubspot');
    this.byWorkspaceAndProvider.set(key, connection);
    return connection;
  }
}

export class InMemoryConversationItemRepository implements ConversationItemRepository {
  private readonly byWorkspaceAndId = new Map<string, ConversationItem>();

  async getById(workspaceId: string, conversationItemId: string): Promise<ConversationItem | null> {
    return this.byWorkspaceAndId.get(workspaceKey(workspaceId, conversationItemId)) ?? null;
  }

  async upsert(item: ConversationItem): Promise<void> {
    this.byWorkspaceAndId.set(workspaceKey(item.workspaceId, item.id), item);
  }

  async listByWorkspaceId(workspaceId: string): Promise<ConversationItem[]> {
    return [...this.byWorkspaceAndId.values()].filter((item) => item.workspaceId === workspaceId);
  }
}

export class InMemoryQualificationRecordRepository implements QualificationRecordRepository {
  private readonly byConversationKey = new Map<string, QualificationRecord[]>();

  async getLatestByConversationItemId(
    workspaceId: string,
    conversationItemId: string,
  ): Promise<QualificationRecord | null> {
    const records = this.byConversationKey.get(workspaceKey(workspaceId, conversationItemId)) ?? [];
    if (!records.length) {
      return null;
    }

    return records.reduce((latest, current) =>
      latest.createdAt.getTime() >= current.createdAt.getTime() ? latest : current,
    );
  }

  async upsert(record: QualificationRecord): Promise<void> {
    const key = workspaceKey(record.workspaceId, record.conversationItemId);
    const existing = this.byConversationKey.get(key) ?? [];
    const withoutCurrent = existing.filter((value) => value.id !== record.id);
    this.byConversationKey.set(key, [...withoutCurrent, record]);
  }
}

export class InMemoryContactMappingRepository implements ContactMappingRepository {
  private readonly byExternalUser = new Map<string, ContactMapping>();

  async findByExternalUserId(workspaceId: string, externalUserId: string): Promise<ContactMapping | null> {
    return this.byExternalUser.get(workspaceKey(workspaceId, externalUserId)) ?? null;
  }

  async upsert(mapping: ContactMapping): Promise<void> {
    this.byExternalUser.set(workspaceKey(mapping.workspaceId, mapping.externalUserId), mapping);
  }
}

export class InMemoryCrmSyncRepository implements CrmSyncRepository {
  private readonly records: CrmSyncRecord[] = [];

  async findSuccessfulByFingerprint(
    workspaceId: string,
    requestFingerprint: string,
  ): Promise<CrmSyncRecord | null> {
    const record = this.records.find(
      (value) =>
        value.workspaceId === workspaceId &&
        value.requestFingerprint === requestFingerprint &&
        value.status === 'success',
    );

    return record ?? null;
  }

  async listByConversationItemId(workspaceId: string, conversationItemId: string): Promise<CrmSyncRecord[]> {
    return this.records.filter(
      (record) =>
        record.workspaceId === workspaceId && record.conversationItemId === conversationItemId,
    );
  }

  async create(record: CrmSyncRecord): Promise<void> {
    this.records.push(record);
  }
}

export class InMemoryAttributionRepository implements AttributionRepository {
  private readonly byConversation = new Map<string, AttributionRecord>();
  private readonly byId = new Map<string, AttributionRecord>();

  async findByConversationItemId(
    workspaceId: string,
    conversationItemId: string,
  ): Promise<AttributionRecord | null> {
    return this.byConversation.get(workspaceKey(workspaceId, conversationItemId)) ?? null;
  }

  async getById(workspaceId: string, attributionRecordId: string): Promise<AttributionRecord | null> {
    const record = this.byId.get(attributionRecordId);
    if (!record || record.workspaceId !== workspaceId) {
      return null;
    }

    return record;
  }

  async listByWorkspaceId(workspaceId: string): Promise<AttributionRecord[]> {
    return [...this.byConversation.values()]
      .filter((record) => record.workspaceId === workspaceId)
      .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());
  }

  async upsert(record: AttributionRecord): Promise<void> {
    this.byConversation.set(workspaceKey(record.workspaceId, record.conversationItemId), record);
    this.byId.set(record.id, record);
  }
}

export class InMemoryAuditEventRepository implements AuditEventRepository {
  private readonly events: AuditEvent[] = [];

  async create(event: AuditEvent): Promise<void> {
    this.events.push(event);
  }

  async listByConversationItemId(workspaceId: string, conversationItemId: string): Promise<AuditEvent[]> {
    return this.events
      .filter(
        (event) =>
          event.workspaceId === workspaceId && event.conversationItemId === conversationItemId,
      )
      .sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime());
  }
}

export interface FixtureBackedRepositories {
  integrations: InMemoryIntegrationConnectionRepository;
  conversations: InMemoryConversationItemRepository;
  qualifications: InMemoryQualificationRecordRepository;
  contactMappings: InMemoryContactMappingRepository;
  crmSyncRecords: InMemoryCrmSyncRepository;
  attributionRecords: InMemoryAttributionRepository;
  auditEvents: InMemoryAuditEventRepository;
}

export async function createFixtureBackedRepositories(): Promise<FixtureBackedRepositories> {
  const integrations = new InMemoryIntegrationConnectionRepository();
  const conversations = new InMemoryConversationItemRepository();
  const qualifications = new InMemoryQualificationRecordRepository();
  const contactMappings = new InMemoryContactMappingRepository();
  const crmSyncRecords = new InMemoryCrmSyncRepository();
  const attributionRecords = new InMemoryAttributionRepository();
  const auditEvents = new InMemoryAuditEventRepository();

  await integrations.upsertHubSpotConnection(fixtureHubSpotConnection);

  for (const conversationItem of fixtureConversationItems) {
    await conversations.upsert(conversationItem);
  }

  for (const qualificationRecord of fixtureQualificationRecords) {
    await qualifications.upsert(qualificationRecord);
  }

  return {
    integrations,
    conversations,
    qualifications,
    contactMappings,
    crmSyncRecords,
    attributionRecords,
    auditEvents,
  };
}

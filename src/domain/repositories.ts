import type {
  AttributionRecord,
  AuditEvent,
  ContactMapping,
  ConversationItem,
  CrmSyncRecord,
  IntegrationConnection,
  QualificationRecord,
} from './types';

export interface IntegrationConnectionRepository {
  getActiveHubSpotConnection(workspaceId: string): Promise<IntegrationConnection | null>;
  upsertHubSpotConnection(connection: IntegrationConnection): Promise<IntegrationConnection>;
}

export interface ConversationItemRepository {
  getById(workspaceId: string, conversationItemId: string): Promise<ConversationItem | null>;
  listByWorkspaceId(workspaceId: string): Promise<ConversationItem[]>;
  upsert(item: ConversationItem): Promise<void>;
}

export interface QualificationRecordRepository {
  getLatestByConversationItemId(
    workspaceId: string,
    conversationItemId: string,
  ): Promise<QualificationRecord | null>;
  upsert(record: QualificationRecord): Promise<void>;
}

export interface ContactMappingRepository {
  findByExternalUserId(workspaceId: string, externalUserId: string): Promise<ContactMapping | null>;
  upsert(mapping: ContactMapping): Promise<void>;
}

export interface CrmSyncRepository {
  findSuccessfulByFingerprint(workspaceId: string, requestFingerprint: string): Promise<CrmSyncRecord | null>;
  listByConversationItemId(workspaceId: string, conversationItemId: string): Promise<CrmSyncRecord[]>;
  create(record: CrmSyncRecord): Promise<void>;
}

export interface AttributionRepository {
  findByConversationItemId(
    workspaceId: string,
    conversationItemId: string,
  ): Promise<AttributionRecord | null>;
  getById(workspaceId: string, attributionRecordId: string): Promise<AttributionRecord | null>;
  listByWorkspaceId(workspaceId: string): Promise<AttributionRecord[]>;
  upsert(record: AttributionRecord): Promise<void>;
}

export interface AuditEventRepository {
  create(event: AuditEvent): Promise<void>;
  listByConversationItemId(workspaceId: string, conversationItemId: string): Promise<AuditEvent[]>;
}

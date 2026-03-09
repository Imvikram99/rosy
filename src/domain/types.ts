export type IntegrationProvider = 'meta' | 'hubspot';

export type ConversationStatus =
  | 'new'
  | 'classified'
  | 'awaiting_approval'
  | 'manual_review'
  | 'ready_to_send'
  | 'sent'
  | 'qualified'
  | 'crm_synced'
  | 'failed'
  | 'closed';

export type CrmSyncOperation = 'create' | 'update' | 'note_create' | 'associate';

export type CrmSyncStatus = 'success' | 'failed' | 'skipped';

export interface IntegrationConnection {
  id: string;
  workspaceId: string;
  provider: IntegrationProvider;
  externalAccountId: string;
  status: 'active' | 'disconnected' | 'expired';
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  scopes: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ConversationItem {
  id: string;
  workspaceId: string;
  inboundEventId: string;
  status: ConversationStatus;
  sourcePlatform: 'instagram';
  sourceAccountId: string;
  sourceEventType: 'comment' | 'dm' | 'comment_reply';
  sourceTextSnapshot: string;
  externalUserId?: string;
  intentLabel: string;
  occurredAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface QualificationRecord {
  id: string;
  workspaceId: string;
  conversationItemId: string;
  contactName?: string;
  email?: string;
  phone?: string;
  qualificationJson: Record<string, unknown>;
  createdAt: Date;
}

export interface ContactMapping {
  id: string;
  workspaceId: string;
  externalUserId: string;
  crmContactId: string;
  provider: 'hubspot';
  createdAt: Date;
  updatedAt: Date;
}

export interface CrmSyncRecord {
  id: string;
  workspaceId: string;
  conversationItemId: string;
  provider: 'hubspot';
  targetObjectType: 'contact' | 'note' | 'association';
  targetObjectId: string;
  operation: CrmSyncOperation;
  status: CrmSyncStatus;
  requestFingerprint: string;
  errorCode?: string;
  errorMessage?: string;
  attemptedAt: Date;
}

export interface AttributionRecord {
  id: string;
  workspaceId: string;
  conversationItemId: string;
  sourcePlatform: 'instagram';
  sourceAccountId: string;
  sourceEventType: 'comment' | 'dm' | 'comment_reply';
  crmContactId: string;
  crmNoteId?: string;
  attributionStatus: 'synced' | 'partial' | 'failed';
  createdAt: Date;
  updatedAt: Date;
}

export interface AuditEvent {
  id: string;
  workspaceId: string;
  conversationItemId: string;
  eventName: string;
  actorType: 'system' | 'user' | 'worker';
  actorId: string;
  requestId?: string;
  correlationId?: string;
  metadataJson: Record<string, unknown>;
  createdAt: Date;
}

export interface HubSpotContact {
  id: string;
  properties: Record<string, string | undefined>;
}

export interface HubSpotNote {
  id: string;
  properties: Record<string, string | undefined>;
}

export interface HubSpotTokens {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  tokenType: string;
  scope?: string;
}

export interface ContactUpsertPayload {
  email?: string;
  phone?: string;
  firstname?: string;
  lastname?: string;
  lifecyclestage?: string;
  lead_source?: string;
  ig_external_user_id?: string;
}

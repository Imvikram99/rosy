import {
  type AttributionRepository,
  type AuditEventRepository,
  type ContactMappingRepository,
  type ConversationItemRepository,
  type CrmSyncRepository,
  type IntegrationConnectionRepository,
  type QualificationRecordRepository,
} from '../domain/repositories';
import type {
  AttributionRecord,
  AuditEvent,
  ContactUpsertPayload,
  CrmSyncOperation,
  CrmSyncRecord,
  CrmSyncStatus,
  IntegrationConnection,
} from '../domain/types';
import { computeFingerprint, generateId } from '../domain/utils';
import { logInfo } from '@/lib/logger';
import { getObservabilityContext } from '@/observability/context';
import {
  resolveContactDeterministically,
  type ContactResolutionResult,
} from './contact-resolution';
import type { HubSpotClientAdapter } from '../integrations/hubspot/client';

export interface HubSpotSyncRequest {
  workspaceId: string;
  conversationItemId: string;
}

export interface HubSpotSyncResult {
  workspaceId: string;
  conversationItemId: string;
  contactId: string;
  noteId?: string;
  contactOperation: 'create' | 'update' | 'skipped';
  deduplicatedContactSync: boolean;
  deduplicatedNoteSync: boolean;
  attributionRecordId: string;
}

export interface HubSpotSyncServiceDependencies {
  integrations: IntegrationConnectionRepository;
  conversations: ConversationItemRepository;
  qualifications: QualificationRecordRepository;
  contactMappings: ContactMappingRepository;
  crmSyncRecords: CrmSyncRepository;
  attributionRecords: AttributionRepository;
  auditEvents: AuditEventRepository;
  clientFactory: (connection: IntegrationConnection) => HubSpotClientAdapter;
  now?: () => Date;
  idGenerator?: () => string;
}

export class HubSpotSyncService {
  private readonly integrations: IntegrationConnectionRepository;
  private readonly conversations: ConversationItemRepository;
  private readonly qualifications: QualificationRecordRepository;
  private readonly contactMappings: ContactMappingRepository;
  private readonly crmSyncRecords: CrmSyncRepository;
  private readonly attributionRecords: AttributionRepository;
  private readonly auditEvents: AuditEventRepository;
  private readonly clientFactory: (connection: IntegrationConnection) => HubSpotClientAdapter;
  private readonly now: () => Date;
  private readonly idGenerator: () => string;

  constructor(dependencies: HubSpotSyncServiceDependencies) {
    this.integrations = dependencies.integrations;
    this.conversations = dependencies.conversations;
    this.qualifications = dependencies.qualifications;
    this.contactMappings = dependencies.contactMappings;
    this.crmSyncRecords = dependencies.crmSyncRecords;
    this.attributionRecords = dependencies.attributionRecords;
    this.auditEvents = dependencies.auditEvents;
    this.clientFactory = dependencies.clientFactory;
    this.now = dependencies.now ?? (() => new Date());
    this.idGenerator = dependencies.idGenerator ?? generateId;
  }

  async syncQualifiedConversation(request: HubSpotSyncRequest): Promise<HubSpotSyncResult> {
    const timestamp = this.now();
    const context = getObservabilityContext();

    logInfo('hubspot.sync.started', {
      workspaceId: request.workspaceId,
      conversationItemId: request.conversationItemId,
      requestId: context?.requestId,
      correlationId: context?.correlationId,
    });

    const [connection, conversation, qualification] = await Promise.all([
      this.integrations.getActiveHubSpotConnection(request.workspaceId),
      this.conversations.getById(request.workspaceId, request.conversationItemId),
      this.qualifications.getLatestByConversationItemId(request.workspaceId, request.conversationItemId),
    ]);

    if (!connection) {
      throw new Error(`No active HubSpot connection for workspace ${request.workspaceId}`);
    }

    if (!conversation) {
      throw new Error(`Conversation item ${request.conversationItemId} not found`);
    }

    if (!qualification) {
      throw new Error(
        `Qualification record missing for conversation item ${request.conversationItemId}`,
      );
    }

    if (!['qualified', 'crm_synced'].includes(conversation.status)) {
      throw new Error(`Conversation item ${request.conversationItemId} is not eligible for CRM sync`);
    }

    const hubSpotClient = this.clientFactory(connection);
    const contactPayload = buildContactPayload({
      contactName: qualification.contactName,
      email: qualification.email,
      phone: qualification.phone,
      externalUserId: conversation.externalUserId,
    });

    const contactFingerprint = computeFingerprint({
      kind: 'hubspot_contact_upsert',
      workspaceId: request.workspaceId,
      conversationItemId: request.conversationItemId,
      payload: contactPayload,
    });

    let deduplicatedContactSync = false;
    let contactOperation: 'create' | 'update' | 'skipped' = 'skipped';
    let contactId = '';

    const existingContactSync = await this.crmSyncRecords.findSuccessfulByFingerprint(
      request.workspaceId,
      contactFingerprint,
    );

    if (existingContactSync) {
      deduplicatedContactSync = true;
      contactId = existingContactSync.targetObjectId;
      await this.createAuditEvent(request.workspaceId, request.conversationItemId, 'hubspot_sync_deduplicated', {
        stage: 'contact_upsert',
        requestFingerprint: contactFingerprint,
        contactId,
      });
    } else {
      let attemptedOperation: 'create' | 'update' = 'create';

      try {
        const resolution = await resolveContactDeterministically(
          {
            workspaceId: request.workspaceId,
            externalUserId: conversation.externalUserId,
            email: qualification.email,
            phone: qualification.phone,
          },
          this.contactMappings,
          hubSpotClient,
        );

        attemptedOperation = resolution.shouldCreate ? 'create' : 'update';

        const upsertContact = await this.upsertContact(hubSpotClient, resolution, contactPayload);

        contactId = upsertContact.id;
        contactOperation = upsertContact.operation;

        await this.recordSyncAttempt({
          workspaceId: request.workspaceId,
          conversationItemId: request.conversationItemId,
          targetObjectType: 'contact',
          targetObjectId: contactId,
          operation: contactOperation === 'create' ? 'create' : 'update',
          status: 'success',
          requestFingerprint: contactFingerprint,
          attemptedAt: timestamp,
        });

        if (conversation.externalUserId) {
          await this.contactMappings.upsert({
            id: this.idGenerator(),
            workspaceId: request.workspaceId,
            externalUserId: conversation.externalUserId,
            crmContactId: contactId,
            provider: 'hubspot',
            createdAt: timestamp,
            updatedAt: timestamp,
          });
        }
      } catch (error) {
        await this.recordSyncAttempt({
          workspaceId: request.workspaceId,
          conversationItemId: request.conversationItemId,
          targetObjectType: 'contact',
          targetObjectId: '',
          operation: attemptedOperation,
          status: 'failed',
          requestFingerprint: contactFingerprint,
          errorCode: 'contact_upsert_failed',
          errorMessage: extractErrorMessage(error),
          attemptedAt: timestamp,
        });

        await this.createAuditEvent(request.workspaceId, request.conversationItemId, 'hubspot_sync_failed', {
          stage: 'contact_upsert',
          errorMessage: extractErrorMessage(error),
        });

        throw error;
      }
    }

    const noteFingerprint = computeFingerprint({
      kind: 'hubspot_note_create',
      workspaceId: request.workspaceId,
      conversationItemId: request.conversationItemId,
      contactId,
      sourceTextSnapshot: conversation.sourceTextSnapshot,
      intentLabel: conversation.intentLabel,
    });

    let noteId: string | undefined;
    let deduplicatedNoteSync = false;

    const existingNoteSync = await this.crmSyncRecords.findSuccessfulByFingerprint(
      request.workspaceId,
      noteFingerprint,
    );

    if (existingNoteSync) {
      deduplicatedNoteSync = true;
      noteId = existingNoteSync.targetObjectId;
      await this.createAuditEvent(request.workspaceId, request.conversationItemId, 'hubspot_sync_deduplicated', {
        stage: 'note_create',
        requestFingerprint: noteFingerprint,
        noteId,
      });
    } else {
      try {
        const noteBody = buildTraceabilityNote({
          conversationId: conversation.id,
          eventType: conversation.sourceEventType,
          sourceTextSnapshot: conversation.sourceTextSnapshot,
          intentLabel: conversation.intentLabel,
          qualification: qualification.qualificationJson,
        });

        const note = await hubSpotClient.createNote(contactId, noteBody, conversation.occurredAt);
        noteId = note.id;

        await this.recordSyncAttempt({
          workspaceId: request.workspaceId,
          conversationItemId: request.conversationItemId,
          targetObjectType: 'note',
          targetObjectId: noteId,
          operation: 'note_create',
          status: 'success',
          requestFingerprint: noteFingerprint,
          attemptedAt: timestamp,
        });
      } catch (error) {
        await this.recordSyncAttempt({
          workspaceId: request.workspaceId,
          conversationItemId: request.conversationItemId,
          targetObjectType: 'note',
          targetObjectId: '',
          operation: 'note_create',
          status: 'failed',
          requestFingerprint: noteFingerprint,
          errorCode: 'note_create_failed',
          errorMessage: extractErrorMessage(error),
          attemptedAt: timestamp,
        });

        await this.createAuditEvent(request.workspaceId, request.conversationItemId, 'hubspot_sync_failed', {
          stage: 'note_create',
          errorMessage: extractErrorMessage(error),
        });

        throw error;
      }
    }

    if (noteId) {
      const associationFingerprint = computeFingerprint({
        kind: 'hubspot_note_association',
        workspaceId: request.workspaceId,
        conversationItemId: request.conversationItemId,
        contactId,
        noteId,
      });

      const existingAssociationSync = await this.crmSyncRecords.findSuccessfulByFingerprint(
        request.workspaceId,
        associationFingerprint,
      );

      if (!existingAssociationSync) {
        try {
          await hubSpotClient.associateNoteWithContact(noteId, contactId);
          await this.recordSyncAttempt({
            workspaceId: request.workspaceId,
            conversationItemId: request.conversationItemId,
            targetObjectType: 'association',
            targetObjectId: `${noteId}:${contactId}`,
            operation: 'associate',
            status: 'success',
            requestFingerprint: associationFingerprint,
            attemptedAt: timestamp,
          });
        } catch (error) {
          await this.recordSyncAttempt({
            workspaceId: request.workspaceId,
            conversationItemId: request.conversationItemId,
            targetObjectType: 'association',
            targetObjectId: `${noteId}:${contactId}`,
            operation: 'associate',
            status: 'failed',
            requestFingerprint: associationFingerprint,
            errorCode: 'note_association_failed',
            errorMessage: extractErrorMessage(error),
            attemptedAt: timestamp,
          });

          await this.createAuditEvent(
            request.workspaceId,
            request.conversationItemId,
            'hubspot_sync_failed',
            {
              stage: 'note_association',
              errorMessage: extractErrorMessage(error),
            },
          );

          throw error;
        }
      }
    }

    const existingAttributionRecord = await this.attributionRecords.findByConversationItemId(
      request.workspaceId,
      request.conversationItemId,
    );

    const attributionRecord: AttributionRecord = {
      id: existingAttributionRecord?.id ?? this.idGenerator(),
      workspaceId: request.workspaceId,
      conversationItemId: request.conversationItemId,
      sourcePlatform: conversation.sourcePlatform,
      sourceAccountId: conversation.sourceAccountId,
      sourceEventType: conversation.sourceEventType,
      crmContactId: contactId,
      crmNoteId: noteId,
      attributionStatus: noteId ? 'synced' : 'partial',
      createdAt: existingAttributionRecord?.createdAt ?? timestamp,
      updatedAt: timestamp,
    };

    await this.attributionRecords.upsert(attributionRecord);

    await this.conversations.upsert({
      ...conversation,
      status: 'crm_synced',
      updatedAt: timestamp,
    });

    await this.createAuditEvent(request.workspaceId, request.conversationItemId, 'hubspot_sync_succeeded', {
      contactId,
      noteId,
      contactOperation,
      deduplicatedContactSync,
      deduplicatedNoteSync,
      attributionRecordId: attributionRecord.id,
    });

    logInfo('hubspot.sync.completed', {
      workspaceId: request.workspaceId,
      conversationItemId: request.conversationItemId,
      contactId,
      noteId,
      deduplicatedContactSync,
      deduplicatedNoteSync,
      attributionRecordId: attributionRecord.id,
    });

    return {
      workspaceId: request.workspaceId,
      conversationItemId: request.conversationItemId,
      contactId,
      noteId,
      contactOperation,
      deduplicatedContactSync,
      deduplicatedNoteSync,
      attributionRecordId: attributionRecord.id,
    };
  }

  private async upsertContact(
    client: HubSpotClientAdapter,
    resolution: ContactResolutionResult,
    payload: ContactUpsertPayload,
  ): Promise<{ id: string; operation: 'create' | 'update' }> {
    if (resolution.shouldCreate) {
      const created = await client.createContact(payload);
      return {
        id: created.id,
        operation: 'create',
      };
    }

    const updated = await client.updateContact(assertString(resolution.contactId), payload);
    return {
      id: updated.id,
      operation: 'update',
    };
  }

  private async recordSyncAttempt(input: {
    workspaceId: string;
    conversationItemId: string;
    targetObjectType: CrmSyncRecord['targetObjectType'];
    targetObjectId: string;
    operation: CrmSyncOperation;
    status: CrmSyncStatus;
    requestFingerprint: string;
    errorCode?: string;
    errorMessage?: string;
    attemptedAt: Date;
  }): Promise<void> {
    await this.crmSyncRecords.create({
      id: this.idGenerator(),
      workspaceId: input.workspaceId,
      conversationItemId: input.conversationItemId,
      provider: 'hubspot',
      targetObjectType: input.targetObjectType,
      targetObjectId: input.targetObjectId,
      operation: input.operation,
      status: input.status,
      requestFingerprint: input.requestFingerprint,
      errorCode: input.errorCode,
      errorMessage: input.errorMessage,
      attemptedAt: input.attemptedAt,
    });
  }

  private async createAuditEvent(
    workspaceId: string,
    conversationItemId: string,
    eventName: string,
    metadata: Record<string, unknown>,
  ): Promise<void> {
    const context = getObservabilityContext();

    const event: AuditEvent = {
      id: this.idGenerator(),
      workspaceId,
      conversationItemId,
      eventName,
      actorType: 'system',
      actorId: 'hubspot-sync-service',
      requestId: context?.requestId,
      correlationId: context?.correlationId,
      metadataJson: metadata,
      createdAt: this.now(),
    };

    await this.auditEvents.create(event);
  }
}

function buildContactPayload(input: {
  contactName?: string;
  email?: string;
  phone?: string;
  externalUserId?: string;
}): ContactUpsertPayload {
  const [firstname, lastname] = splitName(input.contactName);

  return {
    firstname,
    lastname,
    email: input.email?.trim().toLowerCase(),
    phone: input.phone,
    lifecyclestage: 'lead',
    lead_source: 'instagram',
    ig_external_user_id: input.externalUserId,
  };
}

function splitName(name?: string): [string | undefined, string | undefined] {
  if (!name?.trim()) {
    return [undefined, undefined];
  }

  const parts = name.trim().split(/\s+/);
  const first = parts.shift();

  if (!first) {
    return [undefined, undefined];
  }

  const last = parts.length ? parts.join(' ') : undefined;
  return [first, last];
}

function buildTraceabilityNote(input: {
  conversationId: string;
  eventType: string;
  sourceTextSnapshot: string;
  intentLabel: string;
  qualification: Record<string, unknown>;
}): string {
  return [
    'Instagram Lead Attribution',
    `Conversation Item ID: ${input.conversationId}`,
    `Event Type: ${input.eventType}`,
    `Intent Label: ${input.intentLabel}`,
    `Source Text: ${input.sourceTextSnapshot}`,
    `Qualification Payload: ${JSON.stringify(input.qualification)}`,
  ].join('\n');
}

function extractErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return 'Unknown error';
}

function assertString(value: string | undefined): string {
  if (!value) {
    throw new Error('Expected a value but received empty string');
  }

  return value;
}

import test from 'node:test';
import assert from 'node:assert/strict';

import { HubSpotSyncService } from '../src/crm-sync/hubspot-sync-service';
import { fixtureWorkspaceId } from '../src/fixtures/conversation-items';
import { InMemoryHubSpotClient } from '../src/integrations/hubspot/mock-client';
import { createFixtureBackedRepositories } from '../src/repositories/memory/in-memory-repositories';

test('sync retries are idempotent for contact upsert and note writes', async () => {
  const repositories = await createFixtureBackedRepositories();
  const hubSpotClient = new InMemoryHubSpotClient();

  const service = new HubSpotSyncService({
    integrations: repositories.integrations,
    conversations: repositories.conversations,
    qualifications: repositories.qualifications,
    contactMappings: repositories.contactMappings,
    crmSyncRecords: repositories.crmSyncRecords,
    attributionRecords: repositories.attributionRecords,
    auditEvents: repositories.auditEvents,
    clientFactory: () => hubSpotClient,
    now: () => new Date('2026-03-05T00:00:00.000Z'),
    idGenerator: (() => {
      let sequence = 0;
      return () => `id_${++sequence}`;
    })(),
  });

  const first = await service.syncQualifiedConversation({
    workspaceId: fixtureWorkspaceId,
    conversationItemId: 'conv_001',
  });

  const second = await service.syncQualifiedConversation({
    workspaceId: fixtureWorkspaceId,
    conversationItemId: 'conv_001',
  });

  assert.equal(first.deduplicatedContactSync, false);
  assert.equal(first.deduplicatedNoteSync, false);
  assert.equal(second.deduplicatedContactSync, true);
  assert.equal(second.deduplicatedNoteSync, true);
  assert.equal(first.contactId, second.contactId);
  assert.equal(first.noteId, second.noteId);

  const crmSyncRecords = await repositories.crmSyncRecords.listByConversationItemId(
    fixtureWorkspaceId,
    'conv_001',
  );
  assert.equal(crmSyncRecords.length, 3);

  const snapshot = hubSpotClient.snapshot();
  assert.equal(snapshot.contacts.length, 1);
  assert.equal(snapshot.notes.length, 1);
  assert.equal(snapshot.noteAssociations.length, 1);

  const attributionRecords = await repositories.attributionRecords.listByWorkspaceId(fixtureWorkspaceId);
  assert.equal(attributionRecords.length, 1);
  assert.equal(attributionRecords[0].crmContactId, first.contactId);
});

test('contact resolution remains deterministic through local mapping on new items', async () => {
  const repositories = await createFixtureBackedRepositories();
  const hubSpotClient = new InMemoryHubSpotClient();

  const service = new HubSpotSyncService({
    integrations: repositories.integrations,
    conversations: repositories.conversations,
    qualifications: repositories.qualifications,
    contactMappings: repositories.contactMappings,
    crmSyncRecords: repositories.crmSyncRecords,
    attributionRecords: repositories.attributionRecords,
    auditEvents: repositories.auditEvents,
    clientFactory: () => hubSpotClient,
    now: () => new Date('2026-03-06T00:00:00.000Z'),
    idGenerator: (() => {
      let sequence = 0;
      return () => `id_map_${++sequence}`;
    })(),
  });

  const first = await service.syncQualifiedConversation({
    workspaceId: fixtureWorkspaceId,
    conversationItemId: 'conv_001',
  });

  await repositories.conversations.upsert({
    id: 'conv_003',
    workspaceId: fixtureWorkspaceId,
    inboundEventId: 'inbound_003',
    status: 'qualified',
    sourcePlatform: 'instagram',
    sourceAccountId: 'ig_account_123',
    sourceEventType: 'dm',
    sourceTextSnapshot: 'Checking in again, can we start next week?',
    externalUserId: 'ig_user_anna',
    intentLabel: 'booking_intent',
    occurredAt: new Date('2026-03-04T10:00:00.000Z'),
    createdAt: new Date('2026-03-04T10:00:00.000Z'),
    updatedAt: new Date('2026-03-04T10:00:00.000Z'),
  });

  await repositories.qualifications.upsert({
    id: 'qual_003',
    workspaceId: fixtureWorkspaceId,
    conversationItemId: 'conv_003',
    contactName: 'Anna Smith',
    email: 'anna.new@example.com',
    phone: '+1 415 555 0100',
    qualificationJson: {
      urgency: 'high',
      intentSignals: ['start next week'],
    },
    createdAt: new Date('2026-03-04T10:05:00.000Z'),
  });

  const second = await service.syncQualifiedConversation({
    workspaceId: fixtureWorkspaceId,
    conversationItemId: 'conv_003',
  });

  assert.equal(second.contactOperation, 'update');
  assert.equal(second.contactId, first.contactId);

  const snapshot = hubSpotClient.snapshot();
  assert.equal(snapshot.contacts.length, 1);
});

import type {
  ConversationItem,
  IntegrationConnection,
  QualificationRecord,
} from '../domain/types';

export const fixtureWorkspaceId = 'ws_demo_001';

export const fixtureHubSpotConnection: IntegrationConnection = {
  id: 'int_hubspot_demo_001',
  workspaceId: fixtureWorkspaceId,
  provider: 'hubspot',
  externalAccountId: 'hubspot_portal_demo',
  status: 'active',
  accessToken: 'demo-token',
  refreshToken: 'demo-refresh-token',
  expiresAt: new Date('2026-12-31T23:59:59.000Z'),
  scopes: [
    'crm.objects.contacts.read',
    'crm.objects.contacts.write',
    'crm.objects.notes.read',
    'crm.objects.notes.write',
    'oauth',
  ],
  createdAt: new Date('2026-01-05T10:00:00.000Z'),
  updatedAt: new Date('2026-01-05T10:00:00.000Z'),
};

export const fixtureConversationItems: ConversationItem[] = [
  {
    id: 'conv_001',
    workspaceId: fixtureWorkspaceId,
    inboundEventId: 'inbound_001',
    status: 'qualified',
    sourcePlatform: 'instagram',
    sourceAccountId: 'ig_account_123',
    sourceEventType: 'dm',
    sourceTextSnapshot: 'Hi, I need pricing for your social media package. My email is anna@example.com',
    externalUserId: 'ig_user_anna',
    intentLabel: 'pricing_inquiry',
    occurredAt: new Date('2026-03-01T09:15:00.000Z'),
    createdAt: new Date('2026-03-01T09:15:00.000Z'),
    updatedAt: new Date('2026-03-01T09:15:00.000Z'),
  },
  {
    id: 'conv_002',
    workspaceId: fixtureWorkspaceId,
    inboundEventId: 'inbound_002',
    status: 'qualified',
    sourcePlatform: 'instagram',
    sourceAccountId: 'ig_account_123',
    sourceEventType: 'comment',
    sourceTextSnapshot: 'Can you book me for next week? Reach me at +1 (408) 555-9001',
    externalUserId: 'ig_user_bob',
    intentLabel: 'booking_intent',
    occurredAt: new Date('2026-03-02T12:11:00.000Z'),
    createdAt: new Date('2026-03-02T12:11:00.000Z'),
    updatedAt: new Date('2026-03-02T12:11:00.000Z'),
  },
];

export const fixtureQualificationRecords: QualificationRecord[] = [
  {
    id: 'qual_001',
    workspaceId: fixtureWorkspaceId,
    conversationItemId: 'conv_001',
    contactName: 'Anna Smith',
    email: 'anna@example.com',
    phone: '+1-415-555-0100',
    qualificationJson: {
      urgency: 'high',
      budgetBand: '2k-5k',
      intentSignals: ['pricing', 'package'],
    },
    createdAt: new Date('2026-03-01T09:20:00.000Z'),
  },
  {
    id: 'qual_002',
    workspaceId: fixtureWorkspaceId,
    conversationItemId: 'conv_002',
    contactName: 'Bob Lee',
    phone: '+1 (408) 555-9001',
    qualificationJson: {
      urgency: 'medium',
      budgetBand: 'unknown',
      intentSignals: ['book', 'next week'],
    },
    createdAt: new Date('2026-03-02T12:15:00.000Z'),
  },
];

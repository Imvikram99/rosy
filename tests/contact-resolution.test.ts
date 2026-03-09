import test from 'node:test';
import assert from 'node:assert/strict';

import type { ContactMappingRepository } from '../src/domain/repositories';
import { resolveContactDeterministically } from '../src/crm-sync/contact-resolution';

class StubMappingRepository implements ContactMappingRepository {
  private readonly mapping: Record<string, string>;

  constructor(mapping: Record<string, string> = {}) {
    this.mapping = mapping;
  }

  async findByExternalUserId(
    workspaceId: string,
    externalUserId: string,
  ): Promise<{ id: string; workspaceId: string; externalUserId: string; crmContactId: string; provider: 'hubspot'; createdAt: Date; updatedAt: Date; } | null> {
    const key = `${workspaceId}:${externalUserId}`;
    const crmContactId = this.mapping[key];
    if (!crmContactId) {
      return null;
    }

    return {
      id: 'map_001',
      workspaceId,
      externalUserId,
      crmContactId,
      provider: 'hubspot',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    };
  }

  async upsert(): Promise<void> {
    // Not needed for this test.
  }
}

test('prefers local mapping before any HubSpot lookup', async () => {
  let emailLookups = 0;
  let phoneLookups = 0;

  const result = await resolveContactDeterministically(
    {
      workspaceId: 'ws_1',
      externalUserId: 'ig_123',
      email: 'anna@example.com',
      phone: '+1-408-555-9001',
    },
    new StubMappingRepository({ 'ws_1:ig_123': 'hs_contact_existing' }),
    {
      async searchContactByEmail() {
        emailLookups += 1;
        return null;
      },
      async searchContactByPhone() {
        phoneLookups += 1;
        return null;
      },
    },
  );

  assert.deepEqual(result, {
    strategy: 'local_mapping',
    contactId: 'hs_contact_existing',
    shouldCreate: false,
  });
  assert.equal(emailLookups, 0);
  assert.equal(phoneLookups, 0);
});

test('uses exact email match when mapping is missing', async () => {
  const result = await resolveContactDeterministically(
    {
      workspaceId: 'ws_1',
      externalUserId: 'ig_123',
      email: ' ANNA@EXAMPLE.COM ',
      phone: '+1-408-555-9001',
    },
    new StubMappingRepository(),
    {
      async searchContactByEmail(email) {
        assert.equal(email, 'anna@example.com');
        return {
          id: 'hs_contact_email',
          properties: { email },
        };
      },
      async searchContactByPhone() {
        return null;
      },
    },
  );

  assert.deepEqual(result, {
    strategy: 'email_exact_match',
    contactId: 'hs_contact_email',
    shouldCreate: false,
  });
});

test('uses exact phone match when email is absent', async () => {
  const result = await resolveContactDeterministically(
    {
      workspaceId: 'ws_1',
      phone: '(408) 555-9001',
    },
    new StubMappingRepository(),
    {
      async searchContactByEmail() {
        return null;
      },
      async searchContactByPhone(phone) {
        assert.equal(phone, '+4085559001');
        return {
          id: 'hs_contact_phone',
          properties: { phone },
        };
      },
    },
  );

  assert.deepEqual(result, {
    strategy: 'phone_exact_match',
    contactId: 'hs_contact_phone',
    shouldCreate: false,
  });
});

test('falls back to create when no deterministic match exists', async () => {
  const result = await resolveContactDeterministically(
    {
      workspaceId: 'ws_1',
      email: 'new@example.com',
      phone: '+1-415-123-4567',
    },
    new StubMappingRepository(),
    {
      async searchContactByEmail() {
        return null;
      },
      async searchContactByPhone() {
        return null;
      },
    },
  );

  assert.deepEqual(result, {
    strategy: 'create_new',
    shouldCreate: true,
  });
});

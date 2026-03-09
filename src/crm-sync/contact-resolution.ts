import type { ContactMappingRepository } from '../domain/repositories';
import type { HubSpotContact } from '../domain/types';
import { normalizePhone } from '../domain/utils';

export interface ContactResolutionInput {
  workspaceId: string;
  externalUserId?: string;
  email?: string;
  phone?: string;
}

export interface ContactLookupAdapter {
  searchContactByEmail(email: string): Promise<HubSpotContact | null>;
  searchContactByPhone(phone: string): Promise<HubSpotContact | null>;
}

export type ContactResolutionStrategy =
  | 'local_mapping'
  | 'email_exact_match'
  | 'phone_exact_match'
  | 'create_new';

export interface ContactResolutionResult {
  strategy: ContactResolutionStrategy;
  contactId?: string;
  shouldCreate: boolean;
}

export async function resolveContactDeterministically(
  input: ContactResolutionInput,
  mappingRepository: ContactMappingRepository,
  hubSpotLookup: ContactLookupAdapter,
): Promise<ContactResolutionResult> {
  if (input.externalUserId) {
    const existingMapping = await mappingRepository.findByExternalUserId(
      input.workspaceId,
      input.externalUserId,
    );

    if (existingMapping) {
      return {
        strategy: 'local_mapping',
        contactId: existingMapping.crmContactId,
        shouldCreate: false,
      };
    }
  }

  const normalizedEmail = input.email?.trim().toLowerCase();
  if (normalizedEmail) {
    const exactMatch = await hubSpotLookup.searchContactByEmail(normalizedEmail);
    if (exactMatch) {
      return {
        strategy: 'email_exact_match',
        contactId: exactMatch.id,
        shouldCreate: false,
      };
    }
  }

  const normalizedPhone = normalizePhone(input.phone);
  if (normalizedPhone) {
    const exactMatch = await hubSpotLookup.searchContactByPhone(normalizedPhone);
    if (exactMatch) {
      return {
        strategy: 'phone_exact_match',
        contactId: exactMatch.id,
        shouldCreate: false,
      };
    }
  }

  return {
    strategy: 'create_new',
    shouldCreate: true,
  };
}

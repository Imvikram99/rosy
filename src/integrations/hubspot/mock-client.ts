import type {
  ContactUpsertPayload,
  HubSpotContact,
  HubSpotNote,
} from '../../domain/types';
import type { HubSpotClientAdapter } from './client';

function normalizeEmail(email?: string): string | undefined {
  return email?.trim().toLowerCase();
}

function normalizePhone(phone?: string): string | undefined {
  return phone?.replace(/[^\d+]/g, '');
}

export class InMemoryHubSpotClient implements HubSpotClientAdapter {
  private contactSequence = 1;
  private noteSequence = 1;
  private readonly contacts = new Map<string, HubSpotContact>();
  private readonly notes = new Map<string, HubSpotNote>();
  private readonly noteAssociations = new Set<string>();

  async searchContactByEmail(email: string): Promise<HubSpotContact | null> {
    const normalizedTarget = normalizeEmail(email);
    const contact = [...this.contacts.values()].find(
      (candidate) => normalizeEmail(candidate.properties.email) === normalizedTarget,
    );

    return contact ?? null;
  }

  async searchContactByPhone(phone: string): Promise<HubSpotContact | null> {
    const normalizedTarget = normalizePhone(phone);
    const contact = [...this.contacts.values()].find(
      (candidate) => normalizePhone(candidate.properties.phone) === normalizedTarget,
    );

    return contact ?? null;
  }

  async createContact(properties: ContactUpsertPayload): Promise<HubSpotContact> {
    const id = `hs_contact_${this.contactSequence++}`;
    const contact: HubSpotContact = {
      id,
      properties: toStringProperties(properties),
    };

    this.contacts.set(id, contact);
    return contact;
  }

  async updateContact(contactId: string, properties: ContactUpsertPayload): Promise<HubSpotContact> {
    const existing = this.contacts.get(contactId);
    const next: HubSpotContact = {
      id: contactId,
      properties: {
        ...(existing?.properties ?? {}),
        ...toStringProperties(properties),
      },
    };

    this.contacts.set(contactId, next);
    return next;
  }

  async createNote(contactId: string, body: string, occurredAt: Date): Promise<HubSpotNote> {
    const id = `hs_note_${this.noteSequence++}`;
    const note: HubSpotNote = {
      id,
      properties: {
        hs_note_body: body,
        hs_contact_id: contactId,
        hs_timestamp: occurredAt.toISOString(),
      },
    };

    this.notes.set(id, note);
    return note;
  }

  async associateNoteWithContact(noteId: string, contactId: string): Promise<void> {
    this.noteAssociations.add(`${noteId}:${contactId}`);
  }

  snapshot(): {
    contacts: HubSpotContact[];
    notes: HubSpotNote[];
    noteAssociations: string[];
  } {
    return {
      contacts: [...this.contacts.values()],
      notes: [...this.notes.values()],
      noteAssociations: [...this.noteAssociations],
    };
  }
}

function toStringProperties(properties: ContactUpsertPayload): Record<string, string | undefined> {
  const result: Record<string, string | undefined> = {};

  for (const [key, value] of Object.entries(properties)) {
    result[key] = value === undefined ? undefined : String(value);
  }

  return result;
}

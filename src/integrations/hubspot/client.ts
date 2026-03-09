import type { ContactUpsertPayload, HubSpotContact, HubSpotNote } from '../../domain/types';
import { logDebug } from '@/lib/logger';
import { getObservabilityContext } from '@/observability/context';

export interface HubSpotClientOptions {
  accessToken: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  requestId?: string;
  correlationId?: string;
}

interface HubSpotObjectResponse {
  id: string;
  properties: Record<string, string | undefined>;
}

interface HubSpotSearchResponse {
  results: HubSpotObjectResponse[];
}

interface HubSpotErrorResponse {
  message?: string;
  category?: string;
  correlationId?: string;
}

export class HubSpotApiError extends Error {
  readonly status: number;
  readonly category?: string;
  readonly correlationId?: string;

  constructor(message: string, status: number, category?: string, correlationId?: string) {
    super(message);
    this.name = 'HubSpotApiError';
    this.status = status;
    this.category = category;
    this.correlationId = correlationId;
  }
}

export interface HubSpotClientAdapter {
  searchContactByEmail(email: string): Promise<HubSpotContact | null>;
  searchContactByPhone(phone: string): Promise<HubSpotContact | null>;
  createContact(properties: ContactUpsertPayload): Promise<HubSpotContact>;
  updateContact(contactId: string, properties: ContactUpsertPayload): Promise<HubSpotContact>;
  createNote(contactId: string, body: string, occurredAt: Date): Promise<HubSpotNote>;
  associateNoteWithContact(noteId: string, contactId: string): Promise<void>;
}

export class HubSpotClient implements HubSpotClientAdapter {
  private readonly accessToken: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly requestId?: string;
  private readonly correlationId?: string;

  constructor(options: HubSpotClientOptions) {
    this.accessToken = options.accessToken;
    this.baseUrl = options.baseUrl ?? 'https://api.hubapi.com';
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.requestId = options.requestId;
    this.correlationId = options.correlationId;
  }

  async searchContactByEmail(email: string): Promise<HubSpotContact | null> {
    const response = await this.request<HubSpotSearchResponse>('/crm/v3/objects/contacts/search', {
      method: 'POST',
      body: {
        filterGroups: [
          {
            filters: [
              {
                propertyName: 'email',
                operator: 'EQ',
                value: email,
              },
            ],
          },
        ],
        properties: ['email', 'firstname', 'lastname', 'phone'],
        limit: 1,
      },
    });

    return response.results.at(0) ?? null;
  }

  async searchContactByPhone(phone: string): Promise<HubSpotContact | null> {
    const response = await this.request<HubSpotSearchResponse>('/crm/v3/objects/contacts/search', {
      method: 'POST',
      body: {
        filterGroups: [
          {
            filters: [
              {
                propertyName: 'phone',
                operator: 'EQ',
                value: phone,
              },
            ],
          },
        ],
        properties: ['email', 'firstname', 'lastname', 'phone'],
        limit: 1,
      },
    });

    return response.results.at(0) ?? null;
  }

  async createContact(properties: ContactUpsertPayload): Promise<HubSpotContact> {
    return this.request<HubSpotObjectResponse>('/crm/v3/objects/contacts', {
      method: 'POST',
      body: { properties },
    });
  }

  async updateContact(contactId: string, properties: ContactUpsertPayload): Promise<HubSpotContact> {
    return this.request<HubSpotObjectResponse>(`/crm/v3/objects/contacts/${contactId}`, {
      method: 'PATCH',
      body: { properties },
    });
  }

  async createNote(contactId: string, body: string, occurredAt: Date): Promise<HubSpotNote> {
    return this.request<HubSpotObjectResponse>('/crm/v3/objects/notes', {
      method: 'POST',
      body: {
        properties: {
          hs_note_body: body,
          hs_timestamp: occurredAt.toISOString(),
          hs_attachment_ids: '',
          hs_contact_id: contactId,
        },
      },
    });
  }

  async associateNoteWithContact(noteId: string, contactId: string): Promise<void> {
    await this.request<Record<string, never>>(
      `/crm/v4/objects/notes/${noteId}/associations/default/contacts/${contactId}`,
      {
        method: 'PUT',
      },
    );
  }

  private async request<T>(
    path: string,
    input: {
      method: 'GET' | 'POST' | 'PATCH' | 'PUT';
      body?: unknown;
    },
  ): Promise<T> {
    const context = getObservabilityContext();
    const requestId = this.requestId ?? context?.requestId;
    const correlationId = this.correlationId ?? context?.correlationId;

    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.accessToken}`,
      'Content-Type': 'application/json',
    };

    if (requestId) {
      headers['X-Request-ID'] = requestId;
    }

    if (correlationId) {
      headers['X-Correlation-ID'] = correlationId;
    }

    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method: input.method,
      headers,
      body: input.body ? JSON.stringify(input.body) : undefined,
    });

    logDebug('hubspot.request.completed', {
      method: input.method,
      path,
      status: response.status,
      requestId,
      correlationId,
    });

    if (!response.ok) {
      const errorBody = (await response.json().catch(() => ({}))) as HubSpotErrorResponse;
      throw new HubSpotApiError(
        errorBody.message ?? 'HubSpot request failed',
        response.status,
        errorBody.category,
        errorBody.correlationId,
      );
    }

    if (response.status === 204) {
      return {} as T;
    }

    return (await response.json()) as T;
  }
}

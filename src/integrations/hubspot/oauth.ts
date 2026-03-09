import type { HubSpotTokens } from '../../domain/types';

export const DEFAULT_HUBSPOT_SCOPES = [
  'crm.objects.contacts.read',
  'crm.objects.contacts.write',
  'crm.objects.notes.read',
  'crm.objects.notes.write',
  'oauth',
] as const;

const HUBSPOT_OAUTH_AUTHORIZE_URL = 'https://app.hubspot.com/oauth/authorize';
const HUBSPOT_OAUTH_TOKEN_URL = 'https://api.hubapi.com/oauth/v1/token';

export interface HubSpotOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export interface HubSpotOAuthUrlInput {
  clientId: string;
  redirectUri: string;
  state: string;
  scopes?: readonly string[];
  optionalScope?: readonly string[];
}

export function buildHubSpotOAuthUrl(input: HubSpotOAuthUrlInput): string {
  const url = new URL(HUBSPOT_OAUTH_AUTHORIZE_URL);

  url.searchParams.set('client_id', input.clientId);
  url.searchParams.set('redirect_uri', input.redirectUri);
  url.searchParams.set('scope', (input.scopes ?? DEFAULT_HUBSPOT_SCOPES).join(' '));
  url.searchParams.set('state', input.state);

  if (input.optionalScope?.length) {
    url.searchParams.set('optional_scope', input.optionalScope.join(' '));
  }

  return url.toString();
}

interface TokenExchangeResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
  scope?: string;
}

interface HubSpotErrorResponse {
  message?: string;
  status?: string;
  category?: string;
}

export class HubSpotOAuthError extends Error {
  readonly status: number;
  readonly category?: string;

  constructor(message: string, status: number, category?: string) {
    super(message);
    this.name = 'HubSpotOAuthError';
    this.status = status;
    this.category = category;
  }
}

async function parseTokenResponse(response: Response): Promise<HubSpotTokens> {
  if (!response.ok) {
    const errorBody = (await response.json().catch(() => ({}))) as HubSpotErrorResponse;
    throw new HubSpotOAuthError(
      errorBody.message ?? 'HubSpot OAuth token exchange failed',
      response.status,
      errorBody.category,
    );
  }

  const payload = (await response.json()) as TokenExchangeResponse;
  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token,
    expiresInSeconds: payload.expires_in,
    tokenType: payload.token_type,
    scope: payload.scope,
  };
}

export async function exchangeHubSpotAuthorizationCode(
  config: HubSpotOAuthConfig,
  code: string,
  fetchImpl: typeof fetch = fetch,
): Promise<HubSpotTokens> {
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: config.clientId,
    client_secret: config.clientSecret,
    redirect_uri: config.redirectUri,
    code,
  });

  const response = await fetchImpl(HUBSPOT_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  return parseTokenResponse(response);
}

export async function refreshHubSpotAccessToken(
  config: HubSpotOAuthConfig,
  refreshToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<HubSpotTokens> {
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    client_id: config.clientId,
    client_secret: config.clientSecret,
    refresh_token: refreshToken,
  });

  const response = await fetchImpl(HUBSPOT_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  return parseTokenResponse(response);
}

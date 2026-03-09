import type { IntegrationConnectionRepository } from '../domain/repositories';
import type { IntegrationConnection } from '../domain/types';
import { generateId } from '../domain/utils';
import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  buildHubSpotOAuthUrl,
  DEFAULT_HUBSPOT_SCOPES,
  exchangeHubSpotAuthorizationCode,
  type HubSpotOAuthConfig,
} from '../integrations/hubspot/oauth';
import { HttpError, jsonResponse, type JsonResponse, type RequestContext } from './http';

interface OAuthStatePayload {
  workspaceId: string;
  nonce: string;
  issuedAt: string;
}

export interface HubSpotConnectDeps {
  oauthConfig: HubSpotOAuthConfig;
  integrations: IntegrationConnectionRepository;
  stateSecret: string;
  now?: () => Date;
  idGenerator?: () => string;
  fetchImpl?: typeof fetch;
}

export async function postHubSpotConnect(
  context: RequestContext,
  dependencies: HubSpotConnectDeps,
): Promise<JsonResponse<{ authUrl: string; state: string }>> {
  if (!context.workspaceId) {
    throw new HttpError(400, 'workspaceId is required');
  }

  const now = dependencies.now ?? (() => new Date());
  const idGenerator = dependencies.idGenerator ?? generateId;

  const statePayload: OAuthStatePayload = {
    workspaceId: context.workspaceId,
    nonce: idGenerator(),
    issuedAt: now().toISOString(),
  };

  const state = encodeState(statePayload, dependencies.stateSecret);
  const authUrl = buildHubSpotOAuthUrl({
    clientId: dependencies.oauthConfig.clientId,
    redirectUri: dependencies.oauthConfig.redirectUri,
    state,
    scopes: DEFAULT_HUBSPOT_SCOPES,
  });

  return jsonResponse(200, { authUrl, state });
}

export async function getHubSpotCallback(
  context: RequestContext,
  dependencies: HubSpotConnectDeps,
): Promise<JsonResponse<{ connected: true; connectionId: string; expiresAt: string }>> {
  const code = context.query?.code;
  const state = context.query?.state;

  if (!code || !state) {
    throw new HttpError(400, 'code and state are required');
  }

  const statePayload = decodeState(state, dependencies.stateSecret);
  if (statePayload.workspaceId !== context.workspaceId) {
    throw new HttpError(403, 'state workspace mismatch');
  }

  const fetchImpl = dependencies.fetchImpl ?? fetch;
  const now = dependencies.now ?? (() => new Date());
  const idGenerator = dependencies.idGenerator ?? generateId;
  const issuedAt = now();

  const tokens = await exchangeHubSpotAuthorizationCode(
    dependencies.oauthConfig,
    code,
    fetchImpl,
  );

  const expiresAt = new Date(issuedAt.getTime() + tokens.expiresInSeconds * 1_000);

  const connection: IntegrationConnection = {
    id: idGenerator(),
    workspaceId: context.workspaceId,
    provider: 'hubspot',
    externalAccountId: 'hubspot_portal_unknown',
    status: 'active',
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresAt,
    scopes: tokens.scope ? tokens.scope.split(' ') : [...DEFAULT_HUBSPOT_SCOPES],
    createdAt: issuedAt,
    updatedAt: issuedAt,
  };

  const persistedConnection = await dependencies.integrations.upsertHubSpotConnection(connection);

  return jsonResponse(200, {
    connected: true,
    connectionId: persistedConnection.id,
    expiresAt: persistedConnection.expiresAt.toISOString(),
  });
}

export function parseHubSpotOAuthState(state: string, stateSecret: string): {
  workspaceId: string;
  nonce: string;
  issuedAt: string;
} {
  return decodeState(state, stateSecret);
}

function encodeState(payload: OAuthStatePayload, secret: string): string {
  const serialized = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signState(serialized, secret);
  return `${serialized}.${signature}`;
}

function decodeState(encoded: string, secret: string): OAuthStatePayload {
  try {
    const [serialized, signature] = encoded.split('.');
    if (!serialized || !signature) {
      throw new Error('Malformed state token');
    }

    const expected = signState(serialized, secret);
    const hasValidSignature =
      signature.length === expected.length &&
      timingSafeEqual(Buffer.from(signature), Buffer.from(expected));

    if (!hasValidSignature) {
      throw new Error('Invalid state signature');
    }

    const decoded = Buffer.from(serialized, 'base64url').toString('utf8');
    return JSON.parse(decoded) as OAuthStatePayload;
  } catch {
    throw new HttpError(400, 'Invalid state token');
  }
}

function signState(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64url');
}

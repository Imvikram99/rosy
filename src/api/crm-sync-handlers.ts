import {
  HttpError,
  jsonResponse,
  type JsonResponse,
  type RequestContext,
} from './http';
import type { HubSpotSyncService } from '../crm-sync/hubspot-sync-service';

interface SyncBody {
  conversationItemId?: string;
}

export async function postHubSpotSyncConversation(
  context: RequestContext,
  syncService: HubSpotSyncService,
): Promise<JsonResponse<{ ok: true; result: Awaited<ReturnType<HubSpotSyncService['syncQualifiedConversation']>> }>> {
  const body = (context.body ?? {}) as SyncBody;

  if (!body.conversationItemId) {
    throw new HttpError(400, 'conversationItemId is required');
  }

  const result = await syncService.syncQualifiedConversation({
    workspaceId: context.workspaceId,
    conversationItemId: body.conversationItemId,
  });

  return jsonResponse(200, { ok: true, result });
}

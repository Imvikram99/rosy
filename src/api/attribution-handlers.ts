import { HttpError, jsonResponse, type JsonResponse, type RequestContext } from './http';
import type { AttributionService } from '../services/attribution-service';

export async function getAttributionItems(
  context: RequestContext,
  attributionService: AttributionService,
): Promise<JsonResponse<{ items: Awaited<ReturnType<AttributionService['listItems']>> }>> {
  const items = await attributionService.listItems(context.workspaceId);
  return jsonResponse(200, { items });
}

export async function getAttributionItemById(
  context: RequestContext,
  attributionService: AttributionService,
): Promise<
  JsonResponse<{ item: Awaited<ReturnType<AttributionService['getItemById']>> }>
> {
  const attributionRecordId = context.params?.id;
  if (!attributionRecordId) {
    throw new HttpError(400, 'attribution record id is required');
  }

  const item = await attributionService.getItemById(context.workspaceId, attributionRecordId);
  if (!item) {
    throw new HttpError(404, `attribution record ${attributionRecordId} not found`);
  }

  return jsonResponse(200, { item });
}

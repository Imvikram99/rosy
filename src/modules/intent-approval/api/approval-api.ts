import { ApprovalService } from "../approval/approval-service";
import { DraftGenerationService } from "../draft/draft-generation-service";
import {
  ApprovalQueueItem,
  DraftReply,
  IntentClassification,
} from "../domain/types";
import { IntentClassificationService } from "../intent/intent-classification-service";

export interface ApiRequest<Body = unknown> {
  workspaceId: string;
  actorUserId: string;
  params: Record<string, string>;
  body: Body;
}

export interface ApiResponse<T = unknown> {
  status: number;
  data?: T;
  error?: string;
}

interface ApiDependencies {
  classification: IntentClassificationService;
  draftGeneration: DraftGenerationService;
  approval: ApprovalService;
}

interface EditAndSendPayload {
  editedText: string;
  reason?: string;
}

interface RejectPayload {
  reason: string;
}

interface ClassifyAndDraftPayload {
  conversationItemId: string;
  status: string;
  classification: IntentClassification;
  draft: DraftReply;
}

function ok<T>(data: T): ApiResponse<T> {
  return { status: 200, data };
}

function badRequest(message: string): ApiResponse<never> {
  return { status: 400, error: message };
}

function serverError(error: unknown): ApiResponse<never> {
  return {
    status: 500,
    error: error instanceof Error ? error.message : "Internal server error",
  };
}

function parseLimit(limitValue?: string): number {
  const parsed = Number(limitValue ?? "50");
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 50;
  }
  return Math.floor(parsed);
}

export function createIntentApprovalApiHandlers(deps: ApiDependencies) {
  return {
    classifyAndDraft: async (
      request: ApiRequest,
    ): Promise<ApiResponse<ClassifyAndDraftPayload>> => {
      const conversationItemId = request.params.itemId;
      if (!conversationItemId) {
        return badRequest("itemId path param is required");
      }

      try {
        const classificationResult = await deps.classification.classifyConversationItem(
          request.workspaceId,
          conversationItemId,
        );

        const draftResult = await deps.draftGeneration.generateForConversationItem(
          request.workspaceId,
          conversationItemId,
        );

        return ok({
          conversationItemId,
          status: draftResult.conversationItem.status,
          classification: classificationResult.classification,
          draft: draftResult.draftReply,
        });
      } catch (error) {
        return serverError(error);
      }
    },

    listApprovalQueue: async (
      request: ApiRequest,
    ): Promise<ApiResponse<{ items: ApprovalQueueItem[] }>> => {
      try {
        const items = await deps.approval.listQueue(request.workspaceId, {
          limit: parseLimit(request.params.limit),
        });
        return ok({ items });
      } catch (error) {
        return serverError(error);
      }
    },

    approve: async (
      request: ApiRequest,
    ): Promise<ApiResponse<{ conversationItemId: string; status: string }>> => {
      const conversationItemId = request.params.itemId;
      if (!conversationItemId) {
        return badRequest("itemId path param is required");
      }

      try {
        const result = await deps.approval.approve({
          workspaceId: request.workspaceId,
          conversationItemId,
          actorUserId: request.actorUserId,
        });

        return ok({ conversationItemId, status: result.status });
      } catch (error) {
        return serverError(error);
      }
    },

    editAndSend: async (
      request: ApiRequest<EditAndSendPayload>,
    ): Promise<ApiResponse<{ conversationItemId: string; status: string }>> => {
      const conversationItemId = request.params.itemId;
      if (!conversationItemId) {
        return badRequest("itemId path param is required");
      }

      if (!request.body?.editedText?.trim()) {
        return badRequest("editedText is required");
      }

      try {
        const result = await deps.approval.editAndSend({
          workspaceId: request.workspaceId,
          conversationItemId,
          actorUserId: request.actorUserId,
          editedText: request.body.editedText,
          reason: request.body.reason,
        });

        return ok({ conversationItemId, status: result.status });
      } catch (error) {
        return serverError(error);
      }
    },

    reject: async (
      request: ApiRequest<RejectPayload>,
    ): Promise<ApiResponse<{ conversationItemId: string; status: string }>> => {
      const conversationItemId = request.params.itemId;
      if (!conversationItemId) {
        return badRequest("itemId path param is required");
      }

      if (!request.body?.reason?.trim()) {
        return badRequest("reason is required");
      }

      try {
        const result = await deps.approval.reject({
          workspaceId: request.workspaceId,
          conversationItemId,
          actorUserId: request.actorUserId,
          reason: request.body.reason,
        });

        return ok({ conversationItemId, status: result.status });
      } catch (error) {
        return serverError(error);
      }
    },
  };
}

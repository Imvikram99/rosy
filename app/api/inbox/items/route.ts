import { NextRequest, NextResponse } from "next/server";

import { toErrorResponse, ValidationError } from "@/inbox/errors";
import { workflowItemService } from "@/inbox/service";
import type { InboxListFilters } from "@/inbox/types";
import {
  isIntentLabel,
  isConversationItemPriority,
  isConversationItemStatus,
} from "@/inbox/workflowState";
import { getApiUser } from "@/lib/auth/api-auth";
import { withRequestContext } from "@/lib/request-context";
import { userHasWorkspaceAccess } from "@/lib/repositories/workspace-repository";

export async function GET(request: NextRequest): Promise<NextResponse> {
  return withRequestContext(request, "GET /api/inbox/items", async () => {
    try {
      const user = await getApiUser(request);
      if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const workspaceId = request.nextUrl.searchParams.get("workspaceId");
      if (!workspaceId) {
        throw new ValidationError("workspaceId query param is required.");
      }

      if (!(await userHasWorkspaceAccess(user.id, workspaceId))) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      const statusParam = request.nextUrl.searchParams.get("status");
      const priorityParam = request.nextUrl.searchParams.get("priority");
      const intentParam = request.nextUrl.searchParams.get("intentLabel");
      const minConfidenceParam = request.nextUrl.searchParams.get("minConfidence");

      const filters: InboxListFilters = {};

      if (statusParam && statusParam !== "all") {
        if (!isConversationItemStatus(statusParam)) {
          throw new ValidationError(`Unsupported status filter: ${statusParam}.`);
        }

        filters.status = statusParam;
      }

      if (priorityParam && priorityParam !== "all") {
        if (!isConversationItemPriority(priorityParam)) {
          throw new ValidationError(`Unsupported priority filter: ${priorityParam}.`);
        }

        filters.priority = priorityParam;
      }

      if (intentParam && intentParam !== "all") {
        if (!isIntentLabel(intentParam)) {
          throw new ValidationError(`Unsupported intent filter: ${intentParam}.`);
        }

        filters.intentLabel = intentParam;
      }

      if (minConfidenceParam && minConfidenceParam !== "all") {
        const parsed = Number(minConfidenceParam);
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
          throw new ValidationError(
            `Unsupported minConfidence filter: ${minConfidenceParam}.`,
          );
        }

        filters.minConfidence = parsed;
      }

      const data = await workflowItemService.listItems(workspaceId, filters);
      return NextResponse.json({ data });
    } catch (error) {
      const mapped = toErrorResponse(error);
      return NextResponse.json({ error: mapped.message }, { status: mapped.statusCode });
    }
  });
}

import { NextRequest, NextResponse } from "next/server";

import { toErrorResponse, ValidationError } from "@/inbox/errors";
import { workflowItemService } from "@/inbox/service";
import { getApiUser } from "@/lib/auth/api-auth";
import { withRequestContext } from "@/lib/request-context";
import { userHasWorkspaceAccess } from "@/lib/repositories/workspace-repository";

interface RouteContext {
  params: Promise<{ id: string }>;
}

interface ManualTakeoverPayload {
  reason?: string;
}

export async function POST(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  return withRequestContext(request, "POST /api/inbox/items/:id/manual-takeover", async () => {
    try {
      const user = await getApiUser(request);
      if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const { id } = await context.params;
      const body = (await request.json()) as ManualTakeoverPayload;
      const workspaceId = request.nextUrl.searchParams.get("workspaceId");

      if (!workspaceId) {
        throw new ValidationError("workspaceId query param is required.");
      }

      if (!(await userHasWorkspaceAccess(user.id, workspaceId))) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      const data = await workflowItemService.markManualTakeover(workspaceId, id, user.id, body.reason);
      return NextResponse.json({ data });
    } catch (error) {
      const mapped = toErrorResponse(error);
      return NextResponse.json({ error: mapped.message }, { status: mapped.statusCode });
    }
  });
}

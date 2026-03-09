import { NextRequest, NextResponse } from "next/server";

import { toErrorResponse, ValidationError } from "@/inbox/errors";
import { workflowItemService } from "@/inbox/service";
import { getApiUser } from "@/lib/auth/api-auth";
import { withRequestContext } from "@/lib/request-context";
import { userHasWorkspaceAccess } from "@/lib/repositories/workspace-repository";

interface RouteContext {
  params: Promise<{ id: string }>;
}

interface AssignPayload {
  assigneeUserId?: string;
}

export async function POST(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  return withRequestContext(request, "POST /api/inbox/items/:id/assign", async () => {
    try {
      const user = await getApiUser(request);
      if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const { id } = await context.params;
      const body = (await request.json()) as AssignPayload;
      const workspaceId = request.nextUrl.searchParams.get("workspaceId");

      if (!workspaceId) {
        throw new ValidationError("workspaceId query param is required.");
      }

      if (!(await userHasWorkspaceAccess(user.id, workspaceId))) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      if (!body.assigneeUserId) {
        throw new ValidationError("assigneeUserId is required.");
      }

      const data = await workflowItemService.assignItem(workspaceId, id, body.assigneeUserId, user.id);
      return NextResponse.json({ data });
    } catch (error) {
      const mapped = toErrorResponse(error);
      return NextResponse.json({ error: mapped.message }, { status: mapped.statusCode });
    }
  });
}

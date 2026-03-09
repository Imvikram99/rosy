import { NextRequest, NextResponse } from "next/server";

import { toErrorResponse } from "@/inbox/errors";
import { workflowItemService } from "@/inbox/service";
import { getApiUser } from "@/lib/auth/api-auth";
import { withRequestContext } from "@/lib/request-context";
import { userHasWorkspaceAccess } from "@/lib/repositories/workspace-repository";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  return withRequestContext(request, "GET /api/inbox/items/:id", async () => {
    try {
      const user = await getApiUser(request);
      if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const workspaceId = request.nextUrl.searchParams.get("workspaceId");
      if (!workspaceId) {
        return NextResponse.json({ error: "workspaceId query param is required." }, { status: 400 });
      }

      if (!(await userHasWorkspaceAccess(user.id, workspaceId))) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      const { id } = await context.params;
      const data = await workflowItemService.getItemDetail(workspaceId, id);
      if (!data) {
        return NextResponse.json({ error: `Conversation item ${id} not found.` }, { status: 404 });
      }

      return NextResponse.json({ data });
    } catch (error) {
      const mapped = toErrorResponse(error);
      return NextResponse.json({ error: mapped.message }, { status: mapped.statusCode });
    }
  });
}

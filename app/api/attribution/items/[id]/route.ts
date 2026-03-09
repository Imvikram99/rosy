import { NextRequest, NextResponse } from "next/server";

import { createAttributionService } from "@/crm-sync/service-factory";
import { getApiUser } from "@/lib/auth/api-auth";
import { withRequestContext } from "@/lib/request-context";
import { userHasWorkspaceAccess } from "@/lib/repositories/workspace-repository";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext): Promise<Response> {
  return withRequestContext(request, "GET /api/attribution/items/:id", async () => {
    const user = await getApiUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const workspaceId = request.nextUrl.searchParams.get("workspaceId");
    if (!workspaceId) {
      return NextResponse.json({ error: "workspaceId query param is required" }, { status: 400 });
    }

    if (!(await userHasWorkspaceAccess(user.id, workspaceId))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await context.params;
    const item = await createAttributionService().getItemById(workspaceId, id);

    if (!item) {
      return NextResponse.json({ error: "Attribution record not found" }, { status: 404 });
    }

    return NextResponse.json({ item });
  });
}

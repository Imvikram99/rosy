import { NextRequest, NextResponse } from "next/server";

import { createAttributionService } from "@/crm-sync/service-factory";
import { getApiUser } from "@/lib/auth/api-auth";
import { withRequestContext } from "@/lib/request-context";
import { userHasWorkspaceAccess } from "@/lib/repositories/workspace-repository";

export const runtime = "nodejs";

export async function GET(request: NextRequest): Promise<Response> {
  return withRequestContext(request, "GET /api/attribution/items", async () => {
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

    const items = await createAttributionService().listItems(workspaceId);

    return NextResponse.json({ items });
  });
}

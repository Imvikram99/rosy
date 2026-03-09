import { NextRequest, NextResponse } from "next/server";

import { getApiUser } from "@/lib/auth/api-auth";
import { getFailureDashboard } from "@/recovery/recovery-service";
import { withRequestContext } from "@/lib/request-context";
import { userHasWorkspaceAccess } from "@/lib/repositories/workspace-repository";

export async function GET(request: NextRequest): Promise<NextResponse> {
  return withRequestContext(request, "GET /api/admin/reliability/failures", async () => {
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

    const limitParam = request.nextUrl.searchParams.get("limit");

    const limit = limitParam ? Number(limitParam) : undefined;
    if (limitParam && (!Number.isInteger(limit) || Number(limit) <= 0)) {
      return NextResponse.json(
        {
          error: "limit must be a positive integer",
        },
        { status: 400 },
      );
    }

    const data = await getFailureDashboard({
      workspaceId,
      limit,
    });

    return NextResponse.json({ data });
  });
}

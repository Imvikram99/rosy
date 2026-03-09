import { NextRequest, NextResponse } from "next/server";

import { getApiUser } from "@/lib/auth/api-auth";
import { prisma } from "@/lib/db";
import { withRequestContext } from "@/lib/request-context";
import { userHasWorkspaceAccess } from "@/lib/repositories/workspace-repository";

function parseLimit(value: string | null): number {
  if (!value) {
    return 50;
  }

  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return 50;
  }

  return Math.min(parsed, 200);
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  return withRequestContext(request, "GET /api/admin/meta/raw-events", async () => {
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

    const status = request.nextUrl.searchParams.get("status") ?? undefined;
    const limit = parseLimit(request.nextUrl.searchParams.get("limit"));

    const items = await prisma.rawWebhookEvent.findMany({
      where: {
        provider: "META",
        workspaceId,
        ...(status ? { normalizationStatus: status } : {}),
      },
      orderBy: {
        receivedAt: "desc",
      },
      take: limit,
      select: {
        id: true,
        workspaceId: true,
        externalAccountId: true,
        providerEventId: true,
        dedupeKey: true,
        normalizationStatus: true,
        errorMessage: true,
        receivedAt: true,
        normalizedAt: true,
      },
    });

    return NextResponse.json({
      data: items,
    });
  });
}

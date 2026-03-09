import { NextRequest, NextResponse } from "next/server";

import { getApiUser } from "@/lib/auth/api-auth";
import { replayFailedWorkflows } from "@/recovery/recovery-service";
import { withRequestContext } from "@/lib/request-context";
import { userHasWorkspaceAccess } from "@/lib/repositories/workspace-repository";

type ReplayPayload = {
  workspaceId?: string;
  conversationItemIds?: string[];
  limit?: number;
  dryRun?: boolean;
  actorId?: string;
};

export async function POST(request: NextRequest): Promise<NextResponse> {
  return withRequestContext(request, "POST /api/admin/reliability/replay", async () => {
    const user = await getApiUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: ReplayPayload = {};

    try {
      body = (await request.json()) as ReplayPayload;
    } catch {
      return NextResponse.json(
        {
          error: "Request body must be valid JSON",
        },
        { status: 400 },
      );
    }

    if (body.limit !== undefined && (!Number.isInteger(body.limit) || body.limit <= 0)) {
      return NextResponse.json(
        {
          error: "limit must be a positive integer",
        },
        { status: 400 },
      );
    }

    if (
      body.conversationItemIds !== undefined &&
      (!Array.isArray(body.conversationItemIds) ||
        body.conversationItemIds.some((value) => typeof value !== "string" || !value.trim()))
    ) {
      return NextResponse.json(
        {
          error: "conversationItemIds must be an array of non-empty strings",
        },
        { status: 400 },
      );
    }

    if (!body.workspaceId) {
      return NextResponse.json(
        {
          error: "workspaceId is required",
        },
        { status: 400 },
      );
    }

    if (!(await userHasWorkspaceAccess(user.id, body.workspaceId))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const data = await replayFailedWorkflows({
      workspaceId: body.workspaceId,
      conversationItemIds: body.conversationItemIds,
      limit: body.limit,
      dryRun: body.dryRun,
      actorId: user.id,
    });

    return NextResponse.json({ data });
  });
}

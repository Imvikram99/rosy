import { type Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

import { recordAuditEvent } from "@/lib/audit/record-audit-event";
import { getApiUser } from "@/lib/auth/api-auth";
import { childLogger } from "@/lib/logger";
import { getRequestContext } from "@/lib/request-context";
import { createWorkspaceWithOwner, listUserWorkspaces } from "@/lib/repositories/workspace-repository";
import { createWorkspaceRequestSchema } from "@/types/api";
import { AUDIT_EVENT_NAMES } from "@/types/domain";

export async function GET(request: NextRequest) {
  const user = await getApiUser(request);

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const workspaces = await listUserWorkspaces(user.id);

  return NextResponse.json({
    workspaces: workspaces.map((workspace) => ({
      id: workspace.id,
      name: workspace.name,
      ownerUserId: workspace.ownerUserId,
      createdAt: workspace.createdAt,
      updatedAt: workspace.updatedAt,
      integrationCount: workspace.integrationConnections.length
    }))
  });
}

export async function POST(request: NextRequest) {
  const context = getRequestContext(request);
  const log = childLogger({ route: "/api/workspaces", ...context });

  const user = await getApiUser(request);

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = await request.json().catch(() => null);
  const parsed = createWorkspaceRequestSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid workspace payload" }, { status: 400 });
  }

  const workspace = await createWorkspaceWithOwner({
    ownerUserId: user.id,
    name: parsed.data.name,
    settingsJson: parsed.data.settingsJson as Prisma.InputJsonValue | undefined
  });

  await recordAuditEvent({
    workspaceId: workspace.id,
    eventName: AUDIT_EVENT_NAMES.WORKSPACE_CREATED,
    actorType: "USER",
    actorId: user.id,
    requestId: context.requestId,
    correlationId: context.correlationId,
    metadata: {
      source: "api.workspaces.post"
    }
  });

  log.info({ workspaceId: workspace.id, userId: user.id }, "Workspace created");

  return NextResponse.json({
    workspace
  });
}

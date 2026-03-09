import { type Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

import { recordAuditEvent } from "@/lib/audit/record-audit-event";
import { getApiUser } from "@/lib/auth/api-auth";
import { childLogger } from "@/lib/logger";
import { getRequestContext } from "@/lib/request-context";
import {
  listWorkspaceIntegrations,
  upsertIntegrationConnection
} from "@/lib/repositories/integration-repository";
import { userHasWorkspaceAccess } from "@/lib/repositories/workspace-repository";
import { createIntegrationRequestSchema } from "@/types/api";
import { AUDIT_EVENT_NAMES } from "@/types/domain";

export async function GET(request: NextRequest) {
  const user = await getApiUser(request);

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const workspaceId = request.nextUrl.searchParams.get("workspaceId");

  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId query param is required" }, { status: 400 });
  }

  const canAccess = await userHasWorkspaceAccess(user.id, workspaceId);

  if (!canAccess) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const integrations = await listWorkspaceIntegrations(workspaceId);

  return NextResponse.json({
    integrations: integrations.map((integration) => ({
      id: integration.id,
      workspaceId: integration.workspaceId,
      provider: integration.provider,
      externalAccountId: integration.externalAccountId,
      status: integration.status,
      expiresAt: integration.expiresAt,
      capabilitiesJson: integration.capabilitiesJson,
      metadataJson: integration.metadataJson,
      createdAt: integration.createdAt,
      updatedAt: integration.updatedAt
    }))
  });
}

export async function POST(request: NextRequest) {
  const context = getRequestContext(request);
  const log = childLogger({ route: "/api/integrations", ...context });

  const user = await getApiUser(request);

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = await request.json().catch(() => null);
  const parsed = createIntegrationRequestSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid integration payload" }, { status: 400 });
  }

  const hasAccess = await userHasWorkspaceAccess(user.id, parsed.data.workspaceId);

  if (!hasAccess) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const integration = await upsertIntegrationConnection({
    workspaceId: parsed.data.workspaceId,
    provider: parsed.data.provider,
    externalAccountId: parsed.data.externalAccountId,
    status: parsed.data.status,
    accessToken: parsed.data.accessToken,
    refreshToken: parsed.data.refreshToken,
    expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : undefined,
    capabilitiesJson: parsed.data.capabilitiesJson as Prisma.InputJsonValue | undefined,
    metadataJson: parsed.data.metadataJson as Prisma.InputJsonValue | undefined
  });

  await recordAuditEvent({
    workspaceId: parsed.data.workspaceId,
    eventName: AUDIT_EVENT_NAMES.INTEGRATION_CONNECTED,
    actorType: "USER",
    actorId: user.id,
    requestId: context.requestId,
    correlationId: context.correlationId,
    metadata: {
      provider: parsed.data.provider,
      integrationId: integration.id
    }
  });

  log.info(
    {
      workspaceId: parsed.data.workspaceId,
      provider: parsed.data.provider,
      integrationId: integration.id
    },
    "Integration record saved"
  );

  return NextResponse.json({
    integration: {
      id: integration.id,
      workspaceId: integration.workspaceId,
      provider: integration.provider,
      externalAccountId: integration.externalAccountId,
      status: integration.status,
      expiresAt: integration.expiresAt,
      capabilitiesJson: integration.capabilitiesJson,
      metadataJson: integration.metadataJson,
      createdAt: integration.createdAt,
      updatedAt: integration.updatedAt
    }
  });
}

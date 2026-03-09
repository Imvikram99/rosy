import { NextRequest, NextResponse } from "next/server";

import { postHubSpotConnect } from "@/api/hubspot-handlers";
import { PrismaIntegrationConnectionRepository } from "@/crm-sync/prisma-repositories";
import { recordAuditEvent } from "@/lib/audit/record-audit-event";
import { getApiUser } from "@/lib/auth/api-auth";
import { getRequiredEnv } from "@/lib/env";
import { withRequestContext } from "@/lib/request-context";
import { userHasWorkspaceAccess } from "@/lib/repositories/workspace-repository";

export const runtime = "nodejs";

function getHubSpotOAuthConfig() {
  return {
    clientId: getRequiredEnv("HUBSPOT_CLIENT_ID"),
    clientSecret: getRequiredEnv("HUBSPOT_CLIENT_SECRET"),
    redirectUri: getRequiredEnv("HUBSPOT_REDIRECT_URI"),
  };
}

export async function GET(request: NextRequest): Promise<Response> {
  return withRequestContext(request, "GET /api/integrations/hubspot/connect", async (context) => {
    const user = await getApiUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const workspaceId = request.nextUrl.searchParams.get("workspaceId");
    if (!workspaceId) {
      return NextResponse.json({ error: "workspaceId query param is required" }, { status: 400 });
    }

    const hasAccess = await userHasWorkspaceAccess(user.id, workspaceId);
    if (!hasAccess) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    let oauthConfig: ReturnType<typeof getHubSpotOAuthConfig>;

    try {
      oauthConfig = getHubSpotOAuthConfig();
    } catch (error) {
      return NextResponse.json(
        {
          error: error instanceof Error ? error.message : "HubSpot OAuth is not configured",
        },
        { status: 500 },
      );
    }

    const result = await postHubSpotConnect(
      {
        workspaceId,
      },
      {
        oauthConfig,
        integrations: new PrismaIntegrationConnectionRepository(),
        stateSecret: getRequiredEnv("DATA_ENCRYPTION_KEY"),
      },
    );

    await recordAuditEvent({
      workspaceId,
      eventName: "hubspot_oauth_connect_requested",
      actorType: "USER",
      actorId: user.id,
      requestId: context.requestId,
      correlationId: context.correlationId,
      metadata: {
        provider: "HUBSPOT",
        stateNoncePresent: Boolean(result.body.state),
      },
    });

    return NextResponse.redirect(result.body.authUrl, { status: 302 });
  });
}

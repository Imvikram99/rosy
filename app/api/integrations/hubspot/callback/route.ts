import { NextRequest, NextResponse } from "next/server";

import { getHubSpotCallback, parseHubSpotOAuthState } from "@/api/hubspot-handlers";
import { HttpError } from "@/api/http";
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
  return withRequestContext(request, "GET /api/integrations/hubspot/callback", async (context) => {
    const user = await getApiUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const state = request.nextUrl.searchParams.get("state");
    const code = request.nextUrl.searchParams.get("code");
    const oauthError = request.nextUrl.searchParams.get("error");

    if (oauthError) {
      return NextResponse.json({ error: `HubSpot OAuth failed: ${oauthError}` }, { status: 400 });
    }

    if (!state || !code) {
      return NextResponse.json({ error: "Missing OAuth callback params" }, { status: 400 });
    }

    const stateSecret = getRequiredEnv("DATA_ENCRYPTION_KEY");

    let workspaceId = "";
    try {
      workspaceId = parseHubSpotOAuthState(state, stateSecret).workspaceId;
    } catch {
      return NextResponse.json({ error: "Invalid OAuth state token" }, { status: 400 });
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

    try {
      const result = await getHubSpotCallback(
        {
          workspaceId,
          query: {
            code,
            state,
          },
        },
        {
          oauthConfig,
          integrations: new PrismaIntegrationConnectionRepository(),
          stateSecret,
        },
      );

      await recordAuditEvent({
        workspaceId,
        eventName: "hubspot_oauth_connected",
        actorType: "USER",
        actorId: user.id,
        requestId: context.requestId,
        correlationId: context.correlationId,
        metadata: {
          provider: "HUBSPOT",
          connectionId: result.body.connectionId,
          expiresAt: result.body.expiresAt,
        },
      });

      const redirectUrl = new URL("/app", request.url);
      redirectUrl.searchParams.set("workspaceId", workspaceId);
      redirectUrl.searchParams.set("hubspot", "connected");

      return NextResponse.redirect(redirectUrl, { status: 302 });
    } catch (error) {
      if (error instanceof HttpError) {
        return NextResponse.json({ error: error.message }, { status: error.status });
      }

      return NextResponse.json(
        {
          error: error instanceof Error ? error.message : "HubSpot OAuth callback failed",
        },
        { status: 500 },
      );
    }
  });
}

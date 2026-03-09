import { NextRequest, NextResponse } from "next/server";

import {
  MetaPayloadValidationError,
  MetaSignatureVerificationError,
} from "@/integrations/meta/errors";
import { MetaWebhookIngestionService } from "@/integrations/meta/webhook-ingestion-service";
import { verifyMetaWebhookSignatureOrThrow } from "@/integrations/meta/webhook-signature";
import { getRequiredEnv } from "@/lib/env";
import { logError } from "@/lib/logger";
import { withRequestContext } from "@/lib/request-context";

const ingestionService = new MetaWebhookIngestionService();

function buildHeadersSnapshot(headers: Headers): Record<string, string> {
  const allowed = [
    "content-type",
    "user-agent",
    "x-hub-signature",
    "x-hub-signature-256",
    "x-forwarded-for",
    "x-forwarded-proto",
    "x-request-id",
    "x-correlation-id",
  ];

  const snapshot: Record<string, string> = {};

  for (const key of allowed) {
    const value = headers.get(key);
    if (value) {
      snapshot[key] = value;
    }
  }

  return snapshot;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  return withRequestContext(request, "GET /api/webhooks/meta", async () => {
    const mode = request.nextUrl.searchParams.get("hub.mode");
    const verifyToken = request.nextUrl.searchParams.get("hub.verify_token");
    const challenge = request.nextUrl.searchParams.get("hub.challenge");

    let expectedToken = "";
    try {
      expectedToken = getRequiredEnv("META_WEBHOOK_VERIFY_TOKEN");
    } catch (error) {
      return NextResponse.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "META_WEBHOOK_VERIFY_TOKEN is not configured",
        },
        { status: 500 },
      );
    }

    if (mode !== "subscribe" || !verifyToken || !challenge) {
      return NextResponse.json(
        {
          error: "Missing required challenge query parameters.",
        },
        { status: 400 },
      );
    }

    if (verifyToken !== expectedToken) {
      return NextResponse.json(
        {
          error: "Webhook verification token mismatch.",
        },
        { status: 403 },
      );
    }

    return new NextResponse(challenge, {
      status: 200,
      headers: {
        "content-type": "text/plain",
      },
    });
  });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return withRequestContext(request, "POST /api/webhooks/meta", async () => {
    const rawBody = await request.text();

    try {
      verifyMetaWebhookSignatureOrThrow(
        rawBody,
        request.headers.get("x-hub-signature-256"),
      );
    } catch (error) {
      if (error instanceof MetaSignatureVerificationError) {
        return NextResponse.json(
          {
            error: error.message,
          },
          { status: 401 },
        );
      }

      return NextResponse.json(
        {
          error: "Webhook signature verification failed.",
        },
        { status: 401 },
      );
    }

    try {
      const summary = await ingestionService.ingest(
        rawBody,
        buildHeadersSnapshot(request.headers),
      );

      return NextResponse.json({
        ok: true,
        summary,
      });
    } catch (error) {
      if (error instanceof MetaPayloadValidationError) {
        return NextResponse.json(
          {
            error: error.message,
          },
          { status: 400 },
        );
      }

      logError("meta.webhook.ingestion_failed", {
        error: error instanceof Error ? error.message : String(error),
      });

      return NextResponse.json(
        {
          error: "Meta webhook ingestion failed unexpectedly.",
        },
        { status: 500 },
      );
    }
  });
}

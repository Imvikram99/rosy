import { randomUUID } from "node:crypto";

import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createHubSpotSyncService } from "@/crm-sync/service-factory";
import { recordAuditEvent } from "@/lib/audit/record-audit-event";
import { getApiUser } from "@/lib/auth/api-auth";
import { prisma } from "@/lib/db";
import { withRequestContext } from "@/lib/request-context";
import { userHasWorkspaceAccess } from "@/lib/repositories/workspace-repository";

export const runtime = "nodejs";

const syncRequestSchema = z.object({
  workspaceId: z.string().min(1),
  conversationItemId: z.string().min(1),
  markQualified: z.boolean().optional().default(true),
  contactName: z.string().min(1).max(200).optional(),
  email: z.string().email().optional(),
  phone: z.string().min(4).max(40).optional(),
  qualificationJson: z.record(z.unknown()).optional(),
});

export async function POST(request: NextRequest): Promise<Response> {
  return withRequestContext(request, "POST /api/crm/sync/hubspot", async (context) => {
    const user = await getApiUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const payload = await request.json().catch(() => null);
    const parsed = syncRequestSchema.safeParse(payload);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid sync payload" }, { status: 400 });
    }

    const {
      workspaceId,
      conversationItemId,
      markQualified,
      contactName,
      email,
      phone,
      qualificationJson,
    } = parsed.data;

    const hasAccess = await userHasWorkspaceAccess(user.id, workspaceId);
    if (!hasAccess) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const conversation = await prisma.conversationItem.findFirst({
      where: {
        id: conversationItemId,
        workspaceId,
      },
      select: {
        id: true,
        status: true,
      },
    });

    if (!conversation) {
      return NextResponse.json({ error: "Conversation item not found" }, { status: 404 });
    }

    const qualification = await prisma.qualificationRecord.findUnique({
      where: {
        conversationItemId,
      },
    });

    const shouldUpsertQualification =
      !qualification ||
      Boolean(contactName) ||
      Boolean(email) ||
      Boolean(phone) ||
      Boolean(qualificationJson);

    if (shouldUpsertQualification) {
      const qualificationPayload = (
        qualificationJson ??
        qualification?.qualificationJson ??
        {}
      ) as Prisma.InputJsonValue;

      await prisma.qualificationRecord.upsert({
        where: {
          conversationItemId,
        },
        update: {
          contactName: contactName ?? qualification?.contactName,
          email: email ?? qualification?.email,
          phone: phone ?? qualification?.phone,
          qualificationJson: qualificationPayload,
        },
        create: {
          id: randomUUID(),
          conversationItemId,
          contactName,
          email,
          phone,
          qualificationJson: qualificationPayload,
        },
      });
    }

    if (markQualified && conversation.status !== "QUALIFIED" && conversation.status !== "CRM_SYNCED") {
      await prisma.conversationItem.update({
        where: {
          id: conversationItemId,
        },
        data: {
          status: "QUALIFIED",
          lastActionAt: new Date(),
        },
      });

      await recordAuditEvent({
        workspaceId,
        conversationItemId,
        eventName: "conversation_marked_qualified",
        actorType: "USER",
        actorId: user.id,
        requestId: context.requestId,
        correlationId: context.correlationId,
        metadata: {
          source: "api.crm.sync.hubspot",
        },
      });
    }

    try {
      const result = await createHubSpotSyncService().syncQualifiedConversation({
        workspaceId,
        conversationItemId,
      });

      return NextResponse.json({
        ok: true,
        result,
      });
    } catch (error) {
      return NextResponse.json(
        {
          error: error instanceof Error ? error.message : "HubSpot sync failed",
        },
        { status: 500 },
      );
    }
  });
}

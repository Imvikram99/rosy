import { type AuditActorType, type Prisma, type PrismaClient } from "@prisma/client";

import { prisma } from "@/lib/db";
import { getObservabilityContext } from "@/observability/context";

type DbClient = Prisma.TransactionClient | PrismaClient;

export type RecordAuditEventInput = {
  workspaceId: string;
  conversationItemId?: string;
  eventName: string;
  actorType: AuditActorType;
  actorId?: string;
  requestId?: string;
  correlationId?: string;
  metadata?: Prisma.InputJsonValue;
};

export async function recordAuditEvent(
  input: RecordAuditEventInput,
  dbClient: DbClient = prisma
) {
  const context = getObservabilityContext();

  return dbClient.auditEvent.create({
    data: {
      workspaceId: input.workspaceId,
      conversationItemId: input.conversationItemId,
      eventName: input.eventName,
      actorType: input.actorType,
      actorId: input.actorId,
      requestId: input.requestId ?? context?.requestId,
      correlationId: input.correlationId ?? context?.correlationId,
      metadataJson: input.metadata
    }
  });
}

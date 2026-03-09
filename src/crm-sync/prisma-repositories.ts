import {
  type AuditActorType,
  type ConversationItemStatus,
  Prisma,
  type PrismaClient,
  type Prisma as PrismaNamespace,
} from "@prisma/client";

import {
  type AttributionRepository,
  type AuditEventRepository,
  type ContactMappingRepository,
  type ConversationItemRepository,
  type CrmSyncRepository,
  type IntegrationConnectionRepository,
  type QualificationRecordRepository,
} from "@/domain/repositories";
import type {
  AttributionRecord,
  AuditEvent,
  ContactMapping,
  ConversationItem,
  CrmSyncOperation,
  CrmSyncRecord,
  CrmSyncStatus,
  IntegrationConnection,
  QualificationRecord,
} from "@/domain/types";
import { decryptSecret } from "@/lib/crypto/secrets";
import { prisma } from "@/lib/db";
import { upsertIntegrationConnection } from "@/lib/repositories/integration-repository";

type DbClient = PrismaNamespace.TransactionClient | PrismaClient;

function asObject(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }

  return value as Record<string, unknown>;
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

function extractSourceText(payloadJson: Prisma.JsonValue): string {
  const payload = asObject(payloadJson);

  if (!payload) {
    return "";
  }

  const candidates = [
    payload.text,
    payload.message,
    asObject(payload.rawEvent)?.text,
    asObject(payload.rawEvent)?.message,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === "string") {
      return candidate;
    }
  }

  return "";
}

function toDomainConversationStatus(status: ConversationItemStatus): ConversationItem["status"] {
  switch (status) {
    case "NEW":
      return "new";
    case "CLASSIFIED":
      return "classified";
    case "AWAITING_APPROVAL":
      return "awaiting_approval";
    case "MANUAL_REVIEW":
      return "manual_review";
    case "READY_TO_SEND":
      return "ready_to_send";
    case "SENT":
      return "sent";
    case "QUALIFIED":
      return "qualified";
    case "CRM_SYNCED":
      return "crm_synced";
    case "FAILED":
      return "failed";
    case "CLOSED":
      return "closed";
    default:
      return "new";
  }
}

function toPrismaConversationStatus(status: ConversationItem["status"]): ConversationItemStatus {
  switch (status) {
    case "new":
      return "NEW";
    case "classified":
      return "CLASSIFIED";
    case "awaiting_approval":
      return "AWAITING_APPROVAL";
    case "manual_review":
      return "MANUAL_REVIEW";
    case "ready_to_send":
      return "READY_TO_SEND";
    case "sent":
      return "SENT";
    case "qualified":
      return "QUALIFIED";
    case "crm_synced":
      return "CRM_SYNCED";
    case "failed":
      return "FAILED";
    case "closed":
      return "CLOSED";
    default:
      return "NEW";
  }
}

function toPrismaCrmSyncOperation(operation: CrmSyncOperation) {
  switch (operation) {
    case "create":
      return "CREATE" as const;
    case "update":
      return "UPDATE" as const;
    case "note_create":
      return "NOTE_CREATE" as const;
    case "associate":
      return "ASSOCIATE" as const;
    default:
      return "CREATE" as const;
  }
}

function toDomainCrmSyncOperation(operation: string): CrmSyncOperation {
  switch (operation) {
    case "CREATE":
      return "create";
    case "UPDATE":
      return "update";
    case "NOTE_CREATE":
      return "note_create";
    case "ASSOCIATE":
      return "associate";
    default:
      return "create";
  }
}

function toPrismaCrmSyncStatus(status: CrmSyncStatus) {
  switch (status) {
    case "success":
      return "SUCCESS" as const;
    case "failed":
      return "FAILED" as const;
    case "skipped":
      return "SUCCESS" as const;
    default:
      return "PENDING" as const;
  }
}

function toDomainCrmSyncStatus(status: string): CrmSyncStatus {
  switch (status) {
    case "SUCCESS":
      return "success";
    case "FAILED":
      return "failed";
    case "PENDING":
    case "RETRYING":
    default:
      return "skipped";
  }
}

function toPrismaAttributionStatus(status: AttributionRecord["attributionStatus"]) {
  switch (status) {
    case "synced":
      return "ATTRIBUTED" as const;
    case "partial":
      return "PENDING" as const;
    case "failed":
      return "FAILED" as const;
    default:
      return "PENDING" as const;
  }
}

function toDomainAttributionStatus(status: string): AttributionRecord["attributionStatus"] {
  switch (status) {
    case "ATTRIBUTED":
      return "synced";
    case "FAILED":
      return "failed";
    case "PENDING":
    default:
      return "partial";
  }
}

function toDomainActorType(actorType: AuditActorType): AuditEvent["actorType"] {
  switch (actorType) {
    case "USER":
      return "user";
    case "SYSTEM":
      return "system";
    case "WORKER":
    default:
      return "worker";
  }
}

function toPrismaActorType(actorType: AuditEvent["actorType"]): AuditActorType {
  switch (actorType) {
    case "user":
      return "USER";
    case "system":
      return "SYSTEM";
    case "worker":
      return "WORKER";
    default:
      return "SYSTEM";
  }
}

function mapConversationItem(
  item: Prisma.ConversationItemGetPayload<{
    include: {
      inboundEvent: true;
    };
  }>,
): ConversationItem {
  const metadata = asObject(item.metadataJson);
  const sourceEventType =
    readString(metadata?.sourceEventType) ??
    (item.inboundEvent.eventType === "comment_reply"
      ? "comment_reply"
      : item.inboundEvent.eventType === "comment"
        ? "comment"
        : "dm");

  const sourceTextSnapshot =
    readString(metadata?.sourceTextSnapshot) ?? extractSourceText(item.inboundEvent.payloadJson);

  return {
    id: item.id,
    workspaceId: item.workspaceId,
    inboundEventId: item.inboundEventId,
    status: toDomainConversationStatus(item.status),
    sourcePlatform: "instagram",
    sourceAccountId: readString(metadata?.sourceAccountId) ?? item.inboundEvent.externalAccountId ?? "",
    sourceEventType:
      sourceEventType === "comment" || sourceEventType === "comment_reply" ? sourceEventType : "dm",
    sourceTextSnapshot,
    externalUserId: item.inboundEvent.externalUserId ?? undefined,
    intentLabel: item.intentLabel ?? "unknown",
    occurredAt: item.inboundEvent.occurredAt,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

function mapHubSpotConnection(
  connection: {
    id: string;
    workspaceId: string;
    externalAccountId: string | null;
    accessTokenEncrypted: string | null;
    refreshTokenEncrypted: string | null;
    expiresAt: Date | null;
    metadataJson: Prisma.JsonValue | null;
    createdAt: Date;
    updatedAt: Date;
  },
): IntegrationConnection | null {
  if (!connection.accessTokenEncrypted) {
    return null;
  }

  const metadata = asObject(connection.metadataJson);
  const scopeValues = Array.isArray(metadata?.scopes)
    ? metadata.scopes.filter((scope): scope is string => typeof scope === "string")
    : [];

  return {
    id: connection.id,
    workspaceId: connection.workspaceId,
    provider: "hubspot",
    externalAccountId: connection.externalAccountId ?? "",
    status: "active",
    accessToken: decryptSecret(connection.accessTokenEncrypted),
    refreshToken: connection.refreshTokenEncrypted
      ? decryptSecret(connection.refreshTokenEncrypted)
      : "",
    expiresAt: connection.expiresAt ?? new Date(0),
    scopes: scopeValues,
    createdAt: connection.createdAt,
    updatedAt: connection.updatedAt,
  };
}

export class PrismaIntegrationConnectionRepository implements IntegrationConnectionRepository {
  constructor(private readonly db: DbClient = prisma) {}

  async getActiveHubSpotConnection(workspaceId: string): Promise<IntegrationConnection | null> {
    const connection = await this.db.integrationConnection.findFirst({
      where: {
        workspaceId,
        provider: "HUBSPOT",
        status: "CONNECTED",
        accessTokenEncrypted: {
          not: null,
        },
      },
      orderBy: {
        updatedAt: "desc",
      },
    });

    if (!connection?.accessTokenEncrypted) {
      return null;
    }

    return mapHubSpotConnection(connection);
  }

  async upsertHubSpotConnection(connection: IntegrationConnection): Promise<IntegrationConnection> {
    const persisted = await upsertIntegrationConnection({
      workspaceId: connection.workspaceId,
      provider: "HUBSPOT",
      externalAccountId: connection.externalAccountId || undefined,
      status: "CONNECTED",
      accessToken: connection.accessToken,
      refreshToken: connection.refreshToken,
      expiresAt: connection.expiresAt,
      metadataJson: {
        scopes: connection.scopes,
      },
    });

    const mapped = mapHubSpotConnection(persisted);
    if (!mapped) {
      throw new Error("Persisted HubSpot connection is missing an access token.");
    }

    return mapped;
  }
}

export class PrismaConversationItemRepository implements ConversationItemRepository {
  constructor(private readonly db: DbClient = prisma) {}

  async getById(workspaceId: string, conversationItemId: string): Promise<ConversationItem | null> {
    const item = await this.db.conversationItem.findFirst({
      where: {
        id: conversationItemId,
        workspaceId,
      },
      include: {
        inboundEvent: true,
      },
    });

    if (!item) {
      return null;
    }

    return mapConversationItem(item);
  }

  async listByWorkspaceId(workspaceId: string): Promise<ConversationItem[]> {
    const items = await this.db.conversationItem.findMany({
      where: {
        workspaceId,
      },
      include: {
        inboundEvent: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return items.map(mapConversationItem);
  }

  async upsert(item: ConversationItem): Promise<void> {
    await this.db.conversationItem.upsert({
      where: {
        id: item.id,
      },
      update: {
        status: toPrismaConversationStatus(item.status),
        intentLabel: item.intentLabel,
        lastActionAt: item.updatedAt,
        metadataJson: {
          sourcePlatform: item.sourcePlatform,
          sourceEventType: item.sourceEventType,
          sourceAccountId: item.sourceAccountId,
          sourceTextSnapshot: item.sourceTextSnapshot,
        },
      },
      create: {
        id: item.id,
        workspaceId: item.workspaceId,
        inboundEventId: item.inboundEventId,
        status: toPrismaConversationStatus(item.status),
        intentLabel: item.intentLabel,
        requiresApproval: true,
        priority: 3,
        lastActionAt: item.updatedAt,
        metadataJson: {
          sourcePlatform: item.sourcePlatform,
          sourceEventType: item.sourceEventType,
          sourceAccountId: item.sourceAccountId,
          sourceTextSnapshot: item.sourceTextSnapshot,
        },
      },
    });
  }
}

export class PrismaQualificationRecordRepository implements QualificationRecordRepository {
  constructor(private readonly db: DbClient = prisma) {}

  async getLatestByConversationItemId(
    workspaceId: string,
    conversationItemId: string,
  ): Promise<QualificationRecord | null> {
    const record = await this.db.qualificationRecord.findFirst({
      where: {
        conversationItemId,
        conversationItem: {
          workspaceId,
        },
      },
      orderBy: {
        updatedAt: "desc",
      },
    });

    if (!record) {
      return null;
    }

    return {
      id: record.id,
      workspaceId,
      conversationItemId: record.conversationItemId,
      contactName: record.contactName ?? undefined,
      email: record.email ?? undefined,
      phone: record.phone ?? undefined,
      qualificationJson: (asObject(record.qualificationJson) ?? {}) as Record<string, unknown>,
      createdAt: record.createdAt,
    };
  }

  async upsert(record: QualificationRecord): Promise<void> {
    await this.db.qualificationRecord.upsert({
      where: {
        conversationItemId: record.conversationItemId,
      },
      update: {
        contactName: record.contactName,
        email: record.email,
        phone: record.phone,
        qualificationJson: record.qualificationJson as Prisma.InputJsonValue,
      },
      create: {
        id: record.id,
        conversationItemId: record.conversationItemId,
        contactName: record.contactName,
        email: record.email,
        phone: record.phone,
        qualificationJson: record.qualificationJson as Prisma.InputJsonValue,
      },
    });
  }
}

export class PrismaContactMappingRepository implements ContactMappingRepository {
  constructor(private readonly db: DbClient = prisma) {}

  async findByExternalUserId(workspaceId: string, externalUserId: string): Promise<ContactMapping | null> {
    const record = await this.db.crmSyncRecord.findFirst({
      where: {
        workspaceId,
        provider: "HUBSPOT",
        status: "SUCCESS",
        targetObjectType: "contact",
        conversationItem: {
          inboundEvent: {
            externalUserId,
          },
        },
      },
      orderBy: {
        attemptedAt: "desc",
      },
      select: {
        targetObjectId: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!record?.targetObjectId) {
      return null;
    }

    return {
      id: `map:${workspaceId}:${externalUserId}`,
      workspaceId,
      externalUserId,
      crmContactId: record.targetObjectId,
      provider: "hubspot",
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }

  async upsert(): Promise<void> {
    // Contact mapping is inferred from successful CRM sync records in the MVP.
  }
}

export class PrismaCrmSyncRepository implements CrmSyncRepository {
  constructor(private readonly db: DbClient = prisma) {}

  async findSuccessfulByFingerprint(
    workspaceId: string,
    requestFingerprint: string,
  ): Promise<CrmSyncRecord | null> {
    const record = await this.db.crmSyncRecord.findFirst({
      where: {
        workspaceId,
        provider: "HUBSPOT",
        requestFingerprint,
        status: "SUCCESS",
      },
      orderBy: {
        attemptedAt: "desc",
      },
    });

    if (!record?.targetObjectId) {
      return null;
    }

    return {
      id: record.id,
      workspaceId: record.workspaceId,
      conversationItemId: record.conversationItemId,
      provider: "hubspot",
      targetObjectType: toDomainTargetObjectType(record.targetObjectType),
      targetObjectId: record.targetObjectId,
      operation: toDomainCrmSyncOperation(record.operation),
      status: toDomainCrmSyncStatus(record.status),
      requestFingerprint: record.requestFingerprint,
      errorCode: record.errorCode ?? undefined,
      errorMessage: record.errorMessage ?? undefined,
      attemptedAt: record.attemptedAt,
    };
  }

  async listByConversationItemId(workspaceId: string, conversationItemId: string): Promise<CrmSyncRecord[]> {
    const records = await this.db.crmSyncRecord.findMany({
      where: {
        workspaceId,
        conversationItemId,
        provider: "HUBSPOT",
      },
      orderBy: {
        attemptedAt: "asc",
      },
    });

    return records
      .filter((record) => Boolean(record.targetObjectId))
      .map((record) => ({
        id: record.id,
        workspaceId: record.workspaceId,
        conversationItemId: record.conversationItemId,
        provider: "hubspot",
        targetObjectType: toDomainTargetObjectType(record.targetObjectType),
        targetObjectId: record.targetObjectId ?? "",
        operation: toDomainCrmSyncOperation(record.operation),
        status: toDomainCrmSyncStatus(record.status),
        requestFingerprint: record.requestFingerprint,
        errorCode: record.errorCode ?? undefined,
        errorMessage: record.errorMessage ?? undefined,
        attemptedAt: record.attemptedAt,
      }));
  }

  async create(record: CrmSyncRecord): Promise<void> {
    try {
      await this.db.crmSyncRecord.create({
        data: {
          id: record.id,
          workspaceId: record.workspaceId,
          conversationItemId: record.conversationItemId,
          provider: "HUBSPOT",
          targetObjectType: record.targetObjectType,
          targetObjectId: record.targetObjectId || null,
          operation: toPrismaCrmSyncOperation(record.operation),
          status: toPrismaCrmSyncStatus(record.status),
          requestFingerprint: record.requestFingerprint,
          errorCode: record.errorCode,
          errorMessage: record.errorMessage,
          attemptedAt: record.attemptedAt,
        },
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        return;
      }

      throw error;
    }
  }
}

export class PrismaAttributionRepository implements AttributionRepository {
  constructor(private readonly db: DbClient = prisma) {}

  async findByConversationItemId(
    workspaceId: string,
    conversationItemId: string,
  ): Promise<AttributionRecord | null> {
    const record = await this.db.attributionRecord.findFirst({
      where: {
        workspaceId,
        conversationItemId,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    if (!record) {
      return null;
    }

    return this.mapRecord(record);
  }

  async getById(workspaceId: string, attributionRecordId: string): Promise<AttributionRecord | null> {
    const record = await this.db.attributionRecord.findFirst({
      where: {
        id: attributionRecordId,
        workspaceId,
      },
    });

    if (!record) {
      return null;
    }

    return this.mapRecord(record);
  }

  async listByWorkspaceId(workspaceId: string): Promise<AttributionRecord[]> {
    const records = await this.db.attributionRecord.findMany({
      where: {
        workspaceId,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return Promise.all(records.map((record) => this.mapRecord(record)));
  }

  async upsert(record: AttributionRecord): Promise<void> {
    const existing = await this.db.attributionRecord.findFirst({
      where: {
        workspaceId: record.workspaceId,
        conversationItemId: record.conversationItemId,
      },
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
      },
    });

    if (existing) {
      await this.db.attributionRecord.update({
        where: {
          id: existing.id,
        },
        data: {
          sourcePlatform: record.sourcePlatform,
          sourceAccountId: record.sourceAccountId || null,
          sourceEventType: record.sourceEventType,
          crmContactId: record.crmContactId || null,
          attributionStatus: toPrismaAttributionStatus(record.attributionStatus),
        },
      });
      return;
    }

    await this.db.attributionRecord.create({
      data: {
        id: record.id,
        workspaceId: record.workspaceId,
        conversationItemId: record.conversationItemId,
        sourcePlatform: record.sourcePlatform,
        sourceAccountId: record.sourceAccountId || null,
        sourceEventType: record.sourceEventType,
        crmContactId: record.crmContactId || null,
        attributionStatus: toPrismaAttributionStatus(record.attributionStatus),
      },
    });
  }

  private async mapRecord(
    record: Prisma.AttributionRecordGetPayload<{}>,
  ): Promise<AttributionRecord> {
    const noteRecord = await this.db.crmSyncRecord.findFirst({
      where: {
        workspaceId: record.workspaceId,
        conversationItemId: record.conversationItemId,
        provider: "HUBSPOT",
        operation: "NOTE_CREATE",
        status: "SUCCESS",
        targetObjectId: {
          not: null,
        },
      },
      orderBy: {
        attemptedAt: "desc",
      },
      select: {
        targetObjectId: true,
      },
    });

    return {
      id: record.id,
      workspaceId: record.workspaceId,
      conversationItemId: record.conversationItemId,
      sourcePlatform: "instagram",
      sourceAccountId: record.sourceAccountId ?? "",
      sourceEventType:
        record.sourceEventType === "comment" || record.sourceEventType === "comment_reply"
          ? record.sourceEventType
          : "dm",
      crmContactId: record.crmContactId ?? "",
      crmNoteId: noteRecord?.targetObjectId ?? undefined,
      attributionStatus: toDomainAttributionStatus(record.attributionStatus),
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }
}

export class PrismaAuditEventRepository implements AuditEventRepository {
  constructor(private readonly db: DbClient = prisma) {}

  async create(event: AuditEvent): Promise<void> {
    await this.db.auditEvent.create({
      data: {
        id: event.id,
        workspaceId: event.workspaceId,
        conversationItemId: event.conversationItemId,
        eventName: event.eventName,
        actorType: toPrismaActorType(event.actorType),
        actorId: event.actorId,
        requestId: event.requestId,
        correlationId: event.correlationId,
        metadataJson: event.metadataJson as Prisma.InputJsonValue,
        createdAt: event.createdAt,
      },
    });
  }

  async listByConversationItemId(workspaceId: string, conversationItemId: string): Promise<AuditEvent[]> {
    const events = await this.db.auditEvent.findMany({
      where: {
        workspaceId,
        conversationItemId,
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    return events.map((event) => ({
      id: event.id,
      workspaceId: event.workspaceId,
      conversationItemId: event.conversationItemId ?? conversationItemId,
      eventName: event.eventName,
      actorType: toDomainActorType(event.actorType),
      actorId: event.actorId ?? "unknown",
      requestId: event.requestId ?? undefined,
      correlationId: event.correlationId ?? undefined,
      metadataJson: (asObject(event.metadataJson) ?? {}) as Record<string, unknown>,
      createdAt: event.createdAt,
    }));
  }
}

function toDomainTargetObjectType(value: string): CrmSyncRecord["targetObjectType"] {
  if (value === "note") {
    return "note";
  }

  if (value === "association") {
    return "association";
  }

  return "contact";
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    !!error &&
    typeof error === "object" &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

-- Enums
CREATE TYPE "UserRole" AS ENUM ('OWNER', 'ADMIN', 'OPERATOR');
CREATE TYPE "WorkspaceMembershipRole" AS ENUM ('OWNER', 'ADMIN', 'OPERATOR');
CREATE TYPE "Provider" AS ENUM ('META', 'HUBSPOT');
CREATE TYPE "IntegrationStatus" AS ENUM ('CONNECTED', 'DISCONNECTED', 'ERROR', 'NEEDS_REAUTH');
CREATE TYPE "ConversationItemStatus" AS ENUM (
  'NEW',
  'CLASSIFIED',
  'AWAITING_APPROVAL',
  'MANUAL_REVIEW',
  'READY_TO_SEND',
  'SENT',
  'QUALIFIED',
  'CRM_SYNCED',
  'FAILED',
  'CLOSED'
);
CREATE TYPE "WorkflowRunState" AS ENUM (
  'QUEUED',
  'RUNNING',
  'WAITING_FOR_APPROVAL',
  'RETRYING',
  'COMPLETED',
  'FAILED',
  'DEAD_LETTER'
);
CREATE TYPE "DraftReplySource" AS ENUM ('TEMPLATE', 'LLM', 'MANUAL');
CREATE TYPE "DraftReplyApprovalStatus" AS ENUM ('DRAFT', 'AWAITING_APPROVAL', 'APPROVED', 'REJECTED', 'SENT');
CREATE TYPE "CrmSyncOperation" AS ENUM ('CREATE', 'UPDATE', 'NOTE_CREATE', 'ASSOCIATE');
CREATE TYPE "CrmSyncStatus" AS ENUM ('PENDING', 'SUCCESS', 'FAILED', 'RETRYING');
CREATE TYPE "AttributionStatus" AS ENUM ('PENDING', 'ATTRIBUTED', 'FAILED');
CREATE TYPE "AuditActorType" AS ENUM ('SYSTEM', 'USER', 'WORKER');

-- Tables
CREATE TABLE "User" (
  "id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "name" TEXT,
  "role" "UserRole" NOT NULL DEFAULT 'OPERATOR',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Workspace" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "ownerUserId" TEXT NOT NULL,
  "settingsJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Workspace_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WorkspaceMembership" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "role" "WorkspaceMembershipRole" NOT NULL DEFAULT 'OPERATOR',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WorkspaceMembership_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Session" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "lastSeenAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "IntegrationConnection" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "provider" "Provider" NOT NULL,
  "externalAccountId" TEXT,
  "status" "IntegrationStatus" NOT NULL DEFAULT 'DISCONNECTED',
  "accessTokenEncrypted" TEXT,
  "refreshTokenEncrypted" TEXT,
  "expiresAt" TIMESTAMP(3),
  "capabilitiesJson" JSONB,
  "metadataJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "IntegrationConnection_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RawWebhookEvent" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT,
  "provider" "Provider" NOT NULL,
  "externalAccountId" TEXT,
  "providerEventId" TEXT,
  "dedupeKey" TEXT NOT NULL,
  "payloadJson" JSONB NOT NULL,
  "headersJson" JSONB,
  "normalizationStatus" TEXT NOT NULL DEFAULT 'pending',
  "normalizedAt" TIMESTAMP(3),
  "errorMessage" TEXT,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RawWebhookEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "InboundEvent" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "rawWebhookEventId" TEXT,
  "provider" "Provider" NOT NULL,
  "providerEventId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "externalAccountId" TEXT,
  "externalThreadId" TEXT,
  "externalMessageId" TEXT,
  "externalUserId" TEXT,
  "payloadJson" JSONB NOT NULL,
  "occurredAt" TIMESTAMP(3) NOT NULL,
  "ingestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "dedupeKey" TEXT NOT NULL,
  CONSTRAINT "InboundEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ConversationItem" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "inboundEventId" TEXT NOT NULL,
  "status" "ConversationItemStatus" NOT NULL DEFAULT 'NEW',
  "priority" INTEGER NOT NULL DEFAULT 3,
  "assignedUserId" TEXT,
  "intentLabel" TEXT,
  "intentConfidence" DECIMAL(5,4),
  "requiresApproval" BOOLEAN NOT NULL DEFAULT true,
  "lastActionAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "metadataJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ConversationItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WorkflowRun" (
  "id" TEXT NOT NULL,
  "conversationItemId" TEXT NOT NULL,
  "workflowTemplateKey" TEXT NOT NULL,
  "state" "WorkflowRunState" NOT NULL DEFAULT 'QUEUED',
  "attemptCount" INTEGER NOT NULL DEFAULT 0,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  "failedAt" TIMESTAMP(3),
  "errorMessage" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WorkflowRun_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DraftReply" (
  "id" TEXT NOT NULL,
  "conversationItemId" TEXT NOT NULL,
  "source" "DraftReplySource" NOT NULL,
  "draftText" TEXT NOT NULL,
  "finalText" TEXT,
  "approvalStatus" "DraftReplyApprovalStatus" NOT NULL DEFAULT 'DRAFT',
  "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "approvedBy" TEXT,
  "sentAt" TIMESTAMP(3),
  "promptVersion" TEXT,
  "metadataJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DraftReply_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "QualificationRecord" (
  "id" TEXT NOT NULL,
  "conversationItemId" TEXT NOT NULL,
  "contactName" TEXT,
  "email" TEXT,
  "phone" TEXT,
  "qualificationJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QualificationRecord_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CrmSyncRecord" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "conversationItemId" TEXT NOT NULL,
  "provider" "Provider" NOT NULL,
  "targetObjectType" TEXT NOT NULL,
  "targetObjectId" TEXT,
  "operation" "CrmSyncOperation" NOT NULL,
  "status" "CrmSyncStatus" NOT NULL DEFAULT 'PENDING',
  "requestFingerprint" TEXT NOT NULL,
  "errorCode" TEXT,
  "errorMessage" TEXT,
  "attemptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CrmSyncRecord_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AttributionRecord" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "conversationItemId" TEXT NOT NULL,
  "sourcePlatform" TEXT NOT NULL,
  "sourceAccountId" TEXT,
  "sourceEventType" TEXT NOT NULL,
  "crmContactId" TEXT,
  "attributionStatus" "AttributionStatus" NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AttributionRecord_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuditEvent" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "conversationItemId" TEXT,
  "eventName" TEXT NOT NULL,
  "actorType" "AuditActorType" NOT NULL,
  "actorId" TEXT,
  "correlationId" TEXT,
  "requestId" TEXT,
  "metadataJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

-- Uniques
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "WorkspaceMembership_workspaceId_userId_key" ON "WorkspaceMembership"("workspaceId", "userId");
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");
CREATE UNIQUE INDEX "IntegrationConnection_workspaceId_provider_externalAccountId_key" ON "IntegrationConnection"("workspaceId", "provider", "externalAccountId");
CREATE UNIQUE INDEX "RawWebhookEvent_dedupeKey_key" ON "RawWebhookEvent"("dedupeKey");
CREATE UNIQUE INDEX "InboundEvent_rawWebhookEventId_key" ON "InboundEvent"("rawWebhookEventId");
CREATE UNIQUE INDEX "InboundEvent_dedupeKey_key" ON "InboundEvent"("dedupeKey");
CREATE UNIQUE INDEX "InboundEvent_workspaceId_provider_providerEventId_key" ON "InboundEvent"("workspaceId", "provider", "providerEventId");
CREATE UNIQUE INDEX "ConversationItem_inboundEventId_key" ON "ConversationItem"("inboundEventId");
CREATE UNIQUE INDEX "QualificationRecord_conversationItemId_key" ON "QualificationRecord"("conversationItemId");
CREATE UNIQUE INDEX "CrmSyncRecord_workspaceId_provider_requestFingerprint_key" ON "CrmSyncRecord"("workspaceId", "provider", "requestFingerprint");

-- Indexes
CREATE INDEX "WorkspaceMembership_userId_idx" ON "WorkspaceMembership"("userId");
CREATE INDEX "Session_userId_idx" ON "Session"("userId");
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");
CREATE INDEX "IntegrationConnection_workspaceId_provider_idx" ON "IntegrationConnection"("workspaceId", "provider");
CREATE INDEX "IntegrationConnection_workspaceId_status_idx" ON "IntegrationConnection"("workspaceId", "status");
CREATE INDEX "RawWebhookEvent_provider_providerEventId_idx" ON "RawWebhookEvent"("provider", "providerEventId");
CREATE INDEX "RawWebhookEvent_workspaceId_receivedAt_idx" ON "RawWebhookEvent"("workspaceId", "receivedAt");
CREATE INDEX "InboundEvent_workspaceId_occurredAt_idx" ON "InboundEvent"("workspaceId", "occurredAt");
CREATE INDEX "InboundEvent_workspaceId_externalThreadId_idx" ON "InboundEvent"("workspaceId", "externalThreadId");
CREATE INDEX "ConversationItem_workspaceId_status_lastActionAt_idx" ON "ConversationItem"("workspaceId", "status", "lastActionAt");
CREATE INDEX "ConversationItem_workspaceId_assignedUserId_idx" ON "ConversationItem"("workspaceId", "assignedUserId");
CREATE INDEX "WorkflowRun_conversationItemId_state_idx" ON "WorkflowRun"("conversationItemId", "state");
CREATE INDEX "WorkflowRun_state_createdAt_idx" ON "WorkflowRun"("state", "createdAt");
CREATE INDEX "DraftReply_conversationItemId_approvalStatus_idx" ON "DraftReply"("conversationItemId", "approvalStatus");
CREATE INDEX "DraftReply_sentAt_idx" ON "DraftReply"("sentAt");
CREATE INDEX "QualificationRecord_email_idx" ON "QualificationRecord"("email");
CREATE INDEX "QualificationRecord_phone_idx" ON "QualificationRecord"("phone");
CREATE INDEX "CrmSyncRecord_workspaceId_status_attemptedAt_idx" ON "CrmSyncRecord"("workspaceId", "status", "attemptedAt");
CREATE INDEX "CrmSyncRecord_conversationItemId_idx" ON "CrmSyncRecord"("conversationItemId");
CREATE INDEX "AttributionRecord_workspaceId_createdAt_idx" ON "AttributionRecord"("workspaceId", "createdAt");
CREATE INDEX "AttributionRecord_conversationItemId_idx" ON "AttributionRecord"("conversationItemId");
CREATE INDEX "AuditEvent_workspaceId_createdAt_idx" ON "AuditEvent"("workspaceId", "createdAt");
CREATE INDEX "AuditEvent_workspaceId_conversationItemId_createdAt_idx" ON "AuditEvent"("workspaceId", "conversationItemId", "createdAt");

-- Foreign keys
ALTER TABLE "Workspace"
  ADD CONSTRAINT "Workspace_ownerUserId_fkey"
  FOREIGN KEY ("ownerUserId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "WorkspaceMembership"
  ADD CONSTRAINT "WorkspaceMembership_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "WorkspaceMembership"
  ADD CONSTRAINT "WorkspaceMembership_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Session"
  ADD CONSTRAINT "Session_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "IntegrationConnection"
  ADD CONSTRAINT "IntegrationConnection_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RawWebhookEvent"
  ADD CONSTRAINT "RawWebhookEvent_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "InboundEvent"
  ADD CONSTRAINT "InboundEvent_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "InboundEvent"
  ADD CONSTRAINT "InboundEvent_rawWebhookEventId_fkey"
  FOREIGN KEY ("rawWebhookEventId") REFERENCES "RawWebhookEvent"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ConversationItem"
  ADD CONSTRAINT "ConversationItem_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ConversationItem"
  ADD CONSTRAINT "ConversationItem_inboundEventId_fkey"
  FOREIGN KEY ("inboundEventId") REFERENCES "InboundEvent"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ConversationItem"
  ADD CONSTRAINT "ConversationItem_assignedUserId_fkey"
  FOREIGN KEY ("assignedUserId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "WorkflowRun"
  ADD CONSTRAINT "WorkflowRun_conversationItemId_fkey"
  FOREIGN KEY ("conversationItemId") REFERENCES "ConversationItem"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DraftReply"
  ADD CONSTRAINT "DraftReply_conversationItemId_fkey"
  FOREIGN KEY ("conversationItemId") REFERENCES "ConversationItem"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DraftReply"
  ADD CONSTRAINT "DraftReply_approvedBy_fkey"
  FOREIGN KEY ("approvedBy") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "QualificationRecord"
  ADD CONSTRAINT "QualificationRecord_conversationItemId_fkey"
  FOREIGN KEY ("conversationItemId") REFERENCES "ConversationItem"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CrmSyncRecord"
  ADD CONSTRAINT "CrmSyncRecord_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CrmSyncRecord"
  ADD CONSTRAINT "CrmSyncRecord_conversationItemId_fkey"
  FOREIGN KEY ("conversationItemId") REFERENCES "ConversationItem"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AttributionRecord"
  ADD CONSTRAINT "AttributionRecord_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AttributionRecord"
  ADD CONSTRAINT "AttributionRecord_conversationItemId_fkey"
  FOREIGN KEY ("conversationItemId") REFERENCES "ConversationItem"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AuditEvent"
  ADD CONSTRAINT "AuditEvent_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AuditEvent"
  ADD CONSTRAINT "AuditEvent_conversationItemId_fkey"
  FOREIGN KEY ("conversationItemId") REFERENCES "ConversationItem"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

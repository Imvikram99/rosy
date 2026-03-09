export const PROVIDERS = ["META", "HUBSPOT"] as const;
export type Provider = (typeof PROVIDERS)[number];

export const INTEGRATION_STATUSES = ["CONNECTED", "DISCONNECTED", "ERROR", "NEEDS_REAUTH"] as const;
export type IntegrationStatus = (typeof INTEGRATION_STATUSES)[number];

export const CONVERSATION_ITEM_STATUSES = [
  "NEW",
  "CLASSIFIED",
  "AWAITING_APPROVAL",
  "MANUAL_REVIEW",
  "READY_TO_SEND",
  "SENT",
  "QUALIFIED",
  "CRM_SYNCED",
  "FAILED",
  "CLOSED"
] as const;
export type ConversationItemStatus = (typeof CONVERSATION_ITEM_STATUSES)[number];

export const WORKFLOW_RUN_STATES = [
  "QUEUED",
  "RUNNING",
  "WAITING_FOR_APPROVAL",
  "RETRYING",
  "COMPLETED",
  "FAILED",
  "DEAD_LETTER"
] as const;
export type WorkflowRunState = (typeof WORKFLOW_RUN_STATES)[number];

export const AUDIT_ACTOR_TYPES = ["SYSTEM", "USER", "WORKER"] as const;
export type AuditActorType = (typeof AUDIT_ACTOR_TYPES)[number];

export const AUDIT_EVENT_NAMES = {
  SESSION_CREATED: "session.created",
  SESSION_DELETED: "session.deleted",
  WORKSPACE_CREATED: "workspace.created",
  INTEGRATION_CONNECTED: "integration.connected",
  QUEUE_HEALTHCHECK_ENQUEUED: "queue.healthcheck_enqueued",
  QUEUE_HEALTHCHECK_PROCESSED: "queue.healthcheck_processed"
} as const;

export type AuditEventName = (typeof AUDIT_EVENT_NAMES)[keyof typeof AUDIT_EVENT_NAMES];

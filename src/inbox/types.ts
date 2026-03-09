export type ConversationItemStatus =
  | "new"
  | "classified"
  | "awaiting_approval"
  | "manual_review"
  | "ready_to_send"
  | "sent"
  | "qualified"
  | "crm_synced"
  | "failed"
  | "closed";

export type ConversationItemPriority = "low" | "medium" | "high" | "urgent";

export type WorkflowRunState =
  | "queued"
  | "running"
  | "waiting_for_approval"
  | "retrying"
  | "completed"
  | "failed"
  | "dead_letter";

export type InboundEventType = "dm" | "comment" | "comment_reply";

export type IntentLabel =
  | "price_inquiry"
  | "booking_inquiry"
  | "product_detail_inquiry"
  | "low_intent"
  | "spam_low_quality"
  | "uncertain";

export interface ConversationItem {
  id: string;
  workspaceId: string;
  inboundEventId: string;
  status: ConversationItemStatus;
  priority: ConversationItemPriority;
  assignedUserId: string | null;
  intentLabel: IntentLabel;
  intentConfidence: number | null;
  requiresApproval: boolean;
  workflowRunState: WorkflowRunState;
  sourceAccount: string;
  eventType: InboundEventType;
  externalThreadId: string;
  externalMessageId: string;
  externalUserId: string;
  contentSnapshot: string;
  occurredAt: string;
  lastActionAt: string;
  createdAt: string;
}

export interface AuditTimelineEvent {
  id: string;
  workspaceId: string;
  conversationItemId: string;
  eventName: string;
  actorType: "system" | "operator";
  actorId: string | null;
  message: string;
  metadata: Record<string, string | number | boolean | null>;
  createdAt: string;
}

export interface ConversationItemDetail {
  item: ConversationItem;
  timeline: AuditTimelineEvent[];
}

export interface InboxListFilters {
  status?: ConversationItemStatus;
  priority?: ConversationItemPriority;
  intentLabel?: IntentLabel;
  minConfidence?: number;
}

export interface AssignItemInput {
  conversationItemId: string;
  assigneeUserId: string;
  actorUserId: string;
}

export interface ManualTakeoverInput {
  conversationItemId: string;
  actorUserId: string;
  reason?: string;
}

export interface TransitionStatusInput {
  conversationItemId: string;
  actorUserId: string;
  nextStatus: ConversationItemStatus;
  reason?: string;
  nextWorkflowRunState?: WorkflowRunState;
  nextRequiresApproval?: boolean;
}

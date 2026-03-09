export type IntentLabel =
  | "price_inquiry"
  | "booking_inquiry"
  | "product_detail_inquiry"
  | "low_intent"
  | "spam_low_quality"
  | "uncertain";

export type IntentSource = "deterministic" | "llm_fallback";

export type ConversationChannel = "instagram_comment" | "instagram_dm";

export type WorkflowStatus =
  | "new"
  | "classified"
  | "awaiting_approval"
  | "manual_review"
  | "ready_to_send"
  | "sent"
  | "failed"
  | "closed";

export type DraftSource = "template" | "llm" | "manual";

export type DraftApprovalStatus = "pending" | "approved" | "rejected" | "sent";

export interface ConversationItem {
  id: string;
  workspaceId: string;
  inboundEventId: string;
  channel: ConversationChannel;
  externalThreadId: string;
  externalMessageId?: string;
  contentSnapshot: string;
  status: WorkflowStatus;
  intentLabel?: IntentLabel;
  intentConfidence?: number;
  requiresApproval: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IntentRuleHit {
  label: IntentLabel;
  dictionary: string;
  matchedTerm: string;
  weight: number;
}

export interface IntentClassification {
  id: string;
  conversationItemId: string;
  label: IntentLabel;
  confidence: number;
  source: IntentSource;
  explanation: string[];
  ruleHits: IntentRuleHit[];
  modelName?: string;
  promptVersion?: string;
  createdAt: string;
}

export interface BrandVoiceSettings {
  workspaceId: string;
  tone: string;
  styleGuidance: string;
  mustInclude: string[];
  doNotSay: string[];
  emojiPolicy: "none" | "minimal" | "allowed";
  maxCharacters: number;
  signature?: string;
  updatedAt: string;
}

export interface ReplyTemplate {
  id: string;
  workspaceId: string;
  intentLabel: IntentLabel;
  name: string;
  body: string;
  active: boolean;
  updatedAt: string;
}

export interface DraftReply {
  id: string;
  conversationItemId: string;
  source: DraftSource;
  suggestedText: string;
  finalText?: string;
  approvalStatus: DraftApprovalStatus;
  promptVersion?: string;
  promptHash?: string;
  generationContext: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalAction {
  id: string;
  conversationItemId: string;
  draftReplyId: string;
  action: "approve" | "edit_and_send" | "reject";
  actorUserId: string;
  reason?: string;
  editedText?: string;
  createdAt: string;
}

export interface ApprovalQueueItem {
  conversationItem: ConversationItem;
  classification: IntentClassification;
  draftReply: DraftReply;
}

export interface AuditEvent {
  id: string;
  workspaceId: string;
  conversationItemId: string;
  eventName: string;
  actorType: "system" | "user";
  actorId?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

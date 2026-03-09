import type {
  ConversationItemPriority,
  ConversationItemStatus,
  IntentLabel,
  WorkflowRunState,
} from "./types";

export const conversationItemStatuses: ConversationItemStatus[] = [
  "new",
  "classified",
  "awaiting_approval",
  "manual_review",
  "ready_to_send",
  "sent",
  "qualified",
  "crm_synced",
  "failed",
  "closed",
];

export const conversationItemPriorities: ConversationItemPriority[] = [
  "low",
  "medium",
  "high",
  "urgent",
];

export const intentLabels: IntentLabel[] = [
  "price_inquiry",
  "booking_inquiry",
  "product_detail_inquiry",
  "low_intent",
  "spam_low_quality",
  "uncertain",
];

export const statusLabels: Record<ConversationItemStatus, string> = {
  new: "New",
  classified: "Classified",
  awaiting_approval: "Awaiting Approval",
  manual_review: "Manual Review",
  ready_to_send: "Ready To Send",
  sent: "Sent",
  qualified: "Qualified",
  crm_synced: "CRM Synced",
  failed: "Failed",
  closed: "Closed",
};

export const priorityLabels: Record<ConversationItemPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

export const intentLabelOptions: Array<{ value: IntentLabel; label: string }> = intentLabels.map(
  (value) => ({
    value,
    label: formatIntentLabel(value),
  }),
);

const transitionMap: Record<ConversationItemStatus, ConversationItemStatus[]> = {
  new: ["classified", "manual_review", "failed", "closed"],
  classified: ["awaiting_approval", "manual_review", "ready_to_send", "failed", "closed"],
  awaiting_approval: ["ready_to_send", "manual_review", "failed", "closed"],
  manual_review: ["awaiting_approval", "ready_to_send", "failed", "closed"],
  ready_to_send: ["sent", "manual_review", "failed"],
  sent: ["qualified", "crm_synced", "failed", "closed"],
  qualified: ["crm_synced", "failed", "closed"],
  crm_synced: ["closed", "failed"],
  failed: ["manual_review", "closed"],
  closed: [],
};

const requiresApprovalStatuses = new Set<ConversationItemStatus>([
  "awaiting_approval",
  "manual_review",
]);

export function isConversationItemStatus(value: string): value is ConversationItemStatus {
  return conversationItemStatuses.includes(value as ConversationItemStatus);
}

export function isConversationItemPriority(value: string): value is ConversationItemPriority {
  return conversationItemPriorities.includes(value as ConversationItemPriority);
}

export function isIntentLabel(value: string): value is IntentLabel {
  return intentLabels.includes(value as IntentLabel);
}

export function getAllowedTransitions(currentStatus: ConversationItemStatus): ConversationItemStatus[] {
  return transitionMap[currentStatus];
}

export function canTransitionStatus(
  currentStatus: ConversationItemStatus,
  nextStatus: ConversationItemStatus,
): boolean {
  return transitionMap[currentStatus].includes(nextStatus);
}

export function requiresApprovalForStatus(status: ConversationItemStatus): boolean {
  return requiresApprovalStatuses.has(status);
}

export function workflowRunStateForStatus(status: ConversationItemStatus): WorkflowRunState {
  switch (status) {
    case "new":
      return "queued";
    case "classified":
      return "running";
    case "awaiting_approval":
    case "manual_review":
      return "waiting_for_approval";
    case "ready_to_send":
    case "sent":
    case "qualified":
      return "running";
    case "crm_synced":
    case "closed":
      return "completed";
    case "failed":
      return "failed";
    default:
      return "running";
  }
}

export function formatIntentLabel(intentLabel: string): string {
  return intentLabel
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function prioritySortWeight(priority: ConversationItemPriority): number {
  switch (priority) {
    case "urgent":
      return 4;
    case "high":
      return 3;
    case "medium":
      return 2;
    case "low":
      return 1;
    default:
      return 0;
  }
}

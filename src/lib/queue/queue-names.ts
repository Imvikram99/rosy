export const QUEUE_NAMES = [
  "meta_webhook_normalize",
  "intent_classify",
  "draft_generate",
  "send_message",
  "hubspot_sync",
  "workflow_retry",
  "dead_letter_reprocess",
] as const;

export type QueueName = (typeof QUEUE_NAMES)[number];

export const DEFAULT_WORKFLOW_RETRY_QUEUE: QueueName = "workflow_retry";
export const DEFAULT_DEAD_LETTER_REPROCESS_QUEUE: QueueName = "dead_letter_reprocess";

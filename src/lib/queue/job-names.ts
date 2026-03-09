import { type JobsOptions } from "bullmq";

export const QUEUE_NAMES = [
  "meta_webhook_normalize",
  "intent_classify",
  "draft_generate",
  "send_message",
  "hubspot_sync",
  "workflow_retry",
  "dead_letter_reprocess"
] as const;

export type QueueName = (typeof QUEUE_NAMES)[number];

export type QueuePayloadMap = {
  meta_webhook_normalize: { rawWebhookEventId: string };
  intent_classify: { conversationItemId: string };
  draft_generate: { conversationItemId: string };
  send_message: { conversationItemId: string; draftReplyId?: string };
  hubspot_sync: { conversationItemId: string; qualificationRecordId?: string };
  workflow_retry: { reason: string; context?: Record<string, unknown> };
  dead_letter_reprocess: { deadLetterId: string; sourceQueue: QueueName };
};

export const DEFAULT_JOB_OPTIONS: JobsOptions = {
  attempts: 5,
  backoff: {
    type: "exponential",
    delay: 5_000
  },
  removeOnComplete: {
    age: 24 * 60 * 60,
    count: 1000
  },
  removeOnFail: false
};

import assert from "node:assert/strict";
import test from "node:test";

import { ApprovalService } from "../../src/modules/intent-approval/approval/approval-service";
import { DraftGenerationService } from "../../src/modules/intent-approval/draft/draft-generation-service";
import { IntentClassificationService } from "../../src/modules/intent-approval/intent/intent-classification-service";
import {
  FixedClock,
  InMemoryApprovalActionRepository,
  InMemoryApprovalQueueRepository,
  InMemoryAuditEventRepository,
  InMemoryBrandVoiceRepository,
  InMemoryConversationItemRepository,
  InMemoryDraftReplyRepository,
  InMemoryIntentClassificationRepository,
  InMemoryReplyTemplateRepository,
  SequenceIdGenerator,
  StubLlmClient,
  StubOutboundMessageGateway,
  createInMemoryStore,
  readStore,
} from "../../src/modules/intent-approval/testing/in-memory-repositories";

test("low-confidence intent routes to approval and supports edit-and-send with audit trail", async () => {
  const workspaceId = "ws_1";
  const conversationItemId = "item_1";
  const clock = new FixedClock("2026-03-09T12:00:00.000Z");
  const ids = new SequenceIdGenerator();

  const store = createInMemoryStore({
    conversationItems: [
      {
        id: conversationItemId,
        workspaceId,
        inboundEventId: "ev_1",
        channel: "instagram_dm",
        externalThreadId: "thread_1",
        externalMessageId: "msg_1",
        contentSnapshot: "Can you share more details?",
        status: "new",
        requiresApproval: false,
        createdAt: clock.nowIso(),
        updatedAt: clock.nowIso(),
      },
    ],
    brandVoice: [
      {
        workspaceId,
        tone: "friendly and concise",
        styleGuidance: "One clear next step and no hype.",
        mustInclude: ["happy to help"],
        doNotSay: ["guaranteed"],
        emojiPolicy: "minimal",
        maxCharacters: 280,
        signature: "Team Rosy",
        updatedAt: clock.nowIso(),
      },
    ],
  });

  const conversationItems = new InMemoryConversationItemRepository(store);
  const classifications = new InMemoryIntentClassificationRepository(store);
  const drafts = new InMemoryDraftReplyRepository(store);
  const templates = new InMemoryReplyTemplateRepository(store);
  const brandVoice = new InMemoryBrandVoiceRepository(store);
  const auditEvents = new InMemoryAuditEventRepository(store);

  const llmClient = new StubLlmClient({
    classifyIntent: async () => ({
      label: "product_detail_inquiry",
      confidence: 0.66,
      reason: "The user is asking for details but context is thin.",
      modelName: "mock-model",
    }),
    generateReplyDraft: async () => ({
      text: "Happy to help. Share your goal and we will send the right details.",
      modelName: "mock-model",
    }),
  });

  const classificationService = new IntentClassificationService(
    conversationItems,
    classifications,
    auditEvents,
    ids,
    clock,
    undefined,
    llmClient,
    {
      llmFallbackThreshold: 0.8,
      llmAcceptanceThreshold: 0.6,
      approvalConfidenceThreshold: 0.9,
      highRiskThreshold: 0.7,
      forceHumanApproval: false,
      llmPromptVersion: "intent_fallback_v1",
    },
  );

  const draftGenerationService = new DraftGenerationService(
    conversationItems,
    classifications,
    brandVoice,
    templates,
    drafts,
    auditEvents,
    ids,
    clock,
    llmClient,
    {
      promptVersion: "draft_reply_v1",
      templatePreferenceThreshold: 0.8,
      forceHumanApproval: false,
    },
  );

  const queue = new InMemoryApprovalQueueRepository(store);
  const actions = new InMemoryApprovalActionRepository(store);
  const outbound = new StubOutboundMessageGateway(store, clock);

  const approvalService = new ApprovalService(
    queue,
    conversationItems,
    drafts,
    actions,
    auditEvents,
    outbound,
    ids,
    clock,
  );

  const classifyResult = await classificationService.classifyConversationItem(
    workspaceId,
    conversationItemId,
  );

  assert.equal(classifyResult.classification.label, "product_detail_inquiry");
  assert.equal(classifyResult.conversationItem.requiresApproval, true);

  const draftResult = await draftGenerationService.generateForConversationItem(
    workspaceId,
    conversationItemId,
  );

  assert.equal(draftResult.conversationItem.status, "awaiting_approval");
  assert.equal(draftResult.draftReply.approvalStatus, "pending");
  assert.ok(draftResult.draftReply.suggestedText.length > 0);

  const queued = await approvalService.listQueue(workspaceId);
  assert.equal(queued.length, 1);
  assert.equal(queued[0].conversationItem.id, conversationItemId);

  const editedText =
    "Happy to help. Share your timeline and we will send the right details today.";

  const sendResult = await approvalService.editAndSend({
    workspaceId,
    conversationItemId,
    actorUserId: "user_1",
    editedText,
    reason: "Clarified next step",
  });

  assert.equal(sendResult.status, "sent");

  const state = readStore(store);
  const updatedDraft = state.drafts.find(
    (entry) => entry.conversationItemId === conversationItemId,
  );

  assert.equal(updatedDraft?.finalText, editedText);
  assert.equal(updatedDraft?.approvalStatus, "sent");
  assert.equal(state.sentMessages.length, 1);

  const eventNames = state.auditEvents.map((event) => event.eventName);
  assert.ok(eventNames.includes("intent_classified"));
  assert.ok(eventNames.includes("draft_generated"));
  assert.ok(eventNames.includes("approval_action_recorded"));
  assert.ok(eventNames.includes("draft_edited_and_sent"));
});

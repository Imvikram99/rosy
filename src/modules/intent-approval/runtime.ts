import { ApprovalService } from "./approval/approval-service";
import { DraftGenerationService } from "./draft/draft-generation-service";
import { IntentClassificationService } from "./intent/intent-classification-service";
import { BrandVoiceService } from "./settings/brand-voice-service";
import { ReplyTemplateService } from "./settings/reply-template-service";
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
} from "./testing/in-memory-repositories";

export const INTENT_APPROVAL_WORKSPACE_ID = "ws_demo";

interface IntentApprovalRuntime {
  classification: IntentClassificationService;
  draftGeneration: DraftGenerationService;
  approval: ApprovalService;
  brandVoice: BrandVoiceService;
  templates: ReplyTemplateService;
  readState: ReturnType<typeof readStore>;
}

const globalRuntime = globalThis as typeof globalThis & {
  __rosyIntentApprovalRuntime?: IntentApprovalRuntime;
};

function createRuntime(): IntentApprovalRuntime {
  const clock = new FixedClock("2026-03-09T09:00:00.000Z");
  const ids = new SequenceIdGenerator();

  const store = createInMemoryStore({
    conversationItems: [
      {
        id: "ia_1001",
        workspaceId: INTENT_APPROVAL_WORKSPACE_ID,
        inboundEventId: "ie_ia_1001",
        channel: "instagram_comment",
        externalThreadId: "thread_ia_1001",
        externalMessageId: "msg_ia_1001",
        contentSnapshot: "How much does your premium plan cost?",
        status: "new",
        requiresApproval: false,
        createdAt: "2026-03-09T08:40:00.000Z",
        updatedAt: "2026-03-09T08:40:00.000Z",
      },
      {
        id: "ia_1002",
        workspaceId: INTENT_APPROVAL_WORKSPACE_ID,
        inboundEventId: "ie_ia_1002",
        channel: "instagram_dm",
        externalThreadId: "thread_ia_1002",
        externalMessageId: "msg_ia_1002",
        contentSnapshot: "Can you share details and maybe pricing?",
        status: "new",
        requiresApproval: false,
        createdAt: "2026-03-09T08:41:00.000Z",
        updatedAt: "2026-03-09T08:41:00.000Z",
      },
      {
        id: "ia_1003",
        workspaceId: INTENT_APPROVAL_WORKSPACE_ID,
        inboundEventId: "ie_ia_1003",
        channel: "instagram_dm",
        externalThreadId: "thread_ia_1003",
        externalMessageId: "msg_ia_1003",
        contentSnapshot: "Can I book a consult this week?",
        status: "awaiting_approval",
        intentLabel: "booking_inquiry",
        intentConfidence: 0.77,
        requiresApproval: true,
        createdAt: "2026-03-09T08:42:00.000Z",
        updatedAt: "2026-03-09T08:45:00.000Z",
      },
    ],
    classifications: [
      {
        id: "ic_seed_1003",
        conversationItemId: "ia_1003",
        label: "booking_inquiry",
        confidence: 0.77,
        source: "deterministic",
        explanation: ["Keyword rule matched booking phrases."],
        ruleHits: [
          {
            label: "booking_inquiry",
            dictionary: "intent_keyword_v1",
            matchedTerm: "book",
            weight: 1,
          },
        ],
        createdAt: "2026-03-09T08:44:00.000Z",
      },
    ],
    drafts: [
      {
        id: "draft_seed_1003",
        conversationItemId: "ia_1003",
        source: "template",
        suggestedText:
          "Happy to help. Share your preferred day and time and we can get your consult booked.",
        approvalStatus: "pending",
        generationContext: {
          templateId: "tpl_booking_1",
        },
        createdAt: "2026-03-09T08:45:00.000Z",
        updatedAt: "2026-03-09T08:45:00.000Z",
      },
    ],
    brandVoice: [
      {
        workspaceId: INTENT_APPROVAL_WORKSPACE_ID,
        tone: "friendly and direct",
        styleGuidance: "Keep responses concise and include one concrete next step.",
        mustInclude: ["happy to help"],
        doNotSay: ["guaranteed", "risk-free", "instant approval"],
        emojiPolicy: "minimal",
        maxCharacters: 320,
        signature: "Team Rosy",
        updatedAt: "2026-03-09T08:39:00.000Z",
      },
    ],
    templates: [
      {
        id: "tpl_price_1",
        workspaceId: INTENT_APPROVAL_WORKSPACE_ID,
        intentLabel: "price_inquiry",
        name: "Pricing quick response",
        body: "Thanks for asking. Share your goal and we will send the best-fit pricing option. {{brand_signature}}",
        active: true,
        updatedAt: "2026-03-09T08:38:00.000Z",
      },
      {
        id: "tpl_booking_1",
        workspaceId: INTENT_APPROVAL_WORKSPACE_ID,
        intentLabel: "booking_inquiry",
        name: "Booking CTA",
        body: "Great question. Tell us your preferred day/time and we can book your next step. {{brand_signature}}",
        active: true,
        updatedAt: "2026-03-09T08:38:00.000Z",
      },
      {
        id: "tpl_detail_1",
        workspaceId: INTENT_APPROVAL_WORKSPACE_ID,
        intentLabel: "product_detail_inquiry",
        name: "Detail clarifier",
        body: "Happy to help with details. Tell us what outcome you want and we will send the most relevant info. {{brand_signature}}",
        active: true,
        updatedAt: "2026-03-09T08:38:00.000Z",
      },
    ],
  });

  const conversationItems = new InMemoryConversationItemRepository(store);
  const classifications = new InMemoryIntentClassificationRepository(store);
  const drafts = new InMemoryDraftReplyRepository(store);
  const brandVoiceRepository = new InMemoryBrandVoiceRepository(store);
  const templatesRepository = new InMemoryReplyTemplateRepository(store);
  const auditEvents = new InMemoryAuditEventRepository(store);

  const llmClient = new StubLlmClient({
    classifyIntent: async ({ text }) => {
      if (/details?.*pricing|pricing.*details?/i.test(text)) {
        return {
          label: "product_detail_inquiry",
          confidence: 0.66,
          reason: "Mixed details and pricing intent; defaulting to details inquiry.",
          modelName: "mock-llm-v1",
        };
      }

      return {
        label: "uncertain",
        confidence: 0.33,
        reason: "Low confidence fallback classification.",
        modelName: "mock-llm-v1",
      };
    },
    generateReplyDraft: async ({ prompt, maxCharacters }) => {
      const short =
        "Happy to help. Share your goal and timeline and we will send the right next step.";
      return {
        text: short.slice(0, maxCharacters),
        modelName: prompt.includes("Template candidate") ? "mock-llm-v1" : "mock-llm-v1",
      };
    },
  });

  const classification = new IntentClassificationService(
    conversationItems,
    classifications,
    auditEvents,
    ids,
    clock,
    undefined,
    llmClient,
    {
      llmFallbackThreshold: 0.78,
      llmAcceptanceThreshold: 0.6,
      approvalConfidenceThreshold: 0.86,
      highRiskThreshold: 0.65,
      forceHumanApproval: false,
      llmPromptVersion: "intent_fallback_v1",
    },
  );

  const draftGeneration = new DraftGenerationService(
    conversationItems,
    classifications,
    brandVoiceRepository,
    templatesRepository,
    drafts,
    auditEvents,
    ids,
    clock,
    llmClient,
    {
      promptVersion: "draft_reply_v1",
      templatePreferenceThreshold: 0.74,
      forceHumanApproval: false,
    },
  );

  const approvalQueue = new InMemoryApprovalQueueRepository(store);
  const approvalActions = new InMemoryApprovalActionRepository(store);
  const outbound = new StubOutboundMessageGateway(store, clock);

  const approval = new ApprovalService(
    approvalQueue,
    conversationItems,
    drafts,
    approvalActions,
    auditEvents,
    outbound,
    ids,
    clock,
  );

  const brandVoice = new BrandVoiceService(brandVoiceRepository, clock, ids);
  const templates = new ReplyTemplateService(templatesRepository, ids, clock);

  return {
    classification,
    draftGeneration,
    approval,
    brandVoice,
    templates,
    readState: readStore(store),
  };
}

export function getIntentApprovalRuntime(): IntentApprovalRuntime {
  if (!globalRuntime.__rosyIntentApprovalRuntime) {
    globalRuntime.__rosyIntentApprovalRuntime = createRuntime();
  }

  return globalRuntime.__rosyIntentApprovalRuntime;
}

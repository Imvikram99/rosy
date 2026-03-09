import {
  AuditEventRepository,
  BrandVoiceRepository,
  Clock,
  ConversationItemRepository,
  DraftReplyRepository,
  IdGenerator,
  IntentClassificationRepository,
  LlmClient,
  ReplyTemplateRepository,
} from "../domain/repositories";
import {
  BrandVoiceSettings,
  ConversationItem,
  DraftReply,
  IntentClassification,
} from "../domain/types";
import { buildDraftPrompt, renderTemplate } from "./prompt-builder";

export interface DraftGenerationPolicy {
  promptVersion: string;
  templatePreferenceThreshold: number;
  forceHumanApproval: boolean;
}

const DEFAULT_BRAND_VOICE: Omit<BrandVoiceSettings, "workspaceId" | "updatedAt"> = {
  tone: "helpful and direct",
  styleGuidance: "Use short clear sentences and one explicit next step.",
  mustInclude: [],
  doNotSay: ["guaranteed results", "instant approval", "no-risk"],
  emojiPolicy: "minimal",
  maxCharacters: 420,
  signature: undefined,
};

const DEFAULT_POLICY: DraftGenerationPolicy = {
  promptVersion: "draft_reply_v1",
  templatePreferenceThreshold: 0.74,
  forceHumanApproval: false,
};

export interface DraftGenerationResult {
  conversationItem: ConversationItem;
  classification: IntentClassification;
  draftReply: DraftReply;
}

function hashPrompt(prompt: string): string {
  let hash = 2166136261;

  for (let index = 0; index < prompt.length; index += 1) {
    hash ^= prompt.charCodeAt(index);
    hash +=
      (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }

  return `h${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

function fallbackDraftFromIntent(
  item: ConversationItem,
  classification: IntentClassification,
): string {
  if (classification.label === "price_inquiry") {
    return "Thanks for reaching out on pricing. Share your goal and we can send the best-fit option.";
  }

  if (classification.label === "booking_inquiry") {
    return "Thanks for your interest. Share your preferred time window and we can help you book the next step.";
  }

  if (classification.label === "product_detail_inquiry") {
    return "Happy to help with details. Tell us what you need most and we will send the relevant information.";
  }

  return `Thanks for your message. Could you share a bit more context so we can help quickly? (${item.channel})`;
}

export class DraftGenerationService {
  constructor(
    private readonly conversationItems: ConversationItemRepository,
    private readonly classifications: IntentClassificationRepository,
    private readonly brandVoice: BrandVoiceRepository,
    private readonly templates: ReplyTemplateRepository,
    private readonly drafts: DraftReplyRepository,
    private readonly auditEvents: AuditEventRepository,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
    private readonly llmClient?: LlmClient,
    private readonly policy: DraftGenerationPolicy = DEFAULT_POLICY,
  ) {}

  async generateForConversationItem(
    workspaceId: string,
    conversationItemId: string,
  ): Promise<DraftGenerationResult> {
    const item = await this.conversationItems.getById(workspaceId, conversationItemId);

    if (!item) {
      throw new Error(`Conversation item not found: ${conversationItemId}`);
    }

    const classification = await this.classifications.getLatestByConversationItemId(
      workspaceId,
      conversationItemId,
    );

    if (!classification) {
      throw new Error(
        `Intent classification required before drafting: ${conversationItemId}`,
      );
    }

    const voiceSettings =
      (await this.brandVoice.getByWorkspaceId(workspaceId)) ?? {
        workspaceId,
        ...DEFAULT_BRAND_VOICE,
        updatedAt: this.clock.nowIso(),
      };

    const template = await this.templates.getActiveTemplate(
      workspaceId,
      classification.label,
    );

    let source: DraftReply["source"] = "llm";
    let suggestedText = "";
    let promptVersion: string | undefined;
    let promptHash: string | undefined;
    let generationContext: Record<string, unknown> = {
      classificationLabel: classification.label,
      classificationConfidence: classification.confidence,
    };

    if (
      template &&
      classification.confidence >= this.policy.templatePreferenceThreshold &&
      (classification.label === "price_inquiry" ||
        classification.label === "booking_inquiry" ||
        classification.label === "product_detail_inquiry")
    ) {
      source = "template";
      suggestedText = renderTemplate(template.body, {
        customer_message: item.contentSnapshot,
        brand_signature: voiceSettings.signature ?? "",
      }).trim();
      generationContext = {
        ...generationContext,
        templateId: template.id,
        templateName: template.name,
      };
    } else {
      promptVersion = this.policy.promptVersion;
      const prompt = buildDraftPrompt({
        conversationItem: item,
        classification,
        brandVoice: voiceSettings,
        template,
        promptVersion: this.policy.promptVersion,
      });
      promptHash = hashPrompt(prompt);

      const llmDraft = this.llmClient
        ? await this.llmClient.generateReplyDraft({
            prompt,
            promptVersion: this.policy.promptVersion,
            maxCharacters: voiceSettings.maxCharacters,
          })
        : null;

      if (llmDraft?.text) {
        suggestedText = llmDraft.text.trim();
        generationContext = {
          ...generationContext,
          modelName: llmDraft.modelName,
        };
      } else {
        source = "manual";
        suggestedText = fallbackDraftFromIntent(item, classification);
        generationContext = {
          ...generationContext,
          fallback: "llm_unavailable_or_empty",
        };
      }
    }

    if (!suggestedText) {
      suggestedText = fallbackDraftFromIntent(item, classification);
      source = "manual";
    }

    const nowIso = this.clock.nowIso();
    const requiresApproval =
      this.policy.forceHumanApproval ||
      item.requiresApproval ||
      classification.label === "uncertain" ||
      classification.label === "spam_low_quality" ||
      classification.label === "low_intent" ||
      classification.confidence < 0.86;

    const draft = await this.drafts.create({
      id: this.idGenerator.nextId("draft"),
      conversationItemId,
      source,
      suggestedText,
      finalText: undefined,
      approvalStatus: "pending",
      promptVersion,
      promptHash,
      generationContext,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    const nextStatus: ConversationItem["status"] = requiresApproval
      ? "awaiting_approval"
      : "ready_to_send";

    const updatedConversationItem = await this.conversationItems.updateStatus(
      workspaceId,
      conversationItemId,
      nextStatus,
      nowIso,
    );

    await this.auditEvents.create({
      id: this.idGenerator.nextId("audit"),
      workspaceId,
      conversationItemId,
      eventName: "draft_generated",
      actorType: "system",
      metadata: {
        source,
        approvalRequired: requiresApproval,
        promptVersion,
        promptHash,
        draftId: draft.id,
        generationContext,
      },
      createdAt: nowIso,
    });

    return {
      conversationItem: updatedConversationItem,
      classification,
      draftReply: draft,
    };
  }
}

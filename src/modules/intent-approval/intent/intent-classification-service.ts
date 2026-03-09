import {
  AuditEventRepository,
  Clock,
  ConversationItemRepository,
  IdGenerator,
  IntentClassificationRepository,
  LlmClient,
} from "../domain/repositories";
import {
  ConversationItem,
  IntentClassification,
  IntentLabel,
} from "../domain/types";
import {
  DeterministicIntentClassifier,
  DeterministicIntentResult,
} from "./deterministic-intent-classifier";

export interface IntentClassificationPolicy {
  llmFallbackThreshold: number;
  llmAcceptanceThreshold: number;
  approvalConfidenceThreshold: number;
  highRiskThreshold: number;
  forceHumanApproval: boolean;
  llmPromptVersion: string;
}

export interface ClassificationResult {
  conversationItem: ConversationItem;
  classification: IntentClassification;
}

const DEFAULT_POLICY: IntentClassificationPolicy = {
  llmFallbackThreshold: 0.75,
  llmAcceptanceThreshold: 0.62,
  approvalConfidenceThreshold: 0.86,
  highRiskThreshold: 0.65,
  forceHumanApproval: false,
  llmPromptVersion: "intent_fallback_v1",
};

function normalizeLabel(label: IntentLabel): IntentLabel {
  if (
    label === "price_inquiry" ||
    label === "booking_inquiry" ||
    label === "product_detail_inquiry" ||
    label === "low_intent" ||
    label === "spam_low_quality" ||
    label === "uncertain"
  ) {
    return label;
  }

  return "uncertain";
}

export class IntentClassificationService {
  constructor(
    private readonly conversationItems: ConversationItemRepository,
    private readonly classifications: IntentClassificationRepository,
    private readonly auditEvents: AuditEventRepository,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
    private readonly deterministicClassifier = new DeterministicIntentClassifier(),
    private readonly llmClient?: LlmClient,
    private readonly policy: IntentClassificationPolicy = DEFAULT_POLICY,
  ) {}

  async classifyConversationItem(
    workspaceId: string,
    conversationItemId: string,
  ): Promise<ClassificationResult> {
    const item = await this.conversationItems.getById(workspaceId, conversationItemId);

    if (!item) {
      throw new Error(`Conversation item not found: ${conversationItemId}`);
    }

    const deterministic = this.deterministicClassifier.classify(item.contentSnapshot);
    const merged = await this.resolveFinalLabel(item.contentSnapshot, deterministic);
    const nowIso = this.clock.nowIso();

    const requiresApproval =
      this.policy.forceHumanApproval ||
      merged.label === "uncertain" ||
      merged.label === "spam_low_quality" ||
      merged.label === "low_intent" ||
      merged.confidence < this.policy.approvalConfidenceThreshold ||
      deterministic.riskScore >= this.policy.highRiskThreshold;

    const classification: IntentClassification = {
      id: this.idGenerator.nextId("ic"),
      conversationItemId,
      label: merged.label,
      confidence: merged.confidence,
      source: merged.source,
      explanation: [
        ...merged.explanation,
        ...(deterministic.riskTerms.length > 0
          ? [`Risk markers: ${deterministic.riskTerms.join(", ")}`]
          : []),
      ],
      ruleHits: deterministic.ruleHits,
      modelName: merged.modelName,
      promptVersion:
        merged.source === "llm_fallback" ? this.policy.llmPromptVersion : undefined,
      createdAt: nowIso,
    };

    const savedClassification = await this.classifications.create(classification);

    const updatedConversationItem = await this.conversationItems.updateClassification(
      workspaceId,
      conversationItemId,
      {
        intentLabel: savedClassification.label,
        intentConfidence: savedClassification.confidence,
        requiresApproval,
        status: "classified",
        updatedAt: nowIso,
      },
    );

    await this.auditEvents.create({
      id: this.idGenerator.nextId("audit"),
      workspaceId,
      conversationItemId,
      eventName: "intent_classified",
      actorType: "system",
      metadata: {
        label: savedClassification.label,
        confidence: savedClassification.confidence,
        source: savedClassification.source,
        requiresApproval,
        promptVersion: savedClassification.promptVersion,
        ruleHits: savedClassification.ruleHits,
        explanation: savedClassification.explanation,
      },
      createdAt: nowIso,
    });

    return {
      conversationItem: updatedConversationItem,
      classification: savedClassification,
    };
  }

  private async resolveFinalLabel(
    messageText: string,
    deterministic: DeterministicIntentResult,
  ): Promise<{
    label: IntentLabel;
    confidence: number;
    explanation: string[];
    source: "deterministic" | "llm_fallback";
    modelName?: string;
  }> {
    const needsFallback =
      deterministic.label === "uncertain" ||
      deterministic.confidence < this.policy.llmFallbackThreshold;

    if (!needsFallback || !this.llmClient) {
      return {
        label: deterministic.label,
        confidence: deterministic.confidence,
        explanation: deterministic.explanation,
        source: "deterministic",
      };
    }

    const llmResult = await this.llmClient.classifyIntent({
      text: messageText,
      allowedLabels: [
        "price_inquiry",
        "booking_inquiry",
        "product_detail_inquiry",
        "low_intent",
        "spam_low_quality",
        "uncertain",
      ],
      promptVersion: this.policy.llmPromptVersion,
    });

    if (!llmResult || llmResult.confidence < this.policy.llmAcceptanceThreshold) {
      return {
        label: "uncertain",
        confidence: deterministic.confidence,
        explanation: [
          ...deterministic.explanation,
          "LLM fallback returned null or low-confidence output.",
        ],
        source: "deterministic",
      };
    }

    return {
      label: normalizeLabel(llmResult.label),
      confidence: Number(llmResult.confidence.toFixed(2)),
      explanation: [
        ...deterministic.explanation,
        `LLM fallback override: ${llmResult.reason}`,
      ],
      source: "llm_fallback",
      modelName: llmResult.modelName,
    };
  }
}

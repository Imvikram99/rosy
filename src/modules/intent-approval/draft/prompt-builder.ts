import {
  BrandVoiceSettings,
  ConversationItem,
  IntentClassification,
  ReplyTemplate,
} from "../domain/types";

export interface DraftPromptInput {
  conversationItem: ConversationItem;
  classification: IntentClassification;
  brandVoice: BrandVoiceSettings;
  template: ReplyTemplate | null;
  promptVersion: string;
}

export function renderTemplate(
  templateBody: string,
  variables: Record<string, string>,
): string {
  return templateBody.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    return variables[key] ?? "";
  });
}

function voiceGuidelines(voice: BrandVoiceSettings): string {
  return [
    `Tone: ${voice.tone}`,
    `Style guidance: ${voice.styleGuidance}`,
    `Must include: ${voice.mustInclude.length > 0 ? voice.mustInclude.join("; ") : "none"}`,
    `Do not say: ${voice.doNotSay.length > 0 ? voice.doNotSay.join("; ") : "none"}`,
    `Emoji policy: ${voice.emojiPolicy}`,
    `Maximum characters: ${voice.maxCharacters}`,
    `Signature: ${voice.signature ?? "none"}`,
  ].join("\n");
}

export function buildDraftPrompt(input: DraftPromptInput): string {
  const { conversationItem, classification, brandVoice, template, promptVersion } =
    input;

  const templateSection = template
    ? [
        "Template candidate:",
        template.body,
        "Use this template if it fits the message context without fabricating details.",
      ].join("\n")
    : "No matching template is configured for this intent.";

  return [
    `Prompt version: ${promptVersion}`,
    "You are composing an Instagram response draft for a sales operator.",
    "Follow brand voice constraints exactly and keep the reply concise.",
    "Never promise discounts, legal outcomes, or unsupported timelines.",
    "If information is missing, ask a clarifying question instead of inventing facts.",
    "",
    "Intent context:",
    `Detected label: ${classification.label}`,
    `Confidence: ${classification.confidence}`,
    `Classification explanation: ${classification.explanation.join(" | ")}`,
    "",
    "Inbound message:",
    conversationItem.contentSnapshot,
    "",
    "Brand voice:",
    voiceGuidelines(brandVoice),
    "",
    templateSection,
    "",
    "Return only the draft response body.",
  ].join("\n");
}

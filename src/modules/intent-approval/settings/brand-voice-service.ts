import {
  BrandVoiceRepository,
  Clock,
  IdGenerator,
} from "../domain/repositories";
import { BrandVoiceSettings } from "../domain/types";

export interface UpdateBrandVoiceInput {
  tone?: string;
  styleGuidance?: string;
  mustInclude?: string[];
  doNotSay?: string[];
  emojiPolicy?: BrandVoiceSettings["emojiPolicy"];
  maxCharacters?: number;
  signature?: string;
}

export class BrandVoiceService {
  constructor(
    private readonly brandVoiceRepository: BrandVoiceRepository,
    private readonly clock: Clock,
    private readonly idGenerator: IdGenerator,
  ) {}

  async getByWorkspaceId(workspaceId: string): Promise<BrandVoiceSettings> {
    const existing = await this.brandVoiceRepository.getByWorkspaceId(workspaceId);

    if (existing) {
      return existing;
    }

    const createdAt = this.clock.nowIso();
    const defaults: BrandVoiceSettings = {
      workspaceId,
      tone: "helpful and direct",
      styleGuidance: "Keep replies concise and action-oriented.",
      mustInclude: [],
      doNotSay: ["guaranteed", "instant approval", "risk-free"],
      emojiPolicy: "minimal",
      maxCharacters: 420,
      signature: "",
      updatedAt: createdAt,
    };

    return this.brandVoiceRepository.upsert(defaults);
  }

  async updateByWorkspaceId(
    workspaceId: string,
    patch: UpdateBrandVoiceInput,
  ): Promise<BrandVoiceSettings> {
    const current = await this.getByWorkspaceId(workspaceId);

    const updated: BrandVoiceSettings = {
      ...current,
      tone: patch.tone?.trim() || current.tone,
      styleGuidance: patch.styleGuidance?.trim() || current.styleGuidance,
      mustInclude: patch.mustInclude ?? current.mustInclude,
      doNotSay: patch.doNotSay ?? current.doNotSay,
      emojiPolicy: patch.emojiPolicy ?? current.emojiPolicy,
      maxCharacters:
        patch.maxCharacters && patch.maxCharacters > 40
          ? Math.min(patch.maxCharacters, 1200)
          : current.maxCharacters,
      signature: patch.signature !== undefined ? patch.signature : current.signature,
      updatedAt: this.clock.nowIso(),
    };

    return this.brandVoiceRepository.upsert(updated);
  }

  newSettingsId(): string {
    return this.idGenerator.nextId("voice");
  }
}

import {
  Clock,
  IdGenerator,
  ReplyTemplateRepository,
} from "../domain/repositories";
import { IntentLabel, ReplyTemplate } from "../domain/types";

export interface UpsertReplyTemplateInput {
  id?: string;
  intentLabel: IntentLabel;
  name: string;
  body: string;
  active?: boolean;
}

const SUPPORTED_TEMPLATE_LABELS: IntentLabel[] = [
  "price_inquiry",
  "booking_inquiry",
  "product_detail_inquiry",
  "low_intent",
  "spam_low_quality",
  "uncertain",
];

export class ReplyTemplateService {
  constructor(
    private readonly templates: ReplyTemplateRepository,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async listByWorkspaceId(workspaceId: string): Promise<ReplyTemplate[]> {
    return this.templates.listByWorkspaceId(workspaceId);
  }

  async upsertByWorkspaceId(
    workspaceId: string,
    input: UpsertReplyTemplateInput,
  ): Promise<ReplyTemplate> {
    const normalizedName = input.name.trim();
    const normalizedBody = input.body.trim();

    if (!normalizedName) {
      throw new Error("Template name is required.");
    }

    if (!normalizedBody) {
      throw new Error("Template body is required.");
    }

    if (!SUPPORTED_TEMPLATE_LABELS.includes(input.intentLabel)) {
      throw new Error(`Unsupported template intent label: ${input.intentLabel}`);
    }

    const template: ReplyTemplate = {
      id: input.id?.trim() || this.idGenerator.nextId("tpl"),
      workspaceId,
      intentLabel: input.intentLabel,
      name: normalizedName,
      body: normalizedBody,
      active: input.active ?? true,
      updatedAt: this.clock.nowIso(),
    };

    return this.templates.upsert(template);
  }
}

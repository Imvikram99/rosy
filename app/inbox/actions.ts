"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth/require-user";
import { ValidationError } from "@/inbox/errors";
import { workflowItemService } from "@/inbox/service";
import { isConversationItemStatus } from "@/inbox/workflowState";
import { userHasWorkspaceAccess } from "@/lib/repositories/workspace-repository";

function requiredField(formData: FormData, fieldName: string): string {
  const value = formData.get(fieldName);
  if (typeof value !== "string" || value.trim() === "") {
    throw new ValidationError(`${fieldName} is required.`);
  }

  return value.trim();
}

function optionalField(formData: FormData, fieldName: string): string | undefined {
  const value = formData.get(fieldName);
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export async function assignItemAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const workspaceId = requiredField(formData, "workspaceId");
  const conversationItemId = requiredField(formData, "conversationItemId");
  const assigneeUserId = requiredField(formData, "assigneeUserId");

  if (!(await userHasWorkspaceAccess(user.id, workspaceId))) {
    throw new ValidationError("Workspace access denied.");
  }

  await workflowItemService.assignItem(workspaceId, conversationItemId, assigneeUserId, user.id);
  revalidatePath("/inbox");
  revalidatePath(`/inbox/${conversationItemId}`);
}

export async function manualTakeoverAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const workspaceId = requiredField(formData, "workspaceId");
  const conversationItemId = requiredField(formData, "conversationItemId");
  const reason = optionalField(formData, "reason");

  if (!(await userHasWorkspaceAccess(user.id, workspaceId))) {
    throw new ValidationError("Workspace access denied.");
  }

  await workflowItemService.markManualTakeover(workspaceId, conversationItemId, user.id, reason);
  revalidatePath("/inbox");
  revalidatePath(`/inbox/${conversationItemId}`);
}

export async function transitionStatusAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const workspaceId = requiredField(formData, "workspaceId");
  const conversationItemId = requiredField(formData, "conversationItemId");
  const nextStatusRaw = requiredField(formData, "nextStatus");
  const reason = optionalField(formData, "reason");

  if (!(await userHasWorkspaceAccess(user.id, workspaceId))) {
    throw new ValidationError("Workspace access denied.");
  }

  if (!isConversationItemStatus(nextStatusRaw)) {
    throw new ValidationError(`Unsupported nextStatus: ${nextStatusRaw}.`);
  }

  await workflowItemService.transitionStatus(workspaceId, conversationItemId, nextStatusRaw, user.id, reason);
  revalidatePath("/inbox");
  revalidatePath(`/inbox/${conversationItemId}`);
}

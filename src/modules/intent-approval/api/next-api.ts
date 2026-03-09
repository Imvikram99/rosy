import { NextRequest, NextResponse } from "next/server";

import { createIntentApprovalApiHandlers } from "./approval-api";
import {
  getIntentApprovalRuntime,
  INTENT_APPROVAL_WORKSPACE_ID,
} from "../runtime";

const runtime = getIntentApprovalRuntime();

const handlers = createIntentApprovalApiHandlers({
  classification: runtime.classification,
  draftGeneration: runtime.draftGeneration,
  approval: runtime.approval,
});

export function workspaceIdFromRequest(request: NextRequest): string {
  return request.nextUrl.searchParams.get("workspaceId") ?? INTENT_APPROVAL_WORKSPACE_ID;
}

export async function readJsonBody<T>(request: NextRequest): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    return {} as T;
  }
}

export function toNextResponse(response: {
  status: number;
  data?: unknown;
  error?: string;
}): NextResponse {
  if (response.error) {
    return NextResponse.json({ error: response.error }, { status: response.status });
  }

  return NextResponse.json({ data: response.data }, { status: response.status });
}

export function getIntentApprovalHandlers() {
  return handlers;
}

export function getIntentApprovalSettingsRuntime() {
  return runtime;
}

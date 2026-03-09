import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

export interface ObservabilityContext {
  requestId: string;
  correlationId: string;
  workspaceId?: string;
  conversationItemId?: string;
  workflowRunId?: string;
  queueName?: string;
  jobId?: string;
  jobName?: string;
  attempt?: number;
  actorId?: string;
}

export type ObservabilityBindings = Partial<ObservabilityContext>;

const observabilityStore = new AsyncLocalStorage<ObservabilityContext>();

function normalizeString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function readHeader(
  headers: Headers | Record<string, string | string[] | undefined>,
  key: string,
): string | undefined {
  if (headers instanceof Headers) {
    return normalizeString(headers.get(key));
  }

  const direct = headers[key] ?? headers[key.toLowerCase()];
  if (Array.isArray(direct)) {
    return normalizeString(direct[0]);
  }

  return normalizeString(direct);
}

export function extractRequestIds(
  headers: Headers | Record<string, string | string[] | undefined>,
): Pick<ObservabilityContext, "requestId" | "correlationId"> {
  const requestId =
    readHeader(headers, "x-request-id") ??
    readHeader(headers, "x-amzn-trace-id") ??
    randomUUID();

  const correlationId =
    readHeader(headers, "x-correlation-id") ??
    readHeader(headers, "x-trace-id") ??
    requestId;

  return {
    requestId,
    correlationId,
  };
}

export function createObservabilityContext(
  bindings: ObservabilityBindings = {},
  fallback?: ObservabilityContext,
): ObservabilityContext {
  const requestId = normalizeString(bindings.requestId) ?? fallback?.requestId ?? randomUUID();
  const correlationId =
    normalizeString(bindings.correlationId) ?? fallback?.correlationId ?? requestId;

  return {
    ...fallback,
    ...bindings,
    requestId,
    correlationId,
  };
}

export function getObservabilityContext(): ObservabilityContext | undefined {
  return observabilityStore.getStore();
}

export function runWithObservabilityContext<T>(
  bindings: ObservabilityBindings,
  work: () => T,
): T {
  const context = createObservabilityContext(bindings, observabilityStore.getStore());
  return observabilityStore.run(context, work);
}

export function withMergedObservabilityContext(
  bindings: ObservabilityBindings,
): ObservabilityContext {
  return createObservabilityContext(bindings, observabilityStore.getStore());
}

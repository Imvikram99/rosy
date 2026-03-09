import { type NextRequest } from "next/server";

import { logError, logInfo } from "@/lib/logger";
import {
  extractRequestIds,
  runWithObservabilityContext,
  type ObservabilityContext,
} from "@/observability/context";

export type RequestContext = {
  requestId: string;
  correlationId: string;
};

function resolvePath(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}

function serializeError(error: unknown): Record<string, unknown> {
  if (!(error instanceof Error)) {
    return { message: String(error) };
  }

  return {
    name: error.name,
    message: error.message,
    stack: error.stack,
  };
}

export function getRequestContext(request: Pick<Request, "headers"> | NextRequest): RequestContext {
  const ids = extractRequestIds(request.headers);

  return {
    requestId: ids.requestId,
    correlationId: ids.correlationId,
  };
}

export async function withRequestContext<T extends Response>(
  request: Request | NextRequest,
  routeName: string,
  handler: (context: RequestContext) => Promise<T>,
): Promise<T> {
  const requestContext = getRequestContext(request);
  const startedAt = Date.now();

  return runWithObservabilityContext(requestContext, async () => {
    logInfo("http.request.started", {
      routeName,
      method: request.method,
      path: resolvePath(request.url),
    });

    try {
      const response = await handler(requestContext);
      response.headers.set("x-request-id", requestContext.requestId);
      response.headers.set("x-correlation-id", requestContext.correlationId);

      logInfo("http.request.completed", {
        routeName,
        method: request.method,
        status: response.status,
        durationMs: Date.now() - startedAt,
      });

      return response;
    } catch (error) {
      logError("http.request.failed", {
        routeName,
        method: request.method,
        durationMs: Date.now() - startedAt,
        error: serializeError(error),
      });

      throw error;
    }
  });
}

export function withJobContext<T>(
  bindings: Partial<ObservabilityContext>,
  work: () => Promise<T>,
): Promise<T> {
  return runWithObservabilityContext(bindings, work);
}

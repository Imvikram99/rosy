export interface RequestContext {
  workspaceId: string;
  params?: Record<string, string | undefined>;
  query?: Record<string, string | undefined>;
  body?: unknown;
}

export interface JsonResponse<T> {
  status: number;
  body: T;
}

export function jsonResponse<T>(status: number, body: T): JsonResponse<T> {
  return {
    status,
    body,
  };
}

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export interface RetryPolicy {
  maxAttempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
  backoffFactor: number;
  jitterRatio: number;
}

export const DEFAULT_RETRY_POLICY: RetryPolicy = {
  maxAttempts: 5,
  baseDelayMs: 1_000,
  maxDelayMs: 60_000,
  backoffFactor: 2,
  jitterRatio: 0.2,
};

const RETRYABLE_HTTP_STATUSES = new Set([408, 409, 425, 429, 500, 502, 503, 504]);

export class NonRetryableError extends Error {
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = "NonRetryableError";
    this.code = code;
  }
}

function toNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  return undefined;
}

function extractStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== "object") {
    return undefined;
  }

  const object = error as Record<string, unknown>;
  return toNumber(object.status ?? object.statusCode ?? object.httpStatus);
}

function extractCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") {
    return undefined;
  }

  const object = error as Record<string, unknown>;
  if (typeof object.code === "string") {
    return object.code;
  }

  return undefined;
}

export function isRetryableError(error: unknown): boolean {
  if (error instanceof NonRetryableError) {
    return false;
  }

  const statusCode = extractStatusCode(error);
  if (statusCode && RETRYABLE_HTTP_STATUSES.has(statusCode)) {
    return true;
  }

  const code = extractCode(error);
  if (code && ["ETIMEDOUT", "ECONNRESET", "EAI_AGAIN", "RATE_LIMITED"].includes(code)) {
    return true;
  }

  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    return (
      message.includes("timeout") ||
      message.includes("temporar") ||
      message.includes("rate limit") ||
      message.includes("try again")
    );
  }

  return false;
}

export function computeRetryDelayMs(
  attemptNumber: number,
  policy: RetryPolicy = DEFAULT_RETRY_POLICY,
  random: () => number = Math.random,
): number {
  const safeAttempt = Math.max(1, attemptNumber);
  const exponential = policy.baseDelayMs * Math.pow(policy.backoffFactor, safeAttempt - 1);
  const capped = Math.min(policy.maxDelayMs, Math.max(policy.baseDelayMs, exponential));
  const jitter = Math.floor(capped * policy.jitterRatio * random());

  return Math.min(policy.maxDelayMs, capped + jitter);
}

export interface RetryDecision {
  shouldRetry: boolean;
  nextAttempt: number;
  delayMs: number;
  reason: string;
}

export function getRetryDecision(input: {
  error: unknown;
  attemptNumber: number;
  maxAttempts?: number;
  policy?: RetryPolicy;
  random?: () => number;
}): RetryDecision {
  const policy = input.policy ?? DEFAULT_RETRY_POLICY;
  const maxAttempts = input.maxAttempts ?? policy.maxAttempts;
  const retryable = isRetryableError(input.error);

  if (!retryable) {
    return {
      shouldRetry: false,
      nextAttempt: input.attemptNumber,
      delayMs: 0,
      reason: "non_retryable_error",
    };
  }

  if (input.attemptNumber >= maxAttempts) {
    return {
      shouldRetry: false,
      nextAttempt: input.attemptNumber,
      delayMs: 0,
      reason: "retry_limit_reached",
    };
  }

  return {
    shouldRetry: true,
    nextAttempt: input.attemptNumber + 1,
    delayMs: computeRetryDelayMs(input.attemptNumber, policy, input.random),
    reason: "retryable_error",
  };
}

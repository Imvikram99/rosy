const SENSITIVE_KEY_PATTERNS = [
  /token/i,
  /authorization/i,
  /password/i,
  /secret/i,
  /cookie/i,
  /phone/i,
  /email/i,
  /api[_-]?key/i,
];

const REDACTED = "[REDACTED]";

function shouldRedactKey(key: string): boolean {
  return SENSITIVE_KEY_PATTERNS.some((pattern) => pattern.test(key));
}

function redactValue(value: unknown, depth: number): unknown {
  if (depth > 5) {
    return "[TRUNCATED]";
  }

  if (Array.isArray(value)) {
    return value.map((entry) => redactValue(entry, depth + 1));
  }

  if (!value || typeof value !== "object") {
    return value;
  }

  const output: Record<string, unknown> = {};

  for (const [key, nested] of Object.entries(value)) {
    if (shouldRedactKey(key)) {
      output[key] = REDACTED;
      continue;
    }

    output[key] = redactValue(nested, depth + 1);
  }

  return output;
}

export function redactSensitiveValue<T>(value: T): T {
  return redactValue(value, 0) as T;
}

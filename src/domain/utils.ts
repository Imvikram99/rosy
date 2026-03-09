import { createHash, randomUUID } from 'node:crypto';

export function generateId(): string {
  return randomUUID();
}

export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }

  const entries = Object.entries(value as Record<string, unknown>)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, nestedValue]) => `"${key}":${stableStringify(nestedValue)}`);

  return `{${entries.join(',')}}`;
}

export function computeFingerprint(payload: unknown): string {
  return createHash('sha256').update(stableStringify(payload)).digest('hex');
}

export function normalizePhone(phone?: string): string | undefined {
  if (!phone) {
    return undefined;
  }

  const digits = phone.replace(/[^\d+]/g, '');
  if (!digits) {
    return undefined;
  }

  return digits.startsWith('+') ? digits : `+${digits}`;
}

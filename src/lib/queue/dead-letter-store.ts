import { randomUUID } from "node:crypto";

import type { QueueName } from "@/lib/queue/queue-names";

export interface DeadLetterRecord {
  id: string;
  queueName: QueueName;
  jobName: string;
  jobId: string;
  payload: unknown;
  attemptNumber: number;
  maxAttempts: number;
  failedAt: string;
  reason: string;
  retryable: boolean;
  requestId: string;
  correlationId: string;
  workspaceId?: string;
  conversationItemId?: string;
  workflowRunId?: string;
  errorName?: string;
  errorMessage?: string;
  errorStack?: string;
  metadata?: Record<string, unknown>;
}

export interface DeadLetterStore {
  put(record: Omit<DeadLetterRecord, "id">): Promise<DeadLetterRecord>;
  get(id: string): Promise<DeadLetterRecord | null>;
  list(filters?: {
    queueName?: QueueName;
    workspaceId?: string;
    conversationItemId?: string;
    limit?: number;
  }): Promise<DeadLetterRecord[]>;
  remove(id: string): Promise<void>;
}

export class InMemoryDeadLetterStore implements DeadLetterStore {
  private readonly records = new Map<string, DeadLetterRecord>();

  async put(record: Omit<DeadLetterRecord, "id">): Promise<DeadLetterRecord> {
    const id = randomUUID();
    const created: DeadLetterRecord = {
      id,
      ...record,
    };

    this.records.set(id, created);
    return created;
  }

  async get(id: string): Promise<DeadLetterRecord | null> {
    return this.records.get(id) ?? null;
  }

  async list(filters?: {
    queueName?: QueueName;
    workspaceId?: string;
    conversationItemId?: string;
    limit?: number;
  }): Promise<DeadLetterRecord[]> {
    let output = [...this.records.values()].sort((left, right) =>
      right.failedAt.localeCompare(left.failedAt),
    );

    if (filters?.queueName) {
      output = output.filter((record) => record.queueName === filters.queueName);
    }

    if (filters?.workspaceId) {
      output = output.filter((record) => record.workspaceId === filters.workspaceId);
    }

    if (filters?.conversationItemId) {
      output = output.filter((record) => record.conversationItemId === filters.conversationItemId);
    }

    if (filters?.limit && filters.limit > 0) {
      output = output.slice(0, filters.limit);
    }

    return output;
  }

  async remove(id: string): Promise<void> {
    this.records.delete(id);
  }
}

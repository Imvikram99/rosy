import pino, { type LoggerOptions, type Level } from "pino";

import { getEnv } from "@/lib/env";
import { getObservabilityContext } from "@/observability/context";
import { redactSensitiveValue } from "@/observability/redaction";

type LogBindings = Record<string, unknown>;

function resolveLogLevel(): LoggerOptions["level"] {
  try {
    return getEnv().LOG_LEVEL;
  } catch {
    const fallback = process.env.LOG_LEVEL;

    if (
      fallback === "fatal" ||
      fallback === "error" ||
      fallback === "warn" ||
      fallback === "info" ||
      fallback === "debug" ||
      fallback === "trace" ||
      fallback === "silent"
    ) {
      return fallback;
    }

    return "info";
  }
}

const loggerOptions: LoggerOptions = {
  level: resolveLogLevel(),
  timestamp: pino.stdTimeFunctions.isoTime,
  base: undefined,
  formatters: {
    level(label) {
      return { level: label };
    },
  },
};

export const logger = pino(loggerOptions);

function contextualBindings(): LogBindings {
  const context = getObservabilityContext();

  if (!context) {
    return {};
  }

  return {
    requestId: context.requestId,
    correlationId: context.correlationId,
    workspaceId: context.workspaceId,
    conversationItemId: context.conversationItemId,
    workflowRunId: context.workflowRunId,
    queueName: context.queueName,
    jobId: context.jobId,
    jobName: context.jobName,
    attempt: context.attempt,
    actorId: context.actorId,
  };
}

export function childLogger(bindings: Record<string, string | number | boolean | null | undefined>) {
  return logger.child(bindings);
}

export function childLoggerWithContext(bindings: LogBindings = {}) {
  return logger.child(redactSensitiveValue({ ...contextualBindings(), ...bindings }));
}

export function log(level: Level, event: string, fields: LogBindings = {}): void {
  const payload = redactSensitiveValue({ event, ...contextualBindings(), ...fields });
  logger[level](payload);
}

export function logInfo(event: string, fields: LogBindings = {}): void {
  log("info", event, fields);
}

export function logWarn(event: string, fields: LogBindings = {}): void {
  log("warn", event, fields);
}

export function logError(event: string, fields: LogBindings = {}): void {
  log("error", event, fields);
}

export function logDebug(event: string, fields: LogBindings = {}): void {
  log("debug", event, fields);
}

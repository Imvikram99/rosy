type NodeEnv = "development" | "test" | "production";

type LogLevel =
  | "fatal"
  | "error"
  | "warn"
  | "info"
  | "debug"
  | "trace"
  | "silent";

export interface EnvConfig {
  NODE_ENV: NodeEnv;
  APP_URL: string;
  LOG_LEVEL: LogLevel;
  DATABASE_URL: string;
  REDIS_URL: string;
  DATA_ENCRYPTION_KEY: string;
  SESSION_COOKIE_NAME: string;
  SESSION_TTL_HOURS: number;
}

const DEFAULT_DATA_ENCRYPTION_KEY = "0".repeat(64);

let cachedEnv: EnvConfig | null = null;

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) {
    return fallback;
  }

  const normalized = value.trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) {
    return true;
  }

  if (["0", "false", "no", "off"].includes(normalized)) {
    return false;
  }

  return fallback;
}

function parseNodeEnv(value: string | undefined): NodeEnv {
  if (value === "development" || value === "test" || value === "production") {
    return value;
  }

  return "development";
}

function parseLogLevel(value: string | undefined): LogLevel {
  if (
    value === "fatal" ||
    value === "error" ||
    value === "warn" ||
    value === "info" ||
    value === "debug" ||
    value === "trace" ||
    value === "silent"
  ) {
    return value;
  }

  return "info";
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }

  return parsed;
}

function parseEnvObject(): EnvConfig {
  if (cachedEnv) {
    return cachedEnv;
  }

  const nodeEnv = parseNodeEnv(process.env.NODE_ENV);

  cachedEnv = {
    NODE_ENV: nodeEnv,
    APP_URL: process.env.APP_URL ?? "http://localhost:3000",
    LOG_LEVEL: parseLogLevel(process.env.LOG_LEVEL),
    DATABASE_URL:
      process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/rosy",
    REDIS_URL: process.env.REDIS_URL ?? "redis://localhost:6379",
    DATA_ENCRYPTION_KEY:
      process.env.DATA_ENCRYPTION_KEY ?? (nodeEnv === "test" ? DEFAULT_DATA_ENCRYPTION_KEY : ""),
    SESSION_COOKIE_NAME: process.env.SESSION_COOKIE_NAME ?? "rosy_session",
    SESSION_TTL_HOURS: parsePositiveInt(process.env.SESSION_TTL_HOURS, 720),
  };

  return cachedEnv;
}

export function getEnv(): EnvConfig;
export function getEnv(name: string): string | undefined;
export function getEnv(name?: string): EnvConfig | string | undefined {
  if (typeof name === "string") {
    return process.env[name];
  }

  return parseEnvObject();
}

export function getRequiredEnv(name: string): string {
  const value = getEnv(name);
  if (!value || !value.trim()) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

export function getBooleanEnv(name: string, fallback = false): boolean {
  return parseBoolean(getEnv(name), fallback);
}

export function isDevAuthEnabled(): boolean {
  return getEnv().NODE_ENV !== "production" && getBooleanEnv("ALLOW_DEV_AUTH", false);
}

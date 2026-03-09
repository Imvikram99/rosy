import { createHmac, timingSafeEqual } from "node:crypto";
import { getBooleanEnv, getRequiredEnv } from "../../lib/env";
import { MetaSignatureVerificationError } from "./errors";

const SIGNATURE_PREFIX = "sha256=";

function hasValidHex(value: string): boolean {
  return /^[a-f0-9]+$/i.test(value);
}

export function verifyMetaWebhookSignatureOrThrow(
  rawBody: string,
  signatureHeader: string | null,
): void {
  if (getBooleanEnv("META_WEBHOOK_SKIP_SIGNATURE_VERIFICATION", false)) {
    return;
  }

  if (!signatureHeader?.startsWith(SIGNATURE_PREFIX)) {
    throw new MetaSignatureVerificationError(
      "Missing or invalid x-hub-signature-256 header.",
    );
  }

  const receivedDigest = signatureHeader.slice(SIGNATURE_PREFIX.length).trim();
  if (!receivedDigest || !hasValidHex(receivedDigest)) {
    throw new MetaSignatureVerificationError(
      "x-hub-signature-256 is not a valid hex digest.",
    );
  }

  const expectedDigest = createHmac("sha256", getRequiredEnv("META_APP_SECRET"))
    .update(rawBody, "utf8")
    .digest("hex");

  const expectedBuffer = Buffer.from(expectedDigest, "hex");
  const receivedBuffer = Buffer.from(receivedDigest, "hex");

  if (expectedBuffer.length !== receivedBuffer.length) {
    throw new MetaSignatureVerificationError("Webhook signature length mismatch.");
  }

  if (!timingSafeEqual(expectedBuffer, receivedBuffer)) {
    throw new MetaSignatureVerificationError("Webhook signature verification failed.");
  }
}

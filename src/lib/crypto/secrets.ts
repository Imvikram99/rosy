import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

import { getEnv } from "@/lib/env";

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;

function getEncryptionKey(): Buffer {
  const keyHex = getEnv().DATA_ENCRYPTION_KEY;
  if (!/^[0-9a-fA-F]{64}$/.test(keyHex)) {
    throw new Error(
      "DATA_ENCRYPTION_KEY must be configured as a 64-character hex string before storing secrets",
    );
  }

  return Buffer.from(keyHex, "hex");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createOpaqueToken(): string {
  return randomBytes(32).toString("base64url");
}

export function encryptSecret(plaintext: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${iv.toString("hex")}.${authTag.toString("hex")}.${encrypted.toString("hex")}`;
}

export function decryptSecret(ciphertext: string): string {
  const [ivHex, authTagHex, payloadHex] = ciphertext.split(".");

  if (!ivHex || !authTagHex || !payloadHex) {
    throw new Error("Encrypted payload is malformed");
  }

  const decipher = createDecipheriv(ALGORITHM, getEncryptionKey(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(authTagHex, "hex"));

  const decrypted = Buffer.concat([decipher.update(Buffer.from(payloadHex, "hex")), decipher.final()]);

  return decrypted.toString("utf8");
}

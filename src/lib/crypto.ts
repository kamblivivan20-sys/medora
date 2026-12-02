import crypto from "crypto";

const ENC_PREFIX = "enc:v1:";
const E2EE_ENVELOPE_PREFIX = "e2ee:v1:";

function getMasterKey(): Buffer {
  const b64 = process.env.E2EE_MASTER_KEY;
  if (!b64) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("E2EE_MASTER_KEY must be set in production");
    }
    // Development-only fallback
    return crypto.createHash("sha256").update(process.env.JWT_SECRET || "medora-dev-fallback").digest();
  }
  const buf = Buffer.from(b64, "base64");
  if (buf.length !== 32) {
    return crypto.createHash("sha256").update(b64).digest();
  }
  return buf;
}

function getRsaPrivateKeyPem(): string {
  const b64 = process.env.E2EE_RSA_PRIVATE_KEY;
  if (!b64) {
    throw new Error("E2EE_RSA_PRIVATE_KEY missing in environment");
  }
  return Buffer.from(b64, "base64").toString("utf8");
}

export function getRsaPublicKeyPem(): string {
  const b64 = process.env.E2EE_RSA_PUBLIC_KEY;
  if (!b64) {
    throw new Error("E2EE_RSA_PUBLIC_KEY missing in environment");
  }
  return Buffer.from(b64, "base64").toString("utf8");
}

/**
 * Encrypts sensitive plaintext with AES-256-GCM bound to context AAD.
 */
export function encryptField(plaintext: string | null | undefined, contextAad = "clinical"): string | null {
  if (plaintext === null || plaintext === undefined || plaintext === "") return null;
  if (plaintext.startsWith(ENC_PREFIX)) return plaintext;

  const key = getMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(`medora:${contextAad}`, "utf8"));

  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${ENC_PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

/**
 * Decrypts AES-256-GCM ciphertext back to plaintext. Handles legacy unencrypted strings safely.
 */
export function decryptField(value: string | null | undefined, contextAad = "clinical"): string {
  if (!value) return "";
  if (!value.startsWith(ENC_PREFIX)) return value;

  try {
    const parts = value.slice(ENC_PREFIX.length).split(":");
    if (parts.length !== 3) return "[Encrypted Data Unavailable]";

    const [ivB64, tagB64, ctB64] = parts;
    const key = getMasterKey();
    const iv = Buffer.from(ivB64, "base64");
    const tag = Buffer.from(tagB64, "base64");
    const ciphertext = Buffer.from(ctB64, "base64");

    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAAD(Buffer.from(`medora:${contextAad}`, "utf8"));
    decipher.setAuthTag(tag);

    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    return "[Decryption Integrity Check Failed]";
  }
}

/**
 * Unwraps a client-side WebCrypto RSA-OAEP + AES-256-GCM E2EE envelope ("e2ee:v1:<wrappedKey>:<iv>:<ct>")
 * sent directly from browser SubtleCrypto. Falls back cleanly if plain string.
 */
export function unwrapClientPayload(input: string): string {
  if (!input || !input.startsWith(E2EE_ENVELOPE_PREFIX)) {
    return input;
  }

  const parts = input.slice(E2EE_ENVELOPE_PREFIX.length).split(":");
  if (parts.length !== 3) {
    throw new Error("Malformed E2EE client envelope");
  }

  const [wrappedKeyB64, ivB64, ctWithTagB64] = parts;
  const privatePem = getRsaPrivateKeyPem();

  const aesKeyRaw = crypto.privateDecrypt(
    {
      key: privatePem,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: "sha256",
    },
    Buffer.from(wrappedKeyB64, "base64")
  );

  const iv = Buffer.from(ivB64, "base64");
  const ctWithTag = Buffer.from(ctWithTagB64, "base64");
  // WebCrypto AES-GCM appends the 16-byte authentication tag at the end of ciphertext
  const ciphertext = ctWithTag.subarray(0, ctWithTag.length - 16);
  const tag = ctWithTag.subarray(ctWithTag.length - 16);

  const decipher = crypto.createDecipheriv("aes-256-gcm", aesKeyRaw, iv);
  decipher.setAuthTag(tag);

  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString("utf8");
}

export function encryptIncomingField(rawOrEnvelope: string | null | undefined, contextAad = "clinical"): string | null {
  if (!rawOrEnvelope) return null;
  const unwrapped = unwrapClientPayload(rawOrEnvelope);
  return encryptField(unwrapped, contextAad);
}

/**
 * Signs an Emergency QR Badge URL using per-patient secret + server QR_HMAC_SECRET.
 */
export function signQrToken(patientId: string, patientSecret: string): string {
  const hmacSecret = process.env.QR_HMAC_SECRET;
  if (!hmacSecret && process.env.NODE_ENV === "production") {
    throw new Error("QR_HMAC_SECRET must be set in production");
  }
  return crypto
    .createHmac("sha256", `${hmacSecret || "medora-dev-only-qr-secret"}:${patientSecret}`)
    .update(patientId)
    .digest("hex")
    .slice(0, 24);
}

export function verifyQrToken(patientId: string, patientSecret: string, providedSig?: string | null): boolean {
  if (!providedSig || providedSig.length !== 24) return false;
  const expected = signQrToken(patientId, patientSecret);
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(providedSig, "utf8"));
  } catch {
    return false;
  }
}

export function verifyVaultAccessKey(providedKey: string): boolean {
  const expected = process.env.ADMIN_ACCESS_KEY;
  if (!expected || !providedKey) return false;
  try {
    const a = Buffer.from(providedKey.trim(), "utf8");
    const b = Buffer.from(expected.trim(), "utf8");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function getPublicKeyFingerprint(): string {
  try {
    const pem = getRsaPublicKeyPem();
    return crypto.createHash("sha256").update(pem).digest("hex").slice(0, 16).toUpperCase();
  } catch {
    return "E2EE-ACTIVE";
  }
}

const BIN_MAGIC = Buffer.from("MED1", "ascii");

/**
 * Encrypts binary file contents (e.g. Lab PDF) with AES-256-GCM bound to context AAD.
 * Layout: [4B magic "MED1"][12B IV][16B GCM auth tag][ciphertext]
 */
export function encryptBuffer(plaintext: Buffer, contextAad = "clinical"): Buffer {
  const key = getMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(`medora-file:${contextAad}`, "utf8"));

  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([BIN_MAGIC, iv, tag, encrypted]);
}

/**
 * Decrypts binary file payload produced by encryptBuffer back to original bytes.
 */
export function decryptBuffer(payload: Buffer, contextAad = "clinical"): Buffer {
  if (payload.length < 32 || !payload.subarray(0, 4).equals(BIN_MAGIC)) {
    throw new Error("Invalid encrypted file payload");
  }
  const iv = payload.subarray(4, 16);
  const tag = payload.subarray(16, 32);
  const ciphertext = payload.subarray(32);

  const key = getMasterKey();
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAAD(Buffer.from(`medora-file:${contextAad}`, "utf8"));
  decipher.setAuthTag(tag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

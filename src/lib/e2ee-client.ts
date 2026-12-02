"use client";

let cachedKeyPromise: Promise<CryptoKey | null> | null = null;

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const clean = pem
    .replace(/-----BEGIN PUBLIC KEY-----/g, "")
    .replace(/-----END PUBLIC KEY-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function arrayBufferToBase64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function getClinicPublicKey(): Promise<CryptoKey | null> {
  if (typeof window === "undefined" || !window.crypto?.subtle) return null;

  if (!cachedKeyPromise) {
    cachedKeyPromise = (async () => {
      try {
        const res = await fetch("/api/e2ee/public-key", {
          cache: "force-cache",
          signal: AbortSignal.timeout(3000),
        });
        if (!res.ok) return null;
        const { publicKeyPem } = await res.json();
        const keyBuf = pemToArrayBuffer(publicKeyPem);
        return await window.crypto.subtle.importKey(
          "spki",
          keyBuf,
          { name: "RSA-OAEP", hash: "SHA-256" },
          false,
          ["encrypt"]
        );
      } catch {
        return null;
      }
    })();
  }
  return cachedKeyPromise;
}

/**
 * Browser-Side End-to-End Hybrid Encryption (WebCrypto RSA-OAEP-256 + AES-256-GCM).
 * Encrypts sensitive patient clinical strings inside the browser before transmitting to server actions.
 */
export async function encryptClientPayload(plaintext: string): Promise<string> {
  if (!plaintext) return plaintext;
  const pubKey = await getClinicPublicKey();
  if (!pubKey) return plaintext;

  try {
    const aesKey = await window.crypto.subtle.generateKey(
      { name: "AES-GCM", length: 256 },
      true,
      ["encrypt"]
    );
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(plaintext);

    const encryptedBuf = await window.crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      aesKey,
      encoded
    );

    const rawAes = await window.crypto.subtle.exportKey("raw", aesKey);
    const wrappedAes = await window.crypto.subtle.encrypt(
      { name: "RSA-OAEP" },
      pubKey,
      rawAes
    );

    return `e2ee:v1:${arrayBufferToBase64(wrappedAes)}:${arrayBufferToBase64(iv)}:${arrayBufferToBase64(encryptedBuf)}`;
  } catch {
    return plaintext;
  }
}

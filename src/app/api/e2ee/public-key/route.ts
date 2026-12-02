import { NextResponse } from "next/server";
import { getRsaPublicKeyPem, getPublicKeyFingerprint } from "@/lib/crypto";

export async function GET() {
  try {
    const publicKeyPem = getRsaPublicKeyPem();
    const fingerprint = getPublicKeyFingerprint();
    return NextResponse.json(
      { publicKeyPem, fingerprint, algorithm: "RSA-OAEP-2048 + AES-256-GCM" },
      {
        headers: {
          "Cache-Control": "public, max-age=3600",
        },
      }
    );
  } catch {
    return NextResponse.json({ error: "Encryption key unavailable" }, { status: 500 });
  }
}

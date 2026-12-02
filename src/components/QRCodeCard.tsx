"use client";

import { useRef } from "react";
import Link from "next/link";
import { QRCodeCanvas } from "qrcode.react";
import { Download, Lock, ExternalLink } from "lucide-react";

interface QRCodeCardProps {
  patientId: string;
  patientName: string;
  bloodGroup?: string | null;
  qrSignature?: string;
}

export default function QRCodeCard({
  patientId,
  patientName,
  bloodGroup,
  qrSignature = "",
}: QRCodeCardProps) {
  const qrRef = useRef<HTMLDivElement>(null);

  const relativeSignedPath = qrSignature ? `/qr/${patientId}?sig=${qrSignature}` : `/qr/${patientId}`;

  const qrUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${relativeSignedPath}`
      : `http://localhost:3000${relativeSignedPath}`;

  const downloadQR = () => {
    if (!qrRef.current) return;
    const canvas = qrRef.current.querySelector("canvas");
    if (!canvas) return;

    const image = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = image;
    link.download = `Medora-Emergency-Pass-${patientId}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="medora-card p-6 bg-white text-center flex flex-col items-center space-y-4">
      <div className="w-full flex justify-between items-center border-b border-[#e5e2da] pb-3">
        <span className="text-xs font-semibold text-[#14181f]">Emergency QR Pass</span>
        <span className="inline-flex items-center space-x-1 text-[10px] font-mono text-[#0f4c5c] bg-[#e8f0ef] px-2 py-0.5 rounded">
          <Lock className="w-2.5 h-2.5" />
          <span>HMAC Signed</span>
        </span>
      </div>

      <div
        ref={qrRef}
        className="p-4 bg-[#faf9f6] border border-[#e5e2da] rounded-xl"
      >
        <QRCodeCanvas
          value={qrUrl}
          size={168}
          bgColor={"#faf9f6"}
          fgColor={"#0f4c5c"}
          level={"H"}
        />
      </div>

      <div className="space-y-1">
        <p className="font-mono text-sm font-semibold text-[#14181f]">{patientId}</p>
        <p className="text-xs text-[#5b616e]">{patientName}</p>
        {bloodGroup && (
          <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded bg-[#fef2f2] text-[#a61b1b] border border-[#fecaca] mt-1">
            Blood Group: {bloodGroup}
          </span>
        )}
      </div>

      <div className="w-full grid grid-cols-2 gap-2 pt-1">
        <button
          onClick={downloadQR}
          type="button"
          className="medora-btn-primary !text-xs !py-2 !px-3 flex items-center justify-center space-x-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download</span>
        </button>

        <Link
          href={relativeSignedPath}
          className="medora-btn-secondary !text-xs !py-2 !px-3 flex items-center justify-center space-x-1.5"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Preview</span>
        </Link>
      </div>
    </div>
  );
}

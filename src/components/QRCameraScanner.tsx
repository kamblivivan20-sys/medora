"use client";

import { useState, useEffect, useRef } from "react";
import { Camera, CameraOff, Upload, CheckCircle2, AlertCircle } from "lucide-react";

interface QRCameraScannerProps {
  onScanSuccess: (patientId: string) => void;
  title?: string;
  subtitle?: string;
}

export default function QRCameraScanner({
  onScanSuccess,
  title = "Live Camera QR Scanner",
  subtitle = "Point your camera at a patient's Emergency QR Badge",
}: QRCameraScannerProps) {
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState("");
  const [scannedResult, setScannedResult] = useState("");
  const scannerRef = useRef<any>(null);
  const elementId = "html5-qr-reader";
  const fileElementId = "html5-qr-file-reader";

  const extractPatientId = (text: string): string => {
    const match = text.match(/PAT-[A-Z0-9-]+/i);
    if (match) return match[0].toUpperCase();
    return text.trim().toUpperCase();
  };

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
      } catch {
        // ignore if already stopped
      }
      try {
        scannerRef.current.clear();
      } catch {
        // ignore clear error
      }
      scannerRef.current = null;
    }
    setIsScanning(false);
  };

  const startScanner = async () => {
    try {
      setError("");
      setScannedResult("");

      if (typeof window !== "undefined" && !window.isSecureContext) {
        setError("Camera scanning requires HTTPS or localhost. Use Scan Image or Direct Patient ID lookup instead.");
        return;
      }

      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setError("Camera access is not available in this browser view. Try opening in Chrome/Edge or use Scan Image.");
        return;
      }

      const { Html5Qrcode } = await import("html5-qrcode");
      await stopScanner();

      const html5QrCode = new Html5Qrcode(elementId);
      scannerRef.current = html5QrCode;

      let cameraSource: string | { facingMode: string } = { facingMode: "environment" };
      try {
        const cameras = await Html5Qrcode.getCameras();
        if (cameras && cameras.length > 0) {
          const rear = cameras.find((c) => /back|rear|environment/i.test(c.label));
          cameraSource = rear ? rear.id : cameras[0].id;
        }
      } catch {
        cameraSource = { facingMode: "user" };
      }

      const config = { fps: 10, qrbox: { width: 250, height: 250 } };
      const onDecode = (decodedText: string) => {
        const patientId = extractPatientId(decodedText);
        setScannedResult(patientId);
        onScanSuccess(patientId);
        void stopScanner();
      };

      setIsScanning(true);
      try {
        await html5QrCode.start(cameraSource, config, onDecode, () => {});
      } catch {
        await html5QrCode.start({ facingMode: "user" }, config, onDecode, () => {});
      }
    } catch (err: any) {
      await stopScanner();
      const rawMsg = err?.message || "";
      if (/NotAllowedError|Permission/i.test(rawMsg)) {
        setError(
          "Camera permission was blocked by the browser or IDE preview pane. Allow camera access in Chrome/Edge site settings, or click 'Scan Image' to upload the patient's QR photo."
        );
      } else if (/NotFoundError|Requested device not found/i.test(rawMsg)) {
        setError("No webcam detected on this device. Use 'Scan Image' to upload a QR photo or enter PAT-... below.");
      } else {
        setError(rawMsg || "Camera access denied or unavailable. You can upload a QR image instead.");
      }
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      setError("");
      await stopScanner();
      const { Html5Qrcode } = await import("html5-qrcode");
      const html5QrCode = new Html5Qrcode(fileElementId);
      const decodedText = await html5QrCode.scanFile(file, true);
      const patientId = extractPatientId(decodedText);
      setScannedResult(patientId);
      onScanSuccess(patientId);
      try {
        html5QrCode.clear();
      } catch {
        // ignore clear failure
      }
    } catch {
      setError("No valid QR code found in uploaded image. Please try another file.");
    }
  };

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        try {
          scannerRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 space-y-5">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
            <Camera className="w-5 h-5 text-[#16697a]" />
            <span>{title}</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>

        <div className="flex items-center space-x-2">
          {!isScanning ? (
            <button
              onClick={startScanner}
              type="button"
              className="medora-btn-primary !text-xs !py-2 !px-4 flex items-center space-x-1.5"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Start Camera</span>
            </button>
          ) : (
            <button
              onClick={stopScanner}
              type="button"
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition"
            >
              <CameraOff className="w-3.5 h-3.5" />
              <span>Stop Camera</span>
            </button>
          )}

          <label className="cursor-pointer px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition">
            <Upload className="w-3.5 h-3.5 text-slate-500" />
            <span>Scan Image</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileUpload}
            />
          </label>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start space-x-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {scannedResult && (
        <div className="p-4 bg-teal-50 border border-teal-200 rounded-xl text-xs text-[#16697a] flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-5 h-5 text-teal-600 flex-shrink-0" />
            <div>
              <p className="font-bold">QR Code Successfully Recognized!</p>
              <p className="font-mono text-sm font-black text-slate-900 mt-0.5">{scannedResult}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onScanSuccess(scannedResult)}
            className="px-3.5 py-1.5 bg-[#16697a] hover:bg-[#11505c] text-white rounded-lg font-bold text-xs shadow-xs transition"
          >
            Load Record →
          </button>
        </div>
      )}

      {/* Hidden container dedicated to static QR image file decoding */}
      <div id={fileElementId} className="hidden" />

      {/* Camera Viewfinder Wrapper (keeps React placeholder separate from html5-qrcode DOM mutations) */}
      <div
        className={`w-full max-w-sm mx-auto overflow-hidden rounded-2xl border-2 ${
          isScanning ? "border-[#16697a] bg-slate-900" : "border-dashed border-slate-200 bg-slate-50"
        } min-h-[220px] flex items-center justify-center`}
      >
        <div id={elementId} className={isScanning ? "w-full" : "hidden"} />

        {!isScanning && !scannedResult && (
          <div className="text-center p-6 space-y-2">
            <div className="w-12 h-12 rounded-full bg-slate-200/60 flex items-center justify-center mx-auto text-slate-400">
              <Camera className="w-6 h-6" />
            </div>
            <p className="text-xs font-semibold text-slate-600">Camera preview is off</p>
            <p className="text-[11px] text-slate-400 max-w-xs">
              Click &quot;Start Camera&quot; to scan physical badges, or upload a photo of the QR code.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

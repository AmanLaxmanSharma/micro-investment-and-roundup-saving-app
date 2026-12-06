import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { toast } from "react-toastify";
import {
  FiCamera,
  FiUpload,
  FiX,
  FiMaximize,
  FiCheckCircle,
  FiAlertCircle,
  FiZap,
} from "react-icons/fi";

const DEMO_QR_SAMPLES = [
  {
    label: "Chai Point",
    uri: "upi://pay?pa=chaipoint@okaxis&pn=Chai%20Point&am=143&tn=Masala%20Chai%20%26%20Bun",
    displayAmount: "₹143",
  },
  {
    label: "Metro Card",
    uri: "upi://pay?pa=dmrc.metro@okicici&pn=Delhi%20Metro&am=257&tn=Metro%20Top-Up",
    displayAmount: "₹257",
  },
  {
    label: "Smart Mart",
    uri: "upi://pay?pa=smartmart@okhdfcbank&pn=Reliance%20Smart&am=488&tn=Groceries",
    displayAmount: "₹488",
  },
];

export const parseQrPayload = (rawText) => {
  const text = String(rawText || "").trim();
  if (!text) return null;

  if (text.toLowerCase().startsWith("upi://")) {
    try {
      const queryPart = text.split("?")[1] || "";
      const params = new URLSearchParams(queryPart);
      const pa = params.get("pa") || "";
      const pn = params.get("pn") || "";
      const am = params.get("am") || "";
      const tn = params.get("tn") || "";

      if (!pa && !pn) return null;

      return {
        raw: text,
        recipient: pa || pn,
        payeeName: pn,
        amount: am && !isNaN(parseFloat(am)) ? String(parseFloat(am)) : "",
        description: tn || (pn ? `QR Pay to ${pn}` : ""),
      };
    } catch {
      return null;
    }
  }

  return {
    raw: text,
    recipient: text,
    payeeName: "",
    amount: "",
    description: `QR Pay to ${text}`,
  };
};

export default function QrScannerModal({ isOpen, onClose, onScanSuccess }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [manualUri, setManualUri] = useState("");

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const handleDecoded = (rawText) => {
    const parsed = parseQrPayload(rawText);
    if (!parsed) {
      toast.error("QR code detected, but it does not contain a valid payment recipient.");
      return false;
    }
    stopCamera();
    toast.success(
      `QR Scanned: ${parsed.payeeName ? `${parsed.payeeName} (${parsed.recipient})` : parsed.recipient}`
    );
    onScanSuccess?.(parsed);
    onClose();
    return true;
  };

  const scanFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: "dontInvert",
        });
        if (code && code.data) {
          if (handleDecoded(code.data)) return;
        }
      }
    }

    rafRef.current = requestAnimationFrame(scanFrame);
  };

  const startCamera = async () => {
    setCameraError("");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError("Camera API is unavailable in this browser. Upload a QR image or use a sample QR below.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (err) {
      setCameraError(
        err?.name === "NotAllowedError"
          ? "Camera permission denied. Allow camera access or upload a QR image below."
          : "No camera detected or camera is busy. Upload a QR image or use a sample QR below."
      );
      stopCamera();
    }
  };

  useEffect(() => {
    if (isOpen) {
      setManualUri("");
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [isOpen]);

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code && code.data) {
          handleDecoded(code.data);
        } else {
          toast.error("No QR code found in the selected image.");
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleManualParse = (e) => {
    e.preventDefault();
    if (!manualUri.trim()) {
      toast.error("Paste a UPI QR string or UPI ID first.");
      return;
    }
    handleDecoded(manualUri);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-3xl bg-white border border-[#E2E8F0] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-[#123B5D] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#0D2A42] border border-[#16A36A]/40">
              <FiMaximize className="w-5 h-5 text-[#4ADE80]" />
            </div>
            <div>
              <h3 className="text-base font-bold font-outfit">
                Scan Any UPI / Merchant QR
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Auto-fills recipient, amount & triggers Round-Off savings
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10"
          >
            <FiX className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Camera Viewport */}
          <div className="relative rounded-2xl overflow-hidden bg-[#0D2A42] border border-[#1E5380] aspect-video flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraActive ? "block" : "hidden"}`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {cameraActive ? (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-44 h-44 rounded-2xl border-2 border-[#4ADE80] shadow-[0_0_0_9999px_rgba(8,28,46,0.45)] relative">
                  <div className="absolute inset-x-2 top-1/2 h-0.5 bg-[#4ADE80] animate-pulse" />
                </div>
              </div>
            ) : (
              <div className="p-5 text-center space-y-2.5 text-white">
                <FiCamera className="w-8 h-8 text-[#4ADE80] mx-auto" />
                {cameraError ? (
                  <p className="text-xs text-amber-200 max-w-xs mx-auto flex items-start gap-1.5 justify-center">
                    <FiAlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{cameraError}</span>
                  </p>
                ) : (
                  <p className="text-xs text-[#94A3B8]">Initializing camera scanner...</p>
                )}
                <button
                  type="button"
                  onClick={startCamera}
                  className="px-3 py-1.5 rounded-lg bg-[#16A36A] hover:bg-[#138959] text-white text-xs font-bold"
                >
                  Retry Camera
                </button>
              </div>
            )}
          </div>

          {/* Upload QR Image + Demo QR Samples */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="cursor-pointer p-3.5 rounded-2xl border border-dashed border-[#16A36A]/50 bg-[#DCFCE7]/40 hover:bg-[#DCFCE7] transition-all flex items-center justify-center gap-2 text-xs font-bold text-[#123B5D]">
              <FiUpload className="w-4 h-4 text-[#16A36A]" />
              <span>Upload QR Image</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
            </label>

            <form onSubmit={handleManualParse} className="flex gap-1.5">
              <input
                type="text"
                value={manualUri}
                onChange={(e) => setManualUri(e.target.value)}
                placeholder="Paste upi://pay?pa=..."
                className="flex-1 min-w-0 px-3 py-2 bg-white border border-[#E2E8F0] rounded-xl text-xs text-[#1F2937] focus:outline-none focus:border-[#16A36A]"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-[#123B5D] hover:bg-[#0D2A42] text-white text-xs font-bold shrink-0"
              >
                Use
              </button>
            </form>
          </div>

          {/* Sample Merchant QRs for Quick Testing */}
          <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
              <FiZap className="w-3.5 h-3.5 text-[#16A36A]" />
              Test With Sample Merchant QR Codes:
            </span>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_QR_SAMPLES.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => handleDecoded(sample.uri)}
                  className="p-2.5 rounded-xl bg-[#F5F7FA] hover:bg-[#DCFCE7] border border-[#E2E8F0] hover:border-[#16A36A] text-left transition-all"
                >
                  <div className="text-xs font-bold text-[#123B5D] flex items-center justify-between">
                    <span>{sample.label}</span>
                    <FiCheckCircle className="w-3 h-3 text-[#16A36A]" />
                  </div>
                  <div className="text-[11px] font-mono text-[#16A36A] font-bold mt-0.5">
                    {sample.displayAmount}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import jsQR from 'jsqr';
import { Camera, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { parseSyncInvite, type SyncInvite } from '../utils/syncLink';

interface QrScannerModalProps {
  defaultWorkerUrl: string;
  onDetected: (invite: SyncInvite) => void;
  onClose: () => void;
}

export function QrScannerModal({
  defaultWorkerUrl,
  onDetected,
  onClose,
}: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusText, setStatusText] = useState('Kamera wird gestartet...');
  const detectedRef = useRef(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let rafId = 0;
    let cancelled = false;

    const startCamera = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setError('Kamerazugriff wird in dieser Umgebung nicht unterstützt.');
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        setStatusText('QR-Code vom anderen Gerät in die Mitte halten...');

        const scanFrame = () => {
          if (cancelled || detectedRef.current) return;
          const v = videoRef.current;
          const c = canvasRef.current;
          if (v && c && v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth > 0) {
            c.width = v.videoWidth;
            c.height = v.videoHeight;
            const ctx = c.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              const imgData = ctx.getImageData(0, 0, c.width, c.height);
              const code = jsQR(imgData.data, imgData.width, imgData.height, {
                inversionAttempts: 'dontInvert',
              });
              if (code?.data) {
                const invite = parseSyncInvite(code.data, defaultWorkerUrl);
                if (invite) {
                  detectedRef.current = true;
                  onDetected(invite);
                  return;
                }
                setStatusText('Kein Korbly-Sync-QR erkannt — weiter scannen...');
              }
            }
          }
          rafId = window.requestAnimationFrame(scanFrame);
        };

        rafId = window.requestAnimationFrame(scanFrame);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? `Kamera nicht verfügbar (${err.message}). Bitte Kameraberechtigung erlauben oder Sync-Link unten einfügen.`
              : 'Kamera konnte nicht gestartet werden.',
          );
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [defaultWorkerUrl, onDetected]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="animate-pop-in w-full max-w-sm overflow-hidden rounded-3xl bg-white p-4 shadow-2xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Sync-QR-Code scannen
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Scanner schließen"
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error ? (
          <div className="rounded-2xl bg-rose-50 p-4 text-xs font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-200">
            {error}
          </div>
        ) : (
          <div className="relative overflow-hidden rounded-2xl bg-slate-950">
            <video
              ref={videoRef}
              playsInline
              muted
              className="aspect-square w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-48 w-48 rounded-2xl border-2 border-emerald-400 shadow-[0_0_0_9999px_rgba(2,6,23,0.45)]" />
            </div>
            <canvas ref={canvasRef} className="hidden" />
          </div>
        )}

        <p className="mt-3 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
          {statusText}
        </p>
      </div>
    </div>
  );
}

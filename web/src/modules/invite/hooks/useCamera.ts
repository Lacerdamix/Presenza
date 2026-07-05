import { useCallback, useRef, useState } from "react";

interface UseCamera {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  start: () => Promise<void>;
  capture: () => Promise<Blob | null>;
  stop: () => void;
  error: string | null;
  ready: boolean;
}

export function useCamera(): UseCamera {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const start = useCallback(async (): Promise<void> => {
    setError(null);
    streamRef.current?.getTracks().forEach((t) => t.stop()); // release any prior stream before re-acquiring
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        // ponytail: jsdom's play() returns undefined instead of a Promise; guard before chaining .catch
        const playResult: unknown = videoRef.current.play();
        if (playResult instanceof Promise) await playResult.catch(() => undefined);
      }
      setReady(true);
    } catch {
      setError("Não foi possível acessar a câmera. Verifique a permissão do navegador.");
      setReady(false);
    }
  }, []);

  const stop = useCallback((): void => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setReady(false);
  }, []);

  const capture = useCallback(async (): Promise<Blob | null> => {
    const video = videoRef.current;
    if (!video) return null;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.9),
    );
  }, []);

  return { videoRef, start, capture, stop, error, ready };
}

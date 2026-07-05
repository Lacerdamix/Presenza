import { useEffect, useState } from "react";
import { Button } from "../../../shared/components/Button";
import { useCamera } from "../hooks/useCamera";

export function CameraCapture({ onCapture }: { onCapture: (blob: Blob | null) => void }) {
  const { videoRef, start, capture, stop, error, ready } = useCamera();
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => { void start(); return () => stop(); }, [start, stop]);

  async function onShoot(): Promise<void> {
    const blob = await capture();
    if (blob) { setPreview(URL.createObjectURL(blob)); onCapture(blob); stop(); }
  }
  function retake(): void { setPreview(null); onCapture(null); void start(); }

  if (error) return <p className="text-red-600">{error}</p>;
  return (
    <div className="flex flex-col items-center gap-2">
      {!preview && <video ref={videoRef} className="w-full rounded" playsInline muted />}
      {preview && <img src={preview} alt="Foto capturada" className="w-full rounded" />}
      {!preview
        ? <Button type="button" onClick={onShoot} disabled={!ready}>Tirar foto</Button>
        : <Button type="button" onClick={retake}>Refazer foto</Button>}
    </div>
  );
}

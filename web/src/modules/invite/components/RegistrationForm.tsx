import { useState, type FormEvent } from "react";
import { Button } from "../../../shared/components/Button";
import { CameraCapture } from "./CameraCapture";

export interface RegistrationSubmit {
  registered_name: string;
  num_companions: number;
  photo: Blob;
}

export function RegistrationForm({ onSubmit, submitting }: {
  onSubmit: (data: RegistrationSubmit) => void; submitting: boolean;
}) {
  const [name, setName] = useState("");
  const [companions, setCompanions] = useState(0);
  const [photo, setPhoto] = useState<Blob | null>(null);

  function submit(e: FormEvent): void {
    e.preventDefault();
    if (!photo) return;
    onSubmit({ registered_name: name, num_companions: companions, photo });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <input aria-label="Seu nome" className="rounded border p-2" value={name}
        onChange={(e) => setName(e.target.value)} required />
      <input aria-label="Acompanhantes" type="number" min={0} max={20} className="rounded border p-2"
        value={companions} onChange={(e) => setCompanions(Number(e.target.value) || 0)} />
      <CameraCapture onCapture={setPhoto} />
      <Button type="submit" disabled={submitting || !photo}>
        {submitting ? "Enviando…" : "Confirmar presença"}
      </Button>
    </form>
  );
}

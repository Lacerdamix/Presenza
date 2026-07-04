import { useState, type FormEvent } from "react";
import { Button } from "../../../shared/components/Button";
import { toast } from "../../../shared/components/toast";
import { mapApiError } from "../../../shared/utils/mapApiError";
import { useCreateEvent } from "../hooks/useEvents";
import type { EventType } from "../types";

const TYPES: { value: EventType; label: string }[] = [
  { value: "wedding", label: "Casamento" }, { value: "debut_15", label: "15 Anos" },
  { value: "party", label: "Festa" }, { value: "other", label: "Outro" },
];

export function EventForm() {
  const create = useCreateEvent();
  const [name, setName] = useState("");
  const [eventType, setEventType] = useState<EventType>("wedding");
  const [date, setDate] = useState("");

  async function onSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    try {
      await create.mutateAsync({ name, event_type: eventType, date: date || null });
      toast.success("Evento criado.");
      setName(""); setDate("");
    } catch (err) {
      toast.error(mapApiError(err));
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <input aria-label="Nome do evento" className="rounded border p-2" value={name}
        onChange={(e) => setName(e.target.value)} required />
      <select aria-label="Tipo" className="rounded border p-2" value={eventType}
        onChange={(e) => setEventType(e.target.value as EventType)}>
        {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
      </select>
      <input aria-label="Data" type="date" className="rounded border p-2" value={date}
        onChange={(e) => setDate(e.target.value)} />
      <Button type="submit" disabled={create.isPending}>Criar evento</Button>
    </form>
  );
}

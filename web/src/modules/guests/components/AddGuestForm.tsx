import { useState, type FormEvent } from "react";
import { Button } from "../../../shared/components/Button";
import { toast } from "../../../shared/components/toast";
import { mapApiError } from "../../../shared/utils/mapApiError";
import { useCreateGuest } from "../hooks/useGuests";

export function AddGuestForm({ eventId }: { eventId: number }) {
  const create = useCreateGuest(eventId);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  async function onSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    try {
      await create.mutateAsync({ name, phone: phone || undefined });
      toast.success("Convidado adicionado.");
      setName(""); setPhone("");
    } catch (err) { toast.error(mapApiError(err)); }
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <input aria-label="Nome do convidado" className="rounded border p-2" value={name}
        onChange={(e) => setName(e.target.value)} required />
      <input aria-label="Telefone" className="rounded border p-2" value={phone}
        onChange={(e) => setPhone(e.target.value)} placeholder="+55…" />
      <Button type="submit" disabled={create.isPending}>Adicionar</Button>
    </form>
  );
}

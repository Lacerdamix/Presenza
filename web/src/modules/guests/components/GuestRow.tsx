import { StatusBadge } from "../../../shared/components/StatusBadge";
import { Button } from "../../../shared/components/Button";
import { useClipboard } from "../../../shared/hooks/useClipboard";
import { useWhatsApp } from "../../../shared/hooks/useWhatsApp";
import { buildInviteMessage } from "../../../shared/utils/buildInviteMessage";
import { toast } from "../../../shared/components/toast";
import { mapApiError } from "../../../shared/utils/mapApiError";
import { useApproveGuest, useRejectGuest } from "../hooks/useGuests";
import type { Guest } from "../types";

export function GuestRow({ guest, eventId, eventName }: { guest: Guest; eventId: number; eventName: string }) {
  const { copy } = useClipboard();
  const { open } = useWhatsApp();
  const approve = useApproveGuest(eventId);
  const reject = useRejectGuest(eventId);

  const message = buildInviteMessage({ guestName: guest.name, eventName, inviteUrl: guest.invite_url });

  async function run(action: { mutateAsync: (pk: number) => Promise<unknown> }, ok: string): Promise<void> {
    try { await action.mutateAsync(guest.id); toast.success(ok); }
    catch (err) { toast.error(mapApiError(err)); }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded border bg-white p-3">
      <div className="flex items-center gap-2">
        <span className="font-medium">{guest.name}</span>
        <StatusBadge status={guest.status} />
      </div>
      <div className="flex gap-2">
        <Button onClick={() => copy(guest.invite_url).then((ok) => toast.success(ok ? "Link copiado" : "Falha ao copiar"))}>Copiar link</Button>
        {guest.phone && <Button onClick={() => open(guest.phone, message)}>WhatsApp</Button>}
        {guest.status === "registered" && (
          <>
            <Button onClick={() => run(approve, "Convidado aprovado")} disabled={approve.isPending}>Aprovar</Button>
            <Button onClick={() => run(reject, "Convidado rejeitado")} disabled={reject.isPending}>Rejeitar</Button>
          </>
        )}
      </div>
    </div>
  );
}

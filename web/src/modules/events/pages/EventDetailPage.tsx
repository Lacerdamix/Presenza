import { useState } from "react";
import { useParams } from "react-router-dom";
import { Skeleton } from "../../../shared/components/Skeleton";
import { EmptyState } from "../../../shared/components/EmptyState";
import { ErrorState } from "../../../shared/components/ErrorState";
import { Pager } from "../../../shared/components/Pager";
import { mapApiError } from "../../../shared/utils/mapApiError";
import { useEvent } from "../hooks/useEvents";
import { useGuestsList } from "../../guests/hooks/useGuests";
import { GuestRow } from "../../guests/components/GuestRow";
import { AddGuestForm } from "../../guests/components/AddGuestForm";
import { GuestFilter } from "../../guests/components/GuestFilter";

export function EventDetailPage() {
  const { id } = useParams();
  const eventId = Number(id);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const event = useEvent(eventId);
  const { data, isLoading, isError, error, refetch } = useGuestsList(eventId, status || undefined, page);
  const eventName = event.data?.name ?? "seu evento";

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">{event.data?.name ?? "Convidados"}</h1>
      <AddGuestForm eventId={eventId} />
      <GuestFilter value={status} onChange={(v) => { setStatus(v); setPage(1); }} />
      {isLoading && <Skeleton className="h-20 w-full" />}
      {isError && <ErrorState message={mapApiError(error)} onRetry={() => refetch()} />}
      {data && data.results.length === 0 && <EmptyState message="Nenhum convidado neste filtro." />}
      {data && data.results.map((g) => (
        <GuestRow key={g.id} guest={g} eventId={eventId} eventName={eventName} />
      ))}
      <Pager
        hasPrevious={!!data?.previous}
        hasNext={!!data?.next}
        onPrevious={() => setPage((p) => p - 1)}
        onNext={() => setPage((p) => p + 1)}
      />
    </div>
  );
}

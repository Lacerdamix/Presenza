import { Skeleton } from "../../../shared/components/Skeleton";
import { EmptyState } from "../../../shared/components/EmptyState";
import { ErrorState } from "../../../shared/components/ErrorState";
import { mapApiError } from "../../../shared/utils/mapApiError";
import { useEventsList } from "../hooks/useEvents";
import { EventForm } from "../components/EventForm";
import { EventCard } from "../components/EventCard";

export function EventsListPage() {
  const { data, isLoading, isError, error, refetch } = useEventsList();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Meus eventos</h1>
      <EventForm />
      {isLoading && <Skeleton className="h-24 w-full" />}
      {isError && <ErrorState message={mapApiError(error)} onRetry={() => refetch()} />}
      {data && data.results.length === 0 && <EmptyState message="Nenhum evento ainda." />}
      {data && data.results.length > 0 && (
        <div className="grid gap-2">
          {data.results.map((ev) => <EventCard key={ev.id} event={ev} />)}
        </div>
      )}
    </div>
  );
}

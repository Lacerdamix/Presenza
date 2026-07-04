import { Link } from "react-router-dom";
import type { Event } from "../types";

const TYPE_LABELS: Record<Event["event_type"], string> = {
  wedding: "Casamento", debut_15: "15 Anos", party: "Festa", other: "Outro",
};

export function EventCard({ event }: { event: Event }) {
  return (
    <Link to={`/events/${event.id}`} className="block rounded border bg-white p-4 hover:bg-slate-50">
      <div className="font-medium">{event.name}</div>
      <div className="text-sm text-slate-500">
        {TYPE_LABELS[event.event_type]}{event.date ? ` · ${event.date}` : ""}
      </div>
    </Link>
  );
}

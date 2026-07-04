export type EventType = "wedding" | "debut_15" | "party" | "other";

export interface Event {
  id: number;
  name: string;
  event_type: EventType;
  date: string | null;
  created_at: string;
}

export interface CreateEventInput {
  name: string;
  event_type: EventType;
  date?: string | null;
}

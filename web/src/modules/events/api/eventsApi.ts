import { apiRequest } from "../../../shared/lib/apiClient";
import type { Pagination } from "../../../shared/types/pagination";
import type { Event, CreateEventInput } from "../types";

export const eventsApi = {
  list: (page: number) => apiRequest<Pagination<Event>>(`/api/events/?page=${page}`),
  get: (id: number) => apiRequest<Event>(`/api/events/${id}/`),
  create: (body: CreateEventInput) =>
    apiRequest<Event>("/api/events/", { method: "POST", json: body }),
};

import { apiRequest } from "../../../shared/lib/apiClient";
import type { Pagination } from "../../../shared/types/pagination";
import type { Guest, CreateGuestInput, GuestStatus } from "../types";

export const guestsApi = {
  list: (eventId: number, status?: string) => {
    const q = status ? `?status=${status}` : "";
    return apiRequest<Pagination<Guest>>(`/api/events/${eventId}/guests/${q}`);
  },
  create: (eventId: number, body: CreateGuestInput) =>
    apiRequest<Guest>(`/api/events/${eventId}/guests/`, { method: "POST", json: body }),
  approve: (eventId: number, pk: number) =>
    apiRequest<{ status: GuestStatus }>(`/api/events/${eventId}/guests/${pk}/approve/`, { method: "POST" }),
  reject: (eventId: number, pk: number) =>
    apiRequest<{ status: GuestStatus }>(`/api/events/${eventId}/guests/${pk}/reject/`, { method: "POST" }),
};

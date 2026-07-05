import { apiRequest } from "../../../shared/lib/apiClient";
import type { Pagination } from "../../../shared/types/pagination";
import type { Guest, CreateGuestInput, GuestStatus } from "../types";

export const guestsApi = {
  list: (eventId: number, status?: string, page = 1) => {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    params.set("page", String(page));
    return apiRequest<Pagination<Guest>>(`/api/events/${eventId}/guests/?${params.toString()}`);
  },
  create: (eventId: number, body: CreateGuestInput) =>
    apiRequest<Guest>(`/api/events/${eventId}/guests/`, { method: "POST", json: body }),
  approve: (eventId: number, pk: number) =>
    apiRequest<{ status: GuestStatus }>(`/api/events/${eventId}/guests/${pk}/approve/`, { method: "POST" }),
  reject: (eventId: number, pk: number) =>
    apiRequest<{ status: GuestStatus }>(`/api/events/${eventId}/guests/${pk}/reject/`, { method: "POST" }),
};

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { guestsApi } from "../api/guestsApi";
import { queryKeys } from "../../../shared/lib/queryKeys";
import type { CreateGuestInput } from "../types";

export function useGuestsList(eventId: number, status: string | undefined, page: number) {
  return useQuery({
    queryKey: queryKeys.guests.list(eventId, status, page),
    queryFn: () => guestsApi.list(eventId, status, page),
    placeholderData: keepPreviousData,
  });
}

function useGuestMutation<T>(eventId: number, fn: (arg: T) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: queryKeys.guests.allForEvent(eventId) }),
  });
}

export function useCreateGuest(eventId: number) {
  return useGuestMutation<CreateGuestInput>(eventId, (input) => guestsApi.create(eventId, input));
}
export function useApproveGuest(eventId: number) {
  return useGuestMutation<number>(eventId, (pk) => guestsApi.approve(eventId, pk));
}
export function useRejectGuest(eventId: number) {
  return useGuestMutation<number>(eventId, (pk) => guestsApi.reject(eventId, pk));
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { eventsApi } from "../api/eventsApi";
import { queryKeys } from "../../../shared/lib/queryKeys";
import type { CreateEventInput } from "../types";

export function useEventsList() {
  return useQuery({ queryKey: queryKeys.events.all, queryFn: eventsApi.list });
}

export function useEvent(id: number) {
  return useQuery({ queryKey: queryKeys.events.detail(id), queryFn: () => eventsApi.get(id) });
}

export function useCreateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateEventInput) => eventsApi.create(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.events.all }),
  });
}

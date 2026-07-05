import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { eventsApi } from "../api/eventsApi";
import { queryKeys } from "../../../shared/lib/queryKeys";
import type { CreateEventInput } from "../types";

export function useEventsList(page: number) {
  return useQuery({
    queryKey: queryKeys.events.list(page),
    queryFn: () => eventsApi.list(page),
    placeholderData: keepPreviousData,
  });
}

export function useEvent(id: number) {
  return useQuery({ queryKey: queryKeys.events.detail(id), queryFn: () => eventsApi.get(id) });
}

export function useCreateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateEventInput) => eventsApi.create(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.events.lists }),
  });
}

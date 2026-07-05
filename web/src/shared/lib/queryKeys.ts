export const queryKeys = {
  events: {
    lists: ["events", "list"] as const,
    list: (page: number) => ["events", "list", page] as const,
    detail: (id: number) => ["events", id] as const,
  },
  guests: {
    allForEvent: (eventId: number) => ["events", eventId, "guests"] as const,
    list: (eventId: number, status: string | undefined, page: number) =>
      ["events", eventId, "guests", status ?? "all", page] as const,
  },
  invite: {
    detail: (token: string) => ["invite", token] as const,
  },
};

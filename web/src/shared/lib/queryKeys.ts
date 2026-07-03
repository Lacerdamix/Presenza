export const queryKeys = {
  events: {
    all: ["events"] as const,
    detail: (id: number) => ["events", id] as const,
  },
  guests: {
    allForEvent: (eventId: number) => ["events", eventId, "guests"] as const,
    list: (eventId: number, status?: string) =>
      ["events", eventId, "guests", status ?? "all"] as const,
  },
  invite: {
    detail: (token: string) => ["invite", token] as const,
  },
};

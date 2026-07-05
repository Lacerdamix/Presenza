export interface ApiError {
  status: number;      // 0 means network error
  data: unknown;
}

export function isApiError(e: unknown): e is ApiError {
  return (
    typeof e === "object" &&
    e !== null &&
    "status" in e &&
    typeof (e as { status: unknown }).status === "number" &&
    "data" in e
  );
}

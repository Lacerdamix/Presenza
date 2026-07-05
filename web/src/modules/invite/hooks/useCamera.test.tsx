import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useCamera } from "./useCamera";

afterEach(() => vi.restoreAllMocks());

test("start acquires a media stream and sets ready", async () => {
  const track = { stop: vi.fn() };
  const stream = { getTracks: () => [track] } as unknown as MediaStream;
  Object.assign(navigator, { mediaDevices: { getUserMedia: vi.fn().mockResolvedValue(stream) } });
  const { result } = renderHook(() => useCamera());
  await act(async () => { await result.current.start(); });
  await waitFor(() => expect(result.current.ready).toBe(true));
  expect(result.current.error).toBeNull();
});

test("start sets a friendly error when permission is denied", async () => {
  Object.assign(navigator, { mediaDevices: { getUserMedia: vi.fn().mockRejectedValue(new Error("denied")) } });
  const { result } = renderHook(() => useCamera());
  await act(async () => { await result.current.start(); });
  await waitFor(() => expect(result.current.error).toMatch(/c[âa]mera/i));
  expect(result.current.ready).toBe(false);
});

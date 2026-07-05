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

test("start releases the previous stream before acquiring a new one", async () => {
  const trackA = { stop: vi.fn() };
  const trackB = { stop: vi.fn() };
  const streamA = { getTracks: () => [trackA] } as unknown as MediaStream;
  const streamB = { getTracks: () => [trackB] } as unknown as MediaStream;
  const getUserMedia = vi.fn().mockResolvedValueOnce(streamA).mockResolvedValueOnce(streamB);
  Object.assign(navigator, { mediaDevices: { getUserMedia } });
  const { result } = renderHook(() => useCamera());
  await act(async () => { await result.current.start(); });
  await act(async () => { await result.current.start(); });
  expect(trackA.stop).toHaveBeenCalled();
});

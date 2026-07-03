import { act, renderHook } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { useClipboard } from "./useClipboard";

test("copies text and flips copied flag", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.assign(navigator, { clipboard: { writeText } });
  const { result } = renderHook(() => useClipboard());
  await act(async () => {
    await result.current.copy("hello");
  });
  expect(writeText).toHaveBeenCalledWith("hello");
  expect(result.current.copied).toBe(true);
});

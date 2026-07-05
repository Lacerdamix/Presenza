import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { subscribe, toast } from "./toast";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

test("subscribers receive pushed toasts and they auto-dismiss", () => {
  const counts: number[] = [];
  const unsub = subscribe((items) => counts.push(items.length));
  const before = counts[counts.length - 1] ?? 0;

  toast.success("oi");
  expect(counts[counts.length - 1]).toBe(before + 1);

  vi.advanceTimersByTime(4000);
  expect(counts[counts.length - 1]).toBe(before);
  unsub();
});

test("unsubscribe stops further notifications", () => {
  let calls = 0;
  const unsub = subscribe(() => {
    calls++;
  });
  const baseline = calls; // subscribe notifies once immediately
  unsub();

  toast.error("x");
  expect(calls).toBe(baseline);
  vi.advanceTimersByTime(4000); // flush the scheduled removal, no listener left
});

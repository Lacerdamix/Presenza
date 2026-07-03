import { expect, test } from "vitest";
import { mapApiError } from "./mapApiError";

test("maps known statuses and network errors to friendly text", () => {
  expect(mapApiError({ status: 0, data: "network" })).toMatch(/conex/i);
  expect(mapApiError({ status: 400, data: {} })).toMatch(/inv[aá]lid/i);
  expect(mapApiError({ status: 401, data: {} })).toMatch(/sess/i);
  expect(mapApiError({ status: 409, data: {} })).toMatch(/finaliz|conflito/i);
  expect(mapApiError({ status: 500, data: {} })).toMatch(/servidor/i);
  expect(mapApiError("weird")).toMatch(/erro/i);
});

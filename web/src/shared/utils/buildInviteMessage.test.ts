import { expect, test } from "vitest";
import { buildInviteMessage } from "./buildInviteMessage";

test("builds a personalized invite message with the url", () => {
  const msg = buildInviteMessage({
    guestName: "Carlos",
    eventName: "Casamento Ana",
    inviteUrl: "https://x/invite/abc",
  });
  expect(msg).toContain("Carlos");
  expect(msg).toContain("Casamento Ana");
  expect(msg).toContain("https://x/invite/abc");
});

import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { StatusBadge } from "./StatusBadge";

test("renders the label for a known status", () => {
  render(<StatusBadge status="approved" />);
  expect(screen.getByText("Aprovado")).toBeInTheDocument();
});

test("falls back to the raw status for an unknown value", () => {
  render(<StatusBadge status="whatever" />);
  expect(screen.getByText("whatever")).toBeInTheDocument();
});

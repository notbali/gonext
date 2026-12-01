/** @vitest-environment jsdom */
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Landing } from "./Landing";

vi.mock("@/app/actions", () => ({ signInWithDiscord: vi.fn() }));

describe("Landing", () => {
  it("leads with the product name and a Discord sign-in", () => {
    render(<Landing />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/just go next/i);
    expect(screen.getAllByRole("button", { name: /log in with discord/i }).length).toBeGreaterThan(0);
  });

  it("offers a way to create a team", () => {
    render(<Landing />);

    expect(screen.getByRole("link", { name: /create your team/i })).toHaveAttribute("href", "/new");
  });

  it("describes the real features and no longer promises Discord pings", () => {
    render(<Landing />);

    expect(screen.getByText(/availability grid/i)).toBeInTheDocument();
    expect(screen.getByText(/calendar sync/i)).toBeInTheDocument();
    expect(screen.queryByText(/ping/i)).not.toBeInTheDocument();
  });

  it("says it isn't affiliated with Riot Games", () => {
    render(<Landing />);

    expect(screen.getByText(/not affiliated with riot games/i)).toBeInTheDocument();
  });
});

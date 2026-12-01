/** @vitest-environment jsdom */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { Landing } from "./Landing";

vi.mock("@/app/actions", () => ({ signInWithDiscord: vi.fn() }));

function nowShowing() {
  return screen.getByTestId("now-showing").textContent;
}

describe("Landing", () => {
  it("leads with the product name and a Discord sign-in", () => {
    render(<Landing />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/just go\s*next/i);
    expect(screen.getAllByRole("button", { name: /log in with discord/i }).length).toBeGreaterThan(0);
  });

  it("offers a way to create a team", () => {
    render(<Landing />);

    expect(screen.getByRole("link", { name: /get started/i })).toHaveAttribute("href", "/new");
  });

  it("describes the real features and no longer promises Discord pings or a bot", () => {
    render(<Landing />);

    expect(screen.getByRole("heading", { name: /availability grid/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /calendar sync/i })).toBeInTheDocument();
    expect(screen.queryByText(/ping/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/add the bot/i)).not.toBeInTheDocument();
  });

  it("says it isn't affiliated with Riot Games", () => {
    render(<Landing />);

    expect(screen.getByText(/not affiliated with riot games/i)).toBeInTheDocument();
  });

  it("opens the showcase on Jett", () => {
    render(<Landing />);

    expect(nowShowing()).toMatch(/jett/i);
  });

  it("steps through agents with the next and previous buttons", () => {
    render(<Landing />);

    fireEvent.click(screen.getByRole("button", { name: "Next agent" }));
    expect(nowShowing()).toMatch(/hush/i);

    fireEvent.click(screen.getByRole("button", { name: "Previous agent" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous agent" }));
    expect(nowShowing()).toMatch(/omen/i);
  });

  it("lets the visitor pause and resume the rotation", () => {
    render(<Landing />);

    fireEvent.click(screen.getByRole("button", { name: /pause agent showcase/i }));
    expect(screen.getByRole("button", { name: /play agent showcase/i })).toBeInTheDocument();
  });

  it("recolours the page from the Personalize picker", () => {
    render(<Landing />);

    const picker = screen.getByRole("group", { name: /agent theme/i });
    fireEvent.click(within(picker).getByRole("button", { name: /viper/i }));

    expect(within(picker).getByRole("button", { name: /viper/i })).toHaveAttribute("aria-pressed", "true");
    expect(nowShowing()).toMatch(/viper/i);
    expect(screen.getByTestId("landing-root").style.getPropertyValue("--accent")).toBe("#8ef05e");
  });
});

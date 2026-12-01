/** @vitest-environment jsdom */
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { NoTeamYet } from "./NoTeamYet";

describe("NoTeamYet", () => {
  it("greets the signed-in user and links to team creation", () => {
    render(<NoTeamYet userName="Alice" />);

    expect(screen.getByRole("heading")).toHaveTextContent(/alice/i);
    expect(screen.getByRole("link", { name: /create a team/i })).toHaveAttribute("href", "/new");
  });

  it("explains how to join an existing team instead", () => {
    render(<NoTeamYet userName={null} />);

    expect(screen.getByText(/invite link/i)).toBeInTheDocument();
  });
});

import { describe, expect, it } from "vitest";
import { LANDING_AGENTS, nextAgentId } from "./landing-agents";

describe("LANDING_AGENTS", () => {
  it("rotates Jett, Hush, Sova, Viper and Omen in that order", () => {
    expect(LANDING_AGENTS.map((a) => a.name)).toEqual(["Jett", "Hush", "Sova", "Viper", "Omen"]);
  });

  it("gives every agent its own art, theme colours and framing", () => {
    for (const a of LANDING_AGENTS) {
      expect(a.art).toMatch(/^\/agents\/[a-z]+\.webp$/);
      for (const hex of [a.color, a.hi, a.dim, a.ink]) expect(hex).toMatch(/^#[0-9a-f]{6}$/i);
      expect(a.fit.fy).toBeGreaterThan(a.fit.hy);
    }
  });

  it("labels Hush a Duelist", () => {
    expect(LANDING_AGENTS.find((a) => a.id === "hush")?.role).toBe("Duelist");
  });
});

describe("nextAgentId", () => {
  it("steps forward and back, wrapping at both ends", () => {
    expect(nextAgentId("jett", 1)).toBe("hush");
    expect(nextAgentId("omen", 1)).toBe("jett");
    expect(nextAgentId("jett", -1)).toBe("omen");
  });
});

/** The agents the landing page's showcase rotates through, and each one's theme. */
export type LandingAgent = {
  id: string;
  name: string;
  role: string;
  /** Accent colour; `hi`/`dim` are the dither's highlight and shadow tones. */
  color: string;
  hi: string;
  dim: string;
  /** Text colour on top of `color`. */
  ink: string;
  /** Varies the background waves per agent. */
  seed: number;
  art: string;
  /**
   * Measured anchors in the render, as fractions of the image: the face centre
   * (hx, hy) and where the feet land (fy). Every agent is scaled so face-to-feet spans
   * the same height and the face sits at `y` down the column, so they all line up.
   */
  fit: { hx: number; hy: number; fy: number; y: number };
};

export const LANDING_AGENTS: LandingAgent[] = [
  {
    id: "jett", name: "Jett", role: "Duelist", color: "#ff4655", hi: "#ffc2c7", dim: "#4a1d26", ink: "#0f1923",
    seed: 0.3, art: "/agents/jett.webp", fit: { hx: 0.5, hy: 0.18, fy: 0.985, y: 0.23 },
  },
  {
    id: "hush", name: "Hush", role: "Duelist", color: "#ef86c1", hi: "#ffd9ee", dim: "#45203a", ink: "#0f1923",
    seed: 1.7, art: "/agents/hush.webp", fit: { hx: 0.575, hy: 0.215, fy: 0.945, y: 0.3 },
  },
  {
    id: "sova", name: "Sova", role: "Initiator", color: "#7cc4f2", hi: "#d9f0ff", dim: "#1a3550", ink: "#0f1923",
    seed: 2.9, art: "/agents/sova.webp", fit: { hx: 0.49, hy: 0.174, fy: 0.975, y: 0.23 },
  },
  {
    id: "viper", name: "Viper", role: "Controller", color: "#8ef05e", hi: "#dcffc9", dim: "#1f421c", ink: "#0f1923",
    seed: 4.1, art: "/agents/viper.webp", fit: { hx: 0.5, hy: 0.21, fy: 0.975, y: 0.23 },
  },
  {
    id: "omen", name: "Omen", role: "Controller", color: "#9a7cf4", hi: "#e0d6ff", dim: "#2a2150", ink: "#0f1923",
    seed: 5.3, art: "/agents/omen.webp", fit: { hx: 0.54, hy: 0.075, fy: 0.93, y: 0.23 },
  },
];

export function agentById(id: string): LandingAgent {
  return LANDING_AGENTS.find((a) => a.id === id) ?? LANDING_AGENTS[0];
}

export function nextAgentId(id: string, direction: 1 | -1): string {
  const n = LANDING_AGENTS.length;
  const i = LANDING_AGENTS.findIndex((a) => a.id === id);
  return LANDING_AGENTS[(((i < 0 ? 0 : i) + direction) % n + n) % n].id;
}

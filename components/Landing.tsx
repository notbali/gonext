"use client";

import { useCallback, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { signInWithDiscord } from "@/app/actions";
import { rgba } from "@/lib/dither";
import { agentById, LANDING_AGENTS, nextAgentId } from "@/lib/landing-agents";
import { DitherHero } from "@/components/landing/DitherHero";
import { DitherWaves } from "@/components/landing/DitherWaves";

// Shared looks, from the Claude Design canvas. Colours are fixed (the landing page is
// always dark); the accent comes from the --accent variables set on the root.
const MONO = "font-mono uppercase";
const EYEBROW = `${MONO} text-[12px] tracking-[0.2em] text-(--accent)`;
const H2 = "landing-display m-0 text-[clamp(2.25rem,5vw,3.5rem)] leading-[0.95]";
const NOTCH = "[clip-path:polygon(0_0,100%_0,100%_70%,calc(100%-12px)_100%,0_100%)]";
const SOLID_BTN = `landing-press inline-flex items-center gap-2.5 bg-(--accent) text-(--accent-ink) font-bold ${MONO} tracking-[0.12em] ${NOTCH}`;
const GHOST_BTN = `landing-press landing-ghost inline-flex items-center border border-[#3a4a57] text-[#ece8e1] font-bold ${MONO} tracking-[0.12em]`;

const FEATURES: { title: string; body: string; icon: ReactNode }[] = [
  {
    title: "Availability grid",
    body: "Everyone marks each day Available, Tentative or Unavailable, with an optional time window and a short note.",
    icon: <><rect x="3" y="5" width="22" height="19" /><path d="M3 11h22M10 11v13M17 11v13" /></>,
  },
  {
    title: "Weekly defaults",
    body: "Set your usual week once. Every day you haven't touched follows it, so the grid is never empty.",
    icon: <><path d="M5 14a9 9 0 1 1 3 6.7" /><path d="M4 22v-5h5" /><path d="M14 9v5l3 2" /></>,
  },
  {
    title: "Best times & conflicts",
    body: "See which nights the full five line up, and who is missing before a match day, not during it.",
    icon: <><circle cx="14" cy="14" r="10" /><circle cx="14" cy="14" r="4" /><path d="M14 1v5M14 22v5M1 14h5M22 14h5" /></>,
  },
  {
    title: "Premier match tracker",
    body: "Set each week's map, log up to two matches plus playoffs, and track your record overall and per map.",
    icon: <><path d="M14 3l10 6v10l-10 6-10-6V9z" /><path d="M4 9l10 6 10-6M14 15v10" /></>,
  },
  {
    title: "Coach tools",
    body: "One invite link for the whole roster, plus a Coach role for managing players, matches and week maps.",
    icon: <><circle cx="10" cy="10" r="4" /><path d="M3 23c0-4 3-7 7-7s7 3 7 7" /><path d="M18 6l2 2 4-4" /></>,
  },
  {
    title: "Calendar sync",
    body: "Subscribe once in Google, Apple or Outlook calendars and every match shows up automatically.",
    icon: <><rect x="4" y="6" width="20" height="18" /><path d="M4 12h20M9 3v6M19 3v6" /><path d="M10 18l3 2 5-5" /></>,
  },
];

const TICKER = ["Weekly availability", "Conflict detection", "Premier match tracker", "Invite-link roster", "Calendar sync"];

const STEPS = [
  { title: "Create your team", body: "Sign in with Discord, name the team and pick your division. You're the Coach." },
  { title: "Drop the invite link", body: "Share one link in your server. Teammates join with Discord and fill in their week." },
  { title: "Subscribe your calendar", body: "Every match lands in everyone's calendar, so nobody misses the window." },
];

// The sample week in the grid preview: a = available, t = tentative, u = unavailable, x = not set.
const GRID: [string, ...("a" | "t" | "u" | "x")[]][] = [
  ["You", "a", "a", "t", "a", "u", "a", "x"],
  ["Player 2", "a", "u", "a", "a", "a", "t", "a"],
  ["Player 3", "t", "a", "a", "t", "x", "a", "a"],
  ["Player 4", "x", "x", "x", "a", "a", "a", "a"],
  ["Player 5", "a", "a", "u", "u", "t", "x", "a"],
];
const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const MATCH_DAYS = new Set([3, 5]);
const CELL: Record<string, { className: string; label: string }> = {
  a: { className: "bg-[#4cff7e] text-[#0f1923]", label: "A" },
  t: { className: "bg-[#ffb020] text-[#0f1923]", label: "T" },
  u: { className: "bg-[#ff4d5e] text-[#0f1923]", label: "U" },
  x: { className: "border border-dashed border-[#4a5b68] text-[#8b99a3]", label: "—" },
};

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden="true" width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2" className="text-(--accent)">
      {children}
    </svg>
  );
}

function Logo({ size = "nav" }: { size?: "nav" | "footer" }) {
  const big = size === "nav";
  return (
    <span className={`landing-display flex items-center gap-1.5 leading-none ${big ? "text-[28px]" : "text-[26px]"}`}>
      <span className="landing-chrome">GO</span>
      <span aria-hidden="true" className="flex gap-[3px]">
        {[1, 0.6, 0.6].map((opacity, i) => (
          <span key={i} className="h-6 w-[5px] skew-x-[-22deg] bg-(--accent)" style={{ opacity }} />
        ))}
      </span>
      <span className="landing-chrome">NEXT</span>
    </span>
  );
}

function DiscordSignIn({ redirectTo, className, children, label }: { redirectTo?: string; className: string; children: ReactNode; label?: string }) {
  return (
    <form action={signInWithDiscord.bind(null, redirectTo)}>
      <button type="submit" aria-label={label} className={className}>
        {children}
      </button>
    </form>
  );
}

/** The public front page for signed-out visitors, ported from the Claude Design canvas. */
export function Landing() {
  const [agentId, setAgentId] = useState(LANDING_AGENTS[0].id);
  const [userPaused, setUserPaused] = useState(false);
  const [hovering, setHovering] = useState(false);
  const progressRef = useRef<HTMLSpanElement>(null);
  const showcaseRef = useRef<HTMLDivElement>(null);

  const agent = agentById(agentId);
  const index = LANDING_AGENTS.findIndex((a) => a.id === agent.id);
  const advance = useCallback(() => setAgentId((id) => nextAgentId(id, 1)), []);

  const theme = {
    "--accent": agent.color,
    "--accent-ink": agent.ink,
    "--accent-glow": rgba(agent.color, 0.14),
    "--accent-line": rgba(agent.color, 0.28),
  } as CSSProperties;

  return (
    <div data-testid="landing-root" className="landing min-h-dvh overflow-x-hidden bg-[#0f1923] text-[#ece8e1]" style={theme}>
      <div className="h-[3px] bg-(--accent)" />

      {/* NAV */}
      <header className="border-b border-[#1f2c37] bg-[#0f1923]/90">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-6 px-8 py-4">
          <a href="#top" aria-label="GO//NEXT home" className="no-underline">
            <Logo />
          </a>
          <nav aria-label="Primary" className={`landing-nav flex flex-1 flex-wrap justify-center gap-7 ${MONO} text-[12px] tracking-[0.12em]`}>
            <a href="#features">Features</a>
            <a href="#how">How it works</a>
            <a href="#themes">Themes</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <DiscordSignIn label="Log in with Discord" className={`landing-press landing-ghost inline-flex min-h-10 items-center border border-dashed border-[#4a5b68] px-4 ${MONO} text-[12px] tracking-[0.1em] text-[#ece8e1]`}>
              Log in
            </DiscordSignIn>
            <Link href="/new" className={`${SOLID_BTN} min-h-10 px-[18px] text-[12px] no-underline`}>
              Get started
            </Link>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section
        id="top"
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        className="relative flex flex-wrap items-stretch overflow-hidden border-b border-[#1f2c37]"
        style={{ background: "radial-gradient(900px 520px at 22% 40%, var(--accent-glow), rgba(15,25,35,0) 70%)" }}
      >
        {/* One GPU dither scene behind the whole hero; the agent stands in the showcase column. */}
        <DitherHero agentId={agent.id} paused={userPaused || hovering} onAdvance={advance} progressRef={progressRef} anchorRef={showcaseRef} />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(15,25,35,0)_420px,rgba(15,25,35,0.6)_620px)] md:bg-[linear-gradient(90deg,rgba(15,25,35,0)_38%,rgba(15,25,35,0.55)_66%)]"
        />
        <div ref={showcaseRef} role="region" aria-roledescription="carousel" aria-label="Agent theme showcase" className="relative min-h-[520px] flex-[1_1_520px] overflow-hidden md:min-h-[760px]">
          <span aria-hidden="true" className="landing-display landing-outline pointer-events-none absolute bottom-[150px] -left-3 whitespace-nowrap text-[clamp(120px,16vw,220px)] leading-[0.8]">
            {agent.name.toUpperCase()}
          </span>
          <span role="img" aria-label={`${agent.name} agent artwork, dithered`} className="absolute inset-0" />

          <div className={`absolute left-8 top-8 flex flex-col gap-1.5 ${MONO} text-[11px] tracking-[0.18em]`}>
            <span className="text-[#8b99a3]">Now showing</span>
            <span data-testid="now-showing" className="text-(--accent)">
              {agent.name.toUpperCase()} · {agent.role.toUpperCase()}
            </span>
          </div>
          <div aria-hidden="true" className="absolute right-6 top-6 h-7 w-7 border-r-2 border-t-2 border-(--accent)" />

          <div className="absolute inset-x-8 bottom-7 flex flex-col gap-3.5">
            <div className="flex items-center gap-2">
              <ShowcaseButton label="Previous agent" onClick={() => setAgentId((id) => nextAgentId(id, -1))}>
                <path d="M10 3L5 8l5 5" stroke="currentColor" strokeWidth="2" fill="none" />
              </ShowcaseButton>
              <ShowcaseButton label={userPaused ? "Play agent showcase" : "Pause agent showcase"} onClick={() => setUserPaused((p) => !p)}>
                {userPaused ? (
                  <path d="M5 3l8 5-8 5z" fill="currentColor" />
                ) : (
                  <>
                    <rect x="4" y="3" width="3" height="10" fill="currentColor" />
                    <rect x="9" y="3" width="3" height="10" fill="currentColor" />
                  </>
                )}
              </ShowcaseButton>
              <ShowcaseButton label="Next agent" onClick={advance}>
                <path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="2" fill="none" />
              </ShowcaseButton>
              <span className="flex-1" />
              <span className="font-mono text-[12px] tracking-[0.16em] text-[#8b99a3]">
                <span className="text-(--accent)">{String(index + 1).padStart(2, "0")}</span> / {String(LANDING_AGENTS.length).padStart(2, "0")}
              </span>
            </div>
            <div className="relative grid grid-cols-5">
              {LANDING_AGENTS.map((a) => {
                const current = a.id === agent.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAgentId(a.id)}
                    aria-label={`Show ${a.name}`}
                    aria-current={current ? "true" : undefined}
                    className="landing-seg flex min-h-11 flex-col justify-end gap-2 pr-1.5 text-left"
                  >
                    <span className={`font-mono text-[10px] tracking-[0.16em] ${current ? "text-(--accent)" : "text-[#8b99a3]"}`}>
                      {a.name.toUpperCase()}
                    </span>
                    <span className="block h-0.5" style={{ background: current ? rgba(a.color, 0.3) : "#3a4a57" }} />
                  </button>
                );
              })}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 h-0.5 w-[calc(20%-6px)]"
                style={{ left: `${index * 20}%` }}
              >
                <span ref={progressRef} className="block h-0.5 origin-left scale-x-0 bg-(--accent)" />
              </span>
            </div>
          </div>
        </div>

        <div className="relative flex flex-[1_1_560px] items-center px-8 py-16 md:py-[72px] md:pl-12">
          <div className="flex max-w-[600px] flex-col gap-7">
            <span className={`inline-flex items-center gap-2.5 self-start border border-[#2c3a46] bg-[#121e29] px-3 py-1.5 ${MONO} text-[11px] tracking-[0.16em] text-[#b9c3c9]`}>
              <span className="h-1.5 w-1.5 rotate-45 bg-(--accent)" />
              Built for VALORANT Premier teams
            </span>
            <h1 className="landing-display m-0 text-[clamp(3.5rem,8vw,6.5rem)] leading-[1.05]">
              JUST GO
              <br />
              <span className="text-(--accent)">NEXT</span>
            </h1>
            <p className="m-0 max-w-[520px] text-[19px] leading-relaxed text-[#b9c3c9]">
              Collect your team&apos;s availability, spot conflicts before they cost you a match, and lock in every
              Premier fixture without another 2am group chat.
            </p>
            <div className="flex flex-wrap gap-3">
              <DiscordSignIn redirectTo="/new" className={`${SOLID_BTN} min-h-[52px] px-6 text-[13px]`}>
                Start scheduling
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="2" />
                </svg>
              </DiscordSignIn>
              <a href="#how" className={`${GHOST_BTN} min-h-[52px] px-6 text-[13px] no-underline`}>
                See how it works
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-4 border-t border-[#1f2c37] pt-4">
              <span className={`${MONO} text-[11px] tracking-[0.16em] text-[#8b99a3]`}>Pick your main</span>
              <div className="flex gap-2.5">
                {LANDING_AGENTS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAgentId(a.id)}
                    aria-label={`Use ${a.name} theme`}
                    aria-pressed={a.id === agent.id}
                    className="landing-press flex h-11 w-11 items-center justify-center rounded-full border-2 bg-[#0f1923]"
                    style={{ borderColor: a.id === agent.id ? a.color : "#2c3a46" }}
                  >
                    <span className="h-[26px] w-[26px] rounded-full" style={{ background: a.color }} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* TICKER */}
      <div className="border-b border-[#1f2c37] bg-[#0c151e]">
        <div className={`mx-auto flex max-w-[1280px] flex-wrap justify-between gap-4 px-8 py-[18px] ${MONO} text-[12px] tracking-[0.16em] text-[#8b99a3]`}>
          {TICKER.map((item) => (
            <span key={item}>
              <span className="text-(--accent)">◆</span> {item}
            </span>
          ))}
        </div>
      </div>

      {/* FEATURES */}
      <section id="features" className="mx-auto max-w-[1280px] px-8 pb-24 pt-28">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-[640px]">
            <div className={`${EYEBROW} mb-3.5`}>01 // Features</div>
            <h2 className={H2}>EVERYTHING BEFORE THE QUEUE POPS.</h2>
          </div>
          <p className="m-0 max-w-[380px] text-[#8b99a3]">
            One schedule your whole roster can see, built around how Premier actually works: match windows, weekly
            maps and playoffs.
          </p>
        </div>
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-4 p-0">
          {FEATURES.map((f) => (
            <li key={f.title} className="landing-card flex flex-col gap-3.5 border border-[#26333f] bg-[#16212c] p-7">
              <Icon>{f.icon}</Icon>
              <h3 className="m-0 text-[19px] font-semibold">{f.title}</h3>
              <p className="m-0 text-[15px] text-[#8b99a3]">{f.body}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* PRODUCT PREVIEW */}
      <section aria-labelledby="grid-heading" className="border-y border-[#1f2c37] bg-[#0c151e]">
        <div className="mx-auto max-w-[1280px] px-8 py-[104px]">
          <div className="mx-auto mb-12 max-w-[720px] text-center">
            <div className={`${EYEBROW} mb-3.5`}>02 // The grid</div>
            <h2 id="grid-heading" className={`${H2} mb-4`}>THE WHOLE WEEK AT A GLANCE.</h2>
            <p className="m-0 text-[#8b99a3]">Match days are outlined in your accent, so gaps jump out before anyone has to ask.</p>
          </div>
          <div className="flex flex-wrap items-start gap-4">
            <div className="min-w-0 flex-[999_1_640px] border border-[#26333f] bg-[#16212c]">
              <div className="flex flex-wrap items-center gap-3 border-b border-[#26333f] px-5 py-3.5 font-mono text-[12px] tracking-[0.12em] text-[#8b99a3]">
                <span className="text-[#ece8e1]">WEEK OF [DATE RANGE]</span>
                <span className="flex-1" />
                <span className="border border-[#3a4a57] px-2.5 py-1">‹</span>
                <span className="border border-(--accent) px-2.5 py-1 text-(--accent)">THIS WEEK</span>
                <span className="border border-[#3a4a57] px-2.5 py-1">›</span>
              </div>
              <div className="overflow-x-auto p-5">
                <div className="grid min-w-[640px] grid-cols-[150px_repeat(7,minmax(0,1fr))] gap-1.5 text-[12px]">
                  <span />
                  {DAYS.map((d, i) => (
                    <span key={d} className={`pb-1.5 text-center font-mono tracking-[0.1em] ${MATCH_DAYS.has(i) ? "text-(--accent)" : "text-[#8b99a3]"}`}>
                      {d}
                    </span>
                  ))}
                  {GRID.map(([name, ...cells]) => (
                    <GridRow key={name} name={name} cells={cells} />
                  ))}
                </div>
              </div>
            </div>
            <div className="flex flex-[1_1_280px] flex-col gap-4">
              <div className="border border-t-[3px] border-[#26333f] border-t-(--accent) bg-[#16212c] p-5">
                <div className="mb-2.5 font-mono text-[11px] tracking-[0.16em] text-[#8b99a3]">NEXT MATCH</div>
                <div className="landing-display text-[30px] leading-none">THU · [TIME]</div>
                <div className="mt-1.5 text-[14px] text-[#8b99a3]">[Week map]</div>
                <div className="mt-4 flex items-center gap-2.5">
                  <div className="h-1.5 flex-1 bg-[#26333f]">
                    <div className="h-1.5 w-3/5 bg-(--accent)" />
                  </div>
                  <span className="font-mono text-[12px]">3/5 CONFIRMED</span>
                </div>
              </div>
              <div className="border border-[#26333f] bg-[#16212c] p-5">
                <div className="mb-3 font-mono text-[11px] tracking-[0.16em] text-[#8b99a3]">LEGEND</div>
                <ul className="m-0 grid list-none gap-2.5 p-0 text-[14px]">
                  <LegendItem swatch="bg-[#4cff7e]">Available</LegendItem>
                  <LegendItem swatch="bg-[#ffb020]">Tentative</LegendItem>
                  <LegendItem swatch="bg-[#ff4d5e]">Unavailable</LegendItem>
                  <LegendItem swatch="border border-dashed border-[#4a5b68]">Not set</LegendItem>
                  <LegendItem swatch="outline-2 outline-offset-1 outline-(--accent)">Match day</LegendItem>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="mx-auto max-w-[1280px] px-8 pb-24 pt-28">
        <div className={`${EYEBROW} mb-3.5`}>03 // How it works</div>
        <h2 className={`${H2} mb-12`}>LOCKED IN, IN THREE STEPS.</h2>
        <ol className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] border-t border-[#26333f] p-0">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex flex-col gap-3 border-[#26333f] py-8 pr-8 md:[&:not(:last-child)]:border-r md:[&:not(:first-child)]:pl-8">
              <span className="landing-display text-[64px] leading-none text-(--accent)">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="m-0 text-[20px] font-semibold">{s.title}</h3>
              <p className="m-0 text-[#8b99a3]">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* THEMES */}
      <section
        id="themes"
        className="border-t border-[#1f2c37]"
        style={{ background: "radial-gradient(700px 360px at 50% 0%, var(--accent-glow), rgba(15,25,35,0) 75%)" }}
      >
        <div className="mx-auto max-w-[1040px] px-8 py-[104px]">
          <div className="mb-10 text-center">
            <div className={`${EYEBROW} mb-3.5`}>04 // Personalize</div>
            <h2 className={`${H2} mb-3.5`}>SKIN THE APP TO YOUR MAIN.</h2>
            <p className="mx-auto max-w-[520px] text-[#8b99a3]">
              Pick an agent and every accent across the app (buttons, highlights, match cards) repaints to match. Try
              it here: this whole page follows your pick.
            </p>
          </div>
          <div className="border border-[#26333f] bg-[#16212c]">
            <div className="flex items-center border-b border-[#26333f] px-5 py-3.5 font-mono text-[11px] tracking-[0.16em] text-[#8b99a3]">
              SETTINGS / <span className="ml-1.5 text-(--accent)">APPEARANCE</span>
              <span className="flex-1" />
              <span aria-hidden="true">● ● ●</span>
            </div>
            <div className="p-7">
              <h3 id="agent-theme-heading" className="m-0 mb-1 text-[18px] font-semibold">Agent theme</h3>
              <p className="m-0 mb-5 text-[14px] text-[#8b99a3]">Choose a main. Your accent color updates everywhere.</p>
              <div role="group" aria-labelledby="agent-theme-heading" className="flex flex-wrap gap-3">
                {LANDING_AGENTS.map((a) => {
                  const selected = a.id === agent.id;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setAgentId(a.id)}
                      aria-pressed={selected}
                      className="landing-card relative flex min-h-[140px] flex-[1_1_150px] flex-col items-center justify-center gap-3 border p-4 text-[#ece8e1]"
                      style={{ borderColor: selected ? a.color : "#26333f", background: selected ? rgba(a.color, 0.08) : "#0f1923" }}
                    >
                      {selected && (
                        <span aria-hidden="true" className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full" style={{ background: a.color }}>
                          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                            <path d="M2.5 6.2l2.2 2.2 4.8-4.8" stroke="#0f1923" strokeWidth="2" />
                          </svg>
                        </span>
                      )}
                      <span className="h-10 w-10 rounded-full" style={{ background: a.color, boxShadow: `0 0 0 6px ${rgba(a.color, selected ? 0.22 : 0.08)}` }} />
                      <span className="font-mono text-[12px] font-bold tracking-[0.16em]">{a.name.toUpperCase()}</span>
                      <span className="font-mono text-[10px] tracking-[0.16em]" style={{ color: selected ? a.color : "#8b99a3" }}>
                        {selected ? "ACTIVE" : a.role.toUpperCase()}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <div className="flex flex-[1_1_300px] items-center gap-2.5 border border-[#26333f] bg-[#0f1923] px-4 py-3.5 font-mono text-[11px] tracking-[0.14em]">
                  <span className="h-2 w-2 bg-(--accent)" />
                  {agent.name.toUpperCase()} THEME
                  <span className="flex-1" />
                  <span className="bg-(--accent) px-3 py-2 font-bold text-(--accent-ink)">GET STARTED</span>
                </div>
                <div className="flex flex-[1_1_300px] items-center gap-2.5 border border-[#26333f] bg-[#0f1923] px-4 py-3.5 font-mono text-[11px] tracking-[0.14em]">
                  <span className="h-2 w-2 bg-(--accent)" />
                  MATCH CARD
                  <span className="flex-1" />
                  <span className="border border-(--accent) px-2.5 py-1.5 text-(--accent)">3/5 CONFIRMED</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section id="start" className="relative overflow-hidden border-t border-[#1f2c37] bg-[#0c151e]">
        <DitherWaves agentId={agent.id} />
        <div className="relative mx-auto flex max-w-[1280px] flex-col items-center gap-6 px-8 py-32 text-center">
          <h2 className="landing-display m-0 text-[clamp(2.75rem,7vw,5rem)] leading-[1.3]">
            ONE LINK.
            <br />
            <span className="text-(--accent)">WHOLE ROSTER.</span>
          </h2>
          <p className="m-0 max-w-[480px] text-[18px] text-[#b9c3c9]">
            Set up your team in under a minute and stop chasing availability in DMs.
          </p>
          <DiscordSignIn redirectTo="/new" className={`${SOLID_BTN} min-h-14 px-7 text-[14px]`}>
            Sign in with Discord
          </DiscordSignIn>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-[#1f2c37]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap gap-12 px-8 pb-8 pt-14">
          <div className="flex flex-[2_1_280px] flex-col gap-3.5">
            <Logo size="footer" />
            <p className="m-0 max-w-[320px] text-[14px] text-[#8b99a3]">Scheduling for VALORANT Premier teams.</p>
          </div>
          <nav aria-label="Product" className="landing-links flex flex-[1_1_140px] flex-col gap-2.5 text-[14px]">
            <span className="font-mono text-[11px] tracking-[0.16em] text-[#8b99a3]">PRODUCT</span>
            <a href="#features">Features</a>
            <a href="#how">How it works</a>
            <a href="#themes">Themes</a>
          </nav>
          <nav aria-label="Get started" className="landing-links flex flex-[1_1_140px] flex-col gap-2.5 text-[14px]">
            <span className="font-mono text-[11px] tracking-[0.16em] text-[#8b99a3]">START</span>
            <Link href="/new">Create a team</Link>
            <a href="#how">Join with an invite</a>
          </nav>
        </div>
        <div className="mx-auto flex max-w-[1280px] flex-wrap justify-between gap-3 border-t border-[#1f2c37] px-8 pb-10 pt-5 font-mono text-[11px] tracking-[0.1em] text-[#8b99a3]">
          <span>GO//NEXT © {new Date().getFullYear()} · NOT AFFILIATED WITH RIOT GAMES</span>
          <span>[RIOT GAMES FAN-CONTENT DISCLAIMER]</span>
        </div>
      </footer>
    </div>
  );
}

function ShowcaseButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="landing-press landing-ghost flex h-11 w-11 items-center justify-center border border-[#3a4a57] bg-[#0f1923]/70 text-[#ece8e1]"
    >
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16">
        {children}
      </svg>
    </button>
  );
}

function GridRow({ name, cells }: { name: string; cells: string[] }) {
  return (
    <>
      <span className="flex items-center gap-2.5 text-[14px]">
        <span className="h-[26px] w-[26px] flex-none rounded-full bg-[#2c3a46]" />
        {name}
      </span>
      {cells.map((c, i) => (
        <span
          key={i}
          className={`flex h-10 items-center justify-center font-mono text-[11px] font-bold ${CELL[c].className} ${
            MATCH_DAYS.has(i) ? "outline-2 outline-offset-2 outline-(--accent)" : ""
          }`}
        >
          {CELL[c].label}
        </span>
      ))}
    </>
  );
}

function LegendItem({ swatch, children }: { swatch: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2.5">
      <span className={`h-3.5 w-3.5 ${swatch}`} />
      {children}
    </li>
  );
}

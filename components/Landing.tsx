import Link from "next/link";
import { signInWithDiscord } from "@/app/actions";

const FEATURES = [
  {
    title: "Availability grid",
    body: "Everyone marks each day Available, Tentative or Unavailable, with an optional time window and a short note.",
  },
  {
    title: "Weekly defaults",
    body: "Set your usual week once. Every day you haven't touched follows it, so the grid is never empty.",
  },
  {
    title: "Best times",
    body: "See which nights the full five line up, and who's missing before match day instead of during it.",
  },
  {
    title: "Premier match tracker",
    body: "Each week's map, up to two matches plus playoffs, and your record overall and per map.",
  },
  {
    title: "Calendar sync",
    body: "Subscribe once in Google, Apple or Outlook calendars and every match shows up automatically.",
  },
  {
    title: "Coach tools",
    body: "One invite link for the roster, plus a Coach role for managing players and matches.",
  },
];

const STEPS = [
  { title: "Create your team", body: "Sign in with Discord and name your team. You're the Coach." },
  { title: "Share the invite link", body: "Drop it in your server. Teammates join with Discord and fill in their week." },
  { title: "Subscribe your calendar", body: "Matches land in everyone's calendar, so nobody misses the window." },
];

function DiscordButton({ label, redirectTo }: { label: string; redirectTo?: string }) {
  return (
    <form action={signInWithDiscord.bind(null, redirectTo)}>
      <button
        type="submit"
        className="tap-target rounded-md bg-brand px-5 py-3 font-mono text-[12px] font-bold uppercase tracking-wide text-white transition-[filter,transform] duration-[var(--d-micro)] hover:brightness-110 active:translate-y-px"
      >
        {label}
      </button>
    </form>
  );
}

/** The public front page for signed-out visitors. */
export function Landing() {
  return (
    <div className="bg-bg">
      <section className="mx-auto flex max-w-5xl flex-col items-start gap-6 px-6 py-20 sm:py-28">
        <span className="inline-flex items-center gap-2 rounded-sm border border-border bg-surface px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-widest text-text-muted">
          <span className="h-1.5 w-1.5 rotate-45 bg-brand" aria-hidden="true" />
          Built for VALORANT Premier teams
        </span>
        <h1 className="font-mono text-[clamp(3rem,9vw,6rem)] font-bold leading-[0.95] tracking-tight text-text-primary">
          JUST GO <span className="text-brand">NEXT.</span>
        </h1>
        <p className="max-w-xl text-body-lg text-text-muted">
          Collect your team&apos;s availability, spot conflicts before they cost you a match, and lock in
          every Premier fixture without another 2am group chat.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <DiscordButton label="Log in with Discord" />
          <Link
            href="/new"
            className="tap-target rounded-md border border-border px-5 py-3 font-mono text-[12px] font-bold uppercase tracking-wide text-text-primary transition-colors duration-[var(--d-micro)] hover:border-brand hover:text-brand"
          >
            Create your team
          </Link>
        </div>
      </section>

      <section aria-labelledby="features-heading" className="border-t border-border bg-surface/40">
        <div className="mx-auto max-w-5xl px-6 py-16">
          <p className="font-mono text-caption font-semibold uppercase tracking-widest text-brand">Features</p>
          <h2 id="features-heading" className="mt-1 text-title font-bold text-text-primary">
            Everything before the queue pops
          </h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <li
                key={f.title}
                className="rounded-lg border border-border bg-surface p-5 transition-colors duration-[var(--d-ui)] hover:border-brand/60"
              >
                <h3 className="text-body-lg font-semibold text-text-primary">{f.title}</h3>
                <p className="mt-2 text-body text-text-muted">{f.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="how-heading" className="border-t border-border">
        <div className="mx-auto max-w-5xl px-6 py-16">
          <p className="font-mono text-caption font-semibold uppercase tracking-widest text-brand">How it works</p>
          <h2 id="how-heading" className="mt-1 text-title font-bold text-text-primary">
            Locked in, in three steps
          </h2>
          <ol className="mt-8 grid gap-6 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="border-t-2 border-brand pt-4">
                <span className="font-mono text-display font-bold text-brand">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-2 text-body-lg font-semibold text-text-primary">{s.title}</h3>
                <p className="mt-1 text-body text-text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-12">
            <DiscordButton label="Log in with Discord to start" redirectTo="/new" />
          </div>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-5xl flex-wrap justify-between gap-3 px-6 py-8 font-mono text-[11px] uppercase tracking-wide text-text-dim">
          <span>GO//NEXT © {new Date().getFullYear()}</span>
          <span>Not affiliated with Riot Games</span>
        </div>
      </footer>
    </div>
  );
}

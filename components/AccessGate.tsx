import Link from "next/link";
import { signInWithDiscord } from "@/app/actions";

/** Shown on team-only pages to someone who is signed out, or signed in but not on a team. */
export function AccessGate({ isSignedIn }: { isSignedIn: boolean }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="font-mono text-caption font-semibold uppercase tracking-widest text-brand">
        {isSignedIn ? "No team yet" : "Sign in required"}
      </p>
      <p className="max-w-sm text-body text-text-muted">
        {isSignedIn
          ? "Your Discord account isn't on a team. Create one, or ask your Coach for the invite link."
          : "This page is private to the team. Log in with Discord to view it."}
      </p>
      {isSignedIn ? (
        <Link
          href="/new"
          className="tap-target font-mono text-[11px] font-semibold uppercase tracking-wide text-brand-bright hover:text-brand"
        >
          Create a team
        </Link>
      ) : (
        <form action={signInWithDiscord.bind(null, undefined)}>
          <button
            type="submit"
            className="tap-target rounded-md bg-brand px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wide text-white"
          >
            Log in with Discord
          </button>
        </form>
      )}
    </div>
  );
}

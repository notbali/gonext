import Link from "next/link";

/** Shown to someone signed in with Discord who isn't on a team yet. */
export function NoTeamYet({ userName }: { userName: string | null | undefined }) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-6 px-6 text-center">
      <div>
        <p className="font-mono text-caption font-semibold uppercase tracking-widest text-brand">No team yet</p>
        <h1 className="mt-1 text-title font-bold text-text-primary">
          {userName ? `Welcome, ${userName}` : "Welcome"}
        </h1>
        <p className="mt-2 text-body text-text-muted">
          Start a team and invite your roster, or ask your Coach for the team&apos;s invite link to
          join one that already exists.
        </p>
      </div>
      <Link
        href="/new"
        className="tap-target rounded-md bg-brand px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wide text-white transition-[filter] duration-[var(--d-micro)] hover:brightness-110"
      >
        Create a team
      </Link>
    </div>
  );
}

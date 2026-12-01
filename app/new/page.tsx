import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { signInWithDiscord } from "@/app/actions";
import { createTeamAction } from "@/app/new/actions";
import { CreateTeamForm } from "@/components/CreateTeamForm";

export const metadata = { title: "Create a team — GO//NEXT" };

export default async function NewTeamPage() {
  const session = await auth();
  // One team per Discord account: someone already on a team goes to it.
  if (session?.teammateId) redirect("/");

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center gap-8 px-6 py-16">
      <div>
        <p className="font-mono text-caption font-semibold uppercase tracking-widest text-brand">New team</p>
        <h1 className="mt-1 text-display font-bold text-text-primary">Create your team</h1>
        <p className="mt-2 text-body text-text-muted">
          You&apos;ll be its Coach. Once it&apos;s set up, share the invite link from the Roster page so
          your teammates can join with Discord.
        </p>
      </div>

      {session?.user ? (
        <div className="rounded-lg border border-border bg-surface p-6">
          <CreateTeamForm action={createTeamAction} />
        </div>
      ) : (
        <form action={signInWithDiscord.bind(null, "/new")}>
          <button
            type="submit"
            className="tap-target rounded-md bg-brand px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wide text-white"
          >
            Log in with Discord to continue
          </button>
        </form>
      )}
    </div>
  );
}

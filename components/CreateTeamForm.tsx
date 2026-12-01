"use client";

import { useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { useToast } from "@/components/ToastProvider";

const inputClass =
  "mt-1 w-full rounded-md border border-border bg-surface-raised px-3 py-2.5 text-body text-text-primary placeholder:text-text-dim focus:border-brand focus:outline-none disabled:opacity-60";

export function CreateTeamForm({ action }: { action: (formData: FormData) => Promise<void> }) {
  const [isPending, startTransition] = useTransition();
  const { addToast } = useToast();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      try {
        await action(formData);
      } catch (err) {
        unstable_rethrow(err); // the success path redirects; let Next handle it
        addToast({
          message: err instanceof Error ? err.message : "Something went wrong.",
          variant: "error",
        });
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div>
        <label htmlFor="team-name" className="block font-mono text-caption font-semibold uppercase tracking-wide text-text-muted">
          Team name
        </label>
        <input
          id="team-name"
          name="name"
          required
          minLength={2}
          maxLength={40}
          autoComplete="off"
          disabled={isPending}
          placeholder="e.g. Night Shift"
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="team-division" className="block font-mono text-caption font-semibold uppercase tracking-wide text-text-muted">
          Premier division <span className="normal-case tracking-normal text-text-dim">(optional)</span>
        </label>
        <input
          id="team-division"
          name="division"
          maxLength={30}
          autoComplete="off"
          disabled={isPending}
          placeholder="e.g. Advanced"
          className={inputClass}
        />
      </div>
      <button
        type="submit"
        disabled={isPending}
        className="tap-target self-start rounded-md bg-brand px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wide text-white transition-[filter,transform] duration-[var(--d-micro)] hover:brightness-110 active:translate-y-px disabled:opacity-60"
      >
        {isPending ? "Creating…" : "Create team"}
      </button>
    </form>
  );
}

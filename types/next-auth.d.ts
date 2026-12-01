import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    teammateId: string | null;
    /** The viewer's team. Pages load data for this team only; actions re-check it in lib/team-access. */
    teamId: string | null;
    isCoach: boolean;
    isAdmin: boolean;
    user: DefaultSession["user"] & { id: string };
  }
}

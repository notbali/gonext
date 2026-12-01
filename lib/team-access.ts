import { auth } from "@/auth";
import { db } from "@/lib/db";

export type Membership = {
  teammateId: string;
  teamId: string;
  isCoach: boolean;
  active: boolean;
};

/**
 * The signed-in user's Teammate row, read fresh from the database. Server actions
 * use this (never a team id sent from the browser, or `findFirst()`) to decide
 * which team they act on, so one team's coach can't reach another team's data.
 */
export async function getMembership(): Promise<Membership | null> {
  const session = await auth();
  const teammateId = session?.teammateId;
  if (!teammateId) return null;

  const teammate = await db.teammate.findUnique({
    where: { id: teammateId },
    select: { id: true, teamId: true, isCoach: true, active: true },
  });
  if (!teammate) return null;

  return { teammateId: teammate.id, teamId: teammate.teamId, isCoach: teammate.isCoach, active: teammate.active };
}

/** An active Coach's membership, or throws `message`. Coach status comes from the database, not the session. */
export async function requireCoach(message: string): Promise<Membership> {
  const membership = await getMembership();
  if (!membership?.active || !membership.isCoach) throw new Error(message);
  return membership;
}

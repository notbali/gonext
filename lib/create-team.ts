import { db as defaultDb } from "@/lib/db";
import { Prisma, type PrismaClient } from "@/lib/generated/prisma/client";

export const TEAM_NAME_MIN = 2;
export const TEAM_NAME_MAX = 40;
export const DIVISION_MAX = 30;

export type CreateTeamResult =
  | { status: "invalid-name" }
  | { status: "invalid-division" }
  | { status: "already-on-team"; teamName: string }
  | { status: "created"; teamId: string };

/**
 * Starts a new team with `userId` as its Coach. A Discord account belongs to one
 * team, so someone already on a team is refused rather than moved; the unique
 * `Teammate.userId` constraint backs that up if two requests race.
 */
export async function createTeam(
  userId: string,
  input: { name: string; division: string },
  db: PrismaClient = defaultDb,
): Promise<CreateTeamResult> {
  const name = input.name.trim();
  const division = input.division.trim();
  if (name.length < TEAM_NAME_MIN || name.length > TEAM_NAME_MAX) return { status: "invalid-name" };
  if (division.length > DIVISION_MAX) return { status: "invalid-division" };

  const existing = await db.teammate.findUnique({
    where: { userId },
    select: { team: { select: { name: true } } },
  });
  if (existing) return { status: "already-on-team", teamName: existing.team.name };

  try {
    const team = await db.$transaction(async (tx) => {
      const created = await tx.team.create({ data: { name, division } });
      await tx.teammate.create({ data: { teamId: created.id, userId, isCoach: true, order: 0 } });
      return created;
    });
    return { status: "created", teamId: team.id };
  } catch (err) {
    // Lost a race with a concurrent create (or join) by the same user: the transaction
    // rolled back, so report the team they did end up on.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      const winner = await db.teammate.findUnique({
        where: { userId },
        select: { team: { select: { name: true } } },
      });
      if (winner) return { status: "already-on-team", teamName: winner.team.name };
    }
    throw err;
  }
}

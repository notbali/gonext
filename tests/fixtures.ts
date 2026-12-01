import type { Session } from "next-auth";
import { testDb } from "./test-db";

/** A team with no members. Names default distinct so two-team tests read clearly. */
export function makeTeam(name = "GO//NEXT") {
  return testDb.team.create({ data: { name, division: "DIV 2" } });
}

export async function makeTeammate(
  teamId: string,
  name: string,
  opts: Partial<{ isCoach: boolean; active: boolean; order: number }> = {},
) {
  const user = await testDb.user.create({ data: { name } });
  return testDb.teammate.create({
    data: {
      teamId,
      userId: user.id,
      order: opts.order ?? 0,
      isCoach: opts.isCoach ?? false,
      active: opts.active ?? true,
    },
  });
}

/** The session Auth.js would build for this teammate (see auth.ts's session callback). */
export function sessionFor(teammate: { id: string; userId: string; teamId: string; isCoach: boolean }): Session {
  return {
    user: { id: teammate.userId, name: null, email: null, image: null },
    expires: "2099-01-01T00:00:00.000Z",
    teammateId: teammate.id,
    teamId: teammate.teamId,
    isCoach: teammate.isCoach,
    isAdmin: false,
  };
}

/** A signed-in Discord user who isn't on any team. */
export async function makeLoneUser(name = "Drifter") {
  const user = await testDb.user.create({ data: { name } });
  const session: Session = {
    user: { id: user.id, name, email: null, image: null },
    expires: "2099-01-01T00:00:00.000Z",
    teammateId: null,
    teamId: null,
    isCoach: false,
    isAdmin: false,
  };
  return { user, session };
}

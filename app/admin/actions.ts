"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { addUserToTeam, setTeammateActive, setTeammateCoach, type UpdateTeammateResult } from "@/lib/admin";

async function requireAdmin() {
  const session = await auth();
  if (!session?.isAdmin) throw new Error("Only an admin can do this.");
}

function revalidateAll() {
  revalidatePath("/admin");
  revalidatePath("/roster");
  revalidatePath("/");
}

function assertFound(result: UpdateTeammateResult) {
  if (result.status === "not-found") throw new Error("That teammate no longer exists.");
}

/** Team first so the console can bind it to the team being viewed. */
export async function adminAddUserToTeam(teamId: string, userId: string) {
  await requireAdmin();

  const result = await addUserToTeam(userId, teamId, db);
  if (result.status === "team-not-found") throw new Error("That team no longer exists.");
  if (result.status === "user-not-found") throw new Error("That user no longer exists.");
  if (result.status === "already-on-team") throw new Error("That user is already on a team.");
  revalidateAll();
}

export async function adminDeactivateTeammate(teammateId: string) {
  await requireAdmin();
  assertFound(await setTeammateActive(teammateId, false, db));
  revalidateAll();
}

export async function adminReactivateTeammate(teammateId: string) {
  await requireAdmin();
  assertFound(await setTeammateActive(teammateId, true, db));
  revalidateAll();
}

export async function adminPromoteTeammate(teammateId: string) {
  await requireAdmin();
  assertFound(await setTeammateCoach(teammateId, true, db));
  revalidateAll();
}

export async function adminDemoteTeammate(teammateId: string) {
  await requireAdmin();
  assertFound(await setTeammateCoach(teammateId, false, db));
  revalidateAll();
}

export async function adminRegenerateInvite(teamId: string) {
  await requireAdmin();
  await db.team.update({ where: { id: teamId }, data: { inviteToken: randomUUID() } });
  revalidateAll();
}

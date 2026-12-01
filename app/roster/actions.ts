"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { claimVacantCoachRole, promoteToCoach } from "@/lib/coach";
import { requireCoach as requireCoachOf } from "@/lib/team-access";

/** The calling Coach's team id; every roster action below is confined to it. */
async function requireCoach() {
  const { teamId } = await requireCoachOf("Only a coach can manage the roster.");
  return teamId;
}

/** Loads a teammate on `teamId`, treating someone on another team the same as a missing one. */
async function ownTeammate(teammateId: string, teamId: string) {
  const teammate = await db.teammate.findUnique({ where: { id: teammateId } });
  if (!teammate || teammate.teamId !== teamId) throw new Error("That teammate isn't on your team.");
  return teammate;
}

export async function deactivateTeammate(teammateId: string) {
  const teamId = await requireCoach();
  const teammate = await ownTeammate(teammateId, teamId);
  if (teammate.isCoach) throw new Error("Coaches cannot be removed. Promote another teammate first.");

  await db.teammate.update({ where: { id: teammateId }, data: { active: false } });
  revalidatePath("/roster");
  revalidatePath("/");
}

export async function reactivateTeammate(teammateId: string) {
  const teamId = await requireCoach();
  await ownTeammate(teammateId, teamId);
  await db.teammate.update({ where: { id: teammateId }, data: { active: true } });
  revalidatePath("/roster");
  revalidatePath("/");
}

export async function regenerateInvite(teamId: string) {
  const ownTeamId = await requireCoach();
  if (teamId !== ownTeamId) throw new Error("That isn't your team.");
  await db.team.update({ where: { id: teamId }, data: { inviteToken: randomUUID() } });
  revalidatePath("/roster");
}

export async function promoteTeammate(teammateId: string) {
  const teamId = await requireCoach();
  await ownTeammate(teammateId, teamId);
  await promoteToCoach(teammateId, db);
  revalidatePath("/roster");
}

/** Recovery path for a team with zero active coaches: any active teammate can claim the role. */
export async function claimCoachRole() {
  const session = await auth();
  if (!session?.teammateId) throw new Error("You must be a teammate to do this.");

  const result = await claimVacantCoachRole(session.teammateId, db);
  if (result.status === "coach-exists") throw new Error("This team already has an active coach.");

  revalidatePath("/roster");
}

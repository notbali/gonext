"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { easternPartsToUtc, getWeekStart } from "@/lib/dates";
import { stageWeekFor } from "@/lib/premier-stages";
import { requireCoach as requireCoachOf } from "@/lib/team-access";
import type { MatchResult, ValorantMap } from "@/lib/generated/prisma/client";

const MAX_MATCHES_PER_WEEK = 2;

/** The calling Coach's team id; every match action below is confined to it. */
async function requireCoach() {
  const { teamId } = await requireCoachOf("Only a coach can manage matches.");
  return teamId;
}

/** Loads a match on `teamId`, treating another team's match the same as a missing one. */
async function ownMatch(matchId: string, teamId: string) {
  const match = await db.match.findUnique({ where: { id: matchId } });
  if (!match || match.teamId !== teamId) throw new Error("That match isn't on your team.");
  return match;
}

function parseMatchFields(formData: FormData) {
  const dateStr = String(formData.get("date") ?? "");
  const timeStr = String(formData.get("time") ?? "");
  const isPlayoffs = Boolean(formData.get("isPlayoffs"));
  if (!dateStr || !timeStr) {
    throw new Error("Date and time are required.");
  }
  // The date/time inputs are seeded (MatchEditor) and always intended (coaches
  // schedule matches in the team's own local time) as Eastern time — see lib/dates.ts.
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hours, minutes] = timeStr.split(":").map(Number);
  return { isPlayoffs, date: easternPartsToUtc({ year, month: month - 1, day, hours, minutes }) };
}

/** Riot allows at most 2 matches on a week's assigned Map; Playoffs runs outside that cap. */
async function assertWithinWeeklyCap(teamId: string, date: Date, isPlayoffs: boolean, excludeMatchId?: string) {
  if (isPlayoffs) return;

  const weekStart = getWeekStart(date);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);

  const count = await db.match.count({
    where: {
      teamId,
      isPlayoffs: false,
      date: { gte: weekStart, lt: weekEnd },
      ...(excludeMatchId ? { id: { not: excludeMatchId } } : {}),
    },
  });

  if (count >= MAX_MATCHES_PER_WEEK) {
    throw new Error("Only 2 matches can be scheduled per week.");
  }
}

export async function createMatch(formData: FormData) {
  const teamId = await requireCoach();
  const fields = parseMatchFields(formData);

  await assertWithinWeeklyCap(teamId, fields.date, fields.isPlayoffs);

  await db.match.create({ data: { ...fields, teamId } });

  revalidatePath("/matches");
  revalidatePath("/");
}

export async function updateMatch(matchId: string, formData: FormData) {
  const teamId = await requireCoach();
  const fields = parseMatchFields(formData);

  await ownMatch(matchId, teamId);
  await assertWithinWeeklyCap(teamId, fields.date, fields.isPlayoffs, matchId);

  await db.match.update({ where: { id: matchId }, data: fields });

  revalidatePath("/matches");
  revalidatePath("/");
}

export async function deleteMatch(matchId: string) {
  const teamId = await requireCoach();
  await ownMatch(matchId, teamId);
  await db.match.delete({ where: { id: matchId } });
  revalidatePath("/matches");
  revalidatePath("/");
}

/** Sets (or replaces) the Map Riot assigned to the week starting `weekStartISO`, for a week
 * no Premier Stage covers — a Stage's weeks come from lib/premier-stages.ts. */
export async function setWeekMap(weekStartISO: string, map: ValorantMap) {
  const teamId = await requireCoach();
  const weekStart = new Date(weekStartISO);

  const stageWeek = stageWeekFor(weekStart);
  if (stageWeek) {
    throw new Error(`Week ${stageWeek.number} of ${stageWeek.stage} is already ${stageWeek.map}.`);
  }

  await db.weekMap.upsert({
    where: { teamId_weekStart: { teamId, weekStart } },
    create: { teamId, weekStart, map },
    update: { map },
  });

  revalidatePath("/matches");
  revalidatePath("/");
}

/** Records how a played match went; `null` clears it. */
export async function setMatchResult(matchId: string, result: MatchResult | null) {
  const teamId = await requireCoach();
  if (result !== null && result !== "WIN" && result !== "LOSS") {
    throw new Error("A match result must be a win or a loss.");
  }

  const match = await ownMatch(matchId, teamId);
  if (result && match.date > new Date()) {
    throw new Error("That match hasn't been played yet.");
  }

  await db.match.update({ where: { id: matchId }, data: { result } });
  revalidatePath("/matches");
}

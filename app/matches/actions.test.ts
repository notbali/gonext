import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetTestDb, testDb } from "../../tests/test-db";
import { makeLoneUser, makeTeam, makeTeammate, sessionFor } from "../../tests/fixtures";

vi.mock("@/lib/db", () => ({ db: testDb }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const auth = vi.fn();
vi.mock("@/auth", () => ({ auth: () => auth() }));

const { createMatch, updateMatch, deleteMatch, setWeekMap, setMatchResult } = await import("./actions");

beforeEach(async () => {
  await resetTestDb();
  auth.mockReset();
});

/** Signs in as a Coach of a fresh team and returns that team. */
async function asCoach(teamName = "GO//NEXT") {
  const team = await makeTeam(teamName);
  const coach = await makeTeammate(team.id, `${teamName} coach`, { isCoach: true });
  auth.mockResolvedValue(sessionFor(coach));
  return team;
}

/** Signs in as a non-Coach teammate of a fresh team and returns that team. */
async function asPlayer() {
  const team = await makeTeam();
  const player = await makeTeammate(team.id, "Player");
  auth.mockResolvedValue(sessionFor(player));
  return team;
}

/** A second team the signed-in coach has nothing to do with. */
async function otherTeamMatch(date = new Date("2026-09-14T19:00:00")) {
  const rival = await makeTeam("Rivals");
  return testDb.match.create({ data: { teamId: rival.id, date } });
}

function matchFormData(
  fields: Partial<{ date: string; time: string; isPlayoffs: boolean }> = {},
) {
  const data = new FormData();
  data.set("date", fields.date ?? "2026-09-14"); // Mon Sep 14 2026
  data.set("time", fields.time ?? "19:00");
  if (fields.isPlayoffs) data.set("isPlayoffs", "on");
  return data;
}

describe("createMatch", () => {
  it("throws when the caller is not a coach", async () => {
    await asPlayer();

    await expect(createMatch(matchFormData())).rejects.toThrow("Only a coach can manage matches.");
    expect(await testDb.match.findMany()).toHaveLength(0);
  });

  it("throws when there is no session", async () => {
    auth.mockResolvedValue(null);
    await makeTeam();

    await expect(createMatch(matchFormData())).rejects.toThrow("Only a coach can manage matches.");
  });

  it("throws when the signed-in user isn't on any team", async () => {
    const { session } = await makeLoneUser();
    auth.mockResolvedValue({ ...session, isCoach: true }); // a stale/forged flag isn't enough
    await makeTeam();

    await expect(createMatch(matchFormData())).rejects.toThrow("Only a coach can manage matches.");
    expect(await testDb.match.findMany()).toHaveLength(0);
  });

  it("throws when a coach has been deactivated", async () => {
    const team = await makeTeam();
    const coach = await makeTeammate(team.id, "Benched", { isCoach: true, active: false });
    auth.mockResolvedValue(sessionFor(coach));

    await expect(createMatch(matchFormData())).rejects.toThrow("Only a coach can manage matches.");
  });

  it("throws when required fields are missing", async () => {
    await asCoach();

    await expect(createMatch(matchFormData({ date: "" }))).rejects.toThrow(
      "Date and time are required.",
    );
  });

  it("creates the match on the coach's own team, not whichever team exists first", async () => {
    await makeTeam("Rivals"); // created first, so findFirst() would pick it
    const team = await asCoach("Mine");

    await createMatch(matchFormData({ date: "2026-09-14", time: "19:00" }));

    const matches = await testDb.match.findMany();
    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({
      teamId: team.id,
      isPlayoffs: false,
      // 7:00 PM entered is Eastern time (EDT, UTC-4 in September).
      date: new Date("2026-09-14T23:00:00Z"),
    });
  });

  it("creates a Playoffs match when the checkbox is set", async () => {
    await asCoach();

    await createMatch(matchFormData({ isPlayoffs: true }));

    const matches = await testDb.match.findMany();
    expect(matches[0].isPlayoffs).toBe(true);
  });

  it("allows up to 2 non-playoffs matches in the same week", async () => {
    await asCoach();

    await createMatch(matchFormData({ date: "2026-09-14" }));
    await createMatch(matchFormData({ date: "2026-09-15" }));

    expect(await testDb.match.findMany()).toHaveLength(2);
  });

  it("rejects a 3rd non-playoffs match in the same week", async () => {
    await asCoach();
    await createMatch(matchFormData({ date: "2026-09-14" }));
    await createMatch(matchFormData({ date: "2026-09-15" }));

    await expect(createMatch(matchFormData({ date: "2026-09-16" }))).rejects.toThrow(
      "Only 2 matches can be scheduled per week.",
    );
    expect(await testDb.match.findMany()).toHaveLength(2);
  });

  it("counts the weekly cap per team, not across every team", async () => {
    const rival = await makeTeam("Rivals");
    await testDb.match.createMany({
      data: [
        { teamId: rival.id, date: new Date("2026-09-14T23:00:00Z") },
        { teamId: rival.id, date: new Date("2026-09-15T23:00:00Z") },
      ],
    });
    const team = await asCoach("Mine");

    await createMatch(matchFormData({ date: "2026-09-16" }));

    expect(await testDb.match.count({ where: { teamId: team.id } })).toBe(1);
  });

  it("does not reject a 3rd match in the same week if it's flagged Playoffs", async () => {
    await asCoach();
    await createMatch(matchFormData({ date: "2026-09-14" }));
    await createMatch(matchFormData({ date: "2026-09-15" }));

    await createMatch(matchFormData({ date: "2026-09-16", isPlayoffs: true }));

    expect(await testDb.match.findMany()).toHaveLength(3);
  });

  it("allows a non-playoffs match in the same week as an existing Playoffs match", async () => {
    await asCoach();
    await createMatch(matchFormData({ date: "2026-09-14", isPlayoffs: true }));
    await createMatch(matchFormData({ date: "2026-09-15" }));

    await createMatch(matchFormData({ date: "2026-09-16" }));

    expect(await testDb.match.findMany()).toHaveLength(3);
  });

  it("allows the 2-match cap to reset in a different week", async () => {
    await asCoach();
    await createMatch(matchFormData({ date: "2026-09-14" }));
    await createMatch(matchFormData({ date: "2026-09-15" }));

    await createMatch(matchFormData({ date: "2026-09-21" })); // next week's Monday

    expect(await testDb.match.findMany()).toHaveLength(3);
  });
});

describe("updateMatch", () => {
  it("throws when the caller is not a coach", async () => {
    const team = await asPlayer();
    const match = await testDb.match.create({
      data: { teamId: team.id, date: new Date("2026-09-14T19:00:00") },
    });

    await expect(updateMatch(match.id, matchFormData({ date: "2026-09-15" }))).rejects.toThrow(
      "Only a coach can manage matches.",
    );
    const unchanged = await testDb.match.findUnique({ where: { id: match.id } });
    expect(unchanged?.date).toEqual(new Date("2026-09-14T19:00:00"));
  });

  it("refuses to edit another team's match", async () => {
    await asCoach("Mine");
    const theirs = await otherTeamMatch();

    await expect(updateMatch(theirs.id, matchFormData({ date: "2026-09-15" }))).rejects.toThrow(
      "That match isn't on your team.",
    );
    const unchanged = await testDb.match.findUnique({ where: { id: theirs.id } });
    expect(unchanged?.date).toEqual(new Date("2026-09-14T19:00:00"));
  });

  it("updates the match when the caller is a coach", async () => {
    const team = await asCoach();
    const match = await testDb.match.create({
      data: { teamId: team.id, date: new Date("2026-09-14T19:00:00") },
    });

    await updateMatch(match.id, matchFormData({ date: "2026-09-15", time: "20:30", isPlayoffs: true }));

    const updated = await testDb.match.findUnique({ where: { id: match.id } });
    // 8:30 PM entered is Eastern time (EDT, UTC-4 in September).
    expect(updated).toMatchObject({ isPlayoffs: true, date: new Date("2026-09-16T00:30:00Z") });
  });

  it("does not count the match against its own week's cap when re-saved unchanged", async () => {
    const team = await asCoach();
    const match = await testDb.match.create({
      data: { teamId: team.id, date: new Date("2026-09-14T19:00:00") },
    });
    await createMatch(matchFormData({ date: "2026-09-15" }));

    await expect(
      updateMatch(match.id, matchFormData({ date: "2026-09-14", time: "20:00" })),
    ).resolves.toBeUndefined();
  });

  it("rejects moving a match into a week that already has 2 non-playoffs matches", async () => {
    const team = await asCoach();
    await createMatch(matchFormData({ date: "2026-09-14" }));
    await createMatch(matchFormData({ date: "2026-09-15" }));
    const other = await testDb.match.create({
      data: { teamId: team.id, date: new Date("2026-09-21T19:00:00") },
    });

    await expect(updateMatch(other.id, matchFormData({ date: "2026-09-16" }))).rejects.toThrow(
      "Only 2 matches can be scheduled per week.",
    );
  });
});

describe("deleteMatch", () => {
  it("throws when the caller is not a coach", async () => {
    const team = await asPlayer();
    const match = await testDb.match.create({
      data: { teamId: team.id, date: new Date("2026-09-14T19:00:00") },
    });

    await expect(deleteMatch(match.id)).rejects.toThrow("Only a coach can manage matches.");
    expect(await testDb.match.findUnique({ where: { id: match.id } })).not.toBeNull();
  });

  it("refuses to delete another team's match", async () => {
    await asCoach("Mine");
    const theirs = await otherTeamMatch();

    await expect(deleteMatch(theirs.id)).rejects.toThrow("That match isn't on your team.");
    expect(await testDb.match.findUnique({ where: { id: theirs.id } })).not.toBeNull();
  });

  it("deletes the match when the caller is a coach", async () => {
    const team = await asCoach();
    const match = await testDb.match.create({
      data: { teamId: team.id, date: new Date("2026-09-14T19:00:00") },
    });

    await deleteMatch(match.id);

    expect(await testDb.match.findUnique({ where: { id: match.id } })).toBeNull();
  });
});

describe("setWeekMap", () => {
  it("throws when the caller is not a coach", async () => {
    await asPlayer();

    await expect(setWeekMap("2026-09-14", "ASCENT")).rejects.toThrow(
      "Only a coach can manage matches.",
    );
    expect(await testDb.weekMap.findMany()).toHaveLength(0);
  });

  it("creates a WeekMap on the coach's own team", async () => {
    await makeTeam("Rivals"); // created first, so findFirst() would pick it
    const team = await asCoach("Mine");

    await setWeekMap("2026-09-14", "ASCENT");

    const weekMaps = await testDb.weekMap.findMany();
    expect(weekMaps).toHaveLength(1);
    expect(weekMaps[0]).toMatchObject({
      teamId: team.id,
      weekStart: new Date("2026-09-14"),
      map: "ASCENT",
    });
  });

  it("overwrites the existing map when the week already has one set", async () => {
    await asCoach();
    await setWeekMap("2026-09-14", "ASCENT");

    await setWeekMap("2026-09-14", "BIND");

    const weekMaps = await testDb.weekMap.findMany();
    expect(weekMaps).toHaveLength(1);
    expect(weekMaps[0].map).toBe("BIND");
  });

  it("refuses a week Riot's stage schedule already assigns", async () => {
    await asCoach();

    await expect(setWeekMap("2026-11-02", "ASCENT")).rejects.toThrow(
      "Week 3 of V26A6 is already SUNSET.",
    );
    expect(await testDb.weekMap.findMany()).toHaveLength(0);
  });
});

describe("setMatchResult", () => {
  const PLAYED = new Date("2020-01-01T00:00:00Z");

  it("throws when the caller is not a coach", async () => {
    const team = await asPlayer();
    const match = await testDb.match.create({ data: { teamId: team.id, date: PLAYED } });

    await expect(setMatchResult(match.id, "WIN")).rejects.toThrow("Only a coach can manage matches.");
    expect((await testDb.match.findUniqueOrThrow({ where: { id: match.id } })).result).toBeNull();
  });

  it("refuses to record a result on another team's match", async () => {
    await asCoach("Mine");
    const theirs = await otherTeamMatch(PLAYED);

    await expect(setMatchResult(theirs.id, "LOSS")).rejects.toThrow("That match isn't on your team.");
    expect((await testDb.match.findUniqueOrThrow({ where: { id: theirs.id } })).result).toBeNull();
  });

  it("records a win or a loss on a played match", async () => {
    const team = await asCoach();
    const match = await testDb.match.create({ data: { teamId: team.id, date: PLAYED } });

    await setMatchResult(match.id, "LOSS");
    expect((await testDb.match.findUniqueOrThrow({ where: { id: match.id } })).result).toBe("LOSS");

    await setMatchResult(match.id, "WIN");
    expect((await testDb.match.findUniqueOrThrow({ where: { id: match.id } })).result).toBe("WIN");
  });

  it("clears a result", async () => {
    const team = await asCoach();
    const match = await testDb.match.create({ data: { teamId: team.id, date: PLAYED } });
    await setMatchResult(match.id, "WIN");

    await setMatchResult(match.id, null);
    expect((await testDb.match.findUniqueOrThrow({ where: { id: match.id } })).result).toBeNull();
  });

  it("refuses a result for a match that hasn't started", async () => {
    const team = await asCoach();
    const future = await testDb.match.create({ data: { teamId: team.id, date: new Date("2099-01-01T00:00:00Z") } });

    await expect(setMatchResult(future.id, "WIN")).rejects.toThrow(/hasn't been played/i);
  });

  it("rejects anything other than WIN, LOSS or null", async () => {
    const team = await asCoach();
    const match = await testDb.match.create({ data: { teamId: team.id, date: PLAYED } });
    await expect(setMatchResult(match.id, "DRAW" as never)).rejects.toThrow(/result/i);
  });
});

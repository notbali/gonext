import { beforeEach, describe, expect, it } from "vitest";
import { resetTestDb, testDb } from "../tests/test-db";
import { makeTeam, makeTeammate } from "../tests/fixtures";
import { createTeam } from "./create-team";

beforeEach(async () => {
  await resetTestDb();
});

function makeUser(name = "Founder") {
  return testDb.user.create({ data: { name } });
}

describe("createTeam", () => {
  it("creates the team and makes its creator an active Coach at the top of the roster", async () => {
    const founder = await makeUser();

    const result = await createTeam(founder.id, { name: "Night Shift", division: "Elite" }, testDb);

    expect(result.status).toBe("created");
    const team = await testDb.team.findUniqueOrThrow({ where: { id: (result as { teamId: string }).teamId } });
    expect(team).toMatchObject({ name: "Night Shift", division: "Elite" });
    const teammate = await testDb.teammate.findUnique({ where: { userId: founder.id } });
    expect(teammate).toMatchObject({ teamId: team.id, isCoach: true, active: true, order: 0 });
  });

  it("gives every new team its own invite and calendar tokens", async () => {
    const a = await createTeam((await makeUser("A")).id, { name: "Alpha", division: "" }, testDb);
    const b = await createTeam((await makeUser("B")).id, { name: "Bravo", division: "" }, testDb);

    const [ta, tb] = await Promise.all([
      testDb.team.findUniqueOrThrow({ where: { id: (a as { teamId: string }).teamId } }),
      testDb.team.findUniqueOrThrow({ where: { id: (b as { teamId: string }).teamId } }),
    ]);
    expect(ta.inviteToken).not.toBe(tb.inviteToken);
    expect(ta.calendarToken).not.toBe(tb.calendarToken);
  });

  it("trims the name and division", async () => {
    const founder = await makeUser();

    const result = await createTeam(founder.id, { name: "  Night Shift  ", division: "  Elite " }, testDb);

    const team = await testDb.team.findUniqueOrThrow({ where: { id: (result as { teamId: string }).teamId } });
    expect(team).toMatchObject({ name: "Night Shift", division: "Elite" });
  });

  it.each([
    ["blank", "   "],
    ["one character", "x"],
    ["over 40 characters", "x".repeat(41)],
  ])("rejects a name that is %s and creates nothing", async (_label, name) => {
    const founder = await makeUser();

    expect(await createTeam(founder.id, { name, division: "" }, testDb)).toEqual({ status: "invalid-name" });
    expect(await testDb.team.count()).toBe(0);
    expect(await testDb.teammate.count()).toBe(0);
  });

  it("rejects a division over 30 characters", async () => {
    const founder = await makeUser();

    expect(await createTeam(founder.id, { name: "Night Shift", division: "x".repeat(31) }, testDb)).toEqual({
      status: "invalid-division",
    });
    expect(await testDb.team.count()).toBe(0);
  });

  it("refuses someone who is already on a team, and says which", async () => {
    const existing = await makeTeam("GO//NEXT");
    const player = await makeTeammate(existing.id, "Player");

    const result = await createTeam(player.userId, { name: "Splinter", division: "" }, testDb);

    expect(result).toEqual({ status: "already-on-team", teamName: "GO//NEXT" });
    expect(await testDb.team.count()).toBe(1);
  });

  it("creates only one team when the same person submits twice at once", async () => {
    const founder = await makeUser();

    const results = await Promise.all([
      createTeam(founder.id, { name: "Night Shift", division: "" }, testDb),
      createTeam(founder.id, { name: "Night Shift", division: "" }, testDb),
    ]);

    expect(results.filter((r) => r.status === "created")).toHaveLength(1);
    expect(await testDb.team.count()).toBe(1);
    expect(await testDb.teammate.count()).toBe(1);
  });
});

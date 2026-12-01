import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetTestDb, testDb } from "../../tests/test-db";
import { makeTeam, makeTeammate, sessionFor } from "../../tests/fixtures";

vi.mock("@/lib/db", () => ({ db: testDb }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const auth = vi.fn();
vi.mock("@/auth", () => ({ auth: () => auth() }));

const {
  deactivateTeammate,
  reactivateTeammate,
  regenerateInvite,
  promoteTeammate,
  claimCoachRole,
} = await import("./actions");

beforeEach(async () => {
  await resetTestDb();
  auth.mockReset();
});

/** Signs in as a Coach of `teamId`. */
async function signInCoach(teamId: string, name = "Coach") {
  const coach = await makeTeammate(teamId, name, { isCoach: true });
  auth.mockResolvedValue(sessionFor(coach));
  return coach;
}

/** Signs in as a non-Coach teammate of `teamId`. */
async function signInPlayer(teamId: string, name = "Player") {
  const player = await makeTeammate(teamId, name);
  auth.mockResolvedValue(sessionFor(player));
  return player;
}

describe("deactivateTeammate", () => {
  it("throws when the caller is not a coach", async () => {
    const team = await makeTeam();
    await signInPlayer(team.id);
    const bob = await makeTeammate(team.id, "Bob");

    await expect(deactivateTeammate(bob.id)).rejects.toThrow("Only a coach can manage the roster.");
    expect((await testDb.teammate.findUnique({ where: { id: bob.id } }))?.active).toBe(true);
  });

  it("throws when there is no session", async () => {
    auth.mockResolvedValue(null);
    const team = await makeTeam();
    const bob = await makeTeammate(team.id, "Bob");

    await expect(deactivateTeammate(bob.id)).rejects.toThrow("Only a coach can manage the roster.");
  });

  it("deactivates the teammate when the caller is a coach", async () => {
    const team = await makeTeam();
    await signInCoach(team.id);
    const bob = await makeTeammate(team.id, "Bob");

    await deactivateTeammate(bob.id);

    expect((await testDb.teammate.findUnique({ where: { id: bob.id } }))?.active).toBe(false);
  });

  it("refuses to deactivate someone on another team", async () => {
    const mine = await makeTeam("Mine");
    const rivals = await makeTeam("Rivals");
    await signInCoach(mine.id);
    const theirs = await makeTeammate(rivals.id, "Their player");

    await expect(deactivateTeammate(theirs.id)).rejects.toThrow("That teammate isn't on your team.");
    expect((await testDb.teammate.findUnique({ where: { id: theirs.id } }))?.active).toBe(true);
  });

  it("throws when the target teammate is a coach", async () => {
    const team = await makeTeam();
    await signInCoach(team.id, "Caller");
    const alice = await makeTeammate(team.id, "Alice", { isCoach: true });

    await expect(deactivateTeammate(alice.id)).rejects.toThrow(
      "Coaches cannot be removed. Promote another teammate first.",
    );
    expect((await testDb.teammate.findUnique({ where: { id: alice.id } }))?.active).toBe(true);
  });

  it("throws when a coach tries to deactivate themselves", async () => {
    const team = await makeTeam();
    const alice = await signInCoach(team.id, "Alice");

    await expect(deactivateTeammate(alice.id)).rejects.toThrow(
      "Coaches cannot be removed. Promote another teammate first.",
    );
    expect((await testDb.teammate.findUnique({ where: { id: alice.id } }))?.active).toBe(true);
  });
});

describe("reactivateTeammate", () => {
  it("throws when the caller is not a coach", async () => {
    const team = await makeTeam();
    await signInPlayer(team.id);
    const bob = await makeTeammate(team.id, "Bob", { active: false });

    await expect(reactivateTeammate(bob.id)).rejects.toThrow("Only a coach can manage the roster.");
    expect((await testDb.teammate.findUnique({ where: { id: bob.id } }))?.active).toBe(false);
  });

  it("reactivates the teammate when the caller is a coach", async () => {
    const team = await makeTeam();
    await signInCoach(team.id);
    const bob = await makeTeammate(team.id, "Bob", { active: false });

    await reactivateTeammate(bob.id);

    expect((await testDb.teammate.findUnique({ where: { id: bob.id } }))?.active).toBe(true);
  });

  it("refuses to reactivate someone on another team", async () => {
    const mine = await makeTeam("Mine");
    const rivals = await makeTeam("Rivals");
    await signInCoach(mine.id);
    const theirs = await makeTeammate(rivals.id, "Their player", { active: false });

    await expect(reactivateTeammate(theirs.id)).rejects.toThrow("That teammate isn't on your team.");
    expect((await testDb.teammate.findUnique({ where: { id: theirs.id } }))?.active).toBe(false);
  });
});

describe("regenerateInvite", () => {
  it("throws when the caller is not a coach", async () => {
    const team = await makeTeam();
    await signInPlayer(team.id);

    await expect(regenerateInvite(team.id)).rejects.toThrow("Only a coach can manage the roster.");
    expect((await testDb.team.findUnique({ where: { id: team.id } }))?.inviteToken).toBe(team.inviteToken);
  });

  it("issues a new invite token when the caller is a coach", async () => {
    const team = await makeTeam();
    await signInCoach(team.id);

    await regenerateInvite(team.id);

    expect((await testDb.team.findUnique({ where: { id: team.id } }))?.inviteToken).not.toBe(team.inviteToken);
  });

  it("refuses to regenerate another team's invite link", async () => {
    const mine = await makeTeam("Mine");
    const rivals = await makeTeam("Rivals");
    await signInCoach(mine.id);

    await expect(regenerateInvite(rivals.id)).rejects.toThrow("That isn't your team.");
    expect((await testDb.team.findUnique({ where: { id: rivals.id } }))?.inviteToken).toBe(rivals.inviteToken);
  });
});

describe("promoteTeammate", () => {
  it("throws when the caller is not a coach", async () => {
    const team = await makeTeam();
    await signInPlayer(team.id);
    const bob = await makeTeammate(team.id, "Bob");

    await expect(promoteTeammate(bob.id)).rejects.toThrow("Only a coach can manage the roster.");
    expect((await testDb.teammate.findUnique({ where: { id: bob.id } }))?.isCoach).toBe(false);
  });

  it("promotes the teammate when the caller is a coach", async () => {
    const team = await makeTeam();
    await signInCoach(team.id);
    const bob = await makeTeammate(team.id, "Bob");

    await promoteTeammate(bob.id);

    expect((await testDb.teammate.findUnique({ where: { id: bob.id } }))?.isCoach).toBe(true);
  });

  it("refuses to promote someone on another team", async () => {
    const mine = await makeTeam("Mine");
    const rivals = await makeTeam("Rivals");
    await signInCoach(mine.id);
    const theirs = await makeTeammate(rivals.id, "Their player");

    await expect(promoteTeammate(theirs.id)).rejects.toThrow("That teammate isn't on your team.");
    expect((await testDb.teammate.findUnique({ where: { id: theirs.id } }))?.isCoach).toBe(false);
  });
});

describe("claimCoachRole", () => {
  it("throws when the caller has no teammate id", async () => {
    auth.mockResolvedValue({ teammateId: null });

    await expect(claimCoachRole()).rejects.toThrow("You must be a teammate to do this.");
  });

  it("throws when there is no session", async () => {
    auth.mockResolvedValue(null);

    await expect(claimCoachRole()).rejects.toThrow("You must be a teammate to do this.");
  });

  it("throws when the team already has an active coach", async () => {
    const team = await makeTeam();
    await makeTeammate(team.id, "Alice", { isCoach: true });
    const bob = await signInPlayer(team.id, "Bob");

    await expect(claimCoachRole()).rejects.toThrow("This team already has an active coach.");
    expect((await testDb.teammate.findUnique({ where: { id: bob.id } }))?.isCoach).toBe(false);
  });

  it("claims the coach role when the team has no active coach", async () => {
    const team = await makeTeam();
    const bob = await signInPlayer(team.id, "Bob");

    await claimCoachRole();

    expect((await testDb.teammate.findUnique({ where: { id: bob.id } }))?.isCoach).toBe(true);
  });

  it("isn't blocked by an active coach on a different team", async () => {
    const mine = await makeTeam("Mine");
    const rivals = await makeTeam("Rivals");
    await makeTeammate(rivals.id, "Their coach", { isCoach: true });
    const bob = await signInPlayer(mine.id, "Bob");

    await claimCoachRole();

    expect((await testDb.teammate.findUnique({ where: { id: bob.id } }))?.isCoach).toBe(true);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetTestDb, testDb } from "../../tests/test-db";
import { makeLoneUser, makeTeam, makeTeammate, sessionFor } from "../../tests/fixtures";

vi.mock("@/lib/db", () => ({ db: testDb }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const redirect = vi.fn();
vi.mock("next/navigation", () => ({ redirect: (path: string) => redirect(path) }));

const auth = vi.fn();
vi.mock("@/auth", () => ({ auth: () => auth() }));

const { createTeamAction } = await import("./actions");

beforeEach(async () => {
  await resetTestDb();
  auth.mockReset();
  redirect.mockReset();
});

function teamForm(name: string, division = "") {
  const data = new FormData();
  data.set("name", name);
  data.set("division", division);
  return data;
}

describe("createTeamAction", () => {
  it("requires a signed-in user", async () => {
    auth.mockResolvedValue(null);

    await expect(createTeamAction(teamForm("Night Shift"))).rejects.toThrow(
      "Sign in with Discord to create a team.",
    );
    expect(await testDb.team.count()).toBe(0);
  });

  it("creates the team with the caller as Coach and sends them to its schedule", async () => {
    const { user, session } = await makeLoneUser();
    auth.mockResolvedValue(session);

    await createTeamAction(teamForm("Night Shift", "Elite"));

    const teammate = await testDb.teammate.findUnique({ where: { userId: user.id }, include: { team: true } });
    expect(teammate).toMatchObject({ isCoach: true, team: { name: "Night Shift" } });
    expect(redirect).toHaveBeenCalledWith("/");
  });

  it("tells someone already on a team which team that is", async () => {
    const team = await makeTeam("GO//NEXT");
    const player = await makeTeammate(team.id, "Player");
    auth.mockResolvedValue(sessionFor(player));

    await expect(createTeamAction(teamForm("Splinter"))).rejects.toThrow("You're already on GO//NEXT.");
    expect(redirect).not.toHaveBeenCalled();
  });

  it("explains a bad name", async () => {
    const { session } = await makeLoneUser();
    auth.mockResolvedValue(session);

    await expect(createTeamAction(teamForm(" "))).rejects.toThrow(
      "Give your team a name between 2 and 40 characters.",
    );
  });

  it("explains a too-long division", async () => {
    const { session } = await makeLoneUser();
    auth.mockResolvedValue(session);

    await expect(createTeamAction(teamForm("Night Shift", "x".repeat(31)))).rejects.toThrow(
      "Keep the division under 30 characters.",
    );
  });
});

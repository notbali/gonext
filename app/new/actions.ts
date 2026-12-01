"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { createTeam, DIVISION_MAX, TEAM_NAME_MAX, TEAM_NAME_MIN } from "@/lib/create-team";

/** Creates a team with the signed-in user as its Coach, then opens its schedule. */
export async function createTeamAction(formData: FormData) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) throw new Error("Sign in with Discord to create a team.");

  const result = await createTeam(
    userId,
    { name: String(formData.get("name") ?? ""), division: String(formData.get("division") ?? "") },
    db,
  );

  switch (result.status) {
    case "invalid-name":
      throw new Error(`Give your team a name between ${TEAM_NAME_MIN} and ${TEAM_NAME_MAX} characters.`);
    case "invalid-division":
      throw new Error(`Keep the division under ${DIVISION_MAX} characters.`);
    case "already-on-team":
      throw new Error(`You're already on ${result.teamName}.`);
  }

  revalidatePath("/", "layout");
  redirect("/");
}

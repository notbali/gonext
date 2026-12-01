import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { getAdminOverview } from "@/lib/admin";
import { PageContainer } from "@/components/PageContainer";
import { InviteLinkCard } from "@/components/InviteLinkCard";
import { AdminUserList } from "@/components/AdminUserList";
import {
  adminAddUserToTeam,
  adminDeactivateTeammate,
  adminDemoteTeammate,
  adminPromoteTeammate,
  adminReactivateTeammate,
  adminRegenerateInvite,
} from "@/app/admin/actions";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ team?: string }>;
}) {
  const session = await auth();
  // 404 rather than an access gate, so the page's existence isn't advertised.
  if (!session?.isAdmin) notFound();

  const { team: requestedTeamId } = await searchParams;
  const { teams, team, teammates, unassignedUsers } = await getAdminOverview(requestedTeamId ?? null, db);

  return (
    <PageContainer>
      <p className="font-mono text-caption font-semibold uppercase tracking-widest text-brand">Admin</p>
      <h1 className="mt-1 text-title font-bold text-text-primary">{team?.name ?? "No team yet"}</h1>
      <p className="mt-1 text-body text-text-muted">
        Everyone who has signed in with Discord. Removing someone deactivates them — they can be
        reactivated later with their availability intact.
      </p>

      {teams.length > 1 && (
        <nav aria-label="Teams" className="mt-4 flex flex-wrap gap-2">
          {teams.map((t) => (
            <Link
              key={t.id}
              href={`/admin?team=${t.id}`}
              aria-current={t.id === team?.id ? "page" : undefined}
              className={`tap-target rounded-md border px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wide transition-colors duration-[var(--d-micro)] ${
                t.id === team?.id
                  ? "border-brand bg-brand-dim text-text-primary"
                  : "border-border text-text-muted hover:border-brand hover:text-text-primary"
              }`}
            >
              {t.name} <span className="text-text-dim">· {t.memberCount}</span>
            </Link>
          ))}
        </nav>
      )}

      {team && (
        <div className="mt-6">
          <InviteLinkCard teamId={team.id} token={team.inviteToken} regenerate={adminRegenerateInvite} />
        </div>
      )}

      <AdminUserList
        teammates={teammates}
        unassignedUsers={unassignedUsers}
        canAddToTeam={team !== null}
        addUserToTeam={adminAddUserToTeam.bind(null, team?.id ?? "")}
        deactivateTeammate={adminDeactivateTeammate}
        reactivateTeammate={adminReactivateTeammate}
        promoteTeammate={adminPromoteTeammate}
        demoteTeammate={adminDemoteTeammate}
      />
    </PageContainer>
  );
}

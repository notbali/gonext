import { auth } from "@/auth";
import { Landing } from "@/components/Landing";
import { NoTeamYet } from "@/components/NoTeamYet";
import { PageHeader } from "@/components/PageHeader";
import { ScheduleLayout } from "@/components/ScheduleLayout";
import { AvailabilityGrid } from "@/components/AvailabilityGrid";
import { LegendCard } from "@/components/LegendCard";
import { MatchesCard } from "@/components/MatchesCard";
import { getScheduleData, WEEKS_AHEAD } from "@/lib/schedule-data";
import { addWeeks, nowInTeamTimezone, parseWeekOffset } from "@/lib/dates";
import { db } from "@/lib/db";
import type { AvailabilityStatus } from "@/lib/types";
import { getSeason } from "@/lib/season";

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  const { week } = await searchParams;
  const weekOffset = parseWeekOffset(week, WEEKS_AHEAD);
  const today = new Date();
  const season = getSeason(today);
  const weekReference = addWeeks(nowInTeamTimezone(), weekOffset);
  const session = await auth();
  const schedule = session?.teamId ? await getScheduleData(session.teamId, weekReference, today) : null;

  if (!session?.user) return <Landing />;
  if (!session.teammateId || !schedule) return <NoTeamYet userName={session.user.name} />;

  const myDefaults = (
    await db.weeklyDefault.findMany({ where: { teammateId: session.teammateId } })
  ).map((d) => ({ dayOfWeek: d.dayOfWeek, status: d.status as AvailabilityStatus, timeRange: d.timeRange }));

  return (
    <div className="min-h-dvh bg-bg">
      <PageHeader
        weekDates={schedule.weekDates}
        weekOffset={weekOffset}
        weekCount={WEEKS_AHEAD}
        myTeammateId={session.teammateId}
        myDefaults={myDefaults}
      />
      <ScheduleLayout
        sidebar={
          <>
            <LegendCard season={season} />
            <MatchesCard
              matches={schedule.matches}
              teammates={schedule.teammates}
              weekDates={schedule.weekDates}
              today={today}
              season={season}
            />
          </>
        }
      >
        <AvailabilityGrid
          weekDates={schedule.weekDates}
          teammates={schedule.teammates}
          matches={schedule.matches}
          myTeammateId={session?.teammateId}
          weekMaps={schedule.weekMaps}
          season={season}
        />
      </ScheduleLayout>
    </div>
  );
}

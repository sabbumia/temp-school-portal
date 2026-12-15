import {
  Award,
  CalendarCheck,
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  Megaphone,
  UserRound,
  Wallet,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { formatMoney, formatPercent } from "@/lib/format";
import { NoticeList } from "./notice-list";
import type { getStudentDashboard } from "./student-queries";
import { Hero, HeroChip, Meter, MetricCard, Panel, PeriodTimeline, QuickActions, Quiet, Ring, schoolClock } from "./ui";

type Data = Awaited<ReturnType<typeof getStudentDashboard>>;

export function StudentDashboard({ data, name, timeZone }: { data: Data; name: string; timeZone: string }) {
  if (!data.student) {
    return (
      <EmptyState
        title="Your student profile is not linked yet"
        description="Ask the school office to link this login to your student record."
      />
    );
  }
  if (!data.session || !data.enrollment) {
    return <EmptyState title="You are not enrolled in the current session" description="Please contact the school office." />;
  }

  const att = data.attendance!;
  const result = data.latestResult;
  const { hhmm } = schoolClock(timeZone);
  const sessionTotal = att.session.present + att.session.late + att.session.absent + att.session.leave;

  return (
    <div className="space-y-6">
      <Hero
        name={name}
        timeZone={timeZone}
        subtitle={`${data.enrollment.className} ${data.enrollment.sectionName}${data.enrollment.rollNo ? ` · Roll ${data.enrollment.rollNo}` : ""} · Student ID ${data.student.studentCode}`}
        aside={
          <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
            <Ring value={att.session.percent} size={96} stroke={9} onDark label="Attendance this session" caption="attended" />
            <div className="space-y-0.5 pr-2 text-sm">
              <p className="font-medium">Attendance</p>
              <p className="text-xs text-white/70">{data.session.name}</p>
            </div>
          </div>
        }
      >
        <HeroChip icon={<GraduationCap />}>{data.session.name}</HeroChip>
        <HeroChip href="/student/profile" icon={<UserRound />}>
          My profile
        </HeroChip>
      </Hero>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          index={0}
          label="Attendance this session"
          value={formatPercent(att.session.percent)}
          hint={`${att.session.present} present · ${att.session.absent} absent`}
          icon={<ClipboardCheck />}
          tone="success"
        />
        <MetricCard
          index={1}
          label="Attendance this month"
          value={formatPercent(att.month.percent)}
          hint={`${att.month.total} days recorded`}
          icon={<CalendarDays />}
          tone="info"
        />
        <MetricCard
          index={2}
          label="Latest result"
          value={result ? (result.gradeLabel ?? "-") : "-"}
          hint={result ? `${result.examName} · GPA ${result.gpa ?? "-"}` : "No published result yet"}
          icon={<Award />}
          tone="warning"
          href="/student/results"
        />
        {data.fees && (
          <MetricCard
            index={3}
            label="Fees due"
            value={formatMoney(data.fees.due)}
            hint={data.fees.items === 0 ? "No open fees" : `${data.fees.items} open items`}
            icon={<Wallet />}
            tone={data.fees.items === 0 ? "success" : "danger"}
            href="/student/fees"
          />
        )}
      </div>

      <QuickActions
        items={[
          { href: "/student/timetable", label: "My timetable", icon: <CalendarCheck />, tone: "primary" },
          { href: "/student/results", label: "My results", icon: <Award />, tone: "warning" },
          ...(data.fees ? [{ href: "/student/fees", label: "My fees", icon: <Wallet />, tone: "success" as const }] : []),
          { href: "/student/profile", label: "My profile", icon: <UserRound />, tone: "info" as const },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-5">
        <Panel title="Today's timetable" description="Your class routine for today" icon={<CalendarCheck />} className="lg:col-span-3" href="/student/timetable" hrefLabel="Full week">
          {data.periods.length === 0 ? (
            <Quiet icon={<CalendarCheck />} title="No classes today" hint="There are no periods scheduled for today." />
          ) : (
            <PeriodTimeline
              nowHhmm={hhmm}
              periods={data.periods.map((p) => ({
                id: p.id,
                startTime: p.startTime,
                endTime: p.endTime,
                title: p.subjectName,
                subtitle: `${p.teacherName}${p.room ? ` · Room ${p.room}` : ""}`,
              }))}
            />
          )}
        </Panel>

        <Panel title="Attendance summary" description="This session so far" icon={<ClipboardCheck />} className="lg:col-span-2">
          {sessionTotal === 0 ? (
            <Quiet icon={<ClipboardCheck />} title="No attendance yet" hint="Your attendance will show up once it is recorded." />
          ) : (
            <div className="space-y-4">
              <Meter label="Present" value={att.session.present} total={sessionTotal} tone="success" />
              <Meter label="Late" value={att.session.late} total={sessionTotal} tone="warning" />
              <Meter label="Absent" value={att.session.absent} total={sessionTotal} tone="danger" />
              <Meter label="On leave" value={att.session.leave} total={sessionTotal} tone="info" />
            </div>
          )}
        </Panel>

        <Panel title="Notices" description="For you and your class" icon={<Megaphone />} className="lg:col-span-5">
          <NoticeList notices={data.notices} />
        </Panel>
      </div>
    </div>
  );
}

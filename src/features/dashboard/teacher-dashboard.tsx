import {
  BookOpenCheck,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Layers,
  Megaphone,
  PenLine,
  Plane,
  UserRound,
  Users,
} from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { formatTime } from "@/lib/dates";
import { NoticeList } from "./notice-list";
import type { getTeacherDashboard } from "./teacher-queries";
import { Hero, HeroChip, MetricCard, Panel, PeriodTimeline, QuickActions, Quiet, Ring, schoolClock } from "./ui";

type Data = Awaited<ReturnType<typeof getTeacherDashboard>>;

export function TeacherDashboard({ data, name, timeZone }: { data: Data; name: string; timeZone: string }) {
  if (!data.teacher) {
    return (
      <EmptyState
        title="Your teacher profile is not linked yet"
        description="Ask the school office to link this login to your teacher record."
      />
    );
  }
  if (!data.session) {
    return (
      <EmptyState title="No current academic session" description="The office has not set the current session yet." />
    );
  }

  const { hhmm } = schoolClock(timeZone);
  const total = data.periods.length;
  const finished = data.periods.filter((p) => formatTime(p.endTime) <= hhmm).length;
  const progress = total === 0 ? null : (finished / total) * 100;
  const upcoming = data.periods.find((p) => formatTime(p.endTime) > hhmm);
  const live = upcoming && formatTime(upcoming.startTime) <= hhmm;

  const subtitle =
    total === 0
      ? "No classes scheduled today."
      : !upcoming
        ? `All ${total} of today's classes are done. Nice work.`
        : live
          ? `${upcoming.subjectName} with ${upcoming.className} ${upcoming.sectionName} is on right now.`
          : `Next up: ${upcoming.subjectName} with ${upcoming.className} ${upcoming.sectionName} at ${formatTime(upcoming.startTime)}.`;

  return (
    <div className="space-y-6">
      <Hero
        name={name}
        timeZone={timeZone}
        subtitle={subtitle}
        aside={
          <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
            <Ring value={progress} size={96} stroke={9} onDark label="Day progress" caption="of day" />
            <div className="space-y-0.5 pr-2 text-sm">
              <p className="font-medium">Today&apos;s classes</p>
              <p className="text-xs text-white/70">
                {finished} of {total} finished
              </p>
            </div>
          </div>
        }
      >
        <HeroChip>{data.session.name}</HeroChip>
        <HeroChip href="/teacher/students" icon={<Users />}>
          My students
        </HeroChip>
        <HeroChip href="/teacher/profile" icon={<UserRound />}>
          My profile
        </HeroChip>
      </Hero>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard index={0} label="Classes today" value={total} hint={`${total - finished} still to go`} icon={<CalendarCheck />} href="/teacher/timetable" />
        <MetricCard
          index={1}
          label="Attendance to mark"
          value={data.unmarked.length}
          hint={data.unmarked.length === 0 ? "All marked, or none due" : "Sections not marked today"}
          icon={<ClipboardList />}
          tone={data.unmarked.length > 0 ? "warning" : "success"}
          href="/teacher/attendance"
        />
        <MetricCard
          index={2}
          label="Exams awaiting marks"
          value={data.exams.length}
          hint={data.exams.length === 0 ? "Nothing due" : "Open for marks entry"}
          icon={<BookOpenCheck />}
          tone="info"
          href="/teacher/marks"
        />
        <MetricCard index={3} label="My sections" value={data.sectionCount} hint={data.pendingLeave > 0 ? `${data.pendingLeave} leave request pending` : undefined} icon={<Layers />} tone="success" />
      </div>

      <QuickActions
        items={[
          { href: "/teacher/attendance", label: "Mark attendance", icon: <ClipboardList />, tone: "warning" },
          { href: "/teacher/marks", label: "Enter marks", icon: <PenLine />, tone: "info" },
          { href: "/teacher/leave", label: "Request leave", icon: <Plane />, tone: "success" },
          { href: "/teacher/timetable", label: "My timetable", icon: <CalendarClock />, tone: "primary" },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-5">
        <Panel title="Today's timetable" description="Your periods today" icon={<CalendarCheck />} className="lg:col-span-3" href="/teacher/timetable" hrefLabel="Full week">
          {total === 0 ? (
            <Quiet icon={<CalendarCheck />} title="No classes today" hint="Enjoy the free day, or check the timetable." />
          ) : (
            <PeriodTimeline
              nowHhmm={hhmm}
              periods={data.periods.map((p) => ({
                id: p.id,
                startTime: p.startTime,
                endTime: p.endTime,
                title: p.subjectName,
                subtitle: `${p.className} ${p.sectionName}${p.room ? ` · Room ${p.room}` : ""} · ${p.periodName}`,
              }))}
            />
          )}
        </Panel>

        <div className="space-y-4 lg:col-span-2">
          <Panel title="Attendance not yet marked" description="Sections you take attendance for" icon={<ClipboardList />} index={0}>
            {data.unmarked.length === 0 ? (
              <Quiet icon={<CheckCircle2 />} title="Nothing outstanding" hint="Every section you mark is up to date for today." />
            ) : (
              <ul className="space-y-2">
                {data.unmarked.map((s) => (
                  <li key={s.id}>
                    <Link href="/teacher/attendance" className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors hover:border-primary/40 hover:bg-accent/40">
                      <span className="font-medium">
                        {s.className} {s.sectionName}
                      </span>
                      <span className="text-xs text-muted-foreground">{s.enrolled} students</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Exams awaiting marks" description="Marks-entry exams for your subjects" icon={<BookOpenCheck />} index={1}>
            {data.exams.length === 0 ? (
              <Quiet icon={<BookOpenCheck />} title="No marks due" hint="Exams open for marks entry will be listed here." />
            ) : (
              <ul className="space-y-2">
                {data.exams.map((e) => (
                  <li key={`${e.examClassId}-${e.subjectId}-${e.sectionName}`} className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {e.examName} · {e.subjectName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {e.className} {e.sectionName}
                      </p>
                    </div>
                    <span className="tabular shrink-0 rounded-full bg-warning/20 px-2 py-0.5 text-xs font-medium text-warning-foreground dark:text-warning">{e.pending} pending</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <Panel title="Notices" description="For you and your classes" icon={<Megaphone />} className="lg:col-span-5" index={2}>
          <NoticeList notices={data.notices} />
        </Panel>
      </div>
    </div>
  );
}

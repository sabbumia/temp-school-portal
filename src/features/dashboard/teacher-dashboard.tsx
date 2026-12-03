import Link from "next/link";
import { BookOpenCheck, CalendarCheck, ClipboardList, Layers, UserRound, Users } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { formatTime } from "@/lib/dates";
import { NoticeList } from "./notice-list";
import type { getTeacherDashboard } from "./teacher-queries";

type Data = Awaited<ReturnType<typeof getTeacherDashboard>>;

export function TeacherDashboard({ data }: { data: Data }) {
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
      <EmptyState
        title="No current academic session"
        description="The office has not set the current session yet."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/teacher/students" />}>
          <Users className="size-4" aria-hidden /> My students
        </Button>
        <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/teacher/profile" />}>
          <UserRound className="size-4" aria-hidden /> My profile
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Classes today" value={data.periods.length} icon={<CalendarCheck />} />
        <StatCard
          label="Attendance to mark"
          value={data.unmarked.length}
          hint={data.unmarked.length === 0 ? "All marked, or none due" : "Sections not marked today"}
          icon={<ClipboardList />}
          tone={data.unmarked.length > 0 ? "warning" : "success"}
        />
        <StatCard
          label="Exams awaiting marks"
          value={data.exams.length}
          icon={<BookOpenCheck />}
          tone="info"
        />
        <StatCard label="My sections" value={data.sectionCount} icon={<Layers />} tone="success" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Today's timetable" description="Your periods today">
          {data.periods.length === 0 ? (
            <EmptyState title="No classes today" description="Enjoy the free day, or check the timetable." />
          ) : (
            <ul className="divide-y">
              {data.periods.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="tabular w-24 shrink-0 text-xs text-muted-foreground">
                    {formatTime(p.startTime)}–{formatTime(p.endTime)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{p.subjectName}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {p.className} {p.sectionName}
                      {p.room ? ` · Room ${p.room}` : ""} · {p.periodName}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Attendance not yet marked" description="Sections you take attendance for">
          {data.unmarked.length === 0 ? (
            <EmptyState title="Nothing outstanding" description="Every section you mark is up to date for today." />
          ) : (
            <ul className="divide-y text-sm">
              {data.unmarked.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                  <span className="font-medium">
                    {s.className} {s.sectionName}
                  </span>
                  <span className="text-xs text-muted-foreground">{s.enrolled} students</span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Exams awaiting marks" description="Marks-entry exams for your subjects">
          {data.exams.length === 0 ? (
            <EmptyState title="No marks due" description="Exams open for marks entry will be listed here." />
          ) : (
            <ul className="divide-y text-sm">
              {data.exams.map((e) => (
                <li
                  key={`${e.examClassId}-${e.subjectId}-${e.sectionName}`}
                  className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {e.examName} · {e.subjectName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {e.className} {e.sectionName}
                    </p>
                  </div>
                  <span className="tabular shrink-0 text-xs text-muted-foreground">{e.pending} pending</span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Notices" description="For you and your classes">
          <NoticeList notices={data.notices} />
        </SectionCard>
      </div>
    </div>
  );
}

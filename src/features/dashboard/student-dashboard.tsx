import Link from "next/link";
import { Award, CalendarDays, ClipboardCheck, UserRound, Wallet } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { KeyValueList, SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { formatTime } from "@/lib/dates";
import { formatMoney, formatPercent } from "@/lib/format";
import { NoticeList } from "./notice-list";
import type { getStudentDashboard } from "./student-queries";

type Data = Awaited<ReturnType<typeof getStudentDashboard>>;

export function StudentDashboard({ data }: { data: Data }) {
  if (!data.student) {
    return (
      <EmptyState
        title="Your student profile is not linked yet"
        description="Ask the school office to link this login to your student record."
      />
    );
  }
  if (!data.session || !data.enrollment) {
    return (
      <EmptyState
        title="You are not enrolled in the current session"
        description="Please contact the school office."
      />
    );
  }

  const att = data.attendance!;
  const result = data.latestResult;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border bg-card p-4">
        <p className="text-sm text-muted-foreground">
          {data.session.name} · {data.enrollment.className} {data.enrollment.sectionName}
          {data.enrollment.rollNo ? ` · Roll ${data.enrollment.rollNo}` : ""}
        </p>
        <p className="text-lg font-semibold">{data.student.fullName}</p>
        <p className="text-xs text-muted-foreground">Student ID {data.student.studentCode}</p>
        <Button className="mt-3" variant="outline" size="sm" nativeButton={false} render={<Link href="/student/profile" />}>
          <UserRound className="size-4" aria-hidden /> My profile
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Attendance this session"
          value={formatPercent(att.session.percent)}
          hint={`${att.session.present} present · ${att.session.absent} absent`}
          icon={<ClipboardCheck />}
          tone="success"
        />
        <StatCard
          label="Attendance this month"
          value={formatPercent(att.month.percent)}
          hint={`${att.month.total} days recorded`}
          icon={<CalendarDays />}
          tone="info"
        />
        <StatCard
          label="Latest result"
          value={result ? (result.gradeLabel ?? "-") : "-"}
          hint={result ? `${result.examName} · GPA ${result.gpa ?? "-"}` : "No published result yet"}
          icon={<Award />}
          tone="warning"
        />
        {data.fees && (
          <StatCard
            label="Fees due"
            value={formatMoney(data.fees.due)}
            hint={data.fees.items === 0 ? "No open fees" : `${data.fees.items} open items`}
            icon={<Wallet />}
            tone={data.fees.items === 0 ? "success" : "danger"}
          />
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Today's timetable" description="Your class routine for today">
          {data.periods.length === 0 ? (
            <EmptyState title="No classes today" description="There are no periods scheduled for today." />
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
                      {p.teacherName}
                      {p.room ? ` · Room ${p.room}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Attendance summary" description="This session so far">
          <KeyValueList
            items={[
              { label: "Present", value: att.session.present },
              { label: "Late", value: att.session.late },
              { label: "Absent", value: att.session.absent },
              { label: "On leave", value: att.session.leave },
            ]}
          />
        </SectionCard>

        <SectionCard title="Notices" description="For you and your class" className="lg:col-span-2">
          <NoticeList notices={data.notices} />
        </SectionCard>
      </div>
    </div>
  );
}

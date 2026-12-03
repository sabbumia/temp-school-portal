import { CalendarClock, ClipboardCheck, GraduationCap, Landmark, Users, UserSquare2, Wallet } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { KeyValueList, SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { formatDate, formatDateTime } from "@/lib/dates";
import { formatMoney, formatNumber } from "@/lib/format";
import type { getAdminDashboard } from "./admin-queries";

type Data = Awaited<ReturnType<typeof getAdminDashboard>>;

export function AdminDashboard({ data, can }: { data: Data; can: (key: string) => boolean }) {
  const att = data.attendance;
  const attendanceHint =
    att.marked === 0
      ? "Not marked yet today"
      : `${att.present} present · ${att.absent} absent · ${att.late} late · ${att.leave} leave`;
  const pendingTotal = data.pendingApprovals.leave + data.pendingApprovals.marks;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active students" value={formatNumber(data.students)} icon={<Users />} />
        <StatCard label="Active teachers" value={formatNumber(data.teachers)} icon={<UserSquare2 />} tone="info" />
        <StatCard
          label="Classes this session"
          value={formatNumber(data.classes)}
          hint={data.session ? data.session.name : "No current session set"}
          icon={<GraduationCap />}
          tone="success"
        />
        <StatCard
          label="Present today"
          value={att.marked === 0 ? "-" : formatNumber(att.present + att.late)}
          hint={attendanceHint}
          icon={<ClipboardCheck />}
          tone="warning"
        />
      </div>

      {(can("fees.collect") || can("fees.view")) && (
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard
            label="Collected this month"
            value={formatMoney(data.collectedThisMonth)}
            icon={<Wallet />}
            tone="success"
          />
          <StatCard
            label="Outstanding dues"
            value={formatMoney(data.dues.total)}
            hint={`${formatNumber(data.dues.items)} open fee items`}
            icon={<Landmark />}
            tone="danger"
          />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Recent admissions" description="Newest student records">
          {data.recentAdmissions.length === 0 ? (
            <EmptyState title="No students yet" description="Admitted students will appear here." />
          ) : (
            <ul className="divide-y text-sm">
              {data.recentAdmissions.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                  <span className="min-w-0 truncate font-medium">{s.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {s.code} · {formatDate(s.admissionDate)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Pending approvals" description="Waiting for an Admin decision">
          {pendingTotal === 0 ? (
            <EmptyState title="Nothing waiting" description="Leave requests and marks needing approval show up here." />
          ) : (
            <KeyValueList
              items={[
                { label: "Leave requests", value: data.pendingApprovals.leave },
                { label: "Marks awaiting approval", value: data.pendingApprovals.marks },
              ]}
            />
          )}
        </SectionCard>

        <SectionCard title="Upcoming events" description="Holidays, exams and school events">
          {data.upcomingEvents.length === 0 ? (
            <EmptyState
              title="No upcoming events"
              description="Add holidays and exam dates to the academic calendar."
              icon={<CalendarClock aria-hidden />}
            />
          ) : (
            <ul className="divide-y text-sm">
              {data.upcomingEvents.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                  <span className="min-w-0 truncate font-medium">{e.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatDate(e.startDate)}
                    {e.endDate !== e.startDate && ` – ${formatDate(e.endDate)}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {can("audit.view") ? (
          <SectionCard title="Recent activity" description="Latest recorded actions" href="/admin/audit">
            {data.recentActivity.length === 0 ? (
              <EmptyState title="No activity yet" />
            ) : (
              <ul className="divide-y text-sm">
                {data.recentActivity.map((a) => (
                  <li key={a.id} className="space-y-0.5 py-2 first:pt-0 last:pb-0">
                    <p className="truncate">{a.summary ?? a.action}</p>
                    <p className="text-xs text-muted-foreground">
                      {a.actor ?? "system"} · {formatDateTime(a.occurredAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        ) : null}
      </div>
    </div>
  );
}

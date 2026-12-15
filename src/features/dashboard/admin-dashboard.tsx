import {
  Activity,
  BookOpenCheck,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  FileBarChart,
  GraduationCap,
  Landmark,
  Megaphone,
  UserPlus,
  Users,
  UserSquare2,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { shortMonth, shortWeekday, formatDate, formatDateTime } from "@/lib/dates";
import { formatMoney, formatNumber } from "@/lib/format";
import type { getAdminDashboard } from "./admin-queries";
import { Bars, Hero, HeroChip, Initials, Meter, MetricCard, Panel, QuickActions, Quiet, Ring } from "./ui";

type Data = Awaited<ReturnType<typeof getAdminDashboard>>;

function compactMoney(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(Math.round(value));
}

export function AdminDashboard({
  data,
  name,
  timeZone,
  can,
}: {
  data: Data;
  name: string;
  timeZone: string;
  can: (key: string) => boolean;
}) {
  const att = data.attendance;
  const presentToday = att.present + att.late;
  const rateToday = att.marked === 0 ? null : (presentToday / att.marked) * 100;
  const pendingTotal = data.pendingApprovals.leave + data.pendingApprovals.marks;
  const showFees = can("fees.collect") || can("fees.view");

  const quick = ([
    can("fees.collect") && { href: "/admin/fees/collect", label: "Collect payment", icon: <Wallet />, tone: "success" as const },
    can("attendance.view") && { href: "/admin/attendance", label: "Attendance", icon: <ClipboardCheck />, tone: "warning" as const },
    can("exams.manage") && { href: "/admin/exams", label: "Exams", icon: <BookOpenCheck />, tone: "info" as const },
    can("notices.manage") && { href: "/admin/notices", label: "Post a notice", icon: <Megaphone />, tone: "primary" as const },
    can("students.create") && { href: "/admin/students/new", label: "Admit student", icon: <UserPlus />, tone: "primary" as const },
    can("reports.view") && { href: "/admin/reports", label: "Reports", icon: <FileBarChart />, tone: "danger" as const },
  ] as const).flatMap((x) => (x ? [x] : []));

  const trendWithData = data.attendanceTrend.filter((d) => d.rate !== null);
  const trendAvg = trendWithData.length
    ? trendWithData.reduce((sum, d) => sum + (d.rate ?? 0), 0) / trendWithData.length
    : null;
  const thisMonth = data.collectionTrend[data.collectionTrend.length - 1]?.total ?? 0;
  const lastMonth = data.collectionTrend[data.collectionTrend.length - 2]?.total ?? 0;
  const delta = lastMonth > 0 ? ((thisMonth - lastMonth) / lastMonth) * 100 : null;

  return (
    <div className="space-y-6">
      <Hero
        name={name}
        timeZone={timeZone}
        subtitle={
          pendingTotal > 0
            ? `${pendingTotal} item${pendingTotal === 1 ? "" : "s"} waiting for your decision. Here is the school at a glance.`
            : "Everything is up to date. Here is the school at a glance."
        }
        aside={
          <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
            <Ring value={rateToday} size={96} stroke={9} onDark label="Attendance today" caption="today" />
            <div className="space-y-0.5 pr-2 text-sm">
              <p className="font-medium">Attendance</p>
              <p className="text-xs text-white/70">
                {att.marked === 0 ? "Not marked yet" : `${presentToday} of ${att.marked} students in`}
              </p>
            </div>
          </div>
        }
      >
        <HeroChip icon={<CalendarDays />}>{data.session ? data.session.name : "No current session"}</HeroChip>
        <HeroChip icon={<Users />}>{formatNumber(data.activeUsers)} active users</HeroChip>
        {pendingTotal > 0 && can("leave.approve") && (
          <HeroChip href="/admin/leave" icon={<ClipboardCheck />}>
            {pendingTotal} pending
          </HeroChip>
        )}
      </Hero>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          index={0}
          label="Active students"
          value={formatNumber(data.students)}
          icon={<Users />}
          href={can("students.view") ? "/admin/students" : undefined}
        />
        <MetricCard
          index={1}
          label="Active teachers"
          value={formatNumber(data.teachers)}
          icon={<UserSquare2 />}
          tone="info"
          href={can("teachers.view") ? "/admin/teachers" : undefined}
        />
        <MetricCard
          index={2}
          label="Classes this session"
          value={formatNumber(data.classes)}
          hint={data.session ? data.session.name : "No current session set"}
          icon={<GraduationCap />}
          tone="success"
        />
        <MetricCard
          index={3}
          label="Present today"
          value={att.marked === 0 ? "-" : formatNumber(presentToday)}
          hint={att.marked === 0 ? "Not marked yet today" : `${att.absent} absent · ${att.leave} on leave`}
          icon={<ClipboardCheck />}
          tone="warning"
          href={can("attendance.view") ? "/admin/attendance" : undefined}
          footer={att.marked > 0 ? <Meter label="Present or late" value={presentToday} total={att.marked} tone="warning" /> : undefined}
        />
      </div>

      <QuickActions items={quick} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          title="Attendance, last 7 days"
          description={trendAvg === null ? "No attendance recorded yet" : `Average ${Math.round(trendAvg)}% present`}
          icon={<Activity />}
          className="lg:col-span-2"
          href={can("attendance.view") ? "/admin/attendance" : undefined}
          hrefLabel="Open"
        >
          <Bars
            tone="primary"
            height={150}
            summary={`Attendance rate for the last 7 days, average ${trendAvg === null ? "not available" : Math.round(trendAvg)} percent`}
            data={data.attendanceTrend.map((d, i, all) => ({
              label: shortWeekday(d.date),
              value: d.rate,
              highlight: i === all.length - 1,
            }))}
          />
        </Panel>

        <Panel title="Pending approvals" description="Waiting for an Admin decision" icon={<ClipboardCheck />}>
          {pendingTotal === 0 ? (
            <Quiet icon={<ClipboardCheck />} title="Nothing waiting" hint="Leave requests and marks needing approval show up here." />
          ) : (
            <ul className="space-y-3">
              <li>
                <Meter label="Leave requests" value={data.pendingApprovals.leave} total={pendingTotal} tone="warning" />
              </li>
              <li>
                <Meter label="Marks awaiting approval" value={data.pendingApprovals.marks} total={pendingTotal} tone="info" />
              </li>
              {can("leave.approve") && data.pendingApprovals.leave > 0 && (
                <li className="pt-1">
                  <Link href="/admin/leave" className="text-xs font-medium text-primary hover:underline">
                    Review leave requests
                  </Link>
                </li>
              )}
            </ul>
          )}
        </Panel>
      </div>

      {showFees && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Panel
            title="Fee collection"
            description="Completed payments, last 6 months"
            icon={<Wallet />}
            className="lg:col-span-2"
            href={can("fees.collect") ? "/admin/fees/collect" : undefined}
            hrefLabel="Collect"
          >
            <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="tabular text-2xl font-semibold">{formatMoney(data.collectedThisMonth)}</span>
              <span className="text-xs text-muted-foreground">collected this month</span>
              {delta !== null && (
                <span className={`tabular rounded-full px-2 py-0.5 text-xs font-medium ${delta >= 0 ? "bg-success/15 text-success" : "bg-destructive/10 text-destructive"}`}>
                  {delta >= 0 ? "+" : ""}
                  {Math.round(delta)}% vs last month
                </span>
              )}
            </div>
            <Bars
              tone="success"
              height={130}
              format={compactMoney}
              summary="Fees collected per month over the last 6 months"
              data={data.collectionTrend.map((d, i, all) => ({
                label: shortMonth(d.month),
                value: d.total > 0 ? d.total : null,
                highlight: i === all.length - 1,
              }))}
            />
          </Panel>
          <MetricCard
            index={4}
            className="lg:h-full"
            label="Outstanding dues"
            value={formatMoney(data.dues.total)}
            hint={`${formatNumber(data.dues.items)} open fee items`}
            icon={<Landmark />}
            tone="danger"
            href={can("fees.structure.manage") ? "/admin/fees" : undefined}
          />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Recent admissions" description="Newest student records" icon={<UserPlus />} href={can("students.view") ? "/admin/students" : undefined}>
          {data.recentAdmissions.length === 0 ? (
            <Quiet icon={<Users />} title="No students yet" hint="Admitted students will appear here." />
          ) : (
            <ul className="space-y-3">
              {data.recentAdmissions.map((s) => (
                <li key={s.id} className="flex items-center gap-3">
                  <Initials name={s.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{s.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {s.code} · {formatDate(s.admissionDate)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Upcoming events" description="Holidays, exams and school events" icon={<CalendarClock />} href={can("academic.sessions.manage") ? "/admin/events" : undefined}>
          {data.upcomingEvents.length === 0 ? (
            <Quiet icon={<CalendarClock />} title="No upcoming events" hint="Add holidays and exam dates to the academic calendar." />
          ) : (
            <ul className="space-y-3">
              {data.upcomingEvents.map((e) => {
                const [, m, d] = e.startDate.split("-");
                return (
                  <li key={e.id} className="flex items-center gap-3">
                    <span className="flex size-11 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <span className="tabular text-base leading-none font-semibold">{Number(d)}</span>
                      <span className="text-[10px] tracking-wide uppercase">{shortMonth(`${e.startDate.slice(0, 4)}-${m}`)}</span>
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{e.title}</p>
                      <p className="truncate text-xs text-muted-foreground capitalize">
                        {e.eventType}
                        {e.endDate !== e.startDate && ` · until ${formatDate(e.endDate)}`}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        {can("audit.view") ? (
          <Panel title="Recent activity" description="Latest recorded actions" icon={<Activity />} href="/admin/audit">
            {data.recentActivity.length === 0 ? (
              <Quiet icon={<Activity />} title="No activity yet" />
            ) : (
              <ul className="relative space-y-3">
                {data.recentActivity.slice(0, 6).map((a) => (
                  <li key={a.id} className="flex gap-3">
                    <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-primary/60" />
                    <div className="min-w-0">
                      <p className="truncate text-sm">{a.summary ?? a.action}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {a.actor ?? "system"} · {formatDateTime(a.occurredAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        ) : null}
      </div>
    </div>
  );
}

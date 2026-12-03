import { KeyValueList, SectionCard } from "@/components/shared/section-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatDate, formatDateTime } from "@/lib/dates";
import type { getTeacherForView } from "./queries";
import { EMPLOYMENT_LABEL, type EmploymentStatus } from "./schemas";

type View = NonNullable<Awaited<ReturnType<typeof getTeacherForView>>>;

const dash = (v: string | null | undefined) => (v ? v : "-");
const mono = (v: string | null | undefined) => <span className="font-mono text-xs">{v ?? "-"}</span>;

/**
 * Teacher profile for Admin and for the teacher's own page. The national ID is
 * only rendered when the key is present, and the query removes it for non-admins.
 */
export function TeacherProfileView({ view }: { view: View }) {
  const t = view.teacher;
  const status = (t.employmentStatus ?? "active") as EmploymentStatus;
  const { load } = view;

  const details: { label: string; value: React.ReactNode }[] = [
    { label: "Employee ID", value: mono(t.employeeId) },
    { label: "Designation", value: dash(t.designation) },
    { label: "Qualification", value: dash(t.qualification) },
    { label: "Joining date", value: t.joiningDate ? formatDate(t.joiningDate) : "-" },
    {
      label: "Employment",
      value: view.archived ? (
        <StatusBadge status="archived" />
      ) : status === "active" ? (
        <StatusBadge status="active" />
      ) : (
        EMPLOYMENT_LABEL[status]
      ),
    },
  ];
  if (t.leavingDate) details.push({ label: "Leaving date", value: formatDate(t.leavingDate) });

  const contact: { label: string; value: React.ReactNode }[] = [
    { label: "Phone", value: dash(t.phone) },
    { label: "Email", value: dash(t.email) },
    { label: "Date of birth", value: t.dateOfBirth ? formatDate(t.dateOfBirth) : "-" },
    { label: "Address", value: dash(t.address) },
    { label: "Emergency contact", value: dash(t.emergencyContactName) },
    { label: "Emergency phone", value: dash(t.emergencyContactPhone) },
  ];
  if ("nationalIdNo" in t) contact.push({ label: "National ID", value: dash(t.nationalIdNo) });

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <SectionCard title="Employment">
        <KeyValueList items={details} />
      </SectionCard>
      <SectionCard title="Contact">
        <KeyValueList items={contact} />
      </SectionCard>

      <SectionCard
        title="Teaching load"
        description={load.session ? `Session ${load.session.name}` : "There is no current session"}
        className={view.isAdmin ? undefined : "lg:col-span-2"}
      >
        {load.classTeacherOf.length === 0 && load.subjects.length === 0 ? (
          <p className="text-sm text-muted-foreground">Not assigned to any section yet.</p>
        ) : (
          <div className="space-y-3 text-sm">
            {load.classTeacherOf.length > 0 && (
              <p>
                <span className="text-muted-foreground">Class teacher of: </span>
                {load.classTeacherOf.map((s) => `${s.className} ${s.name}`).join(", ")}
              </p>
            )}
            {load.subjects.length > 0 && (
              <p>
                <span className="text-muted-foreground">Subject sections: </span>
                {[...new Set(load.subjects.map((s) => `${s.className} ${s.sectionName}`))].join(", ")}
              </p>
            )}
          </div>
        )}
      </SectionCard>

      {view.isAdmin && (
        <SectionCard title="Login">
          {view.login ? (
            <KeyValueList
              items={[
                { label: "Username", value: mono(view.login.username) },
                { label: "Account", value: <StatusBadge status={view.login.status} /> },
                { label: "Password change pending", value: view.login.mustChangePassword ? "Yes" : "No" },
                { label: "Last sign-in", value: view.login.lastLoginAt ? formatDateTime(view.login.lastLoginAt) : "Never" },
              ]}
            />
          ) : (
            <p className="text-sm text-muted-foreground">This teacher has no login.</p>
          )}
        </SectionCard>
      )}
    </div>
  );
}

import { KeyValueList, SectionCard } from "@/components/shared/section-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatDate, formatDateTime } from "@/lib/dates";
import type { getStudentForView } from "./queries";
import { GENDER_LABEL } from "./schemas";

type View = NonNullable<Awaited<ReturnType<typeof getStudentForView>>>;

const dash = (v: string | null | undefined) => (v ? v : "-");
const mono = (v: string | null | undefined) => <span className="font-mono text-xs">{v ?? "-"}</span>;

type Row = { label: string; value: React.ReactNode };
/** Keeps only the rows whose value is defined: a hidden field is never rendered. */
const present = (items: [string, React.ReactNode | undefined][]): Row[] =>
  items.filter(([, v]) => v !== undefined).map(([label, value]) => ({ label, value }));

/**
 * One profile for every role. Restricted fields were already REMOVED from the
 * object by the query, so rows are built only from what is present.
 */
export function ProfileView({ view }: { view: View }) {
  const { student: s, family: f, enrollment, level } = view;

  const personal = present([
    ["Student ID", mono(s.studentCode)],
    ["Admission no.", mono(s.admissionNo)],
    ["Gender", s.gender ? (GENDER_LABEL[s.gender as keyof typeof GENDER_LABEL] ?? s.gender) : "-"],
    ["Date of birth", s.dateOfBirth ? formatDate(s.dateOfBirth) : "-"],
    ["Blood group", dash(s.bloodGroup)],
    ["Religion", dash(s.religion)],
    ["Nationality", dash(s.nationality)],
    ["Phone", dash(s.phone)],
    ["Admission date", s.admissionDate ? formatDate(s.admissionDate) : "-"],
    ["Birth registration no.", level === "admin" ? dash(s.birthRegistrationNo) : undefined],
  ]);

  const school = present([
    ["Class", enrollment ? enrollment.className : "Not placed"],
    ["Section", enrollment ? enrollment.sectionName : "-"],
    ["Roll", enrollment?.rollNo ?? "-"],
    ["Status", <StatusBadge key="s" status={view.archived ? "archived" : (s.status ?? "active")} />],
  ]);

  const guardian = present([
    ["Father", dash(f.fatherName)],
    ["Mother", dash(f.motherName)],
    ["Guardian", f.guardianName ? `${f.guardianName}${f.guardianRelationship ? ` (${f.guardianRelationship})` : ""}` : "-"],
    ["Guardian phone", "guardianPhone" in f ? dash(f.guardianPhone) : undefined],
    ["Alternative phone", "guardianAltPhone" in f ? dash(f.guardianAltPhone) : undefined],
    ["Guardian address", "guardianAddress" in f ? dash(f.guardianAddress) : undefined],
    ["Emergency contact", "emergencyContactName" in f ? dash(f.emergencyContactName) : undefined],
    ["Emergency phone", "emergencyContactPhone" in f ? dash(f.emergencyContactPhone) : undefined],
  ]);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <SectionCard title="Personal details">
        <KeyValueList items={personal} />
        {(s.presentAddress || s.permanentAddress) && (
          <div className="mt-3 space-y-2 border-t pt-3 text-sm">
            {s.presentAddress && (
              <p>
                <span className="text-muted-foreground">Present address: </span>
                {s.presentAddress}
              </p>
            )}
            {s.permanentAddress && (
              <p>
                <span className="text-muted-foreground">Permanent address: </span>
                {s.permanentAddress}
              </p>
            )}
          </div>
        )}
      </SectionCard>

      <div className="space-y-4">
        <SectionCard title="School">
          <KeyValueList items={school} />
        </SectionCard>
        <SectionCard title="Family">
          <KeyValueList items={guardian} />
          {level === "admin" && view.siblings.length > 0 && (
            <p className="mt-3 border-t pt-3 text-sm">
              <span className="text-muted-foreground">Siblings: </span>
              {view.siblings.map((x) => `${x.fullName} (${x.studentCode})`).join(", ")}
            </p>
          )}
        </SectionCard>
      </div>

      {level === "admin" && (
        <>
          <SectionCard title="Previous school and notes">
            <KeyValueList
              items={[
                { label: "School", value: dash(s.previousSchoolName) },
                { label: "Class completed", value: dash(s.previousClass) },
                { label: "Transfer certificate", value: dash(s.previousSchoolTcNo) },
                { label: "Notes", value: dash(s.previousSchoolNotes) },
                { label: "Internal notes", value: dash(s.internalNotes) },
                { label: "Family notes", value: dash(f.notes) },
              ]}
            />
          </SectionCard>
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
              <p className="text-sm text-muted-foreground">This student has no login.</p>
            )}
          </SectionCard>
        </>
      )}
    </div>
  );
}

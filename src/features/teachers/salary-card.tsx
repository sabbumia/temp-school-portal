import { SectionCard } from "@/components/shared/section-card";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import type { listSalaries } from "./salary";
import { SalaryDialog } from "./salary-dialog";

type Salaries = Awaited<ReturnType<typeof listSalaries>>;

/** Admin-only salary history. Rendered only when the salary feature flag is on. */
export function SalaryCard({ teacherId, rows, today }: { teacherId: string; rows: Salaries; today: string }) {
  return (
    <SectionCard title="Salary history" description="Newest first. Records are never edited." className="mt-4">
      <div className="mb-3 flex justify-end">
        <SalaryDialog teacherId={teacherId} today={today} />
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No salary records yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pr-4 font-medium">From</th>
                <th className="py-2 pr-4 text-right font-medium">Basic</th>
                <th className="py-2 pr-4 text-right font-medium">Allowances</th>
                <th className="py-2 pr-4 text-right font-medium">Deductions</th>
                <th className="py-2 text-right font-medium">Net</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                // Cents arithmetic keeps decimal amounts exact.
                const cents = (v: string) => Math.round(Number(v) * 100);
                const net = (cents(r.basicAmount) + cents(r.allowances) - cents(r.deductions)) / 100;
                return (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="py-2 pr-4">{formatDate(r.effectiveFrom)}</td>
                    <td className="tabular py-2 pr-4 text-right">{formatMoney(r.basicAmount)}</td>
                    <td className="tabular py-2 pr-4 text-right">{formatMoney(r.allowances)}</td>
                    <td className="tabular py-2 pr-4 text-right">{formatMoney(r.deductions)}</td>
                    <td className="tabular py-2 text-right font-medium">{formatMoney(net)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
}

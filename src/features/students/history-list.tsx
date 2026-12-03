import { SectionCard } from "@/components/shared/section-card";
import { formatDate } from "@/lib/dates";
import type { getStudentHistory } from "./queries";

type History = Awaited<ReturnType<typeof getStudentHistory>>;

const EVENT_LABEL: Record<string, string> = {
  admission: "Admitted",
  section_change: "Section changed",
  status_change: "Marked inactive",
  graduation: "Graduated",
  transfer_out: "Transferred out",
  readmission: "Readmitted",
};

export function HistoryList({ history }: { history: History }) {
  return (
    <SectionCard title="History" description="Admission, moves and status changes" className="lg:col-span-2">
      {history.length === 0 ? (
        <p className="text-sm text-muted-foreground">No history yet.</p>
      ) : (
        <ul className="divide-y text-sm">
          {history.map((h) => (
            <li key={h.id} className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0 sm:flex-row sm:justify-between">
              <span>
                <span className="font-medium">{EVENT_LABEL[h.eventType] ?? h.eventType}</span>
                {h.from || h.to ? ` · ${h.from ?? "-"} to ${h.to ?? "-"}` : ""}
                {h.details ? ` · ${h.details}` : ""}
              </span>
              <span className="text-xs text-muted-foreground">
                {formatDate(h.eventDate)}
                {h.by ? ` · ${h.by}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

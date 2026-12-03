import { Pin } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDateTime } from "@/lib/dates";
import type { NoticeRow } from "@/features/notices/visibility";

const TYPE_STYLE: Record<string, string> = {
  urgent: "bg-destructive/10 text-destructive",
  exam: "bg-info/15 text-info",
  fee: "bg-warning/25 text-warning-foreground dark:text-warning",
  event: "bg-success/15 text-success",
  holiday: "bg-success/15 text-success",
  general: "bg-muted text-muted-foreground",
};

/** Compact notice list shared by the Teacher and Student dashboards. */
export function NoticeList({ notices }: { notices: NoticeRow[] }) {
  if (notices.length === 0) {
    return <EmptyState title="No notices" description="Notices addressed to you will appear here." />;
  }
  return (
    <ul className="divide-y">
      {notices.map((n) => (
        <li key={n.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
          <div className="flex items-center gap-2">
            {n.isPinned && <Pin className="size-3.5 shrink-0 text-primary" aria-label="Pinned" />}
            <p className="min-w-0 truncate text-sm font-medium">{n.title}</p>
            <span
              className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${TYPE_STYLE[n.noticeType] ?? TYPE_STYLE.general}`}
            >
              {n.noticeType}
            </span>
          </div>
          <p className="line-clamp-2 text-xs text-muted-foreground">{n.body}</p>
          <p className="text-[11px] text-muted-foreground">{formatDateTime(n.publishAt ?? n.createdAt)}</p>
        </li>
      ))}
    </ul>
  );
}

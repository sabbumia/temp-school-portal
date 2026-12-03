"use client";

import { useState, useTransition } from "react";
import { Plus, Send, Archive } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { publishNoticeAction, archiveNoticeAction } from "./actions";
import { NoticeForm } from "./notice-form";
import type { listNotices } from "./queries";
import type { classOptions, sectionOptions } from "@/features/academic/queries";

type NoticeRow = Awaited<ReturnType<typeof listNotices>>[number];

export function NoticeList({ notices, classes, sections }: { notices: NoticeRow[]; classes: Awaited<ReturnType<typeof classOptions>>; sections: Awaited<ReturnType<typeof sectionOptions>> }) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  function publish(id: string) { startTransition(async () => { const r = await publishNoticeAction({ id }); if (r.ok) toast.success("Published"); else toast.error(r.message); }); }
  function archive(id: string) { startTransition(async () => { const r = await archiveNoticeAction({ id }); if (r.ok) toast.success("Archived"); else toast.error(r.message); }); }

  return (
    <div className="space-y-4">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={<Button><Plus className="size-4" /> New notice</Button>} />
        <DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>New notice</DialogTitle></DialogHeader><NoticeForm classes={classes} sections={sections} onDone={() => setOpen(false)} /></DialogContent>
      </Dialog>
      <div className="space-y-3">
        {notices.map((n) => (
          <div key={n.id} className="rounded-lg border p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2"><h3 className="font-medium">{n.title}</h3><Badge variant="outline">{n.noticeType}</Badge><Badge variant={n.status === "published" ? "default" : "secondary"}>{n.status}</Badge></div>
                <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{n.body}</p>
              </div>
              <div className="flex gap-1 shrink-0">
                {n.status === "draft" && <Button variant="outline" size="sm" onClick={() => publish(n.id)} disabled={pending}><Send className="size-4" /> Publish</Button>}
                {n.status === "published" && <Button variant="outline" size="sm" onClick={() => archive(n.id)} disabled={pending}><Archive className="size-4" /> Archive</Button>}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

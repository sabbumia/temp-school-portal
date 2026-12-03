"use client";

import { useTransition } from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { deleteDocumentAction } from "./actions";
import type { listDocuments } from "./queries";

type DocRow = Awaited<ReturnType<typeof listDocuments>>[number];

export function DocumentList({ documents }: { documents: DocRow[] }) {
  const [pending, startTransition] = useTransition();

  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left"><tr><th className="px-3 py-2">Title</th><th className="px-3 py-2">Category</th><th className="px-3 py-2">Owner</th><th className="px-3 py-2">File</th><th className="px-3 py-2">Issued</th><th className="px-3 py-2"></th></tr></thead>
        <tbody>
          {documents.map((d) => (
            <tr key={d.id} className="border-t">
              <td className="px-3 py-2 font-medium">{d.title}</td>
              <td className="px-3 py-2"><Badge variant="outline">{d.category}</Badge></td>
              <td className="px-3 py-2">{d.studentName ?? d.teacherName ?? "-"}</td>
              <td className="px-3 py-2"><Link href={`/api/files/${d.fileId}`} className="text-primary hover:underline text-xs" target="_blank">{d.fileName}</Link></td>
              <td className="px-3 py-2">{d.issuedOn ?? "-"}</td>
              <td className="px-3 py-2"><Button variant="ghost" size="icon" onClick={() => { if (confirm("Delete?")) startTransition(async () => { const r = await deleteDocumentAction({ id: d.id }); if (r.ok) toast.success("Deleted"); else toast.error(r.message); }); }}><Trash2 className="size-4 text-destructive" /></Button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

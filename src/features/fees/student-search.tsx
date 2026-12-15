"use client";

import { useState, useTransition } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchStudentForPaymentQuery } from "./query-actions";

type Student = { id: string; fullName: string; studentCode: string; className: string; sectionName: string };

export function StudentSearch({ onSelect }: { onSelect: (s: Student) => void }) {
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Student[]>([]);

  function search() {
    if (!query.trim()) return;
    startTransition(async () => {
      try {
        setResults(await searchStudentForPaymentQuery({ query: query.trim() }));
      } catch {
        toast.error("Could not search students.");
      }
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input placeholder="Search by name or student ID" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search()} />
        <Button onClick={search} disabled={pending}><Search className="size-4" /></Button>
      </div>
      {results.length > 0 && (
        <div className="rounded-lg border divide-y">
          {results.map((s) => (
            <button key={s.id} className="w-full text-left px-4 py-2 hover:bg-muted" onClick={() => onSelect(s)}>
              <span className="font-medium">{s.fullName}</span>
              <span className="ml-2 text-xs text-muted-foreground">{s.studentCode} · {s.className} {s.sectionName}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

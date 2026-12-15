"use client";

import { useState, useTransition } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { executeRolloverAction } from "./rollover-action";
import { PROMOTION_OUTCOMES, type PromotionOutcome } from "./rollover-types";
import { studentsForPromotionQuery } from "./query-actions";
import type { listSessions } from "./queries";
import type { enrollmentCountsByClass, studentsForPromotion } from "./queries2";

type CountRow = Awaited<ReturnType<typeof enrollmentCountsByClass>>[number];
type StudentRow = Awaited<ReturnType<typeof studentsForPromotion>>[number];

export function RolloverWizard({ sessions, currentSession, counts }: { sessions: Awaited<ReturnType<typeof listSessions>>; currentSession: { id: string; name: string } | null; counts: CountRow[] }) {
  const [pending, startTransition] = useTransition();
  const [targetId, setTargetId] = useState("");
  const [step, setStep] = useState<"select" | "review" | "done">("select");
  const [students, setStudents] = useState<Record<string, StudentRow[]>>({});
  const [decisions, setDecisions] = useState<Record<string, PromotionOutcome>>({});
  const [result, setResult] = useState<{ promoted: number; repeated: number; graduated: number; transferred: number } | null>(null);

  async function loadStudents() {
    const all: Record<string, StudentRow[]> = {};
    try {
      for (const c of counts) {
        if (c.total === 0) continue;
        all[c.classId] = await studentsForPromotionQuery({ sessionId: currentSession!.id, classId: c.classId });
      }
    } catch {
      toast.error("Could not load students for review.");
      return;
    }
    setStudents(all);
    const d: Record<string, PromotionOutcome> = {};
    for (const c of counts) {
      for (const s of all[c.classId] ?? []) {
        d[s.enrollmentId] = c.promotesToClassId ? "promote" : "graduate";
      }
    }
    setDecisions(d);
    setStep("review");
  }

  function confirm() {
    if (!currentSession || !targetId) return;
    startTransition(async () => {
      const r = await executeRolloverAction({
        sourceSessionId: currentSession.id, targetSessionId: targetId,
        decisions: Object.entries(decisions).map(([enrollmentId, outcome]) => ({ enrollmentId, outcome })),
      });
      if (r.ok) { setResult(r.data); setStep("done"); toast.success("Rollover complete"); }
      else toast.error(r.message);
    });
  }

  if (!currentSession) return <Alert><AlertDescription>There is no current session. Set one first on the Sessions page.</AlertDescription></Alert>;

  if (step === "done" && result) {
    return (
      <div className="space-y-4">
        <Alert><AlertDescription>Rollover complete: {result.promoted} promoted, {result.repeated} repeated, {result.graduated} graduated, {result.transferred} transferred.</AlertDescription></Alert>
        <Button onClick={() => { setStep("select"); setResult(null); setStudents({}); setDecisions({}); }}>Start another rollover</Button>
      </div>
    );
  }

  if (step === "review") {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="font-medium">{currentSession.name}</span> <ArrowRight className="size-4" /> <span className="font-medium">{sessions.find((s) => s.id === targetId)?.name ?? targetId}</span>
        </div>
        {counts.filter((c) => c.total > 0).map((c) => (
          <div key={c.classId} className="rounded-lg border">
            <div className="bg-muted/50 px-4 py-2 font-medium">{c.className} ({c.total} students)</div>
            <div className="divide-y">
              {(students[c.classId] ?? []).map((s) => (
                <div key={s.enrollmentId} className="flex items-center justify-between gap-3 px-4 py-2">
                  <div><span className="font-medium">{s.fullName}</span><span className="ml-2 text-xs text-muted-foreground">{s.studentCode} · Roll {s.rollNo} · {s.sectionName}</span></div>
                  <Select value={decisions[s.enrollmentId] ?? "promote"} onValueChange={(v) => setDecisions((prev) => ({ ...prev, [s.enrollmentId]: v as PromotionOutcome }))}>
                    <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                    <SelectContent>{PROMOTION_OUTCOMES.map((o) => <SelectItem key={o} value={o}>{o.replace("_", " ")}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              ))}
            </div>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <Button onClick={confirm} disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Confirm rollover</Button>
          <Button variant="outline" onClick={() => setStep("select")}>Back</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md space-y-4">
      <p className="text-sm text-muted-foreground">Choose the target session. Classes, sections and class-subjects will be copied from the current session ({currentSession.name}).</p>
      <div>
        <label className="text-sm font-medium">Target session</label>
        <Select value={targetId} onValueChange={(v) => setTargetId(v ?? "")}>
          <SelectTrigger><SelectValue placeholder="Choose a session" /></SelectTrigger>
          <SelectContent>{sessions.filter((s) => s.id !== currentSession.id).map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {counts.length === 0 && <Alert><AlertDescription>No active classes with students in the current session.</AlertDescription></Alert>}
      <Button onClick={loadStudents} disabled={!targetId || counts.length === 0}>Review students</Button>
    </div>
  );
}

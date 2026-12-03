"use client";

import { useState } from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import type { classListReport, feeCollectionReport } from "./queries";
import type { listSessions, classOptions, sectionOptions } from "@/features/academic/queries";

type ClassListRow = Awaited<ReturnType<typeof classListReport>>[number];
type FeeRow = Awaited<ReturnType<typeof feeCollectionReport>>[number];

export function ReportsView({ classList, feeCollection, sessions, classes, sections }: { classList: ClassListRow[]; feeCollection: FeeRow[]; sessions: Awaited<ReturnType<typeof listSessions>>; classes: Awaited<ReturnType<typeof classOptions>>; sections: Awaited<ReturnType<typeof sectionOptions>> }) {
  const [tab, setTab] = useState<"class" | "fees" | "attendance">("class");

  const classColumns: Column<ClassListRow>[] = [
    { key: "roll", header: "Roll", cell: (r) => r.rollNo ?? "-" },
    { key: "name", header: "Student", mobile: "primary", cell: (r) => <span className="font-medium">{r.studentName}</span> },
    { key: "code", header: "Student ID", cell: (r) => <span className="font-mono text-xs">{r.studentCode}</span> },
    { key: "class", header: "Class", cell: (r) => `${r.className} ${r.sectionName}` },
    { key: "phone", header: "Guardian phone", cell: (r) => r.guardianPhone ?? "-" },
  ];

  const feeColumns: Column<FeeRow>[] = [
    { key: "receipt", header: "Receipt", cell: (r) => <span className="font-mono text-xs">{r.receiptNo}</span> },
    { key: "student", header: "Student", mobile: "primary", cell: (r) => r.studentName },
    { key: "date", header: "Date", cell: (r) => r.paymentDate },
    { key: "amount", header: "Amount", cell: (r) => r.amount },
    { key: "method", header: "Method", cell: (r) => r.methodName },
  ];

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button onClick={() => setTab("class")} className={`px-3 py-1.5 rounded text-sm ${tab === "class" ? "bg-primary text-primary-foreground" : "bg-muted"}`}>Class list</button>
        <button onClick={() => setTab("fees")} className={`px-3 py-1.5 rounded text-sm ${tab === "fees" ? "bg-primary text-primary-foreground" : "bg-muted"}`}>Fee collection</button>
        <button onClick={() => setTab("attendance")} className={`px-3 py-1.5 rounded text-sm ${tab === "attendance" ? "bg-primary text-primary-foreground" : "bg-muted"}`}>Attendance</button>
      </div>
      {tab === "class" && <DataTable columns={classColumns} rows={classList} rowKey={(r) => r.studentCode} emptyTitle="No students" emptyDescription="No active students in the current session." />}
      {tab === "fees" && <DataTable columns={feeColumns} rows={feeCollection} rowKey={(r) => r.receiptNo} emptyTitle="No payments" emptyDescription="No payments in the last 30 days." />}
    </div>
  );
}

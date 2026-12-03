"use client";

import { useState, useTransition } from "react";
import { Loader2, Search } from "lucide-react";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchFamilyAction } from "./actions";

export interface FamilyChoice {
  id: string;
  guardianPhone: string;
  fatherName: string | null;
  motherName: string | null;
  guardianName: string | null;
  children: { name: string; code: string }[];
}

const familyLabel = (f: FamilyChoice) =>
  [f.fatherName, f.motherName, f.guardianName].filter(Boolean).join(" / ") || "Family";

/**
 * Admission step: find the family by guardian phone so a sibling joins the
 * existing family record instead of creating a second one (blueprint 6.3).
 */
export function FamilyPicker({
  selected,
  onSelect,
}: {
  selected: FamilyChoice | null;
  onSelect: (family: FamilyChoice | null) => void;
}) {
  const [phone, setPhone] = useState("");
  const [results, setResults] = useState<FamilyChoice[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function search() {
    setError(null);
    startTransition(async () => {
      const result = await searchFamilyAction({ phone });
      if (!result.ok) {
        setResults(null);
        setError(result.fieldErrors?.phone?.[0] ?? result.message);
        return;
      }
      setResults(result.data);
    });
  }

  if (selected) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 p-3 text-sm">
        <div>
          <p className="font-medium">{familyLabel(selected)}</p>
          <p className="text-muted-foreground">
            {selected.guardianPhone}
            {selected.children.length > 0 && ` · ${selected.children.map((c) => c.name).join(", ")}`}
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => onSelect(null)}>
          Choose another
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <FormField id="family-phone" label="Guardian phone" hint="Type at least 5 digits, then search." error={error ?? undefined}>
        <div className="flex gap-2">
          <Input
            id="family-phone"
            value={phone}
            inputMode="tel"
            autoComplete="off"
            onChange={(e) => setPhone(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                search();
              }
            }}
          />
          <Button type="button" variant="outline" onClick={search} disabled={pending || phone.trim().length < 5}>
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Search className="size-4" aria-hidden />}
            Search
          </Button>
        </div>
      </FormField>
      {results && results.length === 0 && (
        <p className="text-sm text-muted-foreground">No family with that phone. Switch to &quot;New family&quot; to add one.</p>
      )}
      {results && results.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {results.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
              <div>
                <p className="font-medium">{familyLabel(f)}</p>
                <p className="text-muted-foreground">
                  {f.guardianPhone}
                  {f.children.length > 0 ? ` · ${f.children.map((c) => `${c.name} (${c.code})`).join(", ")}` : " · no students yet"}
                </p>
              </div>
              <Button type="button" size="sm" onClick={() => onSelect(f)}>
                Use this family
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

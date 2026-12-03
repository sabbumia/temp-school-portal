"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { saveSettingAction } from "./actions";

export interface SettingItem {
  key: string;
  label: string;
  help: string;
  group: string;
  editable: boolean;
  kind: "boolean" | "number" | "text" | "weekdays";
  value: boolean | number | string | number[];
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function SettingRow({ item }: { item: SettingItem }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState<boolean | number | string | number[]>(item.value);
  const [error, setError] = useState<string | null>(null);

  const changed = JSON.stringify(draft) !== JSON.stringify(item.value);

  function save(value: unknown) {
    setError(null);
    startTransition(async () => {
      const result = await saveSettingAction({ key: item.key, value });
      if (!result.ok) {
        setError(result.fieldErrors?.value?.[0] ?? result.message);
        setDraft(item.value);
        return;
      }
      toast.success(`${item.label} saved`);
      router.refresh();
    });
  }

  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 sm:max-w-md">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          {item.label}
          {!item.editable && <Lock className="size-3 text-muted-foreground" aria-label="Fixed by policy" />}
        </p>
        <p className="text-xs text-muted-foreground">{item.help}</p>
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2">
        {!item.editable ? (
          <span className="tabular rounded-md bg-muted px-2 py-1 text-sm">{String(item.value)}</span>
        ) : item.kind === "boolean" ? (
          <Switch
            checked={draft === true}
            disabled={pending}
            aria-label={item.label}
            onCheckedChange={(v) => {
              setDraft(v);
              save(v);
            }}
          />
        ) : item.kind === "weekdays" ? (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={item.label}>
            {DAYS.map((d, i) => {
              const day = i + 1;
              const on = (draft as number[]).includes(day);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  disabled={pending}
                  onClick={() =>
                    setDraft((prev) => {
                      const set = new Set(prev as number[]);
                      if (set.has(day)) set.delete(day);
                      else set.add(day);
                      return [...set].sort();
                    })
                  }
                  className={`h-9 min-w-11 rounded-md border px-2 text-xs font-medium ${on ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-accent"}`}
                >
                  {d}
                </button>
              );
            })}
            <Button size="sm" disabled={!changed || pending} onClick={() => save(draft)}>
              {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
              Save
            </Button>
          </div>
        ) : (
          <>
            <Input
              aria-label={item.label}
              type={item.kind === "number" ? "number" : "text"}
              value={String(draft)}
              disabled={pending}
              onChange={(e) => setDraft(item.kind === "number" ? Number(e.target.value) : e.target.value)}
              className="h-9 w-28"
            />
            <Button size="sm" disabled={!changed || pending} onClick={() => save(draft)}>
              {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
              Save
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

export function FeatureSettings({ items }: { items: SettingItem[] }) {
  const groups = new Map<string, SettingItem[]>();
  for (const i of items) groups.set(i.group, [...(groups.get(i.group) ?? []), i]);

  return (
    <div className="space-y-4">
      {[...groups.entries()].map(([group, list]) => (
        <section key={group} className="rounded-xl border bg-card">
          <h3 className="border-b px-4 py-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">{group}</h3>
          <ul className="divide-y px-4">
            {list.map((item) => (
              <SettingRow key={item.key} item={item} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { resetRoleDefaultsAction, updateRoleDefaultsAction } from "./actions";

export interface PermissionRow {
  key: string;
  module: string;
  description: string;
}

export interface RoleGridData {
  role: "teacher" | "student";
  /** Currently stored defaults. */
  selected: string[];
  /** Cannot be switched on for this role. */
  notGrantable: string[];
  /** Always on and cannot be switched off. */
  locked: string[];
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <span className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
      <Lock className="size-3" aria-hidden /> {children}
    </span>
  );
}

function RoleGrid({ rows, data }: { rows: PermissionRow[]; data: RoleGridData }) {
  const router = useRouter();
  const [selected, setSelected] = useState(() => new Set(data.selected));
  const initial = useMemo(() => new Set(data.selected), [data.selected]);
  const notGrantable = useMemo(() => new Set(data.notGrantable), [data.notGrantable]);
  const locked = useMemo(() => new Set(data.locked), [data.locked]);

  const modules = useMemo(() => {
    const map = new Map<string, PermissionRow[]>();
    for (const r of rows) map.set(r.module, [...(map.get(r.module) ?? []), r]);
    return [...map.entries()];
  }, [rows]);

  const dirty = selected.size !== initial.size || [...selected].some((k) => !initial.has(k));

  function toggle(key: string, on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {selected.size} of {rows.length - notGrantable.size} grantable permissions are on by default.
        </p>
        <div className="flex flex-wrap gap-2">
          <ConfirmDialog
            trigger={
              <Button variant="outline" size="sm">
                <RotateCcw className="size-4" aria-hidden /> Reset to shipped defaults
              </Button>
            }
            title={`Reset ${data.role} defaults?`}
            description="Restores the permission set the system shipped with. Per-user overrides are kept."
            confirmLabel="Reset defaults"
            requireReason
            onConfirm={async (reason) => {
              const result = await resetRoleDefaultsAction({ role: data.role, reason });
              if (!result.ok) return result.message;
              toast.success("Defaults reset");
              router.refresh();
            }}
          />
          <ConfirmDialog
            trigger={
              <Button size="sm" disabled={!dirty}>
                <Save className="size-4" aria-hidden /> Save changes
              </Button>
            }
            title={`Save ${data.role} defaults?`}
            description="The change applies to every user with this role on their next click."
            confirmLabel="Save"
            requireReason
            onConfirm={async (reason) => {
              const result = await updateRoleDefaultsAction({ role: data.role, permissions: [...selected], reason });
              if (!result.ok) return result.message;
              toast.success("Defaults saved");
              router.refresh();
            }}
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {modules.map(([module, items]) => (
          <fieldset key={module} className="rounded-xl border bg-card p-4">
            <legend className="px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              {module.replace(/_/g, " ")}
            </legend>
            <ul className="space-y-2">
              {items.map((p) => {
                const disabled = notGrantable.has(p.key) || locked.has(p.key);
                const id = `${data.role}-${p.key}`;
                return (
                  <li key={p.key} className="flex items-start gap-3">
                    <Checkbox
                      id={id}
                      checked={selected.has(p.key) || locked.has(p.key)}
                      disabled={disabled}
                      onCheckedChange={(v) => toggle(p.key, v === true)}
                      className="mt-0.5"
                    />
                    <label htmlFor={id} className={disabled ? "text-sm text-muted-foreground" : "text-sm"}>
                      <span className="font-mono text-xs">{p.key}</span>
                      <span className="block text-xs text-muted-foreground">{p.description}</span>
                      {locked.has(p.key) && <Note>Always on</Note>}
                      {notGrantable.has(p.key) && <Note>Not available to this role</Note>}
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        ))}
      </div>
    </div>
  );
}

export function RoleDefaultsGrid({ rows, roles }: { rows: PermissionRow[]; roles: RoleGridData[] }) {
  return (
    <Tabs defaultValue={roles[0].role}>
      <TabsList>
        {roles.map((r) => (
          <TabsTrigger key={r.role} value={r.role} className="capitalize">
            {r.role}
          </TabsTrigger>
        ))}
      </TabsList>
      {roles.map((r) => (
        <TabsContent key={r.role} value={r.role} className="mt-4">
          <RoleGrid rows={rows} data={r} />
        </TabsContent>
      ))}
    </Tabs>
  );
}

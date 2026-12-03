"use client";

import { useRouter } from "next/navigation";
import { Ban, CheckCircle2, Eraser, Lock } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { clearUserOverrideAction, setUserOverrideAction } from "./actions";

export interface OverrideRow {
  key: string;
  module: string;
  description: string;
  /** What the user can do right now after defaults and overrides. */
  effective: boolean;
  /** Where the effective value comes from. */
  source: "default" | "grant" | "deny" | "baseline" | "off";
  /** A grant is allowed for this permission and role. */
  grantable: boolean;
  /** The permission is part of the always-on baseline. */
  baseline: boolean;
  override: { effect: "grant" | "deny"; reason: string | null } | null;
}

const SOURCE_LABEL: Record<OverrideRow["source"], string> = {
  default: "Role default",
  grant: "Granted to this user",
  deny: "Denied for this user",
  baseline: "Always on",
  off: "Not granted",
};

export function OverridePanel({ userId, rows }: { userId: string; rows: OverrideRow[] }) {
  const router = useRouter();

  async function run(
    call: () => Promise<{ ok: true } | { ok: false; message: string }>,
    success: string,
  ): Promise<string | void> {
    const result = await call();
    if (!result.ok) return result.message;
    toast.success(success);
    router.refresh();
  }

  const modules = new Map<string, OverrideRow[]>();
  for (const r of rows) modules.set(r.module, [...(modules.get(r.module) ?? []), r]);

  return (
    <div className="space-y-4">
      {[...modules.entries()].map(([module, items]) => (
        <section key={module} className="rounded-xl border bg-card">
          <h3 className="border-b px-4 py-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            {module.replace(/_/g, " ")}
          </h3>
          <ul className="divide-y">
            {items.map((r) => (
              <li key={r.key} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-0.5">
                  <p className="flex items-center gap-2 text-sm">
                    {r.effective ? (
                      <CheckCircle2 className="size-4 shrink-0 text-success" aria-label="Allowed" />
                    ) : (
                      <Ban className="size-4 shrink-0 text-muted-foreground" aria-label="Not allowed" />
                    )}
                    <span className="font-mono text-xs">{r.key}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {r.description} · <span className="font-medium">{SOURCE_LABEL[r.source]}</span>
                  </p>
                  {r.override?.reason && (
                    <p className="text-xs text-muted-foreground">Reason: {r.override.reason}</p>
                  )}
                </div>

                {r.baseline ? (
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Lock className="size-3" aria-hidden /> Locked
                  </span>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {r.grantable && r.override?.effect !== "grant" && (
                      <ConfirmDialog
                        trigger={<Button variant="outline" size="sm">Grant</Button>}
                        title={`Grant ${r.key}?`}
                        description="Gives this user the permission in addition to their role defaults."
                        confirmLabel="Grant"
                        requireReason
                        onConfirm={(reason) =>
                          run(() => setUserOverrideAction({ userId, permission: r.key, effect: "grant", reason }), "Permission granted")
                        }
                      />
                    )}
                    {r.override?.effect !== "deny" && (
                      <ConfirmDialog
                        trigger={<Button variant="outline" size="sm">Deny</Button>}
                        title={`Deny ${r.key}?`}
                        description="A deny always wins over the role default and over any grant."
                        confirmLabel="Deny"
                        destructive
                        requireReason
                        onConfirm={(reason) =>
                          run(() => setUserOverrideAction({ userId, permission: r.key, effect: "deny", reason }), "Permission denied")
                        }
                      />
                    )}
                    {r.override && (
                      <ConfirmDialog
                        trigger={
                          <Button variant="ghost" size="sm">
                            <Eraser className="size-4" aria-hidden /> Clear override
                          </Button>
                        }
                        title={`Clear the override for ${r.key}?`}
                        description="The user goes back to the role default for this permission."
                        confirmLabel="Clear override"
                        requireReason
                        onConfirm={(reason) =>
                          run(() => clearUserOverrideAction({ userId, permission: r.key, reason }), "Override cleared")
                        }
                      />
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

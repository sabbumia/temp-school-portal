import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  PERMISSIONS,
  PERMISSION_KEYS,
  STUDENT_GRANTABLE,
  defaultPermissionsFor,
} from "@/lib/permissions";

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(full);
  }
  return out;
}

describe("permission catalogue", () => {
  it("has unique keys in module.action form", () => {
    expect(new Set(PERMISSION_KEYS).size).toBe(PERMISSION_KEYS.length);
    for (const k of PERMISSION_KEYS) expect(k).toMatch(/^[a-z_]+(\.[a-z_]+)+$/);
  });

  it("admin holds every permission", () => {
    expect(defaultPermissionsFor("admin")).toHaveLength(PERMISSIONS.length);
  });

  it("students get no management permission by default", () => {
    for (const k of defaultPermissionsFor("student")) {
      expect(STUDENT_GRANTABLE).toContain(k);
    }
  });

  it("teachers do not get admin-only permissions by default", () => {
    const t = defaultPermissionsFor("teacher");
    for (const k of [
      "students.create", "students.delete", "fees.collect", "users.manage",
      "permissions.manage", "settings.manage", "audit.view", "results.publish",
    ] as const) {
      expect(t).not.toContain(k);
    }
  });

  // Blueprint 8.2: "A test fails if code uses a key that is not in the catalogue."
  it("every permission key used in code exists in the catalogue", () => {
    const known = new Set<string>(PERMISSION_KEYS);
    const used = new Map<string, string>();
    const patterns = [
      /permission:\s*"([a-z_.]+)"/g,
      /requirePermission\(\s*"([a-z_.]+)"/g,
      /\bcan\([^,)]+,\s*"([a-z_.]+)"/g,
    ];
    for (const file of walk(path.resolve(__dirname, "../src"))) {
      if (file.endsWith(path.join("lib", "permissions.ts"))) continue;
      const text = readFileSync(file, "utf8");
      for (const re of patterns) {
        for (const m of text.matchAll(re)) used.set(m[1], file);
      }
    }
    const unknown = [...used].filter(([k]) => !known.has(k));
    expect(unknown, `Unknown permission keys: ${JSON.stringify(unknown)}`).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { formatDate, formatTime, isoWeekday, monthRange, todayIn } from "@/lib/dates";
import { formatMoney, formatPercent, initials } from "@/lib/format";
import { likePattern, parseListParams, totalPages } from "@/lib/list-params";
import { SETTING_DEFS, SETTING_KEYS, isSettingKey } from "@/lib/setting-defs";

describe("school-time dates", () => {
  it("computes today in the school's zone, not the server's", () => {
    // 20:30 UTC on 30 Nov is already 1 Dec in Dhaka (UTC+6).
    const instant = new Date("2026-11-30T20:30:00Z");
    expect(todayIn("Asia/Dhaka", instant)).toBe("2026-12-01");
    expect(todayIn("UTC", instant)).toBe("2026-11-30");
  });

  it("gives ISO weekdays, Monday=1 and Sunday=7", () => {
    expect(isoWeekday("2026-11-30")).toBe(1); // Monday
    expect(isoWeekday("2026-12-04")).toBe(5); // Friday
    expect(isoWeekday("2026-12-06")).toBe(7); // Sunday
  });

  it("returns month ranges, including the December rollover", () => {
    expect(monthRange("2026-11-30")).toEqual({ start: "2026-11-01", end: "2026-12-01" });
    expect(monthRange("2026-12-15")).toEqual({ start: "2026-12-01", end: "2027-01-01" });
  });

  it("formats dates and times", () => {
    expect(formatDate("2026-11-30")).toBe("30 Nov 2026");
    expect(formatDate(null)).toBe("-");
    expect(formatTime("09:00:00")).toBe("09:00");
  });
});

describe("formatting", () => {
  it("formats money from numeric strings without float drift", () => {
    expect(formatMoney("1234.5")).toContain("1,234.50");
    expect(formatMoney(null)).toContain("0.00");
    expect(formatMoney("abc")).toContain("0.00");
  });
  it("formats percentages and initials", () => {
    expect(formatPercent(93.456)).toBe("93.5%");
    expect(formatPercent(null)).toBe("-");
    expect(initials("School Administrator")).toBe("SA");
    expect(initials("  ")).toBe("?");
  });
});

describe("list parameters from the URL", () => {
  it("falls back to safe defaults for garbage", () => {
    const p = parseListParams({ page: "-4", size: "9999", q: ["a", "b"] });
    expect(p.page).toBe(1);
    expect(p.size).toBe(25);
    expect(p.q).toBe("a");
    expect(p.offset).toBe(0);
  });

  it("accepts the allowed page sizes and computes the offset", () => {
    const p = parseListParams({ page: "3", size: "50" });
    expect(p.size).toBe(50);
    expect(p.offset).toBe(100);
  });

  it("only accepts whitelisted filter values", () => {
    const defs = { role: ["admin", "teacher"] } as const;
    expect(parseListParams({ role: "teacher" }, defs).filters.role).toBe("teacher");
    expect(parseListParams({ role: "root'; drop table users;--" }, defs).filters.role).toBe("");
    expect(parseListParams({}, defs).filters.role).toBe("");
  });

  it("escapes LIKE wildcards so a search cannot match everything", () => {
    expect(likePattern("50%_x")).toBe("%50\\%\\_x%");
    expect(likePattern("a\\b")).toBe("%a\\\\b%");
  });

  it("never reports fewer than one page", () => {
    expect(totalPages(0, 25)).toBe(1);
    expect(totalPages(26, 25)).toBe(2);
  });
});

describe("settings registry", () => {
  it("every default satisfies its own schema", () => {
    for (const key of SETTING_KEYS) {
      expect(SETTING_DEFS[key].schema.safeParse(SETTING_DEFS[key].default).success, key).toBe(true);
    }
  });

  it("rejects invalid values", () => {
    expect(SETTING_DEFS["attendance.edit_window_days"].schema.safeParse(-1).success).toBe(false);
    expect(SETTING_DEFS["attendance.edit_window_days"].schema.safeParse(2.5).success).toBe(false);
    expect(SETTING_DEFS["school.weekly_holidays"].schema.safeParse([8]).success).toBe(false);
    expect(SETTING_DEFS["receipt.prefix"].schema.safeParse("bad prefix!").success).toBe(false);
    expect(SETTING_DEFS["fees.show_to_students"].schema.safeParse("yes").success).toBe(false);
  });

  it("security-policy settings are not editable", () => {
    for (const key of ["auth.staff_min_password", "auth.student_min_password", "upload.max_bytes", "school.timezone"] as const) {
      expect(SETTING_DEFS[key].editable, key).toBe(false);
    }
  });

  it("recognises only known keys", () => {
    expect(isSettingKey("fees.show_to_students")).toBe(true);
    expect(isSettingKey("__proto__")).toBe(false);
    expect(isSettingKey("nope")).toBe(false);
  });

  it("matches the keys the seed script writes", async () => {
    const { SETTINGS } = await import("../scripts/seed-data");
    expect(SETTINGS.map(([key]) => key).sort()).toEqual([...SETTING_KEYS].sort());
    for (const [key, value] of SETTINGS) {
      expect(isSettingKey(key)).toBe(true);
      expect(JSON.stringify(value), key).toBe(JSON.stringify(SETTING_DEFS[key as keyof typeof SETTING_DEFS].default));
    }
  });
});

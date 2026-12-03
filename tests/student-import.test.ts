import { describe, expect, it } from "vitest";
import { parseCsv } from "@/lib/csv";
import { findMatches, matchStudent, type ExistingStudent } from "@/features/students/duplicates";
import {
  STUDENT_IMPORT_COLUMNS,
  mapStudentRow,
  missingColumns,
  studentImportTemplate,
} from "@/features/students/import-rows";

const TODAY = "2026-11-30";

const base: Record<string, string> = {
  full_name: "Rahim Uddin",
  gender: "male",
  date_of_birth: "2015-03-21",
  guardian_phone: "01712345678",
  father_name: "Abdul Karim",
  class: "Class 5",
  section: "A",
};

describe("student import template", () => {
  it("parses back with every column and passes its own sample row", () => {
    const parsed = parseCsv(studentImportTemplate());
    expect(parsed.headers).toEqual([...STUDENT_IMPORT_COLUMNS]);
    expect(missingColumns(parsed.headers)).toEqual([]);
    const mapped = mapStudentRow(parsed.rows[0].line, parsed.rows[0].values, TODAY);
    expect(mapped.errors).toEqual([]);
    expect(mapped.input).not.toBeNull();
  });

  it("names the missing required columns", () => {
    expect(missingColumns(["full_name", "gender"])).toEqual(["date_of_birth", "guardian_phone"]);
  });
});

describe("mapStudentRow", () => {
  it("maps a good row with the admission defaults", () => {
    const m = mapStudentRow(2, base, TODAY);
    expect(m.errors).toEqual([]);
    expect(m.input?.admissionDate).toBe(TODAY);
    expect(m.input?.guardian.emergencyContactPhone).toBe("01712345678");
    expect(m.classLabel).toBe("Class 5");
    expect(m.sectionLabel).toBe("A");
  });

  it("accepts day-first dates and short gender words", () => {
    const m = mapStudentRow(2, { ...base, date_of_birth: "21/03/2015", gender: "F", admission_date: "01-01-2026" }, TODAY);
    expect(m.errors).toEqual([]);
    expect(m.input?.dateOfBirth).toBe("2015-03-21");
    expect(m.input?.gender).toBe("female");
    expect(m.input?.admissionDate).toBe("2026-01-01");
  });

  it("reports problems by column name and returns no input", () => {
    const m = mapStudentRow(5, { ...base, date_of_birth: "99/99/2015", guardian_phone: "123" }, TODAY);
    expect(m.input).toBeNull();
    expect(m.errors.some((e) => e.startsWith("date_of_birth:"))).toBe(true);
    expect(m.errors.some((e) => e.startsWith("guardian_phone:"))).toBe(true);
  });

  it("flags a missing name", () => {
    const m = mapStudentRow(3, { ...base, full_name: "" }, TODAY);
    expect(m.input).toBeNull();
    expect(m.errors.length).toBeGreaterThan(0);
  });

  it("gives siblings the same family key and other guardians a different one", () => {
    const a = mapStudentRow(2, base, TODAY);
    const b = mapStudentRow(3, { ...base, full_name: "Karim Uddin", guardian_phone: "+880 1712-345678" }, TODAY);
    const c = mapStudentRow(4, { ...base, guardian_phone: "01899999999" }, TODAY);
    expect(b.familyKey).toBe(a.familyKey);
    expect(c.familyKey).not.toBe(a.familyKey);
  });
});

const existing: ExistingStudent = {
  id: "s1",
  studentCode: "STD-2025-0001",
  fullName: "Rahim Uddin",
  dateOfBirth: "2015-03-21",
  birthRegistrationNo: "20151234567890123",
  familyId: "f1",
  guardianPhone: "01712345678",
  guardianAltPhone: null,
  archived: false,
};

const probe = {
  fullName: "Rahim Uddin",
  dateOfBirth: "2015-03-21",
  guardianPhone: "01700000000",
  birthRegistrationNo: "",
};

describe("duplicate rules", () => {
  it("blocks on the same birth registration number", () => {
    const m = matchStudent({ ...probe, fullName: "Someone Else", dateOfBirth: "2014-01-01", birthRegistrationNo: "20151234567890123" }, existing);
    expect(m?.severity).toBe("hard");
    expect(m?.kind).toBe("birth_registration");
  });

  it("ignores an archived student for the hard birth registration rule", () => {
    const m = matchStudent({ ...probe, fullName: "Someone Else", dateOfBirth: "2014-01-01", birthRegistrationNo: "20151234567890123" }, { ...existing, archived: true });
    expect(m).toBeNull();
  });

  it("blocks the same child in the same family", () => {
    expect(matchStudent({ ...probe, familyId: "f1" }, existing)?.kind).toBe("same_family_child");
  });

  it("warns on a similar name with the same birth date", () => {
    const m = matchStudent({ ...probe, fullName: "Rahim Udin" }, existing);
    expect(m?.severity).toBe("soft");
    expect(m?.kind).toBe("name_and_birth_date");
  });

  it("warns on a similar name with the same guardian phone, matching across formats", () => {
    const m = matchStudent(
      { ...probe, fullName: "Rahim Uddin", dateOfBirth: "2012-05-05", guardianPhone: "+8801712345678" },
      existing,
    );
    expect(m?.kind).toBe("name_and_guardian_phone");
  });

  it("does not flag different people", () => {
    expect(matchStudent({ ...probe, fullName: "Fatema Begum", dateOfBirth: "2012-05-05" }, existing)).toBeNull();
  });

  it("does not match a different name that merely shares a phone with a short number", () => {
    expect(matchStudent({ ...probe, fullName: "Fatema Begum", dateOfBirth: "2012-05-05", guardianPhone: "01712345678" }, existing)).toBeNull();
  });

  it("lists hard matches before soft ones", () => {
    const other: ExistingStudent = { ...existing, id: "s2", studentCode: "STD-2025-0002", birthRegistrationNo: null, fullName: "Rahim Udin" };
    const out = findMatches({ ...probe, birthRegistrationNo: "20151234567890123" }, [other, existing]);
    expect(out.map((m) => m.severity)).toEqual(["hard", "soft"]);
  });
});

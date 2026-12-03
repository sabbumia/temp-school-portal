/**
 * Small, strict CSV reader for the bulk imports (blueprint 5.2). Pure, so it is
 * unit-tested. Handles quoted fields, doubled quotes, commas and line breaks
 * inside quotes, CRLF, and a leading byte-order mark (Excel adds one).
 */

export const CSV_MAX_BYTES = 1024 * 1024; // 1 MB
export const CSV_MAX_ROWS = 500;

export interface ParsedCsv {
  headers: string[];
  /** One record per data row, keyed by normalised header. `line` is the 1-based file line. */
  rows: { line: number; values: Record<string, string> }[];
}

export class CsvError extends Error {}

/** "Full Name", "full-name" and "FULL_NAME" all become "full_name". */
export function normaliseHeader(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "");
}

function splitRecords(text: string): { line: number; cells: string[] }[] {
  const records: { line: number; cells: string[] }[] = [];
  let cells: string[] = [];
  let cell = "";
  let inQuotes = false;
  let line = 1;
  let recordLine = 1;
  let touched = false;

  const endCell = () => {
    cells.push(cell);
    cell = "";
  };
  const endRecord = () => {
    endCell();
    // A completely empty line is skipped.
    if (!(cells.length === 1 && cells[0].trim() === "" && !touched)) records.push({ line: recordLine, cells });
    cells = [];
    touched = false;
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        if (ch === "\n") line++;
        cell += ch;
      }
      continue;
    }
    if (ch === '"' && cell === "") {
      inQuotes = true;
      touched = true;
    } else if (ch === ",") {
      touched = true;
      endCell();
    } else if (ch === "\r") {
      // handled with the following \n (or on its own)
      if (text[i + 1] !== "\n") {
        endRecord();
        line++;
        recordLine = line;
      }
    } else if (ch === "\n") {
      endRecord();
      line++;
      recordLine = line;
    } else {
      touched = true;
      cell += ch;
    }
  }
  if (inQuotes) throw new CsvError("A quoted value is never closed. Check for a stray quotation mark.");
  if (cell !== "" || cells.length > 0) endRecord();
  return records;
}

export function parseCsv(input: string, maxRows = CSV_MAX_ROWS): ParsedCsv {
  if (input.length > CSV_MAX_BYTES) throw new CsvError("The file is larger than 1 MB.");
  const text = input.replace(/^\uFEFF/, "");
  const records = splitRecords(text);
  if (records.length === 0) throw new CsvError("The file is empty.");

  const headers = records[0].cells.map(normaliseHeader);
  if (headers.some((h) => h === "")) throw new CsvError("Every column needs a heading in the first row.");
  const seen = new Set<string>();
  for (const h of headers) {
    if (seen.has(h)) throw new CsvError(`The column "${h}" appears twice.`);
    seen.add(h);
  }

  const dataRecords = records.slice(1);
  if (dataRecords.length === 0) throw new CsvError("The file has headings but no rows.");
  if (dataRecords.length > maxRows) throw new CsvError(`The file has ${dataRecords.length} rows. The limit is ${maxRows} per import.`);

  const rows = dataRecords.map((r) => {
    if (r.cells.length > headers.length && r.cells.slice(headers.length).some((c) => c.trim() !== "")) {
      throw new CsvError(`Line ${r.line} has more values than there are columns.`);
    }
    const values: Record<string, string> = {};
    headers.forEach((h, i) => {
      values[h] = (r.cells[i] ?? "").trim();
    });
    return { line: r.line, values };
  });
  return { headers, rows };
}

/** Turns a record into a CSV line, quoting where needed (used for the downloadable template). */
export function toCsvLine(cells: string[]): string {
  return cells.map((c) => (/[",\r\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",");
}

/**
 * Dates in imports: accepts 2015-03-21, 21/03/2015 and 21-03-2015 (day first, as
 * written in Bangladesh). Returns YYYY-MM-DD or null when it is not a real date.
 */
export function normaliseImportDate(value: string): string | null {
  const v = value.trim();
  let y: number, m: number, d: number;
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  if (match) {
    [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else {
    match = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(v);
    if (!match) return null;
    [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
  }
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

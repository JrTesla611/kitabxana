import { readFileSync, writeFileSync } from "node:fs";
import * as XLSX from "xlsx";
import { MONTHS, dueOf, fullName, monthName, type MonthReport } from "../shared/loans";
import type { Loan, LoanInput } from "../shared/types";

// Column layout of the library's sheet: Sinif | – | İnventar nöm | Ad Soyad | Kitabın adı | say | Verilmə | Qaytarılma | qeyd.
// Export keeps those positions and fills the blank column B with the student ID and adds the due date as J.
const COL = { cls: 0, studentId: 1, inv: 2, name: 3, title: 4, count: 5, given: 6, returned: 7, note: 8, due: 9 };
const HEADER = ["Sinif", "Şagird ID", "İnventar nöm", "Şagirdin adı və soyadı", "Kitabın adı", "say", "Verilmə tarixi", "Qaytarılma tarixi", "qeyd", "Qaytarma müddəti"];

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

type Parsed = { date: string; guessed: boolean } | null;

// Cells come as "15.09.2026" text, real dates, or Excel serial numbers. A mistyped year ("22.09.226")
// takes the workbook's usual year and is flagged, so a typo doesn't lose the row.
function toDate(v: unknown, year: number): Parsed {
  if (v instanceof Date && !isNaN(+v)) return { date: iso(v.getFullYear(), v.getMonth() + 1, v.getDate()), guessed: false };
  if (typeof v === "number") {
    const d = XLSX.SSF.parse_date_code(v);
    return d ? { date: iso(d.y, d.m, d.d), guessed: false } : null;
  }
  const m = String(v ?? "").trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (!m || +m[2] < 1 || +m[2] > 12 || +m[1] < 1 || +m[1] > 31) return null;
  const y = m[3].length === 4 ? +m[3] : m[3].length === 2 ? 2000 + +m[3] : year;
  return { date: iso(y, +m[2], +m[1]), guessed: m[3].length === 3 };
}

const text = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();
const dmy = (d: string | null) => (d ? d.split("-").reverse().join(".") : "");

export function parseWorkbook(path: string) {
  const wb = XLSX.read(readFileSync(path), { cellDates: true });
  const grids = wb.SheetNames.map((n) => XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[n], { header: 1, raw: true, defval: null }));

  // Most common 4-digit year among the loan dates, used to repair typos.
  const years = new Map<number, number>();
  for (const g of grids) for (const r of g) {
    const y = toDate(r[COL.given], 0);
    if (y && !y.guessed) years.set(+y.date.slice(0, 4), (years.get(+y.date.slice(0, 4)) ?? 0) + 1);
  }
  const year = [...years].sort((a, b) => b[1] - a[1])[0]?.[0] ?? new Date().getFullYear();

  const rows: LoanInput[] = [];
  let bad = 0;
  for (const g of grids) for (const r of g) {
    const full = text(r[COL.name]);
    if (!full || /şagird/i.test(full)) continue; // titles, headers, empty rows
    const given = toDate(r[COL.given], year);
    if (!given) { bad++; continue; }
    const returned = toDate(r[COL.returned], +given.date.slice(0, 4));
    const due = toDate(r[COL.due], +given.date.slice(0, 4));
    const fixed = [given, returned].some((d) => d?.guessed);
    const backwards = returned && returned.date < given.date;
    const [first, ...rest] = full.split(" ");
    rows.push({
      cls: text(r[COL.cls]).toLowerCase(),
      inv: text(r[COL.inv]),
      first,
      last: rest.join(" "),
      studentId: text(r[COL.studentId]),
      title: text(r[COL.title]),
      count: Number(r[COL.count]) || 1,
      given: given.date,
      due: due?.date ?? null,
      returned: returned?.date ?? null,
      note: [
        text(r[COL.note]),
        fixed ? `Tarix düzəldildi: ${[r[COL.given], r[COL.returned]].filter(Boolean).join(" / ")}` : "",
        backwards ? `Yoxlayın: qaytarılma tarixi verilmədən əvvəldir (${dmy(returned.date)})` : "",
      ].filter(Boolean).join(" · "),
    });
  }
  return { rows, bad, sheets: wb.SheetNames.length };
}

// Any table the screen is showing, as one sheet. Cells must be plain text or numbers.
export function writeTable(path: string, sheet: string, rows: unknown[][]) {
  const clean = rows.map((r) => r.map((c) => (typeof c === "number" ? c : String(c ?? ""))));
  const ws = XLSX.utils.aoa_to_sheet(clean);
  ws["!cols"] = (clean[0] ?? []).map((_, i) => ({ wch: Math.min(40, Math.max(6, ...clean.map((r) => String(r[i] ?? "").length + 2))) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheet.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Siyahı");
  writeFileSync(path, XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}

// One sheet per month, like the original file.
export function writeWorkbook(path: string, loans: Loan[]) {
  const wb = XLSX.utils.book_new();
  const byMonth = new Map<string, Loan[]>();
  for (const l of [...loans].sort((a, b) => a.given.localeCompare(b.given))) {
    const [y, m] = l.given.split("-");
    const k = `${MONTHS[+m - 1]} ${y}`;
    byMonth.set(k, [...(byMonth.get(k) ?? []), l]);
  }
  for (const [name, list] of byMonth) {
    const ws = XLSX.utils.aoa_to_sheet([
      HEADER,
      ...list.map((l) => [l.cls, l.studentId, l.inv, `${l.first} ${l.last}`.trim(), l.title, l.count, dmy(l.given), dmy(l.returned), l.note, dmy(l.due)]),
    ]);
    ws["!cols"] = [6, 10, 12, 26, 30, 5, 13, 13, 20, 13].map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
  }
  if (!byMonth.size) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([HEADER]), "Kitablar");
  writeFileSync(path, XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}

// Monthly report: summary, per-class, top books, the month's loans and everything overdue now.
export function writeReport(path: string, r: MonthReport) {
  const wb = XLSX.utils.book_new();
  const add = (name: string, rows: unknown[][], cols: number[]) => {
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = cols.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, name);
  };
  const t = r.totals;
  add("Xülasə", [
    [`Kitabxana hesabatı — ${monthName(r.month)}`], [],
    ["Verilən kitablar", t.given],
    ["Qaytarılan kitablar", t.returned],
    ["Verilib, hələ qaytarılmayıb", t.stillOut],
    ["Kitab götürən şagird sayı", t.students],
    ["Hazırda gecikən (bütün aylar)", t.lateNow],
  ], [38, 10]);
  if (!r.month) add("Aylar", [["Ay", "Verilən", "Qaytarılan"], ...r.months.map(([m, g, b]) => [monthName(m), g, b])], [18, 10, 12]);
  add("Siniflər", [["Sinif", "Verilən kitab"], ...r.byClass], [10, 14]);
  add("Ən çox oxunan", [["Kitabın adı", "Neçə dəfə"], ...r.topBooks], [36, 12]);
  add(r.month ? "Bu ayın siyahısı" : "Bütün siyahı", [
    ["Sinif", "Şagird", "İnventar nöm", "Kitabın adı", "Verilmə tarixi", "Qaytarılma tarixi"],
    ...r.given.map((l) => [l.cls, fullName(l), l.inv, l.title, dmy(l.given), dmy(l.returned)]),
  ], [8, 26, 12, 32, 14, 14]);
  add("Gecikənlər", [
    ["Sinif", "Şagird", "İnventar nöm", "Kitabın adı", "Verilmə tarixi", "Qaytarma müddəti"],
    ...r.late.map((l) => [l.cls, fullName(l), l.inv, l.title, dmy(l.given), dmy(dueOf(l))]),
  ], [8, 26, 12, 32, 14, 16]);
  writeFileSync(path, XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}

import type { Loan } from "./types";

export const LOAN_DAYS = 14;

const pad = (n: number) => String(n).padStart(2, "0");
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => iso(new Date());
export const addDays = (day: string, n: number) => {
  const d = new Date(day + "T00:00");
  d.setDate(d.getDate() + n);
  return iso(d);
};

// Old sheet rows have no due date; assume the standard loan period.
export const dueOf = (l: Loan) => l.due ?? addDays(l.given, LOAN_DAYS);

export type Status = "out" | "late" | "back";
export const statusOf = (l: Loan): Status => (l.returned ? "back" : dueOf(l) < today() ? "late" : "out");

// Column layout of exported lists. Same positions as the library's sheet, so an export imports back.
export const LIST_HEADER = ["Sinif", "Şagird ID", "İnventar nöm", "Şagirdin adı və soyadı", "Kitabın adı", "say", "Verilmə tarixi", "Qaytarılma tarixi", "qeyd", "Qaytarma müddəti", "Status"];
const dmy = (d: string | null) => (d ? d.split("-").reverse().join(".") : "");
const STATUS_LABEL: Record<Status, string> = { out: "Oxunur", late: "Gecikir", back: "Qaytarılıb" };
export const listRow = (l: Loan) =>
  [l.cls, l.studentId, l.inv, fullName(l), l.title, l.count, dmy(l.given), dmy(l.returned), l.note, dmy(dueOf(l)), STATUS_LABEL[statusOf(l)]];

export const fullName = (l: Pick<Loan, "first" | "last">) => `${l.first} ${l.last}`.trim();

export const MONTHS = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "İyun", "İyul", "Avqust", "Sentyabr", "Oktyabr", "Noyabr", "Dekabr"];
// "" means the whole period (every month).
export const monthName = (ym: string) => (ym ? `${MONTHS[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}` : "Bütün dövr");

const tally = (keys: string[]) => {
  const m = new Map<string, number>();
  for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "az"));
};

// Everything the report shows; month is "YYYY-MM", or "" for all months.
export function monthReport(loans: Loan[], month: string) {
  const given = loans.filter((l) => l.given.startsWith(month)).sort((a, b) => a.given.localeCompare(b.given));
  const returned = loans.filter((l) => l.returned?.startsWith(month));
  const stillOut = given.filter((l) => !l.returned);
  return {
    month,
    given,
    totals: {
      given: given.length,
      returned: returned.length,
      stillOut: stillOut.length,
      lateNow: loans.filter((l) => statusOf(l) === "late").length,
      students: new Set(given.map((l) => `${fullName(l).toLocaleLowerCase("az")}|${l.cls}`)).size,
    },
    byClass: tally(given.map((l) => l.cls || "—")),
    topBooks: tally(given.filter((l) => l.title).map((l) => l.title)).slice(0, 10),
    late: loans.filter((l) => statusOf(l) === "late").sort((a, b) => dueOf(a).localeCompare(dueOf(b))),
    // Month by month: [month, given, returned], oldest first.
    months: [...new Set(loans.flatMap((l) => [l.given.slice(0, 7), l.returned?.slice(0, 7) ?? ""]).filter(Boolean))]
      .sort()
      .map((m) => [m, loans.filter((l) => l.given.startsWith(m)).length, loans.filter((l) => l.returned?.startsWith(m)).length] as [string, number, number]),
  };
}
export type MonthReport = ReturnType<typeof monthReport>;

import { useEffect, useState } from "react";
import type { Api } from "../../shared/types";

declare global {
  interface Window { api: Api }
}
export const api = window.api;

// App version, shown on screen so the librarian can say which one she runs.
export function useVersion() {
  const [v, setV] = useState("");
  useEffect(() => { api.version().then(setV); }, []);
  return v;
}

export { LOAN_DAYS, addDays, dueOf, fullName, statusOf, today, type Status } from "../../shared/loans";
import { iso, type Status } from "../../shared/loans";

export const dmy = (d: string | null) => (d ? d.split("-").reverse().join(".") : "—");
// "5.11.2026" → "2026-11-05"; null when it isn't a real date.
export const parseDmy = (v: string) => {
  const m = v.trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (!m) return null;
  const [d, mo, y] = m.slice(1).map(Number);
  const date = new Date(y, mo - 1, d);
  return date.getMonth() === mo - 1 && date.getDate() === d ? iso(date) : null;
};


export const STATUS: Record<Status, [string, string]> = {
  out: ["Oxunur", "bg-brand/10 text-brand-ink"],
  late: ["Gecikir", "bg-bad/10 text-bad"],
  back: ["Qaytarılıb", "bg-line text-muted"],
};

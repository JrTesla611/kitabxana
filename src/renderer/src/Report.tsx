import { useMemo, useState } from "react";
import type { Loan } from "../../shared/types";
import { monthName, monthReport } from "../../shared/loans";
import { api, dmy, dueOf, fullName, today } from "./lib";

function Bars({ rows }: { rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  if (!rows.length) return <p className="text-[14px] text-faint">Məlumat yoxdur</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map(([label, n]) => (
        <li key={label} className="grid grid-cols-[minmax(0,10rem)_1fr_2.5rem] items-center gap-3 text-[14px]">
          <span className="truncate">{label}</span>
          <span className="h-2.5 rounded-full bg-bg"><span className="block h-full rounded-full bg-brand-ink" style={{ width: `${(n / max) * 100}%` }} /></span>
          <span className="text-right tabular-nums text-muted">{n}</span>
        </li>
      ))}
    </ul>
  );
}

export function Report({ loans, onToast }: { loans: Loan[]; onToast: (m: string) => void }) {
  // Every month that has activity, newest first, plus the current month.
  const months = useMemo(() => {
    const s = new Set([today().slice(0, 7), ...loans.map((l) => l.given.slice(0, 7))]);
    return [...s].sort().reverse();
  }, [loans]);
  const [month, setMonth] = useState(months[0]);
  const r = useMemo(() => monthReport(loans, month), [loans, month]);
  const t = r.totals;
  const save = async () => { if (await api.exportReport(month)) onToast("Hesabat saxlanıldı"); };

  const cards: [string, number, string?][] = [
    ["Verilən kitablar", t.given],
    ["Qaytarılan kitablar", t.returned],
    ["Hələ qaytarılmayıb", t.stillOut],
    ["Kitab götürən şagird", t.students],
    ["Hazırda gecikən", t.lateNow, "text-bad"],
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <select className="field w-auto py-2.5 pr-10" value={month} onChange={(e) => setMonth(e.target.value)}>
          <option value="">Bütün dövr (hamısı)</option>
          {months.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
        </select>
        <button className="btn-primary ml-auto" onClick={save}>Hesabatı Excel kimi saxla</button>
      </div>

      <div className="grid grid-cols-5 gap-px overflow-hidden rounded-2xl border border-line bg-line">
        {cards.map(([label, n, cls]) => (
          <div key={label} className="bg-surface px-6 py-5">
            <p className="text-[13px] text-muted">{label}</p>
            <p className={`mt-1 text-[32px] font-semibold tabular-nums tracking-[-0.02em] ${cls ?? ""}`}>{n}</p>
          </div>
        ))}
      </div>

      {!month && (
        <section className="card">
          <h3 className="mb-4 text-[16px] font-semibold">Aylar üzrə</h3>
          <table className="w-full text-left text-[14px]">
            <thead className="text-[12px] uppercase tracking-[0.08em] text-faint">
              <tr><th className="pb-2 font-medium">Ay</th><th className="pb-2 font-medium">Verilən</th><th className="pb-2 font-medium">Qaytarılan</th><th className="w-1/2" /></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {r.months.map(([m, g, b]) => (
                <tr key={m}>
                  <td className="py-2.5 font-medium">{monthName(m)}</td>
                  <td className="py-2.5 tabular-nums">{g}</td>
                  <td className="py-2.5 tabular-nums text-muted">{b}</td>
                  <td className="py-2.5">
                    <span className="block h-2.5 rounded-full bg-bg"><span className="block h-full rounded-full bg-brand-ink" style={{ width: `${(g / Math.max(1, ...r.months.map((x) => x[1]))) * 100}%` }} /></span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <div className="grid grid-cols-2 gap-6">
        <section className="card">
          <h3 className="mb-4 text-[16px] font-semibold">Siniflər üzrə</h3>
          <Bars rows={r.byClass} />
        </section>
        <section className="card">
          <h3 className="mb-4 text-[16px] font-semibold">Ən çox oxunan kitablar</h3>
          <Bars rows={r.topBooks} />
        </section>
      </div>

      <section className="card p-0">
        <h3 className="px-6 pt-5 text-[16px] font-semibold">Gecikənlər <span className="font-normal text-muted">· {r.late.length}</span></h3>
        {r.late.length ? (
          <table className="mt-3 w-full text-left text-[14px]">
            <tbody className="divide-y divide-line border-t border-line">
              {r.late.map((l) => (
                <tr key={l.id}>
                  <td className="px-6 py-3 font-mono text-[13px] text-muted">{l.cls}</td>
                  <td className="px-6 py-3 font-medium">{fullName(l)}</td>
                  <td className="px-6 py-3">{l.title || "—"}</td>
                  <td className="px-6 py-3 tabular-nums text-bad">{dmy(dueOf(l))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="px-6 pb-6 pt-2 text-[14px] text-good">Gecikən yoxdur</p>}
      </section>
    </div>
  );
}


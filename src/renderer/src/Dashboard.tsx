import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { Loan, LoanInput } from "../../shared/types";
import { LoanForm, Modal } from "./LoanForm";
import { Report } from "./Report";
import { STATUS, api, dmy, dueOf, fullName, statusOf, today, type Status, useVersion } from "./lib";
import { LIST_HEADER, listRow } from "../../shared/loans";
import logo from "./logo.png";

const FILTERS: [Status | "all", string][] = [["all", "Hamısı"], ["out", "Oxunur"], ["late", "Gecikir"], ["back", "Qaytarılıb"]];

const TITLES = {
  loans: ["Verilən kitablar", "Sətrə klikləyin — düzəliş edin. Yeni kitab vermək üçün düyməni basın."],
  books: ["Kitablar", "Siyahı verilən kitablardan avtomatik yaranır."],
  report: ["Hesabat", "Ay üzrə nə baş verib: verilən, qaytarılan, gecikən kitablar."],
} as const;

const norm = (s: string) => s.toLocaleLowerCase("az").replace(/\s+/g, " ");

function Badge({ s }: { s: Status }) {
  const [label, cls] = STATUS[s];
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-medium ${cls}`}>{label}</span>;
}

function Stats({ loans }: { loans: Loan[] }) {
  const month = today().slice(0, 7);
  const items: [string, number, string?][] = [
    ["Hazırda oxunur", loans.filter((l) => !l.returned).length],
    ["Gecikir", loans.filter((l) => statusOf(l) === "late").length, "text-bad"],
    ["Bu ay verilib", loans.filter((l) => l.given.startsWith(month)).length],
    ["Ümumi qeyd", loans.length],
  ];
  return (
    <div className="grid grid-cols-4 gap-px overflow-hidden rounded-2xl border border-line bg-line">
      {items.map(([label, n, cls]) => (
        <div key={label} className="bg-surface px-6 py-5">
          <p className="text-[13px] text-muted">{label}</p>
          <p className={`mt-1 text-[32px] font-semibold tabular-nums tracking-[-0.02em] ${cls ?? ""}`}>{n}</p>
        </div>
      ))}
    </div>
  );
}

function LoansTable({ loans, onEdit, onReturn }: { loans: Loan[]; onEdit: (l: Loan) => void; onReturn: (l: Loan) => void }) {
  return (
    <table className="w-full text-left text-[14px]">
      <thead className="sticky top-0 bg-surface text-[12px] uppercase tracking-[0.08em] text-faint">
        <tr className="border-b border-line">
          <th className="px-5 py-3 font-medium">Sinif</th>
          <th className="px-5 py-3 font-medium">Şagird</th>
          <th className="px-5 py-3 font-medium">Kitab</th>
          <th className="px-5 py-3 font-medium">Verilib</th>
          <th className="px-5 py-3 font-medium">Müddət</th>
          <th className="px-5 py-3 font-medium">Status</th>
          <th className="px-5 py-3" />
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {loans.map((l) => {
          const s = statusOf(l);
          return (
            <tr key={l.id} className="group cursor-pointer transition-colors hover:bg-bg/70" onClick={() => onEdit(l)}>
              <td className="px-5 py-3.5"><span className="rounded-lg bg-bg px-2 py-1 font-mono text-[13px] ring-1 ring-line">{l.cls || "—"}</span></td>
              <td className="px-5 py-3.5">
                <p className="font-medium">{fullName(l)}</p>
                {l.studentId && <p className="font-mono text-[12px] text-faint">ID {l.studentId}</p>}
                {l.note && <p className={`max-w-[260px] truncate text-[12px] ${l.note.includes("Yoxlayın") ? "text-bad" : "text-faint"}`} title={l.note}>{l.note}</p>}
              </td>
              <td className="max-w-[320px] px-5 py-3.5">
                <p className="truncate">{l.title || <span className="text-faint">Adı yazılmayıb</span>}</p>
                <p className="font-mono text-[12px] text-faint">{l.inv ? `№ ${l.inv}` : "inventar yoxdur"}{l.count > 1 ? ` · ${l.count} ədəd` : ""}</p>
              </td>
              <td className="px-5 py-3.5 tabular-nums text-muted">{dmy(l.given)}</td>
              <td className="px-5 py-3.5 tabular-nums text-muted">
                {l.returned ? <span title="Qaytarılma tarixi">↩ {dmy(l.returned)}</span> : <span className={s === "late" ? "text-bad" : ""}>{dmy(dueOf(l))}</span>}
              </td>
              <td className="px-5 py-3.5"><Badge s={s} /></td>
              <td className="px-5 py-3.5 text-right">
                {!l.returned && (
                  <button className="btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); onReturn(l); }}>Qaytarıldı ✓</button>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

type Book = { inv: string; title: string; times: number; holder: Loan | null };

// Every distinct copy seen in the loans, keyed by inventory number (or title when the old sheet had none).
function bookList(loans: Loan[], q: string): Book[] {
    const m = new Map<string, Book>();
    for (const l of [...loans].sort((a, b) => a.given.localeCompare(b.given))) {
      const k = l.inv || `t:${norm(l.title)}`;
      if (!l.inv && !l.title) continue;
      const b = m.get(k) ?? { inv: l.inv, title: l.title, times: 0, holder: null };
      b.times++;
      b.title = l.title || b.title;
      b.holder = l.returned ? (b.holder?.id === l.id ? null : b.holder) : l;
      m.set(k, b);
    }
    return [...m.values()]
      .filter((b) => !q || norm(`${b.inv} ${b.title}`).includes(q))
      .sort((a, b) => +!a.title - +!b.title || a.title.localeCompare(b.title, "az"));
}

function BooksTable({ books }: { books: Book[] }) {
  return (
    <table className="w-full text-left text-[14px]">
      <thead className="sticky top-0 bg-surface text-[12px] uppercase tracking-[0.08em] text-faint">
        <tr className="border-b border-line">
          <th className="px-5 py-3 font-medium">İnventar №</th>
          <th className="px-5 py-3 font-medium">Kitabın adı</th>
          <th className="px-5 py-3 font-medium">Neçə dəfə verilib</th>
          <th className="px-5 py-3 font-medium">Hazırda</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {books.map((b) => (
          <tr key={b.inv || b.title}>
            <td className="px-5 py-3.5 font-mono text-[13px] text-muted">{b.inv || "—"}</td>
            <td className="px-5 py-3.5 font-medium">{b.title || <span className="text-faint">Adı yazılmayıb</span>}</td>
            <td className="px-5 py-3.5 tabular-nums text-muted">{b.times}</td>
            <td className="px-5 py-3.5">
              {b.holder ? (
                <span className={statusOf(b.holder) === "late" ? "text-bad" : "text-brand-ink"}>
                  {fullName(b.holder)}{b.holder.cls && ` · ${b.holder.cls}`}
                </span>
              ) : <span className="text-good">Rəfdədir</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function PasswordModal({ onClose, onDone }: { onClose: () => void; onDone: (msg: string) => void }) {
  const [oldPw, setOld] = useState("");
  const [newPw, setNew] = useState("");
  const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (newPw.length < 4) return setError("Yeni şifrə ən azı 4 simvol olmalıdır");
    if (await api.changePassword(oldPw, newPw)) onDone("Şifrə dəyişdirildi");
    else setError("Köhnə şifrə yanlışdır");
  };
  return (
    <Modal title="Şifrəni dəyiş" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label">Köhnə şifrə</label><input type="password" autoFocus className="field" value={oldPw} onChange={(e) => setOld(e.target.value)} /></div>
        <div><label className="label">Yeni şifrə</label><input type="password" className="field" value={newPw} onChange={(e) => setNew(e.target.value)} /></div>
        {error && <p className="text-[14px] text-bad">{error}</p>}
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-ghost">Ləğv et</button>
          <button className="btn-primary">Dəyiş</button>
        </div>
      </form>
    </Modal>
  );
}

export function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [loans, setLoans] = useState<Loan[]>([]);
  const [tab, setTab] = useState<"loans" | "books" | "report">("loans");
  const [filter, setFilter] = useState<Status | "all">("all");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Loan | "new" | null>(null);
  const [pwOpen, setPwOpen] = useState(false);
  const [toast, setToast] = useState("");
  const version = useVersion();

  const refresh = () => api.list().then(setLoans);
  useEffect(() => { refresh(); }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const q = norm(query.trim());
  const shown = useMemo(
    () =>
      loans
        .filter((l) => filter === "all" || statusOf(l) === filter)
        .filter((l) => !q || norm(`${l.first} ${l.last} ${l.cls} ${l.inv} ${l.title} ${l.studentId}`).includes(q))
        .sort((a, b) => b.given.localeCompare(a.given)),
    [loans, filter, q],
  );
  const books = useMemo(() => bookList(loans, q), [loans, q]);

  // Downloads exactly what the list shows; the file name says which filter and search made it.
  const downloadList = async () => {
    const parts = ["Kitabxana", tab === "loans" ? FILTERS.find(([k]) => k === filter)![1] : "Kitablar"];
    if (query.trim()) parts.push(query.trim());
    parts.push(dmy(today()));
    const rows: (string | number)[][] = tab === "loans"
      ? [LIST_HEADER, ...shown.map(listRow)]
      : [["İnventar nöm", "Kitabın adı", "Neçə dəfə verilib", "Hazırda kimdədir", "Sinif"],
         ...books.map((b) => [b.inv, b.title, b.times, b.holder ? fullName(b.holder) : "Rəfdədir", b.holder?.cls ?? ""])];
    if (await api.exportTable(parts.join(" · "), rows)) setToast(`${rows.length - 1} sətir Excel-ə yazıldı`);
  };

  const save = async (input: LoanInput) => {
    if (editing === "new") await api.add(input);
    else if (editing) await api.update(editing.id, input);
    setToast(editing === "new" ? `${input.title} → ${input.first} ${input.last}` : "Yadda saxlanıldı");
    setEditing(null);
    refresh();
  };
  const markReturned = async (l: Loan) => {
    const { id, ...rest } = l;
    await api.update(id, { ...rest, returned: today() });
    setToast(`${l.title || "Kitab"} qaytarıldı`);
    refresh();
  };
  const remove = async (l: Loan) => {
    if (!confirm(`${fullName(l)} — "${l.title}" qeydi silinsin?`)) return;
    await api.remove(l.id);
    setEditing(null);
    refresh();
  };
  const importFile = async () => {
    const r = await api.importXlsx();
    if (!r) return;
    setToast(`${r.added} yeni qeyd əlavə olundu${r.skipped ? `, ${r.skipped} təkrar keçildi` : ""}${r.bad ? `, ${r.bad} sətrin tarixi oxunmadı` : ""}`);
    refresh();
  };
  const exportFile = async () => {
    const path = await api.exportXlsx();
    if (path) setToast("Excel faylı saxlanıldı");
  };

  const tabCls = (on: boolean) => `rounded-full px-4 py-1.5 text-[14px] font-medium transition-colors ${on ? "bg-brand-ink text-white" : "text-muted hover:text-ink"}`;

  return (
    <main className="flex h-dvh flex-col bg-bg">
      <header className="flex h-14 shrink-0 items-center gap-4 border-b border-line bg-surface px-6">
        <img src={logo} alt="Kaspi" className="h-7 w-auto" />
        <span className="border-l border-line pl-3 text-[14px] font-semibold">Kitabxana</span>
        {version && <span className="text-[12px] tabular-nums text-faint">v{version}</span>}
        <nav className="ml-6 flex gap-1">
          <button className={tabCls(tab === "loans")} onClick={() => setTab("loans")}>Verilən kitablar</button>
          <button className={tabCls(tab === "books")} onClick={() => setTab("books")}>Kitablar</button>
          <button className={tabCls(tab === "report")} onClick={() => setTab("report")}>Hesabat</button>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <button className="btn-ghost btn-sm" onClick={importFile}>Excel idxal</button>
          <button className="btn-ghost btn-sm" onClick={exportFile}>Excel ixrac</button>
          <button className="btn-sm btn text-muted hover:text-ink" onClick={() => setPwOpen(true)}>Şifrə</button>
          <button className="btn-sm btn text-muted hover:text-ink" onClick={onLogout}>Çıxış</button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-6 px-6 py-6">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-[30px] font-semibold tracking-[-0.025em]">{TITLES[tab][0]}</h1>
            <p className="mt-1 text-[14px] text-muted">
              {TITLES[tab][1]}
            </p>
          </div>
          <button className="btn-primary" onClick={() => setEditing("new")}>+ Kitab ver</button>
        </div>

        {tab === "loans" && <Stats loans={loans} />}

        {tab === "report" ? (
          <div className="min-h-0 flex-1 overflow-auto"><Report loans={loans} onToast={setToast} /></div>
        ) : (<>
        <div className="flex items-center gap-3">
          <input className="field max-w-sm py-2.5" placeholder="Axtar: ad, sinif, kitab, inventar…" value={query} onChange={(e) => setQuery(e.target.value)} />
          {tab === "loans" && (
            <div className="flex gap-1 rounded-full border border-line bg-surface p-1">
              {FILTERS.map(([k, label]) => (
                <button key={k} className={tabCls(filter === k)} onClick={() => setFilter(k)}>{label}</button>
              ))}
            </div>
          )}
          <p className="ml-auto text-[13px] tabular-nums text-faint">{tab === "loans" ? shown.length : books.length} qeyd</p>
          <button className="btn-ghost btn-sm" disabled={!(tab === "loans" ? shown.length : books.length)} onClick={downloadList}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v12m0 0-5-5m5 5 5-5M5 20h14" /></svg>
            Siyahını yüklə
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-line bg-surface">
          {loans.length === 0 ? (
            <div className="wash flex h-full flex-col items-center justify-center gap-4 p-10 text-center">
              <p className="text-[22px] font-semibold tracking-[-0.02em]">Hələ heç bir qeyd yoxdur</p>
              <p className="max-w-md text-[15px] text-muted">Köhnə Excel cədvəlini idxal edin və ya ilk kitabı indi verin.</p>
              <div className="flex gap-3">
                <button className="btn-ghost" onClick={importFile}>Excel idxal</button>
                <button className="btn-primary" onClick={() => setEditing("new")}>+ Kitab ver</button>
              </div>
            </div>
          ) : tab === "loans" ? (
            shown.length ? <LoansTable loans={shown} onEdit={setEditing} onReturn={markReturned} /> : <p className="p-10 text-center text-[15px] text-muted">Heç nə tapılmadı</p>
          ) : (
            <BooksTable books={books} />
          )}
        </div>
        </>)}
      </div>

      {editing && (
        <LoanForm
          loan={editing === "new" ? null : editing}
          loans={loans}
          onSave={save}
          onDelete={editing === "new" ? undefined : () => remove(editing)}
          onClose={() => setEditing(null)}
        />
      )}
      {pwOpen && <PasswordModal onClose={() => setPwOpen(false)} onDone={(m) => { setPwOpen(false); setToast(m); }} />}
      {toast && (
        <div className="rise fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-ink px-5 py-3 text-[14px] text-white shadow-lg">{toast}</div>
      )}
    </main>
  );
}

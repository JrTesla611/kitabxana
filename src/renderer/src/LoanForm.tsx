import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { Loan, LoanInput } from "../../shared/types";
import { LOAN_DAYS, addDays, dmy, parseDmy, today } from "./lib";

const empty = (): LoanInput => {
  const given = today();
  return { cls: "", inv: "", first: "", last: "", studentId: "", title: "", count: 1, given, due: addDays(given, LOAN_DAYS), returned: null, note: "" };
};

// Always dd.mm.yyyy: a native date input follows the OS locale (mm/dd on English Windows).
// Typed text, with the native picker behind the calendar button.
function DateField({ value, onChange, required }: { value: string | null; onChange: (v: string | null) => void; required?: boolean }) {
  const [text, setText] = useState(value ? dmy(value) : "");
  const input = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => { if (parseDmy(text) !== value) setText(value ? dmy(value) : ""); }, [value]);
  const type = (v: string) => {
    setText(v);
    const d = parseDmy(v);
    input.current?.setCustomValidity(v.trim() && !d ? "Tarixi gg.aa.iiii formatında yazın" : "");
    if (d || !v.trim()) onChange(d);
  };
  return (
    <div className="relative">
      <input ref={input} className="field pr-11 tabular-nums" placeholder="gg.aa.iiii" required={required} value={text} onChange={(e) => type(e.target.value)} />
      <button type="button" tabIndex={-1} aria-label="Təqvim" onClick={() => picker.current?.showPicker()}
        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-faint transition-colors hover:text-brand-ink">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
      </button>
      <input ref={picker} type="date" tabIndex={-1} aria-hidden className="pointer-events-none absolute right-0 bottom-0 h-0 w-0 opacity-0"
        value={value ?? ""} onChange={(e) => type(e.target.value ? dmy(e.target.value) : "")} />
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/30 p-6 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="rise my-auto w-full max-w-2xl rounded-3xl border border-line bg-surface p-8 shadow-xl">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-[24px] font-semibold tracking-[-0.02em]">{title}</h2>
          <button type="button" onClick={onClose} className="text-[22px] leading-none text-faint hover:text-ink" aria-label="Bağla">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function LoanForm({ loan, loans, onSave, onDelete, onClose }: {
  loan: Loan | null;
  loans: Loan[];
  onSave: (l: LoanInput) => Promise<void>;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [f, setF] = useState<LoanInput>(() => (loan ? { ...loan, due: loan.due ?? addDays(loan.given, LOAN_DAYS) } : empty()));
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof LoanInput>(k: K, v: LoanInput[K]) => setF((p) => ({ ...p, [k]: v }));

  // Inventory number → last known title, so a returning book fills itself in.
  const catalog = useMemo(() => {
    const m = new Map<string, string>();
    for (const l of loans) if (l.inv && l.title) m.set(l.inv, l.title);
    return m;
  }, [loans]);
  const classes = useMemo(() => [...new Set(loans.map((l) => l.cls).filter(Boolean))].sort(), [loans]);
  const out = loans.find((l) => !l.returned && l.inv && l.inv === f.inv && l.id !== loan?.id);

  const setInv = (inv: string) => setF((p) => ({ ...p, inv, title: catalog.get(inv.trim()) ?? p.title }));
  const setGiven = (given: string) => setF((p) => ({ ...p, given, due: given ? addDays(given, LOAN_DAYS) : p.due }));

  const backwards = !!f.returned && f.returned < f.given;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (backwards) return;
    setBusy(true);
    const trim = (s: string) => s.replace(/\s+/g, " ").trim();
    await onSave({ ...f, cls: trim(f.cls).toLowerCase(), inv: trim(f.inv), first: trim(f.first), last: trim(f.last), studentId: trim(f.studentId), title: trim(f.title), note: trim(f.note), due: f.due || null, returned: f.returned || null });
    setBusy(false);
  };

  return (
    <Modal title={loan ? "Qeydi düzəlt" : "Kitab ver"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-6">
        <fieldset className="grid grid-cols-2 gap-4">
          <legend className="mb-3 text-[12px] font-medium uppercase tracking-[0.14em] text-brand-ink">Şagird</legend>
          <div><label className="label">Ad</label><input required autoFocus className="field" value={f.first} onChange={(e) => set("first", e.target.value)} /></div>
          <div><label className="label">Soyad</label><input required className="field" value={f.last} onChange={(e) => set("last", e.target.value)} /></div>
          <div>
            <label className="label">Sinif</label>
            <input required list="classes" placeholder="6b" className="field" value={f.cls} onChange={(e) => set("cls", e.target.value)} />
            <datalist id="classes">{classes.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <div><label className="label">Şagird ID <span className="text-faint">(istəyə görə)</span></label><input className="field" value={f.studentId} onChange={(e) => set("studentId", e.target.value)} /></div>
        </fieldset>

        <fieldset className="grid grid-cols-[1fr_2fr] gap-4">
          <legend className="mb-3 text-[12px] font-medium uppercase tracking-[0.14em] text-brand-ink">Kitab</legend>
          <div>
            <label className="label">İnventar nömrəsi</label>
            <input list="invs" className="field font-mono" placeholder="12709" value={f.inv} onChange={(e) => setInv(e.target.value)} />
            <datalist id="invs">{[...catalog].map(([inv, t]) => <option key={inv} value={inv}>{t}</option>)}</datalist>
          </div>
          <div><label className="label">Kitabın adı</label><input required className="field" value={f.title} onChange={(e) => set("title", e.target.value)} /></div>
          {out && (
            <p className="col-span-2 rounded-xl bg-bad/10 px-4 py-2.5 text-[14px] text-bad">
              Bu nüsxə hələ qaytarılmayıb: {out.first} {out.last} ({out.cls})
            </p>
          )}
        </fieldset>

        <fieldset className={`grid gap-4 ${loan ? "grid-cols-3" : "grid-cols-2"}`}>
          <legend className="mb-3 text-[12px] font-medium uppercase tracking-[0.14em] text-brand-ink">Tarixlər</legend>
          <div><label className="label">Verilmə tarixi</label><DateField required value={f.given} onChange={(v) => v && setGiven(v)} /></div>
          <div><label className="label">Qaytarma müddəti</label><DateField value={f.due} onChange={(v) => set("due", v)} /></div>
          {loan && <div><label className="label">Qaytarıldı</label><DateField value={f.returned} onChange={(v) => set("returned", v)} /></div>}
        </fieldset>

        {backwards && <p className="rounded-xl bg-bad/10 px-4 py-2.5 text-[14px] text-bad">Qaytarılma tarixi verilmə tarixindən əvvəl ola bilməz.</p>}

        <div><label className="label">Qeyd</label><input className="field" value={f.note} onChange={(e) => set("note", e.target.value)} /></div>

        <div className="flex items-center gap-3 border-t border-line pt-6">
          {onDelete && <button type="button" onClick={onDelete} className="btn text-bad hover:bg-bad/5">Sil</button>}
          <button type="button" onClick={onClose} className="btn-ghost ml-auto">Ləğv et</button>
          <button className="btn-primary" disabled={busy}>{loan ? "Yadda saxla" : "Kitabı ver"}</button>
        </div>
      </form>
    </Modal>
  );
}

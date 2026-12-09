import { useState, type FormEvent } from "react";
import { api, useVersion } from "./lib";
import logo from "./logo.png";

// Decorative shelf above the login card: [height, colour, tilted].
const SPINES: ([number, string, boolean?] | null)[] = [
  [92, "#0054a0"], [118, "#009ed9"], [84, "#cdeefb"], [104, "#1764cc"], [126, "#0b1b2e"],
  [96, "#d3e3f4"], [112, "#5b6cff"], [80, "#009ed9"], [100, "#b0628f", true], null,
  [120, "#0054a0"], [88, "#e6f4fb"], [108, "#1764cc"],
];

function Shelf() {
  return (
    <div className="flex h-36 items-end gap-1.5 border-b-4 border-brand-ink/80 px-8">
      {SPINES.map((spine, i) => {
        if (!spine) return <div key={i} className="w-5" />;
        const [h, c, tilt] = spine;
        return (
          <div
            key={i}
            className={`group relative flex w-7 shrink-0 flex-col justify-between rounded-t-[5px] py-2.5 transition-transform duration-300 hover:-translate-y-2 ${tilt ? "origin-bottom-left -rotate-[14deg]" : ""}`}
            style={{ height: h, background: c, boxShadow: "inset -3px 0 0 rgb(0 0 0 / 0.08)" }}
          >
            <span className="mx-1.5 h-[3px] rounded-full bg-white/45" />
            <span className="mx-1.5 h-[3px] rounded-full bg-white/30" />
          </div>
        );
      })}
    </div>
  );
}

const FEATURES = [
  ["Kitab ver", "Ad, sinif, inventar nömrəsi və tarix — bir neçə saniyəyə qeyd olunur."],
  ["Qaytarmanı izlə", "Kimdə hansı kitab var, kim gecikir — hamısı bir siyahıda."],
  ["Excel ilə işlə", "Köhnə cədvəli idxal et, istənilən vaxt Excel kimi geri al."],
];

export function Landing({ setup, onIn }: { setup: boolean; onIn: () => void }) {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const version = useVersion();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (setup && pw.length < 4) return setError("Şifrə ən azı 4 simvol olmalıdır");
    if (setup && pw !== pw2) return setError("Şifrələr eyni deyil");
    setBusy(true);
    const ok = setup ? await api.setup(pw) : await api.login(pw);
    setBusy(false);
    if (ok) onIn();
    else { setError("Şifrə yanlışdır"); setPw(""); }
  };

  return (
    <main className="wash flex min-h-screen flex-col">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <img src={logo} alt="Kaspi" className="h-8 w-auto" />
          <span className="border-l border-line pl-3 text-[13px] font-medium text-muted">Kitabxana</span>
        </div>
        <p className="text-[13px] text-muted">2026–2027 tədris ili</p>
      </header>

      <section className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-14 px-6 py-12 lg:grid-cols-[1.2fr_1fr]">
        <div className="rise">
          <p className="mb-5 text-[13px] font-medium uppercase tracking-[0.14em] text-brand-ink">Kaspi Liseyi · Məktəb kitabxanası</p>
          <h1 className="max-w-3xl text-[46px] font-semibold leading-[1.02] tracking-[-0.035em] xl:text-[64px]">
            Hər kitab öz <span className="wash-text">yerinə qayıdır.</span>
          </h1>
          <p className="mt-7 max-w-xl text-[18px] leading-relaxed text-muted">
            Şagirdlərə verilən kitabları dəftər-qələmsiz izləyin: kim götürüb, nə vaxt qaytarmalıdır, hansı kitab rəfdədir.
          </p>
          <ol className="mt-12 grid gap-8 sm:grid-cols-3">
            {FEATURES.map(([title, body], i) => (
              <li key={title} className="border-t-2 border-brand-ink pt-4">
                <p className="font-mono text-[12px] text-brand">0{i + 1}</p>
                <p className="mt-2 text-[17px] font-semibold">{title}</p>
                <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{body}</p>
              </li>
            ))}
          </ol>
        </div>

        <div className="rise [animation-delay:120ms]">
          <Shelf />
          <form onSubmit={submit} className="rounded-b-3xl border border-t-0 border-line bg-surface/90 p-8 shadow-sm backdrop-blur">
            <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-brand-ink">{setup ? "İlk açılış" : "Admin girişi"}</p>
            <h2 className="mt-2 text-[26px] font-semibold tracking-[-0.02em]">{setup ? "Şifrə yaradın" : "Xoş gəldiniz"}</h2>
            <p className="mt-1.5 text-[14px] text-muted">
              {setup ? "Bu şifrə hər dəfə proqramı açanda soruşulacaq." : "Davam etmək üçün şifrəni daxil edin."}
            </p>
            <div className="mt-6 space-y-4">
              <div>
                <label className="label">{setup ? "Yeni şifrə" : "Şifrə"}</label>
                <input type="password" autoFocus className="field" value={pw} onChange={(e) => setPw(e.target.value)} />
              </div>
              {setup && (
                <div>
                  <label className="label">Şifrəni təkrarlayın</label>
                  <input type="password" className="field" value={pw2} onChange={(e) => setPw2(e.target.value)} />
                </div>
              )}
              <button className="btn-primary w-full" disabled={busy || !pw}>{setup ? "Yarat və daxil ol" : "Daxil ol"} →</button>
              {error && <p className="text-[14px] text-bad">{error}</p>}
            </div>
          </form>
        </div>
      </section>

      <footer className="mx-auto w-full max-w-6xl px-6 pb-6 text-[13px] text-faint">
        Məlumatlar yalnız bu kompüterdə saxlanılır.{version && ` · Versiya ${version}`}
      </footer>
    </main>
  );
}

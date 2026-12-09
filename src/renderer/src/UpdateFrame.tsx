import { useEffect, useState } from "react";
import type { UpdateState } from "../../shared/types";
import { api } from "./lib";

// Yellow frame around the whole window while a newer version exists, so it can't be missed.
export function UpdateFrame() {
  const [s, setS] = useState<UpdateState>({ phase: "none" });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api.updateState().then(setS);
    api.onUpdate(setS);
  }, []);
  if (s.phase === "none") return null;
  return (
    <>
      <div className="pointer-events-none fixed inset-0 z-[70] border-[6px] border-[#f5c518]" />
      <div className="fixed bottom-5 right-5 z-[71] flex items-center gap-4 rounded-2xl border-2 border-[#f5c518] bg-[#fff8db] py-3 pl-5 pr-3 shadow-lg">
        <div>
          <p className="text-[14px] font-semibold text-ink">Yeni versiya: {s.version}</p>
          <p className="text-[13px] text-muted">
            {s.phase === "ready" ? "Hazırdır. Məlumatlar yerində qalacaq." : s.phase === "error" ? "Yüklənmədi — proqramı yenidən açın." : `Yüklənir… ${s.percent}%`}
          </p>
        </div>
        <button
          className="btn h-10 bg-[#f5c518] text-ink hover:bg-[#e6b800]"
          disabled={s.phase !== "ready" || busy}
          onClick={() => { setBusy(true); api.installUpdate(); }}
        >
          {busy ? "Yenilənir…" : "Yenilə"}
        </button>
      </div>
    </>
  );
}

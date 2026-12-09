import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { app, type BrowserWindow, ipcMain } from "electron";
import { autoUpdater } from "electron-updater";
import type { UpdateState } from "../shared/types";

const RECHECK_MS = 30 * 60 * 1000;

// Every check and error goes to userData/update.log, so a silent failure (e.g. a school
// network blocking GitHub) can be diagnosed from her PC.
const log = (level: string) => (msg: unknown) => {
  try { appendFileSync(join(app.getPath("userData"), "update.log"), `${new Date().toISOString()} ${level} ${String(msg)}\n`); } catch {}
};

// Checks GitHub Releases at launch and every 30 min after (the app tends to stay open all day),
// downloading in the background. The renderer shows the
// yellow frame as soon as a newer version exists; "Yenilə" restarts into it. Data lives in userData,
// which the installer never touches, so it survives updates.
export function setupUpdater(win: BrowserWindow) {
  let state: UpdateState = { phase: "none" };
  const set = (s: UpdateState) => {
    state = s;
    if (!win.isDestroyed()) win.webContents.send("update:state", s);
  };
  ipcMain.handle("update:state", () => state);
  ipcMain.handle("update:install", () => state.phase === "ready" && autoUpdater.quitAndInstall(true, true));
  // KITABXANA_FAKE_UPDATE=1 shows the frame in dev, to check how it looks.
  if (process.env.KITABXANA_FAKE_UPDATE) win.webContents.once("did-finish-load", () => set({ phase: "ready", version: "9.9.9" }));
  if (!app.isPackaged) return;

  autoUpdater.logger = { info: log("info"), warn: log("warn"), error: log("error"), debug: () => {} };
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on("update-available", (i) => set({ phase: "downloading", version: i.version, percent: 0 }));
  autoUpdater.on("download-progress", (p) => set({ ...state, phase: "downloading", percent: Math.round(p.percent) } as UpdateState));
  autoUpdater.on("update-downloaded", (i) => set({ phase: "ready", version: i.version }));
  autoUpdater.on("error", (e) => {
    log("error")(e?.message ?? e);
    if (state.phase === "downloading") set({ ...state, phase: "error" } as UpdateState);
  });
  const check = () => {
    if (state.phase === "ready" || state.phase === "downloading") return;
    log("info")(`check from ${app.getVersion()}`);
    autoUpdater.checkForUpdates().catch(() => {}); // offline: the next check retries
  };
  check();
  setInterval(check, RECHECK_MS);
}

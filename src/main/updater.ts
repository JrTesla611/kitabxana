import { app, type BrowserWindow, ipcMain } from "electron";
import { autoUpdater } from "electron-updater";
import type { UpdateState } from "../shared/types";

// Checks GitHub Releases on every launch and downloads in the background. The renderer shows the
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

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on("update-available", (i) => set({ phase: "downloading", version: i.version, percent: 0 }));
  autoUpdater.on("download-progress", (p) => set({ ...state, phase: "downloading", percent: Math.round(p.percent) } as UpdateState));
  autoUpdater.on("update-downloaded", (i) => set({ phase: "ready", version: i.version }));
  autoUpdater.on("error", () => state.phase === "downloading" && set({ ...state, phase: "error" } as UpdateState));
  autoUpdater.checkForUpdates().catch(() => {}); // offline: just try again next launch
}

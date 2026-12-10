import { app, BrowserWindow, dialog, ipcMain } from "electron";
import { join } from "node:path";
import type { LoanInput } from "../shared/types";
import { monthName, monthReport } from "../shared/loans";
import { parseWorkbook, writeReport, writeTable, writeWorkbook } from "./sheet";
import { setupUpdater } from "./updater";
import * as store from "./store";

// Lets testing run against a throwaway data folder instead of the real one.
if (process.env.KITABXANA_DATA) app.setPath("userData", process.env.KITABXANA_DATA);

let win: BrowserWindow;
let unlocked = false;

function createWindow() {
  win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 980,
    minHeight: 640,
    show: false,
    title: "Kitabxana · Kaspi Liseyi",
    backgroundColor: "#f7f7f7",
    autoHideMenuBar: true,
    icon: app.isPackaged ? undefined : join(__dirname, "../../build/icon.png"),
    webPreferences: { preload: join(__dirname, "../preload/index.js"), sandbox: true, contextIsolation: true },
  });
  win.once("ready-to-show", () => win.show());
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL);
  else win.loadFile(join(__dirname, "../renderer/index.html"));
}

// Save dialog for every export. KITABXANA_SAVE_DIR skips it in tests and saves there under the suggested name.
const saveDialog = async (opts: Electron.SaveDialogOptions) =>
  process.env.KITABXANA_SAVE_DIR
    ? { canceled: false, filePath: join(process.env.KITABXANA_SAVE_DIR, opts.defaultPath ?? "export.xlsx") }
    : dialog.showSaveDialog(win, opts);

// Everything except login/setup needs an unlocked session.
const guarded = (channel: string, fn: (...args: any[]) => unknown) =>
  ipcMain.handle(channel, (_e, ...args) => {
    if (!unlocked) throw new Error("Daxil olmamısınız");
    return fn(...args);
  });

app.whenReady().then(() => {
  store.load();

  ipcMain.handle("app:version", () => app.getVersion());
  ipcMain.handle("auth:status", () => ({ hasPassword: store.hasPassword() }));
  ipcMain.handle("auth:setup", (_e, pw: string) => {
    if (store.hasPassword() || pw.length < 4) return false;
    store.setPassword(pw);
    return (unlocked = true);
  });
  ipcMain.handle("auth:login", (_e, pw: string) => (unlocked = store.checkPassword(pw)));
  ipcMain.handle("auth:logout", () => void (unlocked = false));

  guarded("auth:change", (oldPw: string, newPw: string) => {
    if (!store.checkPassword(oldPw) || newPw.length < 4) return false;
    store.setPassword(newPw);
    return true;
  });
  guarded("loans:list", () => store.loans());
  guarded("loans:add", (l: LoanInput) => store.addLoan(l));
  guarded("loans:update", (id: string, l: LoanInput) => store.updateLoan(id, l));
  guarded("loans:remove", (id: string) => store.removeLoan(id));

  guarded("xlsx:import", async () => {
    const r = await dialog.showOpenDialog(win, { title: "Excel faylı seçin", filters: [{ name: "Excel", extensions: ["xlsx", "xls"] }], properties: ["openFile"] });
    if (r.canceled || !r.filePaths[0]) return null;
    const { rows, bad, sheets } = parseWorkbook(r.filePaths[0]);
    return { ...store.importLoans(rows), bad, sheets };
  });
  guarded("xlsx:export", async () => {
    const r = await saveDialog({
      title: "Excel kimi saxla",
      defaultPath: `Kitabxana ${new Date().toISOString().slice(0, 10)}.xlsx`,
      filters: [{ name: "Excel", extensions: ["xlsx"] }],
    });
    if (r.canceled || !r.filePath) return null;
    writeWorkbook(r.filePath, store.loans());
    return r.filePath;
  });

  guarded("xlsx:table", async (name: string, rows: unknown[][]) => {
    if (!Array.isArray(rows) || !rows.every(Array.isArray)) throw new Error("Yanlış siyahı");
    const r = await saveDialog({
      title: "Siyahını saxla",
      defaultPath: `${String(name).replace(/[\\/:*?"<>|]/g, "-")}.xlsx`,
      filters: [{ name: "Excel", extensions: ["xlsx"] }],
    });
    if (r.canceled || !r.filePath) return null;
    writeTable(r.filePath, String(name).split(" · ")[1] ?? "Siyahı", rows);
    return r.filePath;
  });
  guarded("xlsx:report", async (month: string) => {
    const r = await saveDialog({
      title: "Hesabatı saxla",
      defaultPath: `Kitabxana hesabatı ${monthName(month)}.xlsx`,
      filters: [{ name: "Excel", extensions: ["xlsx"] }],
    });
    if (r.canceled || !r.filePath) return null;
    writeReport(r.filePath, monthReport(store.loans(), month));
    return r.filePath;
  });

  createWindow();
  setupUpdater(win);
  app.on("activate", () => BrowserWindow.getAllWindows().length === 0 && createWindow());
});

app.on("window-all-closed", () => process.platform !== "darwin" && app.quit());

import { contextBridge, ipcRenderer } from "electron";
import type { Api, UpdateState } from "../shared/types";

const call = (channel: string) => (...args: unknown[]) => ipcRenderer.invoke(channel, ...args);

const api: Api = {
  status: call("auth:status"),
  setup: call("auth:setup"),
  login: call("auth:login"),
  logout: call("auth:logout"),
  changePassword: call("auth:change"),
  list: call("loans:list"),
  add: call("loans:add"),
  update: call("loans:update"),
  remove: call("loans:remove"),
  importXlsx: call("xlsx:import"),
  exportXlsx: call("xlsx:export"),
  exportReport: call("xlsx:report"),
  exportTable: call("xlsx:table"),
  version: call("app:version"),
  updateState: call("update:state"),
  onUpdate: (cb) => void ipcRenderer.on("update:state", (_e, s: UpdateState) => cb(s)),
  installUpdate: call("update:install"),
};

contextBridge.exposeInMainWorld("api", api);

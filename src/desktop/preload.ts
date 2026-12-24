import { contextBridge, ipcRenderer } from "electron";

import {
  FLUXER_APP_ORIGINS,
  IPC_GET_RENDERER,
  IPC_UPDATER_CHECK,
  IPC_UPDATER_INSTALL,
  IPC_UPDATER_RESTART,
} from "./constants";
import type { InfluxNative } from "./types";

if (process.isMainFrame && FLUXER_APP_ORIGINS.includes(location.origin)) {
  contextBridge.exposeInMainWorld("InfluxNative", {
    updater: {
      check: () => ipcRenderer.invoke(IPC_UPDATER_CHECK),
      install: () => ipcRenderer.invoke(IPC_UPDATER_INSTALL),
      restart: () => ipcRenderer.invoke(IPC_UPDATER_RESTART),
    },
  } satisfies InfluxNative);

  contextBridge.executeInMainWorld({
    func: (source: string) => (0, eval)(source),
    args: [`${ipcRenderer.sendSync(IPC_GET_RENDERER)}\n//# sourceURL=influx-renderer.js`],
  });
}

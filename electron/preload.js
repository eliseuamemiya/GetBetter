/* Puente mínimo entre el juego y la ventana de Electron (sin acceso a Node desde la página).
   gbHost.post("toggle-fullscreen" | "close")   ·   gbHost.onActive(cb): true = en primer plano, false = en segundo plano */
"use strict";
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("gbHost", {
  post: msg => { if (msg === "toggle-fullscreen" || msg === "close") ipcRenderer.send("gb", msg); },
  onActive: cb => ipcRenderer.on("gb-active", (_e, on) => cb(!!on)),
});

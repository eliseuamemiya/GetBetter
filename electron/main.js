/* GetBetter — versión Electron.
   - Arranca GetBetterHelper.exe (servidor local 127.0.0.1 + ajustes en disco + Spotify) y abre el juego en
     una ventana propia a pantalla completa.
   - Ahorro mientras juegas: cuando la ventana pierde el foco o se minimiza, la página se "suspende"
     (bucles parados, audio suspendido) y Chromium la estrangula; al volver se reanuda.
   - Solo una copia abierta: si la abres otra vez, se trae la existente al frente. */
"use strict";
const { app, BrowserWindow, ipcMain, Menu, dialog } = require("electron");
const path = require("path");
const { spawn } = require("child_process");

const DATA = path.join(process.env.LOCALAPPDATA || app.getPath("appData"), "GetBetter");
app.setPath("userData", path.join(DATA, "electron"));
app.setAppUserModelId("GetBetter.App");
// la música de inicio suena sin hacer clic; las teclas multimedia siguen yendo a Spotify
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
app.commandLine.appendSwitch("disable-features", "HardwareMediaKeyHandling,MediaSessionService,SpareRendererForSitePerProcess");
app.commandLine.appendSwitch("disable-background-networking");
app.commandLine.appendSwitch("disable-component-update");

if (!app.requestSingleInstanceLock()) { app.quit(); }

// rutas: empaquetado → resources/; en desarrollo (npm start) → carpeta AimTrainer y build/_helper
const RES = app.isPackaged ? process.resourcesPath : path.join(__dirname, "..");
const WEB = app.isPackaged ? path.join(RES, "web") : RES;
const HELPER = app.isPackaged ? path.join(RES, "GetBetterHelper.exe") : path.join(RES, "build", "_helper", "GetBetterHelper.exe");
const ICON = app.isPackaged ? path.join(RES, "icon.ico") : path.join(RES, "..", "GetBetter-Portable", "GetBetter-icono.ico");

let win = null, helper = null, base = null;

function startHelper() {
  return new Promise((resolve, reject) => {
    helper = spawn(HELPER, ["--app", WEB, "--data", DATA, "--parent", String(process.pid)],
      { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "";
    const t = setTimeout(() => reject(new Error("El ayudante no respondió.\n" + err)), 10000);
    helper.stdout.on("data", d => {
      out += d; const m = out.match(/PORT (\d+)/);
      if (m) { clearTimeout(t); resolve(+m[1]); }
    });
    helper.stderr.on("data", d => { err += d; });
    helper.on("error", e => { clearTimeout(t); reject(e); });
    helper.on("exit", c => { clearTimeout(t); if (!base) reject(new Error("El ayudante se cerró (" + c + ").\n" + err)); });
  });
}

// ---- suspensión en segundo plano ----
let active = true, blurTimer = null;
function setActive(on) {
  if (!win || win.isDestroyed() || on === active) return;
  active = on;
  win.webContents.send("gb-active", on);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1600, height: 900, show: false, title: "GetBetter", icon: ICON,
    backgroundColor: "#0a0b0d", autoHideMenuBar: true, fullscreen: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      backgroundThrottling: true, spellcheck: false, devTools: !app.isPackaged,
    },
  });
  Menu.setApplicationMenu(null);
  const wc = win.webContents;
  wc.setWindowOpenHandler(() => ({ action: "deny" }));                          // sin ventanas emergentes
  wc.on("will-navigate", (e, url) => { if (!url.startsWith(base)) e.preventDefault(); });   // solo el juego
  wc.setVisualZoomLevelLimits(1, 1);
  wc.on("zoom-changed", () => wc.setZoomLevel(0));
  wc.on("before-input-event", (e, i) => {                                      // sin atajos de navegador
    const k = (i.key || "").toLowerCase();
    if (i.type === "keyDown" && (k === "f5" || (i.control && ["r", "w", "+", "-", "=", "0", "p", "f"].includes(k)))) e.preventDefault();
  });
  win.once("ready-to-show", () => win.show());

  win.on("blur", () => { clearTimeout(blurTimer); blurTimer = setTimeout(() => setActive(false), 1200); });
  win.on("focus", () => { clearTimeout(blurTimer); setActive(true); });
  win.on("minimize", () => { clearTimeout(blurTimer); setActive(false); });
  win.on("restore", () => { if (win.isFocused()) setActive(true); });
  wc.on("did-finish-load", () => wc.send("gb-active", active));   // cada página nueva recibe el estado actual

  win.loadURL(base + "/index.html");
}

ipcMain.on("gb", (e, msg) => {
  if (!win || e.sender !== win.webContents) return;
  if (msg === "toggle-fullscreen") win.setFullScreen(!win.isFullScreen());
  else if (msg === "close") win.close();
});

app.on("second-instance", () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
});

app.whenReady().then(async () => {
  try {
    const port = await startHelper();
    base = "http://127.0.0.1:" + port;
    createWindow();
  } catch (e) {
    dialog.showErrorBox("GetBetter", "No se pudo abrir GetBetter:\n\n" + (e && e.message || e));
    app.quit();
  }
});

app.on("window-all-closed", () => app.quit());
app.on("quit", () => { try { if (helper) helper.kill(); } catch {} });

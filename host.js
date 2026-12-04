/* Integración con la ventana propia de GetBetter (Electron; también entiende la antigua de WebView2).
   - F11 y el botón "Pantalla completa" piden al programa cambiar entre pantalla completa y ventana.
   - Los botones con data-quit ("Salir") cierran el programa.
   - Segundo plano: cuando el programa avisa de que la ventana no está activa (estás jugando a otra cosa),
     se suspende todo el audio de la página (el hilo de audio deja de gastar CPU) y se avisa con el evento
     "gb-active" (detail: true/false). Al volver, se reanuda lo que estaba sonando.
   Abierto en un navegador normal, "Salir" intenta cerrar la ventana y lo demás no hace nada. */
(function () {
  "use strict";
  const legacy = window.chrome && window.chrome.webview;
  const host = window.gbHost ? { postMessage: m => window.gbHost.post(m) } : legacy;

  // registro de todos los AudioContext que creen las páginas (música, clics, disparos...)
  const AC = window.AudioContext;
  const contexts = new Set(), pausedByUs = new Set();
  if (AC) {
    window.AudioContext = function (...a) { const c = new AC(...a); contexts.add(c); if (window.gbActive === false) suspendCtx(c); return c; };
    window.AudioContext.prototype = AC.prototype;
  }
  function suspendCtx(c) { if (c.state === "running") { pausedByUs.add(c); c.suspend().catch(() => {}); } }
  window.gbActive = true;
  function setActive(on) {
    if (window.gbActive === on) return;
    window.gbActive = on;
    if (!on) contexts.forEach(suspendCtx);
    else { pausedByUs.forEach(c => c.resume().catch(() => {})); pausedByUs.clear(); }
    document.dispatchEvent(new CustomEvent("gb-active", { detail: on }));
  }
  if (window.gbHost) window.gbHost.onActive(setActive);

  const quit = () => {
    try { localStorage.setItem("aim.lastQuit", String(Date.now())); } catch {}   // fuerza un último guardado de ajustes
    setTimeout(() => { if (host) host.postMessage("close"); else window.close(); }, 600);   // da tiempo a guardar en disco
  };
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-quit]").forEach(b => { b.onclick = e => { e.stopPropagation(); quit(); }; });
    if (!host) return;
    // el botón del menú principal usaría la pantalla completa del navegador: en la ventana propia, la del programa
    const b = document.getElementById("fsBtn"); if (b) b.onclick = () => host.postMessage("toggle-fullscreen");
  });
  if (!host) return;
  addEventListener("keydown", e => { if (e.key === "F11") { e.preventDefault(); e.stopPropagation(); host.postMessage("toggle-fullscreen"); } }, true);
})();

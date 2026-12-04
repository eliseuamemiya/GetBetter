/* Guardado permanente de ajustes (sensibilidad, DPI, mira, récords...).
   El navegador ya los guarda en localStorage, pero eso puede perderse (cambia el puerto, se cierra
   Edge a la fuerza, se limpia el perfil...). Con AimTrainer.exe, todo lo que empiece por "aim." se
   copia además a %LOCALAPPDATA%\AimTrainer\ajustes.json y se restaura al abrir.
   Se carga ANTES que el juego, justo después de settings.js (que trae lo guardado como window.__SAVED). */
(function () {
  "use strict";
  if (!/^https?:$/.test(location.protocol)) return;   // abierto con el .bat (file://): solo localStorage
  let ls; try { ls = window.localStorage; } catch { return; }

  // 1. Restaurar lo guardado en disco antes de que el juego lea sus ajustes
  const saved = window.__SAVED;
  let restored = false;
  if (saved && typeof saved === "object") {
    for (const k of Object.keys(saved)) {
      if (k.startsWith("aim.") && typeof saved[k] === "string") { try { ls.setItem(k, saved[k]); restored = true; } catch {} }
    }
  }

  // 2. Cada vez que el juego guarde algo "aim.*", copiarlo al disco (agrupado, como mucho cada 400 ms)
  function snapshot() {
    const o = {};
    for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k && k.startsWith("aim.")) o[k] = ls.getItem(k); }
    // todo lo no-ASCII como \uXXXX: así el servidor cuenta bytes = caracteres
    return JSON.stringify(o).replace(/[\u007f-￿]/g, c => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
  }
  let timer = null, dirty = false;
  function flush(keepalive) {
    clearTimeout(timer); timer = null;
    if (!dirty) return;
    dirty = false;
    fetch("/api/settings", { method: "POST", headers: { "X-Trainer": "1", "Content-Type": "application/json" },
      body: snapshot(), keepalive: !!keepalive }).catch(() => { dirty = true; });
  }
  function schedule() { dirty = true; if (!timer) timer = setTimeout(() => flush(false), 400); }

  const origSet = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    origSet.call(this, k, v);
    if (this === ls && typeof k === "string" && k.startsWith("aim.")) schedule();
  };
  // al cerrar la ventana o cambiar de modo: guardar ya
  addEventListener("pagehide", () => flush(true));
  addEventListener("blur", () => flush(true));

  // primera vez con esta versión: si no había archivo pero sí datos en el navegador, se copian
  if (!restored) { for (let i = 0; i < ls.length; i++) if ((ls.key(i) || "").startsWith("aim.")) { schedule(); break; } }
})();

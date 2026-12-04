/* Cuenta atrás 3 · 2 · 1 · ¡YA! al empezar una partida (compartida por todos los modos).
   Mientras cuenta puedes mover la mira, pero el tiempo no corre y los disparos no cuentan.
   El juego llama a GBCountdown.update(dt) cada frame y pregunta GBCountdown.active(). */
window.GBCountdown = (function () {
  "use strict";
  const STEP = 0.75;            // segundos por número
  let el = null, left = 0, shown = null, sound = null, goTimer = null;

  function ensure() {
    if (el) return;
    el = document.createElement("div"); el.id = "gbCount"; el.setAttribute("aria-live", "assertive");
    document.body.appendChild(el);
  }
  function show(text, isGo) {
    el.textContent = text;
    el.className = "";               // reinicia la animación
    void el.offsetWidth;
    el.className = isGo ? "pop go" : "pop";
  }
  return {
    start(onSound) {
      ensure(); clearTimeout(goTimer);
      sound = onSound; left = STEP * 3; shown = null;
      this.update(0);
    },
    active() { return left > 0; },
    update(dt) {
      if (left <= 0) return;
      left -= dt;
      if (left <= 0) {
        show(window.T ? T("¡YA!") : "GO!", true); if (sound) sound(0);
        goTimer = setTimeout(() => { if (el) el.className = "hidden"; }, 450);
        return;
      }
      const n = Math.ceil(left / STEP);
      if (n !== shown) { shown = n; show(String(n), false); if (sound) sound(n); }
    },
    cancel() { left = 0; clearTimeout(goTimer); if (el) el.className = "hidden"; },
  };
})();

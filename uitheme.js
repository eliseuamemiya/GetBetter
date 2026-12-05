/* Estilo de la interfaz: "underground" (oscuro, por defecto) o "classic" (claro).
   Se aplica antes de pintar la página (clase en <html>) y se cambia en Ajustes → Estilo. */
(function () {
  "use strict";
  const LIGHT_BG = "#f4f4f4", DARK_BG = "#1c1c1f";   // color de sala por defecto de cada estilo
  const load = () => { try { return JSON.parse(localStorage.getItem("aim.settings") || "{}"); } catch { return {}; } };
  const save = s => { try { localStorage.setItem("aim.settings", JSON.stringify(s)); } catch {} };
  const read = () => load().uiTheme === "classic" ? "classic" : "underground";
  const apply = t => document.documentElement.classList.toggle("ug", t !== "classic");
  // La sala del juego acompaña al estilo, pero solo si llevas el color por defecto (si elegiste otro, se respeta)
  function matchRoom(t) {
    const s = load(), bg = (s.bgColor || LIGHT_BG).toLowerCase();
    if (t !== "classic" && bg === LIGHT_BG) s.bgColor = DARK_BG;
    else if (t === "classic" && bg === DARK_BG) s.bgColor = LIGHT_BG;
    else return false;
    save(s); return true;
  }
  if (!load().uiTheme) matchRoom("underground");   // primera vez con esta versión: sala oscura
  apply(read());
  // Animaciones: "auto" sigue a Windows (Efectos de animación → prefers-reduced-motion),
  // "full" siempre completas, "reduced" siempre mínimas (solo fundidos). El CSS mira la clase gb-reduced.
  const mq = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  const motion = () => { const m = load().motion; return m === "full" || m === "reduced" ? m : "auto"; };
  const applyMotion = () => { const m = motion(); document.documentElement.classList.toggle("gb-reduced", m === "reduced" || (m === "auto" && !!mq && mq.matches)); };
  applyMotion();
  if (mq && mq.addEventListener) mq.addEventListener("change", () => { applyMotion(); document.dispatchEvent(new Event("gb-motion")); });
  // Lo decorativo (brillo de "Better", tarjetas escalonadas) solo la primera vez que se ve el menú
  // en cada apertura del programa; después el menú aparece directo.
  try {
    if (!sessionStorage.getItem("gb.firstShown") && !/range\.html/.test(location.pathname)) {
      sessionStorage.setItem("gb.firstShown", "1");
      document.documentElement.classList.add("gb-first");
      setTimeout(() => document.documentElement.classList.remove("gb-first"), 2500);
    }
  } catch {}
  window.GBTheme = {
    get: read,
    set(t) {
      const s = load(); s.uiTheme = t; save(s);
      matchRoom(t);
      apply(t); document.dispatchEvent(new Event("gb-theme"));
    },
  };
  document.addEventListener("DOMContentLoaded", () => {
    const sel = document.getElementById("uiTheme");
    if (sel) { sel.value = read(); sel.addEventListener("input", () => GBTheme.set(sel.value)); }
    const ms = document.getElementById("motion");
    if (ms) { ms.value = motion(); ms.addEventListener("input", () => { const s = load(); s.motion = ms.value; save(s); applyMotion(); document.dispatchEvent(new Event("gb-motion")); }); }
  });
})();

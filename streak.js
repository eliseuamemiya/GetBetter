/* Rachas: debajo del marcador superior, centrado. Arriba el contador del combo (COMBO ×12) mientras dure la
   racha; debajo, al llegar a cada nivel, una palabra (¡Bien!, ¡Genial!, ¡Increíble!…). Cada nivel tiene su
   color (blanco → cian → verde → amarillo → naranja → rojo → violeta → arcoíris) y el combo lo hereda.
   Un fallo lo reinicia todo. Esa franja queda por encima de donde salen los blancos.
   Uso desde cada modo:
     GBStreak.start({ unit: "hits" | "sec", tiers: "long" | "short" })  al empezar la partida
     GBStreak.hit()   acierto (o 1 s seguido sobre el blanco en Tracking)
     GBStreak.miss()  fallo: reinicia la racha
     GBStreak.stop()  al terminar
   Se puede quitar en ⚙ Ajustes → Gráficos → Rachas (aim.settings.streakOn = 0) y no se muestra nunca con
   animaciones reducidas: Animaciones en "Mínimas", o en "Según Windows" con las de Windows quitadas.
   Solo toca el DOM cuando cambia la racha: no añade trabajo por fotograma. */
(function () {
  "use strict";
  // [racha mínima, palabra (en español: i18n.js la traduce)]
  const TIERS = {
    long:  [[5, "¡Bien!"], [10, "¡Genial!"], [15, "¡Brutal!"], [20, "¡Increíble!"], [30, "¡Espectacular!"], [40, "¡Imparable!"], [50, "¡Legendario!"], [75, "¡Divino!"]],
    short: [[3, "¡Bien!"], [5, "¡Genial!"], [7, "¡Brutal!"], [10, "¡Increíble!"], [14, "¡Espectacular!"], [18, "¡Imparable!"], [24, "¡Legendario!"], [32, "¡Divino!"]],
  };
  const T = (s, ...a) => (window.T ? window.T(s, ...a) : s.replace(/\{(\d)\}/g, (_, i) => a[i]));
  const OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
  let el, comboEl, lblEl, numEl, wEl, n = 0, opt = { unit: "hits", tiers: "long" }, wordAnim = null, visible = false;
  const reduced = () => document.documentElement.classList.contains("gb-reduced");
  const settings = () => { try { return JSON.parse(localStorage.getItem("aim.settings") || "{}"); } catch { return {}; } };
  // con animaciones reducidas (Mínimas, o Según Windows con las de Windows quitadas: clase gb-reduced) no salen
  let enabled = true;
  const readEnabled = () => { const s = settings(); enabled = s.streakOn !== 0 && s.streakOn !== "0" && !reduced(); };
  readEnabled();

  function ensure() {
    if (el) return;
    el = document.createElement("div"); el.id = "gbStreak"; el.setAttribute("aria-live", "polite");
    comboEl = document.createElement("div"); comboEl.className = "combo";
    lblEl = document.createElement("span"); lblEl.className = "lbl";
    numEl = document.createElement("b"); numEl.className = "num";
    comboEl.append(lblEl, numEl);
    wEl = document.createElement("b"); wEl.className = "w";
    el.append(comboEl, wEl); document.body.append(el);
  }
  const tiers = () => TIERS[opt.tiers] || TIERS.long;
  const showFrom = () => Math.max(2, tiers()[0][0] - 2);           // el combo aparece un poco antes de la 1.ª palabra
  function tierOf(k) {                                              // nivel alcanzado con k (-1 = ninguno)
    const L = tiers(); let i = -1;
    for (let j = 0; j < L.length; j++) if (k >= L[j][0]) i = j;
    return i;
  }
  function wordAt(k) {                                              // índice de la palabra que toca justo en k (o -1)
    const L = tiers(), top = L[L.length - 1];
    for (let i = 0; i < L.length; i++) if (L[i][0] === k) return i;
    if (k > top[0] && (k - top[0]) % 25 === 0) return L.length - 1;   // pasado el último nivel: se repite cada 25
    return -1;
  }
  function paintCombo() {
    lblEl.textContent = opt.unit === "sec" ? T("En el blanco") : "Combo";
    numEl.textContent = opt.unit === "sec" ? n + " s" : "×" + n;
    el.dataset.tier = String(tierOf(n));                          // color del nivel (CSS)
  }

  function setVisible(on) {
    if (on === visible) return; visible = on;
    el.getAnimations().forEach(a => a.cancel());
    el.animate(on ? [{ opacity: 0, transform: reduced() ? "translateX(-50%)" : "translate(-50%, -8px)" }, { opacity: 1, transform: "translateX(-50%)" }]
                  : [{ opacity: 1 }, { opacity: 0 }],
      { duration: on ? 200 : 260, easing: OUT, fill: "forwards" });
  }
  function popWord(i) {
    wEl.textContent = T(tiers()[i][1]);
    if (wordAnim) wordAnim.cancel();
    const r = reduced();
    // entra con un golpe, se queda un momento y se apaga; si llega otra palabra, la sustituye al instante
    // (la curva va en cada tramo: en las opciones se aplicaría a los 2.2 s enteros)
    wordAnim = wEl.animate([
      { opacity: 0, transform: r ? "none" : "translateY(-6px) scale(.88)", offset: 0, easing: OUT },
      { opacity: 1, transform: r ? "none" : "scale(1.06)", offset: 0.08, easing: OUT },
      { opacity: 1, transform: "none", offset: 0.15 },
      { opacity: 1, transform: "none", offset: 0.8, easing: "ease-in" },
      { opacity: 0, transform: "none", offset: 1 },
    ], { duration: 2200, easing: "linear", fill: "forwards" });
  }
  function bump(big) {
    if (reduced()) return;
    numEl.animate([{ transform: `scale(${big ? 1.3 : 1.15})` }, { transform: "none" }], { duration: big ? 260 : 160, easing: OUT });
  }

  function hit() {
    if (!enabled) return;
    ensure(); n++;
    const w = wordAt(n);
    if (n >= showFrom()) { paintCombo(); setVisible(true); bump(w >= 0); }
    if (w >= 0) popWord(w);
  }
  function clear() {
    n = 0; setVisible(false);
    if (wordAnim) { wordAnim.cancel(); wordAnim = null; }
  }
  function miss() { if (el) clear(); else n = 0; }
  function start(o) {
    ensure(); opt = Object.assign({ unit: "hits", tiers: "long" }, o || {});
    visible = true; clear(); el.getAnimations().forEach(a => a.finish());
    wEl.textContent = ""; el.dataset.tier = "-1";
  }
  function stop() { if (el) clear(); }
  document.addEventListener("gb-lang", () => { if (el && n) paintCombo(); updateNote(); });   // idioma cambiado a mitad de racha
  // opción en Ajustes → Gráficos → Rachas
  function updateNote() {
    const note = document.getElementById("streakNote"); if (!note) return;
    const m = settings().motion;
    note.textContent = !reduced() ? ""
      : m === "reduced" ? T("Con Animaciones en Mínimas no se muestran.")
      : T("Tu Windows tiene las animaciones quitadas: con Animaciones en Según Windows no se muestran.");
  }
  function onChange() { readEnabled(); updateNote(); if (!enabled) stop(); }
  document.addEventListener("gb-motion", onChange);
  document.addEventListener("DOMContentLoaded", () => {
    const sel = document.getElementById("streakOn"); if (!sel) return;
    sel.value = settings().streakOn === 0 || settings().streakOn === "0" ? "0" : "1";
    sel.addEventListener("input", () => {
      const s = settings(); s.streakOn = sel.value === "0" ? 0 : 1;
      try { localStorage.setItem("aim.settings", JSON.stringify(s)); } catch {}
      document.dispatchEvent(new Event("gb-streak")); onChange();
    });
    updateNote();
  });
  window.GBStreak = { start, hit, miss, stop, get count() { return n; } };
})();

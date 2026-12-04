/* Rachas: al acertar muchas seguidas aparece una palabra (¡Bien!, ¡Genial!, ¡Increíble!…) en el borde
   izquierdo de la pantalla, lejos del centro donde salen los blancos. Un fallo la reinicia.
   Uso desde cada modo:
     GBStreak.start({ unit: "hits" | "sec", tiers: "long" | "short" })  al empezar la partida
     GBStreak.hit()   acierto (o 1 s seguido sobre el blanco en Tracking)
     GBStreak.miss()  fallo: reinicia la racha
     GBStreak.stop()  al terminar
   Solo toca el DOM cuando cambia la racha: no añade trabajo por fotograma. */
(function () {
  "use strict";
  // [racha mínima, palabra (en español: i18n.js la traduce)]
  const TIERS = {
    long:  [[5, "¡Bien!"], [10, "¡Genial!"], [15, "¡Brutal!"], [20, "¡Increíble!"], [30, "¡Espectacular!"], [40, "¡Imparable!"], [50, "¡Legendario!"], [75, "¡Divino!"]],
    short: [[3, "¡Bien!"], [5, "¡Genial!"], [7, "¡Brutal!"], [10, "¡Increíble!"], [14, "¡Espectacular!"], [18, "¡Imparable!"], [24, "¡Legendario!"], [32, "¡Divino!"]],
  };
  const T = (s, ...a) => (window.T ? window.T(s, ...a) : s.replace(/\{(\d)\}/g, (_, i) => a[i]));
  let el = null, wEl = null, nEl = null, n = 0, opt = { unit: "hits", tiers: "long" }, wordAnim = null, hideT = 0, visible = false;
  const reduced = () => document.documentElement.classList.contains("gb-reduced");

  function ensure() {
    if (el) return;
    el = document.createElement("div"); el.id = "gbStreak"; el.setAttribute("aria-live", "polite");
    wEl = document.createElement("b"); wEl.className = "w";
    nEl = document.createElement("span"); nEl.className = "n";
    el.append(wEl, nEl); document.body.append(el);
  }
  const tiers = () => TIERS[opt.tiers] || TIERS.long;
  const showFrom = () => Math.max(2, tiers()[0][0] - 2);          // el contador aparece un poco antes de la 1.ª palabra
  function tierAt(k) {                                             // índice de la palabra que toca justo en k (o -1)
    const L = tiers(), top = L[L.length - 1];
    for (let i = 0; i < L.length; i++) if (L[i][0] === k) return i;
    if (k > top[0] && (k - top[0]) % 25 === 0) return L.length - 1;   // pasado el último nivel: se repite cada 25
    return -1;
  }
  function countText() { return opt.unit === "sec" ? T("{0} s en el blanco", n) : T("{0} seguidas", n); }

  function setVisible(on) {
    if (on === visible) return; visible = on;
    el.getAnimations().forEach(a => a.cancel());
    el.animate(on ? [{ opacity: 0, transform: reduced() ? "none" : "translateX(-10px)" }, { opacity: 1, transform: "none" }]
                  : [{ opacity: 1 }, { opacity: 0 }],
      { duration: on ? 200 : 260, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "forwards" });
  }
  function popWord(i) {
    const L = tiers();
    wEl.textContent = T(L[i][1]);
    wEl.dataset.tier = String(Math.min(i, 7));
    if (wordAnim) wordAnim.cancel();
    const r = reduced();
    // entra rápido (golpe), se queda un momento y se apaga; si llega otra palabra, la nueva la sustituye al instante
    // (la curva va en cada tramo; en las opciones se aplicaría a los 2.2 s enteros y se apagaría casi al momento)
    const out = "cubic-bezier(0.23, 1, 0.32, 1)";
    wordAnim = wEl.animate([
      { opacity: 0, transform: r ? "none" : "translateX(-14px) scale(.9)", offset: 0, easing: out },
      { opacity: 1, transform: r ? "none" : "translateX(0) scale(1.04)", offset: 0.08, easing: out },
      { opacity: 1, transform: "none", offset: 0.14 },
      { opacity: 1, transform: "none", offset: 0.8, easing: "ease-in" },
      { opacity: 0, transform: "none", offset: 1 },
    ], { duration: 2200, easing: "linear", fill: "forwards" });
  }
  function bump() {
    if (reduced()) return;
    nEl.animate([{ transform: "scale(1.12)" }, { transform: "none" }], { duration: 160, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
  }

  function hit() {
    ensure(); n++;
    if (n >= showFrom()) { nEl.textContent = countText(); setVisible(true); bump(); }
    const i = tierAt(n); if (i >= 0) popWord(i);
  }
  function miss() {
    if (!el) { n = 0; return; }
    n = 0; setVisible(false);
    if (wordAnim) { wordAnim.cancel(); wordAnim = null; } wEl.style.opacity = "0";
  }
  function start(o) {
    ensure(); opt = Object.assign({ unit: "hits", tiers: "long" }, o || {});
    n = 0; visible = true; setVisible(false); el.getAnimations().forEach(a => a.finish());
    if (wordAnim) { wordAnim.cancel(); wordAnim = null; } wEl.style.opacity = "0"; wEl.textContent = ""; nEl.textContent = "";
  }
  function stop() { if (el) miss(); }
  // al cambiar de idioma en mitad de una racha, el contador se reescribe
  document.addEventListener("gb-lang", () => { if (el && n) nEl.textContent = countText(); });
  window.GBStreak = { start, hit, miss, stop, get count() { return n; } };
})();

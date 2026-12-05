/* Pantalla: resolución de renderizado y contador de FPS (⚙ Ajustes → Gráficos → Pantalla).
   - Resolución: "native" (la de tu pantalla) o una fija (1920x1080, 1280x960…). Se dibuja a esa resolución
     y se estira a toda la ventana, como en Valorant: 4:3 estirado ensancha los blancos y el FOV vertical se
     mantiene. Bajarla también da más FPS. Se aplica al momento, sin recargar.
   - Contador de FPS: abajo a la derecha, se puede ocultar.
   Guardado en aim.settings.res y aim.settings.fpsOn (compartido por los modos 2D y el Peek Range).
   Uso:  GBDisplay.size()              → { w, h, native } tamaño del búfer de dibujo
         GBDisplay.onChange(fn)        → fn() al cambiar la resolución o el tamaño de la ventana
         GBDisplay.frame(now, extra)   → cuenta el fotograma (cada 0,5 s escribe "144 FPS" + extra) */
(function () {
  "use strict";
  const RES = ["native", "3840x2160", "2560x1440", "1920x1080", "1680x1050", "1600x900", "1440x1080", "1280x1024", "1280x960", "1280x720", "1024x768"];
  const T = (s, ...a) => (window.T ? window.T(s, ...a) : s.replace(/\{(\d)\}/g, (_, i) => a[i]));
  const load = () => { try { return JSON.parse(localStorage.getItem("aim.settings") || "{}"); } catch { return {}; } };
  const save = (k, v) => { const s = load(); s[k] = v; try { localStorage.setItem("aim.settings", JSON.stringify(s)); } catch {} };
  const resOf = () => { const r = load().res; return RES.includes(r) ? r : "native"; };
  const fpsOn = () => { const v = load().fpsOn; return v !== 0 && v !== "0"; };
  let res = resOf(), showFps = fpsOn();
  const subs = [];

  function size() {
    if (res === "native") { const d = window.devicePixelRatio || 1; return { w: Math.round(innerWidth * d), h: Math.round(innerHeight * d), native: true }; }
    const [w, h] = res.split("x").map(Number); return { w, h, native: false };
  }
  function changed() { subs.forEach(f => { try { f(); } catch (e) { console.error(e); } }); }
  addEventListener("resize", changed);

  // ---- contador de FPS ----
  let n = 0, t0 = 0, el = null;
  function fpsEl() {
    if (!el) { el = document.getElementById("fps"); if (!el) { el = document.createElement("div"); el.id = "fps"; document.body.append(el); } }
    return el;
  }
  function frame(now, extra) {
    if (!showFps) return;
    n++;
    if (!t0) { t0 = now; return; }
    if (now - t0 >= 500) { fpsEl().textContent = Math.round(n * 1000 / (now - t0)) + " FPS" + (extra || ""); n = 0; t0 = now; }
  }
  function applyFps() { const e = fpsEl(); e.style.display = showFps ? "" : "none"; if (!showFps) e.textContent = ""; n = 0; t0 = 0; }

  // ---- filas de Ajustes ----
  function label(r) {
    if (r === "native") { const d = window.devicePixelRatio || 1; return T("Nativa ({0})", Math.round(screen.width * d) + "×" + Math.round(screen.height * d)); }
    const [w, h] = r.split("x").map(Number), a = w / h;
    const asp = Math.abs(a - 16 / 9) < 0.01 ? "16:9" : Math.abs(a - 16 / 10) < 0.01 ? "16:10" : Math.abs(a - 4 / 3) < 0.01 ? "4:3" : Math.abs(a - 5 / 4) < 0.01 ? "5:4" : "";
    const sAsp = screen.width / screen.height, stretched = asp && Math.abs(a - sAsp) > 0.02;
    return `${w}×${h} · ${asp}${stretched ? " " + T("estirada") : ""}`;
  }
  function fillRes(sel) {
    sel.innerHTML = "";
    for (const r of RES) { const o = document.createElement("option"); o.value = r; o.textContent = label(r); sel.append(o); }
    sel.value = res;
  }
  document.addEventListener("DOMContentLoaded", () => {
    const sel = document.getElementById("resSel");
    if (sel) {
      fillRes(sel);
      sel.addEventListener("change", () => { res = sel.value; save("res", res); changed(); document.dispatchEvent(new Event("gb-display")); });
      document.addEventListener("gb-lang", () => fillRes(sel));
    }
    const f = document.getElementById("fpsOn");
    if (f) {
      f.value = showFps ? "1" : "0";
      f.addEventListener("input", () => { showFps = f.value !== "0"; save("fpsOn", showFps ? 1 : 0); applyFps(); document.dispatchEvent(new Event("gb-display")); });
    }
    applyFps();
  });
  window.GBDisplay = { size, onChange: fn => subs.push(fn), frame, get fpsOn() { return showFps; } };
})();

/* Panel de Ajustes por pestañas, con filas (etiqueta a la izquierda, control a la derecha).
   - Pestañas: <div class="stabs"><button data-tab="x">…</button></div> + <div class="spane" data-pane="x">…</div>
     (recuerda la última pestaña abierta mientras el programa sigue abierto)
   - <select class="seg">: se muestra como botones segmentados; el <select> sigue existiendo y recibe
     los eventos "input"/"change" de siempre, así el código de cada página no cambia.
     Texto de cada botón: lo que hay antes de " — " en la opción (el resto queda como descripción).
   - <input type="range"> con <b class="rv" data-pct> al lado: muestra el valor en %.
   Al abrir Ajustes se sincroniza todo con los valores actuales. */
(function () {
  "use strict";
  const segs = [];
  function makeSeg(sel) {
    const g = document.createElement("div"); g.className = "segset";
    sel.classList.add("segHidden"); sel.after(g);
    const sync = () => g.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === String(sel.value)));
    const render = () => {
      g.innerHTML = "";
      for (const o of sel.options) {
        const b = document.createElement("button"); b.type = "button"; b.dataset.v = o.value;
        const full = o.textContent.trim(), short = full.split(" — ")[0];
        b.textContent = short; if (short !== full) b.title = full;
        b.onclick = () => {
          if (sel.value === o.value) return;
          sel.value = o.value;
          sel.dispatchEvent(new Event("input", { bubbles: true }));
          sel.dispatchEvent(new Event("change", { bubbles: true }));
          sync();
        };
        g.append(b);
      }
      sync();
    };
    render(); segs.push({ render, sync });
  }
  function syncRanges() {
    document.querySelectorAll(".rv[data-pct]").forEach(o => {
      const r = o.parentElement.querySelector("input[type=range]");
      if (r) o.textContent = Math.round(parseFloat(r.value) * 100) + "%";
    });
  }
  function syncAll() { segs.forEach(s => s.sync()); syncRanges(); if (window.GBCrosshair) GBCrosshair.refresh(); }

  document.addEventListener("DOMContentLoaded", () => {
    const root = document.getElementById("settings"); if (!root) return;
    // pestañas
    const tabs = [...root.querySelectorAll(".stabs [data-tab]")], panes = [...root.querySelectorAll(".spane")];
    const key = "gb.setTab." + location.pathname;
    const open = id => {
      if (!panes.some(p => p.dataset.pane === id)) id = tabs[0] && tabs[0].dataset.tab;
      tabs.forEach(t => t.classList.toggle("on", t.dataset.tab === id));
      panes.forEach(p => p.classList.toggle("on", p.dataset.pane === id));
      try { sessionStorage.setItem(key, id); } catch {}
      const card = root.querySelector(".card"); if (card) card.scrollTop = 0;
    };
    tabs.forEach(t => { t.type = "button"; t.onclick = () => open(t.dataset.tab); });
    let last = null; try { last = sessionStorage.getItem(key); } catch {}
    open(last);
    // controles
    root.querySelectorAll("select.seg").forEach(makeSeg);
    root.addEventListener("input", e => { if (e.target.type === "range") syncRanges(); });
    // al abrir Ajustes (la página quita la clase "hidden"), poner todo al día
    new MutationObserver(() => { if (!root.classList.contains("hidden")) syncAll(); }).observe(root, { attributes: true, attributeFilter: ["class"] });
    // al cambiar de idioma, los textos de las opciones ya vienen traducidos: rehacer los botones
    document.addEventListener("gb-lang", () => segs.forEach(s => s.render()));
    syncAll();
  });
  window.GBSettingsUI = { sync: syncAll };
})();

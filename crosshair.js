/* Mira de GetBetter, compatible con los códigos de mira de Valorant.
   - GBCrosshair.get() / set(cfg): mira actual (se guarda en aim.settings.xh y se comparte entre páginas)
   - GBCrosshair.parse(código) → cfg      ·   GBCrosshair.encode(cfg) → código para pegar en Valorant
   - GBCrosshair.draw(ctx, cx, cy, escala, cfg, colorForzado): escala = alto de la pantalla en píxeles / 1080
     (los tamaños de Valorant son píxeles a 1080p)
   - GBCrosshair.mount(contenedor): panel de Ajustes → Mira (código, vista previa y todas las opciones)
   Formato del código: "0;P;c;5;h;0;0l;4;0o;2;..." (sección P = mira principal; claves de una o dos letras).
   Se importa la mira principal. Los errores de movimiento/disparo no se usan: en GetBetter la mira es fija. */
(function () {
  "use strict";
  const T = window.T || (s => s);
  // colores fijos de Valorant (c;0..7); 8 = personalizado (u;RRGGBBAA)
  const PALETTE = ["#ffffff", "#00ff00", "#7fff00", "#dfff00", "#ffff00", "#00ffff", "#ff00ff", "#ff0000"];
  const PALETTE_NAMES = ["Blanco", "Verde", "Amarillo verdoso", "Verde amarillento", "Amarillo", "Cian", "Rosa", "Rojo"];
  // mira por defecto de Valorant
  const DEF = {
    color: "#ffffff", colorIdx: 0,
    outline: 1, outlineThick: 1, outlineAlpha: 0.5,
    dot: 0, dotThick: 2, dotAlpha: 1,
    inner: { show: 1, len: 6, vlen: 6, split: 0, thick: 2, offset: 3, alpha: 0.8 },
    outer: { show: 1, len: 2, vlen: 2, split: 0, thick: 2, offset: 10, alpha: 0.35 },
  };
  const clone = o => JSON.parse(JSON.stringify(o));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const num = (v, d) => { const n = parseFloat(v); return isFinite(n) ? n : d; };

  // ---------------------------------------------------------------- código de Valorant
  function parse(code) {
    const tok = String(code || "").trim().replace(/\s+/g, "").split(";").filter(t => t !== "");
    if (tok.length < 3 || !/^\d+$/.test(tok[0])) throw new Error("bad");
    const cfg = clone(DEF); let sec = "", seenP = false, any = false;
    for (let i = 1; i < tok.length;) {
      const k = tok[i];
      if (k === "P" || k === "A" || k === "S") { sec = k; if (k === "P") seenP = true; i++; continue; }
      const v = tok[i + 1]; i += 2;
      if (v === undefined) break;
      if (sec !== "P") continue;                    // solo la mira principal
      any = true;
      const L = k[0] === "0" ? cfg.inner : k[0] === "1" ? cfg.outer : null, kk = L ? k.slice(1) : k;
      if (L) {
        if (kk === "b") L.show = +v ? 1 : 0;
        else if (kk === "t") L.thick = clamp(num(v, L.thick), 0, 10);
        else if (kk === "l") L.len = clamp(num(v, L.len), 0, 20);
        else if (kk === "v") L.vlen = clamp(num(v, L.vlen), 0, 20);
        else if (kk === "g") L.split = +v ? 1 : 0;
        else if (kk === "o") L.offset = clamp(num(v, L.offset), 0, 40);
        else if (kk === "a") L.alpha = clamp(num(v, L.alpha), 0, 1);
        continue;
      }
      if (k === "c") { const n = parseInt(v, 10); cfg.colorIdx = clamp(isFinite(n) ? n : 0, 0, 8); if (cfg.colorIdx < 8) cfg.color = PALETTE[cfg.colorIdx]; }
      else if (k === "u") { const m = /^#?([0-9a-f]{6})/i.exec(v); if (m) cfg.custom = "#" + m[1].toLowerCase(); }
      else if (k === "h") cfg.outline = +v ? 1 : 0;
      else if (k === "t") cfg.outlineThick = clamp(num(v, 1), 1, 6);
      else if (k === "o") cfg.outlineAlpha = clamp(num(v, 0.5), 0, 1);
      else if (k === "d") cfg.dot = +v ? 1 : 0;
      else if (k === "z") cfg.dotThick = clamp(num(v, 2), 1, 6);
      else if (k === "a") cfg.dotAlpha = clamp(num(v, 1), 0, 1);
    }
    if (!seenP && !any) throw new Error("bad");
    if (cfg.colorIdx === 8) cfg.color = cfg.custom || "#ffffff";
    delete cfg.custom;
    if (!cfg.inner.split) cfg.inner.vlen = cfg.inner.len;
    if (!cfg.outer.split) cfg.outer.vlen = cfg.outer.len;
    return cfg;
  }
  function encode(c) {
    const f = n => String(+(+n).toFixed(3));
    const idx = PALETTE.indexOf((c.color || "").toLowerCase());
    const out = ["0", "P"];
    if (idx >= 0) out.push("c", idx); else out.push("c", 8, "u", c.color.replace("#", "").toUpperCase() + "FF");
    out.push("h", c.outline ? 1 : 0, "t", f(c.outlineThick), "o", f(c.outlineAlpha), "d", c.dot ? 1 : 0, "z", f(c.dotThick), "a", f(c.dotAlpha));
    for (const [p, L] of [["0", c.inner], ["1", c.outer]])
      out.push(p + "b", L.show ? 1 : 0, p + "t", f(L.thick), p + "l", f(L.len), p + "v", f(L.split ? L.vlen : L.len), p + "g", L.split ? 1 : 0, p + "o", f(L.offset), p + "a", f(L.alpha), p + "m", 0, p + "f", 0);
    return out.join(";");
  }

  // ---------------------------------------------------------------- guardar / cargar
  const load = () => { try { return JSON.parse(localStorage.getItem("aim.settings") || "{}"); } catch { return {}; } };
  function normalize(x) {
    const c = Object.assign(clone(DEF), x || {});
    c.inner = Object.assign(clone(DEF.inner), (x && x.inner) || {});
    c.outer = Object.assign(clone(DEF.outer), (x && x.outer) || {});
    return c;
  }
  // de la mira antigua de GetBetter (cColor, cLen...) a la nueva
  function migrate(s) {
    const c = clone(DEF);
    c.color = /^#[0-9a-f]{6}$/i.test(s.cColor || "") ? s.cColor.toLowerCase() : "#00ffff"; c.colorIdx = PALETTE.indexOf(c.color); if (c.colorIdx < 0) c.colorIdx = 8;
    c.outline = s.cOutline === 0 ? 0 : 1; c.outlineThick = 1; c.outlineAlpha = 1;
    c.dot = s.cDot ? 1 : 0; c.dotThick = clamp(+s.cThick || 2, 1, 6);
    c.inner = { show: 1, len: clamp(s.cLen ?? 5, 0, 20), vlen: clamp(s.cLen ?? 5, 0, 20), split: 0, thick: clamp(s.cThick ?? 2, 0, 10), offset: clamp(s.cGap ?? 3, 0, 40), alpha: 1 };
    c.outer.show = 0;
    return c;
  }
  let cur = (() => { const s = load(); return s.xh ? normalize(s.xh) : migrate(s); })();
  function set(cfg) {
    cur = normalize(cfg);
    const s = load(); s.xh = cur;
    try { localStorage.setItem("aim.settings", JSON.stringify(s)); } catch {}
    document.dispatchEvent(new CustomEvent("gb-crosshair", { detail: cur }));
    if (panel) panel.refresh();
  }

  // ---------------------------------------------------------------- dibujo
  function draw(ctx, cx, cy, k, c, force) {
    c = c || cur; const col = force || c.color;
    const px = v => Math.round(v * k);
    const rects = [];   // [x, y, w, h, alfa]
    for (const L of [c.inner, c.outer]) {
      if (!L.show || L.thick <= 0) continue;
      const t = Math.max(1, px(L.thick)), o = px(L.offset), lh = px(L.len), lv = px(L.split ? L.vlen : L.len);
      const x0 = cx - Math.floor(t / 2), y0 = cy - Math.floor(t / 2);
      if (lh > 0) rects.push([cx - o - lh, y0, lh, t, L.alpha], [cx + o + (t % 2), y0, lh, t, L.alpha]);
      if (lv > 0) rects.push([x0, cy - o - lv, t, lv, L.alpha], [x0, cy + o + (t % 2), t, lv, L.alpha]);
    }
    if (c.dot) { const d = Math.max(1, px(c.dotThick)); rects.push([cx - Math.floor(d / 2), cy - Math.floor(d / 2), d, d, c.dotAlpha]); }
    const prevA = ctx.globalAlpha;
    if (c.outline && c.outlineAlpha > 0) {
      const ow = Math.max(1, px(c.outlineThick));
      ctx.fillStyle = "#000";
      ctx.globalAlpha = c.outlineAlpha;
      for (const [x, y, w, h, a] of rects) { if (a > 0) ctx.fillRect(x - ow, y - ow, w + 2 * ow, h + 2 * ow); }
    }
    ctx.fillStyle = col;
    for (const [x, y, w, h, a] of rects) { if (a <= 0) continue; ctx.globalAlpha = a; ctx.fillRect(x, y, w, h); }
    ctx.globalAlpha = prevA;
  }

  // ---------------------------------------------------------------- panel de Ajustes → Mira
  let panel = null;
  function mount(root) {
    if (!root) return;
    const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
    const row = (label, ...ctrls) => { const r = el("div", "srow"); r.append(el("span", "sl", T(label))); const c = el("div", "sc"); c.append(...ctrls); r.append(c); return r; };
    const onoff = (get, put) => {
      const g = el("div", "segset");
      for (const [v, t] of [[1, "Sí"], [0, "No"]]) { const b = el("button", "", T(t)); b.type = "button"; b.dataset.v = v; b.onclick = () => { put(v); }; g.append(b); }
      g.refresh = () => g.querySelectorAll("button").forEach(b => b.classList.toggle("on", +b.dataset.v === (get() ? 1 : 0)));
      return g;
    };
    const slider = (min, max, step, get, put) => {
      const w = el("div", "sval"), r = el("input"), n = el("input");
      r.type = "range"; r.min = min; r.max = max; r.step = step;
      n.type = "number"; n.min = min; n.max = max; n.step = step;
      r.oninput = () => { put(+r.value); n.value = r.value; };
      n.onchange = () => { const v = clamp(num(n.value, get()), min, max); put(v); };
      n.addEventListener("keydown", e => e.stopPropagation());
      w.append(r, n); w.refresh = () => { r.value = get(); n.value = +(+get()).toFixed(3); };
      return w;
    };
    const parts = [];
    const upd = fn => { const c = clone(cur); fn(c); set(c); };
    root.innerHTML = "";

    // código + vista previa
    const top = el("div", "xhTop");
    const prev = el("canvas", "xhPrev"); prev.width = 220; prev.height = 140;
    const codeBox = el("div", "xhCode");
    const inp = el("input"); inp.type = "text"; inp.spellcheck = false; inp.placeholder = T("Pega aquí tu código (empieza por 0;P;…)");
    inp.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") imp.click(); });
    const msg = el("div", "xhMsg");
    const imp = el("button", "", T("Importar")); imp.type = "button";
    const cp = el("button", "ghost", T("Copiar código")); cp.type = "button";
    const rst = el("button", "ghost", T("Por defecto")); rst.type = "button";
    const say = (t, ok) => { msg.textContent = t; msg.className = "xhMsg " + (ok ? "ok" : "bad"); };
    imp.onclick = () => { try { set(parse(inp.value)); say(T("Mira importada"), true); } catch { say(T("Código no válido"), false); } };
    cp.onclick = async () => {
      const code = encode(cur); inp.value = code;
      try { await navigator.clipboard.writeText(code); say(T("Copiado: pégalo en Valorant (Importar perfil)"), true); }
      catch { inp.select(); say(T("Selecciona el código y cópialo con Ctrl+C"), true); }
    };
    rst.onclick = () => { set(clone(DEF)); say("", true); };
    const btns = el("div", "xhBtns"); btns.append(imp, cp, rst);
    codeBox.append(el("label", "xhLbl", T("Código de mira de Valorant")), inp, btns, msg,
      el("div", "info", T("En Valorant: Ajustes → Mira → botón de exportar perfil (copia el código). Pégalo aquí y pulsa Importar.")));
    top.append(prev, codeBox); root.append(top);

    // color
    const sw = el("div", "xhColors");
    PALETTE.forEach((p, i) => { const b = el("button", "sw"); b.type = "button"; b.style.setProperty("background", p, "important"); b.title = T(PALETTE_NAMES[i]); b.onclick = () => upd(c => { c.color = p; c.colorIdx = i; }); sw.append(b); });
    const custom = el("input"); custom.type = "color"; custom.title = T("Personalizado");
    custom.oninput = () => upd(c => { c.color = custom.value.toLowerCase(); c.colorIdx = PALETTE.indexOf(c.color); if (c.colorIdx < 0) c.colorIdx = 8; });
    sw.append(custom);
    sw.refresh = () => { sw.querySelectorAll(".sw").forEach((b, i) => b.classList.toggle("on", PALETTE[i] === cur.color)); custom.value = cur.color; };

    const grp = (title, ...rows) => { const g = el("div", "sgroup"); g.append(el("h2", "", T(title)), ...rows); root.append(g); };
    const O = { outline: onoff(() => cur.outline, v => upd(c => c.outline = v)), oT: slider(1, 6, 1, () => cur.outlineThick, v => upd(c => c.outlineThick = v)), oA: slider(0, 1, 0.05, () => cur.outlineAlpha, v => upd(c => c.outlineAlpha = v)),
      dot: onoff(() => cur.dot, v => upd(c => c.dot = v)), dT: slider(1, 6, 1, () => cur.dotThick, v => upd(c => c.dotThick = v)), dA: slider(0, 1, 0.05, () => cur.dotAlpha, v => upd(c => c.dotAlpha = v)) };
    grp("General", row("Color", sw), row("Contorno", O.outline), row("Opacidad del contorno", O.oA), row("Grosor del contorno", O.oT),
      row("Punto central", O.dot), row("Opacidad del punto", O.dA), row("Grosor del punto", O.dT));
    parts.push(sw, ...Object.values(O));
    for (const [key, title, maxOff] of [["inner", "Líneas interiores", 20], ["outer", "Líneas exteriores", 40]]) {
      const L = () => cur[key];
      const R = { show: onoff(() => L().show, v => upd(c => c[key].show = v)), a: slider(0, 1, 0.05, () => L().alpha, v => upd(c => c[key].alpha = v)),
        l: slider(0, 20, 1, () => L().len, v => upd(c => { c[key].len = v; if (!c[key].split) c[key].vlen = v; })),
        split: onoff(() => L().split, v => upd(c => { c[key].split = v; if (!v) c[key].vlen = c[key].len; })),
        v: slider(0, 20, 1, () => L().vlen, v => upd(c => { c[key].vlen = v; c[key].split = 1; })),
        t: slider(0, 10, 1, () => L().thick, v => upd(c => c[key].thick = v)), o: slider(0, maxOff, 1, () => L().offset, v => upd(c => c[key].offset = v)) };
      grp(title, row("Mostrar", R.show), row("Opacidad", R.a), row("Longitud", R.l), row("Longitud vertical aparte", R.split), row("Longitud vertical", R.v),
        row("Grosor", R.t), row("Separación", R.o));
      parts.push(...Object.values(R));
    }
    function paintPreview() {
      const g = prev.getContext("2d"), s = load();
      g.fillStyle = /^#[0-9a-f]{6}$/i.test(s.bgColor || "") ? s.bgColor : "#1c1c1f"; g.fillRect(0, 0, prev.width, prev.height);
      // tamaño real, como en el juego a la resolución de esta pantalla (los tamaños de Valorant son píxeles a 1080p)
      draw(g, prev.width / 2, prev.height / 2, Math.max(1, screen.height / 1080), cur);
    }
    panel = { refresh() { parts.forEach(p => p.refresh && p.refresh()); paintPreview(); } };
    panel.refresh();
  }

  window.GBCrosshair = { get: () => cur, set, parse, encode, draw, mount, DEFAULT: clone(DEF), PALETTE,
    refresh: () => { if (panel) panel.refresh(); } };
  document.addEventListener("DOMContentLoaded", () => {
    const root = document.getElementById("xhPanel");
    if (root) { mount(root); document.addEventListener("gb-lang", () => mount(root)); }
    // el fondo de la vista previa sigue al color de la sala
    document.addEventListener("input", e => { if (e.target && e.target.id === "bgColor" && panel) panel.refresh(); });
  });
})();

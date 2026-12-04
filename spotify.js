/* Mini-reproductor de Spotify para el Aim Trainer.
   Habla con el servidor local de AimTrainer.exe (127.0.0.1), que usa los controles multimedia de
   Windows para leer y controlar la app de Spotify del PC. Si la página se abre sin el .exe (por
   ejemplo con AimTrainer.bat), el reproductor simplemente no aparece.
   Solo se muestra en el menú, los resultados y la pausa; durante la partida no hace nada. */
(function () {
  "use strict";
  if (!/^https?:$/.test(location.protocol)) return;

  const css = `
  #spMini { position: fixed; left: 16px; bottom: 16px; z-index: 1000; display: flex; align-items: center; gap: 10px;
    width: min(340px, calc(100vw - 32px)); padding: 8px 10px; border-radius: 12px; background: #12151bf2;
    border: 1px solid #2a2f3a; color: #e8ebf0; font: 13px/1.3 "Segoe UI", system-ui, sans-serif;
    box-shadow: 0 6px 24px #0007; user-select: none; }
  #spMini.hidden { display: none; }
  #spMini .cover { width: 44px; height: 44px; border-radius: 6px; flex: none; background: #262b35 center/cover no-repeat;
    display: grid; place-items: center; color: #6b7280; font-size: 20px; }
  #spMini .meta { flex: 1; min-width: 0; }
  #spMini .title { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #spMini .artist { color: #8b93a3; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #spMini .src { font-size: 10px; letter-spacing: .08em; text-transform: uppercase; color: #3ee6a8; }
  #spMini .btns { display: flex; gap: 4px; flex: none; }
  #spMini button { width: 32px; height: 32px; border: 0; border-radius: 50%; background: #ffffff12; color: #e8ebf0;
    cursor: pointer; display: grid; place-items: center; padding: 0; flex: none; }
  #spMini button:hover { background: #ffffff24; }
  #spMini button.main { width: 36px; height: 36px; background: #e8ebf0; color: #12151b; }
  #spMini button.main:hover { background: #fff; }
  #spMini button:disabled { opacity: .35; cursor: default; }
  #spMini button.open { width: auto; padding: 0 12px; border-radius: 8px; font: 600 12px "Segoe UI", system-ui, sans-serif; }
  #spMini svg { width: 16px; height: 16px; fill: currentColor; }
  /* barra de volumen: aparece encima del reproductor solo al pasar el ratón */
  #spMini .vol { position: absolute; left: 0; right: 0; bottom: 100%; padding-bottom: 6px;
    opacity: 0; transform: translateY(4px); pointer-events: none; transition: opacity 150ms var(--ease-out), transform 150ms var(--ease-out); }
  #spMini:hover .vol, #spMini .vol.drag { opacity: 1; transform: none; pointer-events: auto; }
  #spMini .volIn { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 10px;
    background: #12151bf2; border: 1px solid #2a2f3a; box-shadow: 0 6px 18px #0006; }
  #spMini .volIn button { width: 26px; height: 26px; background: transparent; }
  #spMini .volIn button:hover { background: #ffffff18; }
  #spMini .volIn input { flex: 1; min-width: 0; accent-color: #3ee6a8; height: 4px; cursor: pointer; }
  #spMini .volIn span { width: 34px; text-align: right; font-size: 12px; color: #8b93a3; font-variant-numeric: tabular-nums; }
  #spMini .volIn.off { opacity: .45; }`;
  const ICON = {
    prev: '<svg viewBox="0 0 24 24"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg>',
    next: '<svg viewBox="0 0 24 24"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
    vol: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4zM16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill-rule="evenodd"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9l6 6M22 9l-6 6" stroke="currentColor" stroke-width="2"/></svg>',
  };

  let el, state = null, timer = null, available = false;
  const T = (s, ...a) => (window.T ? window.T(s, ...a) : s);   // idiomas (i18n.js)

  function build() {
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    el = document.createElement("div"); el.id = "spMini"; el.className = "hidden";
    el.innerHTML = `<div class="cover">♪</div>
      <div class="meta"><div class="src">Spotify</div><div class="title">—</div><div class="artist"></div></div>
      <div class="btns">
        <button data-a="prev" title="Anterior">${ICON.prev}</button>
        <button data-a="toggle" class="main" title="Reproducir / pausa">${ICON.play}</button>
        <button data-a="next" title="Siguiente">${ICON.next}</button>
      </div>`;
    // barra de volumen (volumen de Spotify en el Mezclador de Windows, no el del PC)
    const vol = document.createElement("div"); vol.className = "vol";
    vol.innerHTML = `<div class="volIn off">
        <button data-v="mute" title="Silenciar Spotify">${ICON.vol}</button>
        <input type="range" min="0" max="100" step="1" value="50" aria-label="Volumen de Spotify">
        <span>—</span></div>`;
    el.appendChild(vol);
    const range = vol.querySelector("input");
    range.addEventListener("input", () => {
      dragging = true; vol.classList.add("drag");
      vol.querySelector("span").textContent = range.value + "%";
      sendVolume("v=" + (range.value / 100).toFixed(3));
    });
    const endDrag = () => { if (!dragging) return; dragging = false; vol.classList.remove("drag"); range.blur(); setTimeout(poll, 250); };
    range.addEventListener("change", endDrag);
    addEventListener("pointerup", endDrag);
    // que los clics en el reproductor no lleguen a la partida ni a la pausa
    for (const ev of ["mousedown", "click", "pointerdown"]) el.addEventListener(ev, e => e.stopPropagation());
    // y que las flechas/A/D sobre la barra no muevan nada del juego
    range.addEventListener("keydown", e => e.stopPropagation());
    el.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b || b.disabled) return;
      b.blur();
      if (b.dataset.v === "mute") { sendVolume("mute=" + (state && state.muted ? "0" : "1"), true); return; }
      act(b.dataset.a);
    });
    document.body.appendChild(el);
    if (window.GBI18n) GBI18n.translateDOM(el);   // títulos de los botones en el idioma elegido
  }

  // el volumen se manda como mucho cada 60 ms mientras arrastras (y siempre el último valor)
  let dragging = false, volBusy = false, volPending = null;
  async function sendVolume(q, refresh) {
    notify();
    if (volBusy) { volPending = q; return; }
    volBusy = true;
    try { await fetch("/api/spotify/volume?" + q, { method: "POST", headers: { "X-Trainer": "1" } }); } catch {}
    setTimeout(() => { volBusy = false; if (volPending) { const n = volPending; volPending = null; sendVolume(n); } }, 60);
    if (refresh) setTimeout(poll, 120);
  }

  function renderVolume() {
    const box = el.querySelector(".volIn"), range = box.querySelector("input"), pct = box.querySelector("span");
    const btn = box.querySelector("button");
    const has = state && state.session && typeof state.volume === "number";
    box.classList.toggle("off", !has);
    range.disabled = !has; btn.disabled = !has;
    if (!has) { pct.textContent = "—"; btn.title = T("Pon una canción en Spotify para ajustar su volumen"); return; }
    btn.title = state.muted ? T("Quitar silencio") : T("Silenciar Spotify");
    btn.innerHTML = state.muted ? ICON.mute : ICON.vol;
    if (!dragging) {
      const v = Math.round(state.volume * 100);
      range.value = v; pct.textContent = state.muted ? "mute" : v + "%";
    }
  }

  // avisa al resto de la app (p. ej. la música de inicio se corta al usar Spotify)
  const notify = () => dispatchEvent(new Event("gb-spotify"));
  async function act(a) {
    notify();
    try {
      await fetch("/api/spotify/" + a, { method: "POST", headers: { "X-Trainer": "1" } });
      // optimista: refresca rápido para que el cambio se vea al momento
      setTimeout(poll, 150); setTimeout(poll, 700);
    } catch {}
  }

  function render() {
    if (!el) return;
    const title = el.querySelector(".title"), artist = el.querySelector(".artist"), cover = el.querySelector(".cover");
    const btns = el.querySelector(".btns");
    renderVolume();
    if (!state || !state.session) {
      title.textContent = state && state.running ? T("Spotify abierto") : T("Spotify no está abierto");
      artist.textContent = state && state.running ? T("Pon una canción para controlarla desde aquí") : "";
      cover.style.backgroundImage = ""; cover.textContent = "♪";
      if (state && state.running) btns.innerHTML = "";
      else btns.innerHTML = `<button data-a="open" class="open" title="${T("Abrir Spotify")}">${T("Abrir")}</button>`;
      return;
    }
    if (!btns.querySelector('[data-a="toggle"]')) {
      btns.innerHTML = `<button data-a="prev" title="${T("Anterior")}">${ICON.prev}</button>
        <button data-a="toggle" class="main" title="${T("Reproducir / pausa")}">${ICON.play}</button>
        <button data-a="next" title="${T("Siguiente")}">${ICON.next}</button>`;
    }
    title.textContent = state.title || T("Sin título");
    artist.textContent = state.artist || "";
    el.querySelector('[data-a="toggle"]').innerHTML = state.status === "playing" ? ICON.pause : ICON.play;
    el.querySelector('[data-a="next"]').disabled = !state.canNext;
    el.querySelector('[data-a="prev"]').disabled = !state.canPrev;
    if (state.cover) { cover.style.backgroundImage = `url(/api/spotify/cover?v=${state.cover})`; cover.textContent = ""; }
    else { cover.style.backgroundImage = ""; cover.textContent = "♪"; }
  }

  async function poll() {
    try {
      const r = await fetch("/api/spotify/state", { cache: "no-store" });
      if (r.ok) {
        const wasPlaying = state && state.status === "playing";
        state = await r.json(); render();
        if (state.status === "playing" && !wasPlaying) notify();   // Spotify empezó a sonar
      }
    } catch {}
  }

  // Visible solo cuando hay un menú/resultado/pausa en pantalla (no durante la partida)
  function shouldShow() {
    return !!document.querySelector(".overlay:not(.hidden)");
  }
  function tick() {
    const show = available && shouldShow();
    el.classList.toggle("hidden", !show);
    clearTimeout(timer);
    if (show && document.hasFocus() && !document.hidden) { poll(); timer = setTimeout(tick, 1500); }
    else timer = setTimeout(tick, show ? 1000 : 600);   // comprobación barata, sin pedir nada a Spotify
  }

  async function init() {
    try { const r = await fetch("/api/ping", { cache: "no-store" }); available = r.ok && (await r.text()) === "aimtrainer"; } catch {}
    if (!available) return;
    build(); await poll(); tick();
    // al volver a la ventana (p. ej. desde Valorant) se actualiza al momento
    addEventListener("focus", () => { if (shouldShow()) poll(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

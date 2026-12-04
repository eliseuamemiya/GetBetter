/* Sonido de clic de ratón al pulsar botones, tarjetas de modo y muestras de color (menús y ajustes).
   Imita el microinterruptor de un ratón: al bajar, un chasquido seco y muy corto con un pequeño rebote del
   contacto (~1 ms después) y algo de plástico; al soltar, el mismo "tic" más agudo y más flojo.
   Se genera una sola vez a la frecuencia real del equipo (sin efecto retro). Respeta el volumen de ⚙ Ajustes
   (con volumen 0 no suena). No afecta a la partida: los disparos se hacen sobre el lienzo, no sobre botones. */
(function () {
  "use strict";
  let ctx = null, down = null, up = null, pressed = false;
  const vol = () => { try { const v = JSON.parse(localStorage.getItem("aim.settings") || "{}").volume; return typeof v === "number" ? v : 0.4; } catch { return 0.4; } };

  // o.snap: duración del chasquido (s) · o.bounce: retraso del rebote (s, 0 = sin rebote)
  // o.ring/o.ringDecay: resonancia del plástico · o.body: "toc" grave de la carcasa · o.tone: 0..1, más alto = más brillante
  function render(sr, o) {
    const n = Math.floor(sr * o.len), buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0);
    let seed = o.seed, prevX = 0, hp = 0, lp = 0, peak = 0;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296) * 2 - 1;   // ruido repetible
    const lpK = 1 - Math.exp(-2 * Math.PI * (4500 + 5000 * o.tone) / sr);                  // quita el siseo
    for (let i = 0; i < n; i++) {
      const t = i / sr, x = rnd();
      hp = 0.6 * (hp + x - prevX); prevX = x;                    // ruido agudo: el "clic" metálico del contacto
      let env = Math.exp(-t / o.snap);
      if (o.bounce && t >= o.bounce) env += 0.45 * Math.exp(-(t - o.bounce) / (o.snap * 0.8));
      const s = hp * env
              + Math.sin(2 * Math.PI * o.ring * t) * Math.exp(-t / o.ringDecay) * 0.32   // plástico
              + Math.sin(2 * Math.PI * o.body * t) * Math.exp(-t / 0.0035) * 0.22;       // carcasa
      lp += (s - lp) * lpK;
      d[i] = lp; peak = Math.max(peak, Math.abs(lp));
    }
    const fade = Math.floor(sr * 0.003);                          // final sin "pop"
    for (let i = 0; i < n; i++) d[i] = d[i] / (peak || 1) * 0.9 * (i > n - fade ? (n - i) / fade : 1);
    return buf;
  }
  function ensure() {
    ctx = ctx || new AudioContext();
    if (ctx.state === "suspended") ctx.resume();
    if (!down) {
      const sr = ctx.sampleRate;
      down = render(sr, { len: 0.03, snap: 0.0007, bounce: 0.0012, ring: 3100, ringDecay: 0.0022, body: 520, tone: 0.55, seed: 7 });
      up   = render(sr, { len: 0.022, snap: 0.0005, bounce: 0, ring: 3900, ringDecay: 0.0016, body: 650, tone: 0.8, seed: 21 });
    }
  }
  function play(buf, gain) {
    const v = vol(); if (v <= 0) return;
    try {
      ensure();
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = buf === "up" ? up : down; s.playbackRate.value = 0.98 + Math.random() * 0.04;   // leve variación
      g.gain.value = v * gain;
      s.connect(g).connect(ctx.destination); s.start();
    } catch {}
  }
  const click = () => play("down", 0.45);
  const CLICKABLE = "button, .mode, .sw, summary";
  addEventListener("pointerdown", e => {
    const el = e.target.closest && e.target.closest(CLICKABLE);
    pressed = !!(el && !el.disabled); if (pressed) click();
  }, true);
  addEventListener("pointerup", () => { if (pressed) { pressed = false; play("up", 0.25); } }, true);
  window.GBClick = click;
})();

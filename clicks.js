/* Sonido de "clic de ratón" al pulsar botones, tarjetas de modo y muestras de color (menús y ajustes).
   Como un ratón de verdad suena dos veces: al bajar el botón (clic) y, más flojo, al soltarlo.
   Toque retro: el sonido se genera una sola vez a ~11 kHz y 6 bits (como un sampler antiguo) y luego se
   suaviza con un filtro, para que no pique. Respeta el volumen de ⚙ Ajustes (con volumen 0 no suena).
   No afecta a la partida: los disparos se hacen sobre el lienzo del juego, no sobre botones. */
(function () {
  "use strict";
  let ctx = null, down = null, up = null, pressed = false;
  const vol = () => { try { const v = JSON.parse(localStorage.getItem("aim.settings") || "{}").volume; return typeof v === "number" ? v : 0.4; } catch { return 0.4; } };

  // Genera un clic: golpe de ruido muy corto + resonancia de plástico + un pequeño "toc" grave
  function render(sr, o) {
    const n = Math.floor(sr * o.len), buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0);
    const hold = Math.max(1, Math.round(sr / 11025)), steps = 32;        // ~11 kHz y 6 bits
    let seed = o.seed, held = 0, lp = 0;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296) * 2 - 1;   // ruido repetible
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      let s = rnd() * Math.exp(-t / 0.0016) * 0.9                          // chasquido
            + Math.sin(2 * Math.PI * o.ring * t) * Math.exp(-t / o.ringDecay) * 0.55   // plástico
            + Math.sin(2 * Math.PI * o.body * t) * Math.exp(-t / 0.012) * 0.35;      // cuerpo grave
      if (i % hold === 0) held = Math.round(Math.max(-1, Math.min(1, s)) * steps) / steps;  // sampler retro
      lp += (held - lp) * o.soft;                                          // suavizado (quita aspereza)
      d[i] = lp * Math.min(1, i / 8);                                      // ataque sin "pop"
    }
    return buf;
  }
  function ensure() {
    ctx = ctx || new AudioContext();
    if (ctx.state === "suspended") ctx.resume();
    if (!down) {
      const sr = ctx.sampleRate;
      down = render(sr, { len: 0.045, ring: 1900, ringDecay: 0.006, body: 190, soft: 0.38, seed: 7 });
      up   = render(sr, { len: 0.035, ring: 2400, ringDecay: 0.004, body: 240, soft: 0.32, seed: 21 });
    }
  }
  function play(buf, gain) {
    const v = vol(); if (v <= 0) return;
    try {
      ensure();
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = buf === "up" ? up : down; s.playbackRate.value = 0.97 + Math.random() * 0.06;   // leve variación
      g.gain.value = v * gain;
      s.connect(g).connect(ctx.destination); s.start();
    } catch {}
  }
  const click = () => play("down", 0.5);
  const CLICKABLE = "button, .mode, .sw, summary";
  addEventListener("pointerdown", e => {
    const el = e.target.closest && e.target.closest(CLICKABLE);
    pressed = !!(el && !el.disabled); if (pressed) click();
  }, true);
  addEventListener("pointerup", () => { if (pressed) { pressed = false; play("up", 0.22); } }, true);
  window.GBClick = click;
})();

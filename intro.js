/* Música de inicio de GetBetter (intro-sound.js, ~59 s, AAC), en bucle mientras estás en el menú.
   - Empieza al abrir el programa, al 50% de volumen.
   - Se silencia con el icono del altavoz del menú o en ⚙ Ajustes → Sonido (se recuerda).
   - Se corta con un fundido si tocas el reproductor de Spotify, si Spotify empieza a sonar o al empezar
     un entrenamiento.
   - Al entrar en el Peek Range se apaga con un filtro que va quitando los agudos (sonido "ahogado").
   Cadena de audio: <audio> → filtro paso-bajo → volumen → altavoces. */
window.GBIntro = (function () {
  "use strict";
  const VOLUME = 0.5;
  let audio = null, ctx = null, filter = null, gain = null;

  const settings = () => { try { return JSON.parse(localStorage.getItem("aim.settings") || "{}"); } catch { return {}; } };
  const muted = () => settings().introOn === 0;
  const playedThisSession = () => { try { return sessionStorage.getItem("gb.introPlayed") === "1"; } catch { return false; } };
  const markPlayed = () => { try { sessionStorage.setItem("gb.introPlayed", "1"); } catch {} };

  function build() {
    if (audio || !window.INTRO_M4A_BASE64) return audio;
    const bytes = Uint8Array.from(atob(window.INTRO_M4A_BASE64), c => c.charCodeAt(0));
    audio = new Audio(URL.createObjectURL(new Blob([bytes], { type: "audio/mp4" })));
    audio.loop = true;                       // en bucle mientras estés en el menú
    try {
      ctx = new AudioContext();
      const src = ctx.createMediaElementSource(audio);
      filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 20000; filter.Q.value = 0.7;
      gain = ctx.createGain(); gain.gain.value = VOLUME;
      src.connect(filter).connect(gain).connect(ctx.destination);
    } catch { ctx = null; audio.volume = VOLUME; }   // sin WebAudio: volumen directo, sin filtro
    return audio;
  }
  const now = () => ctx ? ctx.currentTime : 0;
  function setVol(v, sec) {
    if (gain) { gain.gain.cancelScheduledValues(now()); gain.gain.setValueAtTime(gain.gain.value, now()); gain.gain.linearRampToValueAtTime(v, now() + sec); }
    else if (audio) audio.volume = v;
  }
  function resetChain() {
    if (filter) { filter.frequency.cancelScheduledValues(now()); filter.frequency.setValueAtTime(20000, now()); }
    if (gain) { gain.gain.cancelScheduledValues(now()); gain.gain.setValueAtTime(VOLUME, now()); } else if (audio) audio.volume = VOLUME;
  }

  function play() {
    if (muted() || !build()) return;
    resetChain();
    if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
    const p = audio.play();
    if (p && p.then) p.then(markPlayed).catch(() => {
      // si el sistema bloquea el sonido automático, empieza con el primer clic o tecla
      const go = () => {
        removeEventListener("pointerdown", go, true); removeEventListener("keydown", go, true);
        if (muted() || playedThisSession()) return;
        if (ctx) ctx.resume().catch(() => {});
        audio.play().then(markPlayed).catch(() => {});
      };
      addEventListener("pointerdown", go, true); addEventListener("keydown", go, true);
    });
    else markPlayed();
  }
  // fundido normal (Spotify, empezar a jugar, silenciar)
  function stop(fadeMs = 600) {
    if (!audio || audio.paused) return Promise.resolve();
    setVol(0, fadeMs / 1000);
    return new Promise(r => setTimeout(() => { audio.pause(); resetChain(); r(); }, fadeMs + 30));
  }
  // fundido "ahogado": el filtro baja de 20 kHz a ~250 Hz (se van los agudos) mientras baja el volumen
  function muffleOut(ms = 1200) {
    if (!audio || audio.paused) return Promise.resolve();
    if (filter) {
      const t = now();
      filter.frequency.cancelScheduledValues(t); filter.frequency.setValueAtTime(filter.frequency.value, t);
      filter.frequency.exponentialRampToValueAtTime(250, t + ms / 1000 * 0.85);
    }
    setVol(0, ms / 1000);
    return new Promise(r => setTimeout(() => { audio.pause(); r(); }, ms));
  }
  function setMuted(m) {
    const s = settings(); s.introOn = m ? 0 : 1;
    try { localStorage.setItem("aim.settings", JSON.stringify(s)); } catch {}
    if (m) stop(300); else if (!audio || audio.paused) { if (audio) audio.currentTime = 0; play(); }
    document.dispatchEvent(new Event("gb-intro-muted"));
  }

  // Spotify: tocar el reproductor o que empiece a sonar corta la intro
  addEventListener("gb-spotify", () => stop(500));
  document.addEventListener("DOMContentLoaded", () => { if (!playedThisSession()) play(); });

  return { play, stop, muffleOut, setMuted, isMuted: muted, isPlaying: () => !!audio && !audio.paused };
})();

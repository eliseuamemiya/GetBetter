/* Muestras rápidas de color para el "Color del fondo" (las usan el menú principal y el del Peek Range).
   Cada <span class="swatches" data-for="idDelInput"> se rellena con botones; al pulsar uno se cambia el
   input de color y se lanza su evento "input", así cada página guarda el valor a su manera. */
window.GB_BG_PRESETS = [
  ["Blanco", "#f4f4f4"], ["Gris", "#a7afb8"], ["Arena", "#e9dcc4"], ["Cielo", "#cfe2f2"],
  ["Menta", "#d4eedf"], ["Lila", "#e2d8f0"], ["Grafito", "#3a3f46"], ["Noche", "#1c1c1f"],
];
// colores para los blancos: el verde de marca primero (es el de por defecto)
window.GB_TARGET_PRESETS = [
  ["Verde (por defecto)", "#acff3c"], ["Rojo", "#ff3b4a"], ["Cian", "#22e3ff"], ["Amarillo", "#ffd400"],
  ["Magenta", "#ff3df2"], ["Naranja", "#ff8a1f"], ["Negro", "#1b1d21"],
];
window.GBSwatches = function () {
  document.querySelectorAll(".swatches").forEach(box => {
    const input = document.getElementById(box.dataset.for); if (!input || box.childElementCount) return;
    const mark = () => box.querySelectorAll(".sw").forEach(b => b.classList.toggle("on", b.dataset.c === input.value.toLowerCase()));
    const presets = box.dataset.presets === "target" ? window.GB_TARGET_PRESETS : window.GB_BG_PRESETS;
    for (const [name, c] of presets) {
      const b = document.createElement("button"); b.type = "button"; b.className = "sw"; b.dataset.c = c;
      b.dataset.gbSrcTitle = name; b.title = window.T ? T(name) : name;   // nombre en el idioma elegido (i18n.js)
      b.style.setProperty("background", c, "important");
      b.addEventListener("click", () => { input.value = c; input.dispatchEvent(new Event("input", { bubbles: true })); input.dispatchEvent(new Event("change", { bubbles: true })); mark(); });
      box.appendChild(b);
    }
    input.addEventListener("input", mark); mark();
  });
};

// Uso: node assets/embed-glb.js assets/glock.glb glock-model.js
// Incrusta el GLB en un .js para que range.html lo cargue abriendo el archivo sin servidor (file://).
const fs = require("fs");
const [src, dst] = process.argv.slice(2);
const b64 = fs.readFileSync(src).toString("base64");
fs.writeFileSync(dst, "// Generado desde GLOCK19.blend (Blender -> GLB, texturas 1024) con assets/embed-glb.js\n" +
  "window.GLOCK_GLB_BASE64 = \"" + b64 + "\";\n");
console.log("ok", dst, fs.statSync(dst).size);

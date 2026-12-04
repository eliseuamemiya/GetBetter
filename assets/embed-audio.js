// Uso: node assets/embed-audio.js assets/shot.wav shot-sound.js SHOT_WAV_BASE64
// Incrusta un sonido en un .js (window.<NOMBRE> = "base64") para que funcione también abriendo el HTML sin servidor.
const fs = require("fs");
const [src, dst, name] = process.argv.slice(2);
const b64 = fs.readFileSync(src).toString("base64");
fs.writeFileSync(dst, `// Generado desde ${src.replace(/\\/g, "/")} con assets/embed-audio.js\nwindow.${name} = "${b64}";\n`);
console.log("ok", dst, fs.statSync(dst).size);

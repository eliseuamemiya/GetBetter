// Empaqueta la app de Electron. Lo llama build\build.ps1:  node pack.js <carpetaTmp>
// <carpetaTmp> contiene web\ (el juego), GetBetterHelper.exe e icon.ico; salen a resources\ del programa.
const { packager } = require("@electron/packager");
const path = require("path");
const tmp = process.argv[2];
packager({
  dir: __dirname,
  name: "GetBetter",
  executableName: "GetBetter",
  platform: "win32", arch: "x64",
  out: path.join(tmp, "pkg"), overwrite: true,
  asar: true, prune: true,
  icon: path.join(tmp, "icon.ico"),
  ignore: [/^\/pack\.js$/, /^\/\.gitignore$/],
  extraResource: [path.join(tmp, "web"), path.join(tmp, "GetBetterHelper.exe"), path.join(tmp, "icon.ico")],
  appCopyright: "GetBetter",
  win32metadata: { CompanyName: "GetBetter", FileDescription: "GetBetter", ProductName: "GetBetter", InternalName: "GetBetter", OriginalFilename: "GetBetter.exe" },
}).then(p => console.log("ok " + p.join(", "))).catch(e => { console.error(e); process.exit(1); });

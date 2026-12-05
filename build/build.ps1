# Genera GetBetter (versión Electron) en GetBetter-Portable\ y el zip para compartir.
# Uso:  powershell -ExecutionPolicy Bypass -File build\build.ps1
# Requisitos: Node.js (la primera vez instala Electron con npm en AimTrainer\electron).
# La versión anterior (WebView2, un solo .exe) está en build\legacy y ya no se compila.
$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$app = Split-Path -Parent $here                      # carpeta AimTrainer
$out = Join-Path (Split-Path -Parent $app) "GetBetter-Portable"
$tmp = Join-Path $here "_tmp"

if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
New-Item -ItemType Directory -Force "$tmp\web\vendor" | Out-Null

# 1. Archivos del juego (sin el .blend ni el .glb: el modelo ya va dentro de glock-model.js)
Copy-Item "$app\index.html", "$app\range.html", "$app\glock-model.js", "$app\spotify.js", "$app\persist.js", "$app\shot-sound.js", "$app\countdown.js", "$app\streak.js", "$app\display.js", "$app\swatches.js", "$app\host.js", "$app\intro.js", "$app\intro-sound.js", "$app\clicks.js", "$app\crosshair.js", "$app\settings-ui.js", "$app\i18n.js", "$app\uitheme.js", "$app\theme-underground.css" "$tmp\web"
Copy-Item "$app\vendor\three.min.js", "$app\vendor\GLTFLoader.js", "$app\vendor\three-LICENSE.txt" "$tmp\web\vendor"
Copy-Item "$app\theme.css", "$app\favicon.png" "$tmp\web"
New-Item -ItemType Directory -Force "$tmp\web\fonts" | Out-Null
Copy-Item "$app\fonts\*" "$tmp\web\fonts"
Add-Type -AssemblyName System.IO.Compression.FileSystem

# 2. Icono: el logo de GetBetter (assets/logo.svg) ya renderizado en assets/icon/logo-<tamaño>.png.
#    Tamaños pequeños en formato clásico (DIB 32 bits con alfa); solo el de 256 va como PNG.
Add-Type -AssemblyName System.Drawing
function Get-IconDib([string]$pngPath) {
  $bmp = [System.Drawing.Bitmap]::FromFile($pngPath); $sz = $bmp.Width
  $ms = New-Object System.IO.MemoryStream; $bw = New-Object System.IO.BinaryWriter $ms
  $maskRow = [int]([Math]::Floor(($sz + 31) / 32) * 4)
  $bw.Write([UInt32]40); $bw.Write([Int32]$sz); $bw.Write([Int32]($sz * 2)); $bw.Write([UInt16]1); $bw.Write([UInt16]32)
  $bw.Write([UInt32]0); $bw.Write([UInt32]($sz * $sz * 4 + $maskRow * $sz)); $bw.Write([Int32]0); $bw.Write([Int32]0); $bw.Write([UInt32]0); $bw.Write([UInt32]0)
  for ($y = $sz - 1; $y -ge 0; $y--) { for ($x = 0; $x -lt $sz; $x++) { $c = $bmp.GetPixel($x, $y); $bw.Write([Byte]$c.B); $bw.Write([Byte]$c.G); $bw.Write([Byte]$c.R); $bw.Write([Byte]$c.A) } }
  $bw.Write((New-Object byte[] ($maskRow * $sz)))   # máscara AND vacía: la transparencia la da el alfa
  $bmp.Dispose(); $bw.Flush(); return ,$ms.ToArray()
}
$sizes = 16, 24, 32, 48, 64, 128, 256
$pngs = $sizes | ForEach-Object { if ($_ -ge 256) { ,[IO.File]::ReadAllBytes("$app\assets\icon\logo-$_.png") } else { ,(Get-IconDib "$app\assets\icon\logo-$_.png") } }
$ico = New-Object System.IO.MemoryStream; $w = New-Object System.IO.BinaryWriter $ico
$w.Write([UInt16]0); $w.Write([UInt16]1); $w.Write([UInt16]$sizes.Count)            # cabecera ICO
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $sz = $sizes[$i]; $b = [Byte]($(if ($sz -ge 256) { 0 } else { $sz }))
  $w.Write($b); $w.Write($b); $w.Write([Byte]0); $w.Write([Byte]0)                  # ancho, alto (0 = 256)
  $w.Write([UInt16]1); $w.Write([UInt16]32); $w.Write([UInt32]$pngs[$i].Length); $w.Write([UInt32]$offset)
  $offset += $pngs[$i].Length
}
foreach ($p in $pngs) { $w.Write($p) }
$w.Flush(); [IO.File]::WriteAllBytes("$tmp\icon.ico", $ico.ToArray())

# 3. Ayudante (servidor local + ajustes en disco + Spotify), compilado con el C# que trae Windows (.NET Framework 4).
#    Los .winmd de Windows dan acceso a los controles multimedia (mini-reproductor de Spotify).
$fw = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"; $wm = "$env:WINDIR\System32\WinMetadata"
& "$fw\csc.exe" /nologo /target:exe /optimize+ "/out:$tmp\GetBetterHelper.exe" "/r:$fw\System.Runtime.dll" `
  "/r:$wm\Windows.Foundation.winmd" "/r:$wm\Windows.Media.winmd" "/r:$wm\Windows.Storage.winmd" "$here\Helper.cs"
if ($LASTEXITCODE -ne 0) { throw "csc failed" }
# copia para probar sin empaquetar ("npm start" en AimTrainer\electron)
New-Item -ItemType Directory -Force "$here\_helper" | Out-Null; Copy-Item "$tmp\GetBetterHelper.exe" "$here\_helper\" -Force

# 4. Empaquetar con Electron
$el = Join-Path $app "electron"
if (!(Test-Path "$el\node_modules\@electron\packager")) { Push-Location $el; npm install --no-audit --no-fund; node node_modules\electron\install.js; Pop-Location }
& node "$el\pack.js" $tmp
if ($LASTEXITCODE -ne 0) { throw "packager failed" }
if (Test-Path $out) { Remove-Item $out -Recurse -Force }
Move-Item (Join-Path $tmp "pkg\GetBetter-win32-x64") $out
# Chromium trae ~55 idiomas para sus propios textos internos: solo hacen falta los de GetBetter
Get-ChildItem "$out\locales" -Filter *.pak | Where-Object { $_.BaseName -notin "en-US", "es", "es-419", "pt-BR" } | Remove-Item -Force

# 5. Instrucciones + zip para compartir
Copy-Item "$here\LEEME.txt" "$out\LEEME.txt"
Copy-Item "$tmp\icon.ico" "$out\GetBetter-icono.ico"
Copy-Item "$app\assets\icon\logo-512.png" "$out\GetBetter-logo.png"
$zipOut = "$out.zip"; if (Test-Path $zipOut) { Remove-Item $zipOut }
[System.IO.Compression.ZipFile]::CreateFromDirectory($out, $zipOut, [System.IO.Compression.CompressionLevel]::Optimal, $true)
Remove-Item $tmp -Recurse -Force
Get-Item "$out\GetBetter.exe", $zipOut | Select-Object FullName, Length
"Carpeta: {0:N0} MB" -f ((Get-ChildItem $out -Recurse | Measure-Object Length -Sum).Sum / 1MB)

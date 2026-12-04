# Renderiza assets/logo.svg a PNG en todos los tamaños del icono (usa Edge en modo headless).
# Uso: powershell -ExecutionPolicy Bypass -File assets\render-logo.ps1
$ErrorActionPreference = "Stop"
$assets = Split-Path -Parent $MyInvocation.MyCommand.Path
$out = Join-Path $assets "icon"; New-Item -ItemType Directory -Force $out | Out-Null
$tmp = Join-Path $env:TEMP "getbetter-logo"; New-Item -ItemType Directory -Force $tmp | Out-Null
$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
$font = ([Uri](Join-Path (Split-Path -Parent $assets) "fonts\super-kidboys.ttf")).AbsoluteUri
$svg = (Get-Content (Join-Path $assets "logo.svg") -Raw) -replace '\.\./fonts/super-kidboys\.ttf', $font
foreach ($size in 16, 24, 32, 48, 64, 128, 256, 512) {
  $s = $svg -replace 'width="256" height="256"', "width=`"$size`" height=`"$size`""
  # el @font-face va en la página: así la fuente está lista antes de la captura
  $html = "<!doctype html><html><head><style>@font-face{font-family:'GB Title';src:url('$font')}body{margin:0;background:transparent}</style></head><body><div style='width:${size}px;height:${size}px'>$s</div><span style=`"font-family:'GB Title';position:absolute;left:-999px`">GB</span></body></html>"
  Set-Content "$tmp\l$size.html" $html -Encoding utf8
  $p = Start-Process $edge -ArgumentList "--headless=new --user-data-dir=`"$tmp\edge`" --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --default-background-color=00000000 --virtual-time-budget=1500 --allow-file-access-from-files --window-size=$size,$size --screenshot=`"$out\logo-$size.png`" `"$(([Uri]"$tmp\l$size.html").AbsoluteUri)`"" -PassThru -WindowStyle Hidden
  $p.WaitForExit(30000) | Out-Null
}
Copy-Item "$out\logo-64.png" (Join-Path (Split-Path -Parent $assets) "favicon.png")
Get-ChildItem $out | Select-Object Name, Length

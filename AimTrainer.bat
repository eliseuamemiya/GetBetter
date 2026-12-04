@echo off
REM Abre el Aim Trainer como ventana de aplicacion (sin barras del navegador).
REM Usa un perfil propio para que las estadisticas se guarden y no interfiera con tu Chrome.
set "HERE=%~dp0"
set "PAGE=%HERE%index.html"
set "PROFILE=%HERE%.perfil-navegador"

set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"

start "" "%CHROME%" --user-data-dir="%PROFILE%" --no-first-run --no-default-browser-check --disable-sync --disable-extensions --disable-background-networking --renderer-process-limit=1 --app="file:///%PAGE:\=/%" --window-size=1600,900 --start-fullscreen

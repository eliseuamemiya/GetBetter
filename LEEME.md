# Aim Trainer (estilo Gridshot, calibrado para Valorant)

## Programa (Electron, desde v2.0)
- `electron/main.js`: ventana única a pantalla completa (sin menú, DevTools solo sin empaquetar, sin
  atajos de navegador ni ventanas emergentes; solo navega dentro de `http://127.0.0.1:<puerto>`), una sola
  copia abierta, perfil en `%LOCALAPPDATA%\GetBetter\electron`.
- `electron/preload.js`: puente `window.gbHost` (`post("toggle-fullscreen"|"close")`, `onActive(cb)`).
- `build/Helper.cs` → `GetBetterHelper.exe` (20 KB, csc de Windows): el servidor local de siempre
  (juego, `settings.js`/`POST /api/settings`, `/api/spotify/*`). Electron lo arranca con
  `--app --data --parent`, lee `PORT n` de su salida y lo cierra al salir (y él se cierra solo si Electron muere).
- Ahorro en segundo plano: al perder el foco (1,2 s) o minimizar, main.js manda `gb-active=false`;
  `host.js` suspende todos los AudioContext (los registra envolviendo `window.AudioContext`) y emite el
  evento `gb-active`; Chromium además estrangula la página oculta. Medido (20 núcleos): minimizado ≈0,2 %
  de un núcleo, visible sin foco ≈0,5 %; entrenando en primer plano ≈45 % de un núcleo (renderiza a la
  frecuencia de la pantalla); justo al abrir hay un pico unos segundos.
- La versión WebView2 anterior está en `build/legacy/` (no se compila) y en
  `..\Copias de seguridad\2026-12-02 antes de Electron`.

## Versión para compartir
`build.ps1` genera `..\GetBetter-Portable\` (GetBetter.exe + archivos de Electron, ≈315 MB; locales de
Chromium recortados a en-US/es/es-419/pt-BR) y `..\GetBetter-Portable.zip` (≈150 MB). El juego va en
`resources\web`, el ayudante e icono en `resources\`. Hay que compartir la carpeta entera (el zip).
Regenerar: `powershell -ExecutionPolicy Bypass -File build\build.ps1` (cierra GetBetter antes).
Probar sin empaquetar: `npm start` en `electron\` (usa la carpeta AimTrainer y `build\_helper`).

## Ajustes permanentes (solo con el .exe)
`persist.js` copia todas las claves `aim.*` de localStorage (sensibilidad, DPI, mira, gráficos, historial)
a `%LOCALAPPDATA%\AimTrainer\ajustes.json` vía `POST /api/settings`, y el servidor las devuelve como
`settings.js`, que se carga antes que el juego. Así no se pierden aunque Edge borre sus datos o cambie el puerto.

## Idiomas y estilos
- `i18n.js`: inglés por defecto, español y portugués (BR). El HTML está escrito en español y se traduce al
  cargar (diccionario `D`); el código usa `T("texto en español", ...valores)`. Idioma en `aim.settings.lang`
  (Ajustes → Language). Para añadir un texto nuevo: escribirlo en español y añadir su entrada en `D`.
- `uitheme.js` + `theme-underground.css`: estilo "Underground" (oscuro, por defecto) o "Clásico" (claro,
  `theme.css`). Clase `ug` en `<html>`. Con Underground la sala pasa a "Noche" (#1c1c1f) si llevabas el blanco
  de serie. Fuentes OFL en `fonts/`: Syne 800 (logo, títulos, nombres de modo) y Space Grotesk (interfaz y
  números). Acento verde #ACFF3C, sin texturas; animaciones solo con transform/opacity (entrada escalonada,
  brillo en "Better", barrido en botones) y desactivadas con "reducir movimiento" de Windows.
  Diseño original, sin logos ni marcas de terceros.
- Menús: "Select mode" con tarjetas (índice) y "Select drill" + botones segmentados (Peek Range; los `<select>`
  ocultos `#task/#diff/#count` siguen mandando). Duración y tamaño están en Ajustes → Partida. El historial
  (`#hist`, últimas 5 + récord, la sesión nueva resaltada) solo aparece en la pantalla de resultados.
- Copia del proyecto anterior: `..\Copias de seguridad\2026-12-02 antes de Underground`.

## Música de inicio
`intro.js` + `intro-sound.js` (Content/intro get better.wav, 82 s → `assets/intro.m4a` con `assets/wav2m4a.cs`, el
codificador AAC de Windows; 14.5 MB → 2 MB). Suena en bucle desde que se abre el programa, al 50%; pasa por
un filtro paso-bajo (WebAudio) para que al entrar en el Peek Range se apague "ahogándose" (20 kHz → 250 Hz en
~1 s mientras baja el volumen). `clicks.js`: clic ligero al pulsar botones, modos y muestras (respeta el
volumen de Ajustes). Se silencia con el icono del
menú o Ajustes → Sonido (`introOn`), y se corta con un fundido si se usa el reproductor de Spotify, si
Spotify empieza a sonar (evento `gb-spotify`) o al empezar un entrenamiento. La ventana WebView2/Edge se
abre con `--autoplay-policy=no-user-gesture-required` para que pueda sonar sin hacer clic.

## Mini-reproductor de Spotify (solo con el .exe)
El .exe sirve el juego desde un servidor local en `127.0.0.1:47811` y expone `/api/spotify/*`, que usa
los controles multimedia de Windows (GlobalSystemMediaTransportControls) para leer y controlar la app
de Spotify: canción, artista, carátula, reproducir/pausa, siguiente y anterior. El volumen (barra que
aparece al pasar el ratón) es el volumen por aplicación de Spotify en el Mezclador de Windows (Core Audio,
`ISimpleAudioVolume`), así que no afecta a Valorant ni al volumen general. No necesita Premium ni
cuenta de desarrollador. Las órdenes exigen la cabecera `X-Trainer` y se rechaza cualquier `Host`
que no sea el local. Widget en `spotify.js` (no aparece si se abre con `AimTrainer.bat`).

## Logo
`assets/logo.svg`: monograma "GB" con la fuente del título (Super Kidboys): "G" plateada clara y
"B" verde con contorno, sobre placa grafito. Para regenerar los PNG tras editarlo:
`powershell -ExecutionPolicy Bypass -File assets\render-logo.ps1` (usa Edge en modo headless).
`assets/icon/logo-<tamaño>.png` son las versiones renderizadas (16–512 px);
`build.ps1` las empaqueta en el .ico del .exe (DIB hasta 128 px + PNG en 256). `favicon.png` = icono de la
ventana. En `GetBetter-Portable` también van `GetBetter-icono.ico` y `GetBetter-logo.png`.
Edge en modo app pondría su propio icono: el lanzador (`WindowIcon` en `Launcher.cs`) busca la ventana
"GetBetter…", le pone el logo con `WM_SETICON` y le da el AppUserModelID `GetBetter.App` para que la barra de
tareas la muestre como GetBetter y no la agrupe con Edge. Los objetos `Icon` se guardan en campos estáticos
(si el GC los libera, el HICON deja de ser válido y la ventana se queda sin icono).

## Rendimiento
- Peek Range fusiona todo el escenario estático: ~85 draw calls (antes ~850), 5 faroles con luz real.
- Gráficos "Rendimiento" por defecto: resolución x1 y sombras 1024. "Calidad" se elige en el menú.
- Modo reposo en todas las páginas: fuera de partida ~15 fps; sin foco (jugando a Valorant) no dibuja nada.
- Modos 2D sin basura por fotograma: los degradados de las bolas se crean una vez por color (radio 1, escalados
  con `setTransform`), los colores de la sala se calculan solo al cambiar el fondo y las partículas se
  actualizan en el sitio. Antes se creaban ~700 degradados/s y saltaban recolecciones de memoria de varios ms
  (tirones tras un rato en modo infinito). Las bolas ya no tienen sombra.
- Marcadores (2D y Peek Range): solo se escriben cuando cambia un valor; antes se reescribían en cada fotograma
  y el navegador recalculaba estilos y maquetaba la página a 144 Hz.
- **Pantalla** (`display.js`, Ajustes → Gráficos): resolución de renderizado (Nativa, 3840×2160, 2560×1440,
  1920×1080, 1680×1050, 1600×900, 1440×1080, 1280×1024, 1280×960, 1280×720, 1024×768) estirada a toda la
  ventana como en Valorant (FOV vertical fijo: en 4:3 se ve menos a los lados y todo se ensancha). Se aplica al
  momento. Contador de FPS visible/oculto. Guardado en `aim.settings.res` y `aim.settings.fpsOn`.

## Cómo abrirlo
Doble clic en **AimTrainer.bat** → se abre como ventana propia (Chrome/Edge en modo app, sin barras).
También puedes abrir `index.html` directamente en Chrome o Edge.

## Por qué el input es fiel a Valorant
- **Input crudo**: usa Pointer Lock con `unadjustedMovement`, que lee el movimiento del ratón sin la
  aceleración de Windows (igual que el raw input de Valorant). Abajo a la derecha verás `raw input` si está activo.
- **Misma sensibilidad**: cada count del ratón gira `0.07° × sens`, que es la fórmula de Valorant.
  Pon tu sens de Valorant tal cual; el DPI solo sirve para mostrar el cm/360.
- **Mismo FOV**: 103° horizontales en 16:9 (≈70.5° vertical). Con cualquier tamaño de ventana la
  escala angular se mantiene, pero para la sensación exacta usa **pantalla completa**.
- **Acierto exacto**: el disparo se comprueba con el ángulo real entre tu mira y la esfera en el
  instante del clic, sin depender de los FPS.

## Modos
- **Gridshot**: 3 esferas en una rejilla 5×4; al acertar una aparece otra en una celda libre.
- **Microshot**: 1 objetivo pequeño en posición aleatoria.
- **Spidershot**: alterna centro ↔ objetivo lejano (flicks largos).
- **Tracking**: esfera que strafea tipo ADAD; puntúas mientras la mira está encima. Con la mira sobre la
  bola: una vibración grave y filtrada (110 Hz que tiembla a 24 Hz, paso-bajo a 380 Hz), un anillo que late
  alrededor de la bola y la mira en verde. Se corta al instante al salir, en la pausa y al terminar.

**Tamaño del objetivo**: deslizador en el menú (40%–200%). Al 100% Gridshot usa bolas de ~2° de radio,
parecido a Aimlabs; la rejilla se abre sola si las agrandas para que no se solapen. Los récords se
guardan por tamaño, así que solo se comparan partidas con el mismo.

- **Rachas** (`streak.js`, todos los modos): debajo del marcador superior, centrado (por encima de donde salen
  los blancos), aparece el combo (COMBO ×12) y, al llegar a cada nivel, una palabra; un fallo lo reinicia. Cada
  nivel tiene su color, que comparten combo y palabra: blanco, cian, verde, amarillo, naranja, rojo, violeta y
  arcoíris (`#gbStreak[data-tier]` en theme.css). Se quitan en Ajustes → Gráficos → Rachas
  (`aim.settings.streakOn`) y nunca salen con animaciones reducidas: "Mínimas", o "Según Windows" con las
  animaciones de Windows quitadas (clase `gb-reduced`). Niveles: 5 ¡Bien! · 10
  ¡Genial! · 15 ¡Brutal! · 20 ¡Increíble! · 30 ¡Espectacular! · 40 ¡Imparable! · 50 ¡Legendario! · 75 ¡Divino!
  (y se repite cada 25). En Tracking cuenta segundos seguidos sobre la bola (salirse >0.25 s la rompe). En el
  Peek Range cuenta kills, con niveles más cortos (3, 5, 7, 10…); un disparo que no da o un blanco que se escapa
  la rompe. Palabras traducidas en `i18n.js`.

### Peek Range (3D, A/D) — `range.html`
Campo de tiro con siluetas de cartón, todo en la zona central (como mucho 30° a cada lado):
- **Desde abajo (40%)**: suben en ~0.5 s detrás de coberturas bajas (cajas y muros medio derruidos de 1.0–1.45 m).
- **De lado (30%)**: asoman a 3.2 m/s por el borde de las dos coberturas altas del fondo.
- **Cruzando (30%)**: caminan de una cobertura alta a la otra por el hueco central (2.2 / 3.0 / 3.8 m/s
  según la dificultad). Si llegan al otro lado, se escapan.
- Todas las apariciones están entre ~9 y 17.5 m; cualquier punto más lejano o más lateral se descarta.
- Pistola poligonada: el .blend se decima en Blender (3670 → ~825 caras, `assets/glock-lowpoly.glb`) y
  se pinta con un material negro azulado de sombreado plano. La mano usa prismas rectos y poliedros.
  El GLB original con texturas sigue en `assets/glock.glb`.
- Los maniquíes llevan contorno oscuro y un halo verde que aparece al asomar (nunca antes).
- **Ajustes** (botón ⚙ en el menú y en la pausa de cada modo), por pestañas como el menú de opciones de un
  juego: General (idioma, partida, teclas) · Mira y sensibilidad · Gráficos (estilo, animaciones, calidad,
  colores) · Sonido. Cada opción es una fila (etiqueta | control) con bandas alternas. `settings-ui.js` monta
  las pestañas y convierte cada `<select class="seg">` en botones segmentados (el select sigue existiendo y
  recibe input/change, así el código de cada página no cambia). En Ajustes, Espacio no empieza partida.
- **Mira** (`crosshair.js`, compartida por todos los modos, en `aim.settings.xh`): mismas opciones que la de
  Valorant (color con su paleta de 8 + personalizado, contorno, punto, líneas interiores y exteriores con
  opacidad, longitud, longitud vertical aparte, grosor y separación), con vista previa a tamaño real.
  **Importa y exporta códigos de mira de Valorant** (`0;P;c;5;h;0;0l;4;…`): solo se usa la sección P
  (principal); los errores de disparo/movimiento (m/f) se ignoran porque la mira aquí es estática. Los tamaños
  son píxeles a 1080p, igual que en Valorant (escala = alto de pantalla / 1080). La mira antigua
  (cColor/cLen/cThick/cGap/cDot/cOutline) se convierte sola la primera vez.
  Los menús principales solo muestran modo/tarea y partida. En el Peek Range los colores se aplican
  en vivo (materiales marcados con `userData.bgK`, recoloreados con `applyBgColor` / `applyTargetColor`).
- **Color de los blancos** (menú principal y Peek Range, compartido): verde #ACFF3C por defecto + 7 muestras
  (verde, rojo, cian, amarillo, magenta, naranja, negro).
  En 3D tiñe maniquí, articulaciones, contorno, halo y marcas de impacto; en 2D las esferas llevan contorno.
- El .exe abre en pantalla completa (`--start-fullscreen`; F11 para salir o volver).
- **Color del fondo** (menú principal y menú del Peek Range, compartido): selector de color + 7 muestras
  (`swatches.js`). La sala 2D y todo el escenario 3D (muros, cajas, suelo, aristas, niebla) salen de ese
  color, más claro u oscuro por cara. En el Peek Range, cambiarlo recarga la escena.
- **Tarea Flash** (menú del Peek Range → Tarea): disposición distinta, con dos pilas de cajas 2×2 a izquierda
  y derecha (~9 m) y un murete bajo en el centro. Cada ronda sale un flash por encima del murete; si al
  explotar lo miras a menos de ~50° te ciega del todo (hasta ~105° parcialmente; tapado por pared, nada).
  Después asoma un único blanco por el lado interior de una de las pilas. Resultados: flashes esquivados.
  Tiempo de vuelo del flash: 0.75 / 0.6 / 0.45 s según la dificultad.
- Sonido de disparo: `assets/shot.wav` (Shot.wav del usuario), incrustado en `shot-sound.js`.
  Para cambiarlo: `node assets/embed-audio.js assets/shot.wav shot-sound.js SHOT_WAV_BASE64`.
  Al acertar suena un "tink" metálico por encima (cabeza: doble y más agudo; kill: remate grave).
- Los blancos son maniquíes de entrenamiento facetados en verde #ACFF3C (con visor oscuro). El hitbox
  sigue siendo el mismo plano invisible de siempre (cabeza / cuerpo+brazos / piernas).
- La mira es estática (no se abre al moverte), aunque la dispersión por movimiento sigue aplicándose.
Se abre desde el menú principal.
- Movimiento calibrado con Valorant: 6.75 m/s corriendo, frenada a zona precisa en ~107 ms
  soltando la tecla y ~95 ms con contra-strafe (medido en el propio juego: ~110 / ~104 ms).
- Por encima del 27.5% de la velocidad máxima las balas se desvían (2–5°). La barra inferior
  muestra tu velocidad y la marca blanca es el umbral de precisión.
- Escenario minimalista original: sala blanca de bloques limpios, sombras suaves y aristas finas grises;
  coberturas de cubos y muretes blancos. El único color fuerte es el verde de los maniquíes.
  Todo es procedural (sin texturas externas).
- Muros a 8–20 m (distancias típicas de pelea con pistola).
- Pistola Classic con munición infinita, 6.75 disparos/s. Daño 100 cabeza (1 disparo) / 26 cuerpo / 22 piernas, 100 HP.
- La reacción se mide desde que tienes línea de visión real con la silueta.
- Al final: kills, escapados, reacción media, headshot %, y **% de disparos hechos parado**.
- Pistola en mano derecha: tu `GLOCK19.blend` convertido con Blender a `assets/glock.glb`
  (tamaño real, texturas a 1024) e incrustado en `glock-model.js` para que funcione sin servidor.
  La corredera retrocede al disparar. Si cambias el modelo: exporta de nuevo a GLB y ejecuta
  `node assets/embed-glb.js assets/glock.glb glock-model.js`.

Puntuación: 100 por acierto + hasta 100 de bonus por rapidez; −50 por fallo.
El historial y los récords se guardan en el perfil del navegador del launcher (`.perfil-navegador`).

## Teclas
`Espacio` empezar/repetir · `Esc` pausa · `R` re-centrar la cámara · clic para volver tras Alt+Tab.

## Uso junto a Valorant
Es un programa aparte que no toca el juego (no inyecta nada, Vanguard no tiene por qué molestar).
Usa Valorant en *Pantalla completa en ventana* para que el Alt+Tab sea instantáneo. Al salir del
trainer se pausa solo y se queda en segundo plano sin consumir casi nada.

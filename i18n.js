/* Idiomas de GetBetter: inglés (por defecto), español y portugués de Brasil.
   - Los textos del HTML están escritos en español; aquí se traducen al cargar la página.
   - El código usa T("texto en español", ...valores) para los textos que genera (resultados, avisos...).
   - El idioma elegido se guarda en aim.settings.lang y se usa al abrir el programa. */
(function () {
  "use strict";
  const LANGS = { en: 0, pt: 1 };   // es = el original
  // clave en español → [inglés, portugués (BR)]
  const D = {
    // HUD y menús
    "Tiempo": ["Time", "Tempo"], "Precisión": ["Accuracy", "Precisão"], "Reacción": ["Reaction", "Reação"],
    "Restantes": ["Left", "Restantes"], "PRECISO": ["ACCURATE", "PRECISO"],
    "Entrenamiento con la misma sensibilidad y FOV que Valorant (103°).": ["Train with the same sensitivity and FOV as Valorant (103°).", "Treine com a mesma sensibilidade e FOV do Valorant (103°)."],
    "Modo": ["Mode", "Modo"],
    "Selecciona modo": ["Select mode", "Selecione o modo"], "Selecciona ejercicio": ["Select drill", "Selecione o treino"],
    "Últimas sesiones": ["Recent sessions", "Últimas sessões"], "Empezar": ["Start", "Começar"],
    "Flicks rápidos": ["Fast flicks", "Flicks rápidos"], "Precisión fina": ["Fine precision", "Precisão fina"],
    "Flicks largos": ["Long flicks", "Flicks longos"], "Sigue al objetivo": ["Follow the target", "Acompanhe o alvo"],
    "3D · A/D · pistola": ["3D · A/D · pistol", "3D · A/D · pistola"],
    "Salen de cajas y muros": ["From boxes and walls", "De caixas e muros"], "Esquiva y dispara": ["Dodge, then shoot", "Desvie e atire"],
    "Dificultad": ["Difficulty", "Dificuldade"], "Objetivos": ["Targets", "Alvos"], "Controles": ["Controls", "Controles"],
    "Animaciones": ["Animations", "Animações"], "Según Windows": ["Follow Windows", "Seguir o Windows"],
    "Completas": ["Full", "Completas"], "Mínimas": ["Minimal", "Mínimas"],
    "Fácil": ["Easy", "Fácil"], "Normal": ["Normal", "Normal"], "Difícil": ["Hard", "Difícil"],
    "3 objetivos en rejilla. Flicks rápidos.": ["3 targets on a grid. Fast flicks.", "3 alvos em grade. Flicks rápidos."],
    "1 objetivo pequeño. Precisión.": ["1 small target. Precision.", "1 alvo pequeno. Precisão."],
    "Centro ↔ objetivo aleatorio. Flicks largos.": ["Center ↔ random target. Long flicks.", "Centro ↔ alvo aleatório. Flicks longos."],
    "Sigue al objetivo que strafea (ADAD).": ["Follow the strafing target (ADAD).", "Acompanhe o alvo que faz strafe (ADAD)."],
    "Campo de tiro con siluetas que asoman detrás de muros. Movimiento y pistola como en Valorant.": ["Shooting range with dummies peeking from behind cover. Movement and pistol like Valorant.", "Estande de tiro com bonecos saindo de trás das coberturas. Movimento e pistola como no Valorant."],
    "Partida": ["Match", "Partida"], "Duración": ["Duration", "Duração"], "Infinito (hasta Esc)": ["Endless (until Esc)", "Infinito (até Esc)"],
    "Tamaño del objetivo:": ["Target size:", "Tamanho do alvo:"],
    "Empezar (Espacio)": ["Start (Space)", "Começar (Espaço)"], "⚙ Ajustes": ["⚙ Settings", "⚙ Ajustes"],
    "Pantalla completa": ["Fullscreen", "Tela cheia"], "⏻ Salir": ["⏻ Quit", "⏻ Sair"],
    "pausa ·": ["pause ·", "pausa ·"], "re-centrar ·": ["re-center ·", "recentralizar ·"], "Espacio": ["Space", "Espaço"],
    "empezar/reiniciar. Al volver desde Valorant (Alt+Tab), haz clic para continuar.": ["start/restart. When coming back from Valorant (Alt+Tab), click to continue.", "começar/reiniciar. Ao voltar do Valorant (Alt+Tab), clique para continuar."],
    "⚠ Este navegador no permite input crudo: desactiva “Mejorar precisión del puntero” en Windows para evitar aceleración.": ["⚠ This browser doesn't allow raw input: turn off “Enhance pointer precision” in Windows to avoid acceleration.", "⚠ Este navegador não permite input bruto: desative “Aumentar precisão do ponteiro” no Windows para evitar aceleração."],
    "Historial": ["History", "Histórico"], "Resultado": ["Result", "Resultado"], "Repetir (Espacio)": ["Again (Space)", "Repetir (Espaço)"],
    "Menú": ["Menu", "Menu"], "Pausa": ["Paused", "Pausado"], "Haz clic para continuar": ["Click to continue", "Clique para continuar"],
    "Continuar": ["Resume", "Continuar"], "Terminar": ["End", "Encerrar"], "Ajustes": ["Settings", "Ajustes"],
    "Los cambios se guardan solos y se ven al instante. Colores compartidos con el Peek Range.": ["Changes save automatically and apply instantly. Colors are shared with the Peek Range.", "As mudanças são salvas sozinhas e aplicadas na hora. Cores compartilhadas com o Peek Range."],
    "Los cambios se guardan solos y los colores se ven al instante.": ["Changes save automatically and colors apply instantly.", "As mudanças são salvas sozinhas e as cores aplicadas na hora."],
    "Sensibilidad": ["Sensitivity", "Sensibilidade"], "Sensibilidad de Valorant": ["Valorant sensitivity", "Sensibilidade do Valorant"],
    "DPI del ratón (solo para cm/360)": ["Mouse DPI (only for cm/360)", "DPI do mouse (só para cm/360)"],
    "Colores": ["Colors", "Cores"], "Color de los blancos": ["Target color", "Cor dos alvos"], "Color del fondo": ["Background color", "Cor do fundo"],
    "Mira": ["Crosshair", "Mira"], "Color": ["Color", "Cor"], "Longitud / Grosor / Hueco": ["Length / Thickness / Gap", "Comprimento / Espessura / Espaço"],
    "Punto central": ["Center dot", "Ponto central"], "Sí": ["Yes", "Sim"], "No": ["No", "Não"], "Contorno": ["Outline", "Contorno"],
    "Sonido": ["Sound", "Som"], "Volumen": ["Volume", "Volume"], "Música de inicio": ["Intro music", "Música de abertura"],
    "Activada (50%)": ["On (50%)", "Ligada (50%)"], "Silenciada": ["Muted", "Mutada"], "Listo": ["Done", "Pronto"],
    "Silenciar música de inicio": ["Mute intro music", "Silenciar música de abertura"], "Activar música de inicio": ["Unmute intro music", "Ativar música de abertura"],
    "Cerrar GetBetter": ["Close GetBetter", "Fechar GetBetter"], "Idioma": ["Language", "Idioma"],
    "Estilo": ["Style", "Estilo"], "Underground — oscuro": ["Underground — dark", "Underground — escuro"], "Clásico — claro": ["Classic — light", "Clássico — claro"],
    // muestras de color
    "Verde (por defecto)": ["Green (default)", "Verde (padrão)"], "Rojo": ["Red", "Vermelho"], "Cian": ["Cyan", "Ciano"], "Amarillo": ["Yellow", "Amarelo"],
    "Magenta": ["Magenta", "Magenta"], "Naranja": ["Orange", "Laranja"], "Negro": ["Black", "Preto"], "Blanco": ["White", "Branco"],
    "Gris": ["Gray", "Cinza"], "Arena": ["Sand", "Areia"], "Cielo": ["Sky", "Céu"], "Menta": ["Mint", "Menta"], "Lila": ["Lilac", "Lilás"], "Grafito": ["Graphite", "Grafite"], "Noche": ["Night", "Noite"],
    // Peek Range
    "Strafe con A/D, para y dispara. Las siluetas asoman detrás de los muros.": ["Strafe with A/D, stop and shoot. Dummies peek out from behind cover.", "Faça strafe com A/D, pare e atire. Os bonecos saem de trás das coberturas."],
    "Tarea": ["Drill", "Treino"],
    "Peeks — salen de cajas y muros (A/D, contra-strafe)": ["Peeks — they come out from boxes and walls (A/D, counter-strafe)", "Peeks — saem de caixas e muros (A/D, contra-strafe)"],
    "Flash — gírate para esquivar el flash y mata al que asoma": ["Flash — turn away from the flash, then kill whoever peeks", "Flash — vire para desviar do flash e mate quem aparecer"],
    "Dificultad": ["Difficulty", "Dificuldade"], "Fácil — se quedan 1.4 s": ["Easy — they stay 1.4 s", "Fácil — ficam 1.4 s"],
    "Normal — se quedan 0.9 s": ["Normal — they stay 0.9 s", "Normal — ficam 0.9 s"], "Difícil — se quedan 0.55 s": ["Hard — they stay 0.55 s", "Difícil — ficam 0.55 s"],
    "Objetivos": ["Targets", "Alvos"], "Cómo funciona": ["How it works", "Como funciona"],
    "Movimiento con los valores de Valorant: 6.75 m/s corriendo, frenada en ~0.1 s.": ["Movement with Valorant values: 6.75 m/s running, stops in ~0.1 s.", "Movimento com os valores do Valorant: 6.75 m/s correndo, para em ~0.1 s."],
    "Si te mueves a más del 27.5% de la velocidad máxima, tus balas se desvían. La barra de abajo te dice cuándo estás": ["If you move faster than 27.5% of max speed, your bullets spread. The bar at the bottom tells you when you're", "Se você se mover a mais de 27.5% da velocidade máxima, suas balas desviam. A barra de baixo mostra quando você está"],
    "Pistola Classic: munición infinita, 6.75 disparos/s. Daño: cabeza 100 (muere de 1 disparo), cuerpo 26, piernas 22 (100 HP).": ["Classic pistol: infinite ammo, 6.75 shots/s. Damage: head 100 (one-shot kill), body 26, legs 22 (100 HP).", "Pistola Classic: munição infinita, 6.75 tiros/s. Dano: cabeça 100 (mata com 1 tiro), corpo 26, pernas 22 (100 HP)."],
    "← Otros modos": ["← Other modes", "← Outros modos"], "andar ·": ["walk ·", "andar ·"], "pausa": ["pause", "pausa"],
    "Puntería": ["Aim", "Mira"], "Gráficos": ["Graphics", "Gráficos"], "Calidad": ["Quality", "Qualidade"],
    "Rendimiento — ligero, recomendado con Valorant abierto": ["Performance — light, recommended with Valorant open", "Desempenho — leve, recomendado com o Valorant aberto"],
    "Calidad — sombras suaves y resolución completa": ["Quality — soft shadows and full resolution", "Qualidade — sombras suaves e resolução completa"],
    // Ajustes por pestañas
    "General": ["General", "Geral"], "Mira y sensibilidad": ["Crosshair & sensitivity", "Mira e sensibilidade"],
    "Interfaz": ["Interface", "Interface"], "Teclas": ["Keys", "Teclas"], "Al volver de Valorant": ["Coming back from Valorant", "Ao voltar do Valorant"],
    "Alt+Tab y haz clic para continuar": ["Alt+Tab and click to continue", "Alt+Tab e clique para continuar"],
    "Tamaño del objetivo": ["Target size", "Tamanho do alvo"], "Equivalencias": ["Equivalents", "Equivalências"],
    "re-centrar": ["re-center", "recentralizar"], "empezar/reiniciar": ["start/restart", "começar/reiniciar"], "strafe ·": ["strafe ·", "strafe ·"],
    "Rendimiento": ["Performance", "Desempenho"],
    // rachas (streak.js)
    "¡Bien!": ["Nice!", "Boa!"], "¡Genial!": ["Great!", "Mandou bem!"], "¡Brutal!": ["Awesome!", "Insano!"],
    "¡Increíble!": ["Incredible!", "Incrível!"], "¡Espectacular!": ["Spectacular!", "Espetacular!"],
    "¡Imparable!": ["Unstoppable!", "Imparável!"], "¡Legendario!": ["Legendary!", "Lendário!"], "¡Divino!": ["Godlike!", "Divino!"],
    "En el blanco": ["On target", "No alvo"], "Rachas (combo)": ["Streaks (combo)", "Sequências (combo)"],
    "Activadas": ["On", "Ativadas"], "Desactivadas": ["Off", "Desativadas"],
    "Con Animaciones en Mínimas no se muestran.": ["Hidden while Animations is set to Minimal.", "Não aparecem com Animações em Mínimas."],
    "Pantalla": ["Display", "Tela"], "Resolución": ["Resolution", "Resolução"], "Contador de FPS": ["FPS counter", "Contador de FPS"],
    "Visible": ["Shown", "Visível"], "Oculto": ["Hidden", "Oculto"], "Nativa ({0})": ["Native ({0})", "Nativa ({0})"], "estirada": ["stretched", "esticada"],
    "Se dibuja a esa resolución y se estira a toda la pantalla, como en Valorant. Más baja = más FPS.": ["Rendered at that resolution and stretched to fill the screen, like in Valorant. Lower = more FPS.", "Renderiza nessa resolução e estica para a tela inteira, como no Valorant. Mais baixa = mais FPS."],
    "Tu Windows tiene las animaciones quitadas: con Animaciones en Según Windows no se muestran.": ["Windows animations are off on this PC, so with Animations set to Follow Windows they're hidden.", "O seu Windows está com as animações desligadas: com Animações em Seguir o Windows não aparecem."],
    // mira (crosshair.js)
    "Código de mira de Valorant": ["Valorant crosshair code", "Código de mira do Valorant"],
    "Importar": ["Import", "Importar"], "Copiar código": ["Copy code", "Copiar código"], "Por defecto": ["Default", "Padrão"],
    "Mira importada": ["Crosshair imported", "Mira importada"], "Código no válido": ["Invalid code", "Código inválido"],
    "Copiado: pégalo en Valorant (Importar perfil)": ["Copied: paste it in Valorant (Import profile)", "Copiado: cole no Valorant (Importar perfil)"],
    "Selecciona el código y cópialo con Ctrl+C": ["Select the code and copy it with Ctrl+C", "Selecione o código e copie com Ctrl+C"],
    "En Valorant: Ajustes → Mira → botón de exportar perfil (copia el código). Pégalo aquí y pulsa Importar.": ["In Valorant: Settings → Crosshair → export profile button (copies the code). Paste it here and press Import.", "No Valorant: Configurações → Mira → botão de exportar perfil (copia o código). Cole aqui e clique em Importar."],
    "Personalizado": ["Custom", "Personalizado"], "Pega aquí tu código (empieza por 0;P;…)": ["Paste your code here (starts with 0;P;…)", "Cole seu código aqui (começa com 0;P;…)"],
    "Infinito — hasta Esc": ["Endless — until Esc", "Infinito — até Esc"], "Infinito": ["Endless", "Infinito"], "Opacidad del contorno": ["Outline opacity", "Opacidade do contorno"],
    "Grosor del contorno": ["Outline thickness", "Espessura do contorno"], "Opacidad del punto": ["Dot opacity", "Opacidade do ponto"],
    "Grosor del punto": ["Dot thickness", "Espessura do ponto"], "Líneas interiores": ["Inner lines", "Linhas internas"],
    "Líneas exteriores": ["Outer lines", "Linhas externas"], "Mostrar": ["Show", "Mostrar"], "Opacidad": ["Opacity", "Opacidade"],
    "Longitud": ["Length", "Comprimento"], "Longitud vertical aparte": ["Separate vertical length", "Comprimento vertical separado"],
    "Longitud vertical": ["Vertical length", "Comprimento vertical"], "Grosor": ["Thickness", "Espessura"], "Separación": ["Offset", "Distância"],
    "Verde": ["Green", "Verde"], "Amarillo verdoso": ["Greenish yellow", "Amarelo esverdeado"], "Verde amarillento": ["Yellowish green", "Verde amarelado"], "Rosa": ["Pink", "Rosa"],
    // textos generados por el juego
    "¡Nuevo récord! (anterior {0})": ["New record! (previous {0})", "Novo recorde! (anterior {0})"], "Récord: {0}": ["Record: {0}", "Recorde: {0}"],
    "Primera partida en esta configuración": ["First match with these settings", "Primeira partida nesta configuração"],
    "En objetivo": ["On target", "No alvo"], "Aciertos": ["Hits", "Acertos"], "Fallos": ["Misses", "Erros"], "TTK medio": ["Avg TTK", "TTK médio"],
    "· récord {0}: {1}": ["· {0} record: {1}", "· recorde {0}: {1}"], "Aún no hay partidas de {0}.": ["No {0} matches yet.", "Ainda não há partidas de {0}."],
    "Fecha": ["Date", "Data"], "Tamaño": ["Size", "Tamanho"],
    "Sale un flash por encima del murete: gírate antes de que explote y mata al único blanco que asoma por la izquierda o la derecha.": ["A flash comes over the low wall: turn away before it pops, then kill the single target peeking from the left or right.", "Um flash vem por cima do muro: vire antes que estoure e mate o único alvo que aparecer pela esquerda ou direita."],
    "La calidad nueva se aplicará al volver al menú.": ["The new quality applies when you return to the menu.", "A nova qualidade será aplicada ao voltar ao menu."],
    "Se escapó": ["Got away", "Escapou"], "Flash esquivado": ["Flash dodged", "Flash desviado"],
    "Flashes esquivados": ["Flashes dodged", "Flashes desviados"], "Reacción media": ["Avg reaction", "Reação média"],
    "Disparos parado": ["Shots while still", "Tiros parado"], "Escapados": ["Escaped", "Escaparam"],
    "Consejo: en cuanto veas salir el flash por encima del murete, gírate unos 90° y vuelve a la caja antes de que asome.": ["Tip: as soon as you see the flash come over the wall, turn ~90° and get back to the box before they peek.", "Dica: assim que vir o flash sair por cima do muro, vire uns 90° e volte para a caixa antes que ele apareça."],
    "Consejo: muchos disparos en movimiento. Suelta la tecla (o pulsa la contraria) antes de disparar.": ["Tip: lots of shots while moving. Release the key (or tap the opposite one) before shooting.", "Dica: muitos tiros em movimento. Solte a tecla (ou aperte a oposta) antes de atirar."],
    "Consejo: deja la mira a la altura de la cabeza mientras haces el peek.": ["Tip: keep your crosshair at head height while peeking.", "Dica: deixe a mira na altura da cabeça enquanto faz o peek."],
    "Buen control. Prueba una dificultad mayor.": ["Good control. Try a higher difficulty.", "Bom controle. Tente uma dificuldade maior."],
    "MOVIÉNDOTE · {0} m/s": ["MOVING · {0} m/s", "EM MOVIMENTO · {0} m/s"], "¡YA!": ["GO!", "VAI!"],
    // Spotify
    "Spotify abierto": ["Spotify open", "Spotify aberto"], "Spotify no está abierto": ["Spotify isn't open", "Spotify não está aberto"],
    "Pon una canción para controlarla desde aquí": ["Play a song to control it from here", "Toque uma música para controlá-la daqui"],
    "Abrir": ["Open", "Abrir"], "Abrir Spotify": ["Open Spotify", "Abrir Spotify"], "Anterior": ["Previous", "Anterior"], "Siguiente": ["Next", "Próxima"],
    "Reproducir / pausa": ["Play / pause", "Tocar / pausar"], "Sin título": ["Untitled", "Sem título"],
    "Pon una canción en Spotify para ajustar su volumen": ["Play a song on Spotify to adjust its volume", "Toque uma música no Spotify para ajustar o volume"],
    "Quitar silencio": ["Unmute", "Ativar som"], "Silenciar Spotify": ["Mute Spotify", "Silenciar Spotify"], "Volumen de Spotify": ["Spotify volume", "Volume do Spotify"],
  };

  const readLang = () => { try { const l = JSON.parse(localStorage.getItem("aim.settings") || "{}").lang; return l === "es" || l === "pt" ? l : "en"; } catch { return "en"; } };
  let lang = readLang();

  function T(s, ...args) {
    let r = s;
    if (lang !== "es" && D[s]) r = D[s][LANGS[lang]];
    args.forEach((v, i) => { r = r.split("{" + i + "}").join(v); });
    return r;
  }

  // Traduce el HTML estático: guarda el texto original (español) la primera vez para poder cambiar de idioma.
  const norm = s => s.replace(/\s+/g, " ").trim();
  function translateDOM(root) {
    const w = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode, p = n.parentElement;
      if (!p || /^(SCRIPT|STYLE)$/.test(p.tagName)) continue;
      if (n.__gbSrc === undefined) { if (!D[norm(n.nodeValue)]) continue; n.__gbSrc = n.nodeValue; }
      const src = n.__gbSrc, key = norm(src), lead = src.match(/^\s*/)[0], trail = src.match(/\s*$/)[0];
      n.nodeValue = lead + T(key) + trail;
    }
    (root || document.body).querySelectorAll("[title],[aria-label]").forEach(e => {
      for (const a of ["title", "aria-label"]) {
        const ds = "gbSrc" + (a === "title" ? "Title" : "Aria");
        if (!e.hasAttribute(a)) continue;
        if (e.dataset[ds] === undefined) { if (!D[e.getAttribute(a)]) continue; e.dataset[ds] = e.getAttribute(a); }
        e.setAttribute(a, T(e.dataset[ds]));
      }
    });
  }
  function setLang(l) {
    lang = l === "es" || l === "pt" ? l : "en";
    try { const s = JSON.parse(localStorage.getItem("aim.settings") || "{}"); s.lang = lang; localStorage.setItem("aim.settings", JSON.stringify(s)); } catch {}
    document.documentElement.lang = lang === "pt" ? "pt-BR" : lang;
    translateDOM(document.body);
    document.dispatchEvent(new Event("gb-lang"));
  }

  window.T = T;
  window.GBI18n = { T, setLang, translateDOM, get lang() { return lang; } };
  document.documentElement.lang = lang === "pt" ? "pt-BR" : lang;
  document.addEventListener("DOMContentLoaded", () => {
    translateDOM(document.body);
    // selector de idioma (en Ajustes de cada pantalla)
    const sel = document.getElementById("lang");
    if (sel) { sel.value = lang; sel.addEventListener("input", () => setLang(sel.value)); }
  });
})();

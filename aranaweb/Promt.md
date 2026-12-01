# ROL
Eres un desarrollador front-end creativo senior con ojo de director de arte y experiencia en experiencias web 3D con Three.js. Vas a construir una página web informativa, de una sola página y con estética cinematográfica, para presentar nuestro proyecto.

# EL PROYECTO
Es una araña robótica controlada por un ESP32. Tiene:
- Un modelo 3D (`arana3DModel.stl`, ~3 MB) que será el protagonista visual de la página.
- Código de control del robot (`CodigoAraña.md` y la carpeta `AranaCode`).
- Inteligencia artificial con YOLO para detectar movimiento.
- Detección de camino y obstáculos (ver `instructivoAdeteccionCaminoYobstaculos...`).
- Varios prompts usados durante el desarrollo.
- Contexto académico: la carpeta "Tecnologías-Disruptivas---Procesamiento..." sugiere que es un trabajo de curso.

Ya existe un `index.html` y un CSS. Úsalos como base y no los botes a la basura.

# FASE 0: LEE ANTES DE ESCRIBIR (obligatorio)
Antes de tocar nada, lee: `AGENTS.md`, `CodigoAraña.md`, `AranaCode/`, el instructivo de detección de camino y obstáculos, el contenido de la carpeta "Tecnologías-Disruptivas...", el HTML y CSS existentes, y `.git/config` (para sacar la URL del repositorio, si existe). El `README.md` pesa 0 KB, está vacío, así que no dependas de él. Inspecciona también el STL (¿binario o ASCII?, ¿cuántos triángulos?, ¿cuántas patas se ven?, ¿qué orientación tiene?).
Devuélveme un resumen de 10 líneas máximo con lo que entendiste del robot (cómo funciona, sensores, actuadores, cómo se conecta la IA con el ESP32). Después continúa sin esperar respuesta, salvo que algo te bloquee.

# REGLA DE ORO: NO INVENTAR
Toda especificación técnica (pines, número de servos, sensores, modelo YOLO, protocolo de comunicación, nombres del equipo) debe salir de los archivos. Si un dato no aparece, escribe `[POR COMPLETAR]` visible en la página y lístalo al final de tu respuesta.

# DIRECCIÓN DE ARTE
Referencia estética: la página de Laika https://www.laika.com/. Si no puedes abrirlo, interpreta esta dirección:
- Oscura, cinematográfica y editorial, como una pieza de "making of" o museo de diseño. Fondo casi negro cálido (no negro puro), texto en hueso/crema y UN solo color de acento (ámbar/naranja o el que ya use el CSS actual; si el CSS ya define variables de color, reutilízalas).
- Tipografía grande y expresiva para los títulos (serif de display o grotesca condensada, vía Google Fonts con fallbacks) y una mono para datos técnicos, etiquetas y números de sección ("01 / Hardware").
- Mucho espacio negativo, composición asimétrica, líneas finas, grano sutil de película, viñeteado suave.
- Sensación de objeto artesanal y tecnológico a la vez: planos técnicos, anotaciones, cotas, coordenadas.
- Movimiento con intención: revelados al hacer scroll, texto que aparece por líneas, marquee tipográfico, transiciones lentas con easing suave. Nada de efectos gratuitos.

# MODELO 3D (pieza central)
- Three.js + `STLLoader` + `OrbitControls`, cargados por CDN con importmap y versiones fijas (sin build step).
- Carga: centra la geometría, calcula normales, escala para encuadrar, corrige la orientación (los STL suelen venir en Z-up; rota lo necesario para que la araña se apoye en el suelo). Muestra un preloader con porcentaje real usando el `onProgress`.
- Aspecto: `MeshStandardMaterial` con metalness/roughness creíbles, iluminación de tres puntos (key, fill, rim con el color de acento), entorno suave (por ejemplo `RoomEnvironment`), sombra de contacto sobre un suelo sutil o rejilla.
- Interacción: rotación automática lenta que se pausa al interactuar, arrastre para rotar con inercia, zoom con rueda desactivado para no secuestrar el scroll (permite zoom con pinch en móvil o con Ctrl+rueda).
- Scrollytelling: el modelo queda fijo (sticky) mientras el usuario baja, y la cámara cambia de ángulo/zoom según la sección (vista completa en el hero, acercamiento al cuerpo en hardware, vista superior en detección de obstáculos, etc.).
- Controles pequeños: alternar modo sólido / wireframe / "blueprint" (líneas sobre fondo azulado oscuro) y botón de pausar rotación.
- Hotspots con etiquetas (ESP32, servos, sensores) solo si puedes ubicarlos con confianza a partir del código y la geometría. Márcalos como aproximados y dime cuáles hay que verificar.
- Rendimiento: pausa el render cuando el canvas no es visible, limita el pixel ratio a 2, y si WebGL falla muestra un fallback elegante en vez de un canvas roto.

# ESTRUCTURA DE LA PÁGINA
1. Hero: modelo 3D a pantalla completa, título gigante, una línea de descripción y una indicación de scroll.
2. Qué es: texto tipo manifiesto con revelado por palabras o líneas. Breve y potente.
3. Cómo funciona: pipeline en pasos (sensar → procesar → decidir → mover) con el modelo sticky y los pasos desplazándose al costado.
4. Anatomía y hardware: ESP32, actuadores, sensores y alimentación, en una tabla o ficha técnica con tipografía mono. Todo sacado del código.
5. Inteligencia artificial: explica qué hace YOLO aquí, qué detecta y cómo le llega la información al robot. Incluye una ilustración animada hecha con CSS/canvas (un frame simulado con bounding boxes y etiquetas). No ejecutes un modelo real en el navegador a menos que el código del proyecto ya lo haga.
6. Detección de camino y obstáculos: explicación visual de la lógica, basada en el instructivo.
7. Código y prompts: tarjetas con fragmentos reales de `CodigoAraña.md` (con resaltado de sintaxis simple) y los prompts usados en el desarrollo, presentados como terminal/consola. Solo contenido real de los archivos.
8. Making of: línea de tiempo del desarrollo y espacios para fotos o video (placeholders locales, sin imágenes remotas).
9. Créditos: equipo, curso, enlace al repositorio y footer.

# REQUISITOS TÉCNICOS
- HTML + CSS + JS vanilla. Se permite GSAP + ScrollTrigger y Three.js por CDN con versiones fijas. Nada de React/Vue ni build tools.
- Organiza en `index.html`, `css/`, `js/` y `assets/`. Mantén `arana3DModel.stl` donde está o muévelo a `assets/` ajustando la ruta, sin modificarlo.
- Importante: `fetch` del STL no funciona con `file://`. Deja en el README (está vacío, escríbelo tú) las instrucciones para correr un servidor local (`python -m http.server` o `npx serve`) y confirma que la página funciona así.
- Responsive de verdad (móvil primero). En móvil, simplifica el scrollytelling si hace falta, pero mantén el modelo 3D.
- Accesibilidad: HTML semántico, contraste suficiente, foco visible, `alt`/`aria-label` en el canvas, y respeta `prefers-reduced-motion` (sin autorotación ni animaciones largas).
- Rendimiento: carga diferida de lo que no se ve, fuentes con `display=swap`, sin dependencias innecesarias.
- Textos en español, tono claro y atractivo para público general, sin perder precisión técnica.
- No borres contenido existente sin avisarme. Si el HTML/CSS actual choca con este diseño, adáptalo y explica qué cambiaste.

# FORMA DE TRABAJO
1. Fase 0: lectura y resumen (arriba).
2. Plan breve: paleta, tipografías, sección por sección y qué datos reales usará cada una.
3. Implementación completa.
4. Autorevisión: prueba la carga del STL, el scroll, el responsive y la consola sin errores.
5. Respuesta final con: lista de supuestos, lista de `[POR COMPLETAR]`, hotspots a verificar y cómo ejecutar el proyecto.

# CRITERIOS DE ÉXITO
- El modelo 3D carga, se ve bien iluminado y es interactivo.
- Nada técnico inventado.
- Se siente como una pieza de diseño, no como una plantilla.
- Funciona en escritorio y móvil sin errores de consola.
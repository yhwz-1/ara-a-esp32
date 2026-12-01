# Robot Araña ESP32 — Experiencia Web 3D & Visión Artificial

Página web interactiva, editorial y cinematográfica que presenta el proyecto del Robot Araña controlado por ESP32 con Inteligencia Artificial (YOLO26n + OpenCV) y sistema de prevención activa de colisiones (Virtual Bumper).

Proyecto desarrollado en el marco de la asignatura **Tecnologías Disruptivas — Procesamiento de Imágenes** (Universidad Andrés Bello, Chile).

---

## 🚀 Cómo ejecutar la página web localmente

Debido a que el navegador restringe las peticiones `fetch` de archivos 3D (`.stl`) bajo el protocolo `file://` por políticas de seguridad (CORS), la página debe servirse mediante un servidor HTTP local.

### Opción 1: Con Python (Recomendada)
Si tienes Python instalado:

```bash
# 1. Abre una terminal en la carpeta aranaweb
cd aranaweb

# 2. Inicia un servidor HTTP local en el puerto 8000
python -m http.server 8000
```
Luego abre tu navegador en:  
👉 **[http://localhost:8000](http://localhost:8000)**

---

### Opción 2: Con Node.js / npx
Si tienes Node.js instalado:

```bash
# 1. Abre una terminal en la carpeta aranaweb
cd aranaweb

# 2. Ejecuta serve
npx serve -l 8000
```
Luego abre tu navegador en:  
👉 **[http://localhost:8000](http://localhost:8000)**

---

### Opción 3: Con la extensión Live Server de VS Code
1. Abre la carpeta `aranaweb` en VS Code.
2. Haz clic derecho sobre `index.html`.
3. Selecciona **"Open with Live Server"**.

---

## 📁 Estructura del Proyecto

```text
aranaweb/
├── index.html              # Estructura semántica, accesibilidad y scrollytelling
├── README.md               # Instrucciones de ejecución y documentación técnica
├── Promt.md                # Requerimientos y dirección de arte del proyecto
├── css/
│   └── style.css           # Estética cinematográfica oscura (inspirada en Laika.com)
├── js/
│   └── main.js             # Three.js (STLLoader, OrbitControls), simuladores y scrollytelling
└── assets/
    ├── AranaMontada.stl    # Araña ensamblada (1.50 MB, 31.356 triángulos)
    └── AranaDesmontada.stl # 24 piezas sueltas en knolling (1.48 MB, 30.976 triángulos)
```

---

## 🎨 Características de la Experiencia

- **Doble Modelo 3D en Three.js (Montada y Desmontada):**
  - Carga prioritaria de `AranaMontada.stl` con preloader de porcentaje real y carga diferida de `AranaDesmontada.stl` en segundo plano.
  - Ambos modelos comparten el mismo factor de escala real, orientación corregida (Z-up a Y-up) y apoyo sobre el plano de suelo ($y = 0$).
  - Separación automática de `AranaDesmontada.stl` en sus **24 piezas independientes** mediante `BufferGeometryUtils.mergeVertices` y Union-Find, con hover, foco por teclado y ficha de inspección individual.
  - Tres presets de escenografía conmutables (`data-fondo="estudio" | "blueprint" | "vacio"` en `<body>` o `?dev=1` en la URL): set stop-motion con ciclorama, plano técnico azul o vacío atmosférico.
  - Iluminación de estudio con luz focal cenital y motas de polvo flotantes.
  - Modos de visualización intercambiables: **Sólido**, **Wireframe** y **Blueprint** técnico, más selector **Montada | Desmontada**.
  - Hotspots anotados con información de hardware del robot (ESP32, servos y cámara frontal).
  - Rotación automática pausada al interactuar o en vista knolling.
  - Zoom en rueda desactivado por defecto para evitar secuestrar el scroll (disponible con `Ctrl + rueda` o gesto pinch).
- **Scrollytelling:**
  - Transición fluida de cámara y foco del modelo 3D sincronizado con las secciones de la página.
- **Simulador Interactivo de Visión:**
  - Demostración en tiempo real de YOLO26n y detección geométrica de contornos con OpenCV para objetos desconocidos.
  - Emisión de telemetría viva en formato JSON.
- **Simulador del Árbitro de Seguridad (Virtual Bumper):**
  - Permite al usuario activar/desactivar un obstáculo y probar el veto de colisión al enviar la orden "ADELANTE".
- **Terminal Técnica con Fragmentos Reales:**
  - Visualizador de código de `control.h`, `CodigoAraña.md` y `vision_arana_obstaculos.py` con botón de copia rápida.
- **Accesibilidad y Rendimiento:**
  - Pausa de render cuando el canvas no es visible (`IntersectionObserver`).
  - Límite de `pixelRatio` a 2.
  - Soporte de `prefers-reduced-motion` para usuarios sensibles al movimiento.

---

## 🛠️ Especificaciones Técnicas del Robot

- **Microcontrolador:** ESP32 DevKit Dual Core 240 MHz (Xtensa LX6).
- **Firmware:** C++ modular en Arduino IDE (`main.ino`, `control.h`, `caminar.h`, `estabilizador.h`).
- **Servidor Web ESP32:** Puerto 80 (`/control`, `/seguridad`, `/telemetria`, `/status`).
- **Prevención de Colisión:** Árbitro de seguridad en hardware/software con veto prioritario sobre órdenes humanas.
- **Visión Artificial:** Ultralytics YOLO26n (inferencia 320x320) + OpenCV (`cv2.approxPolyDP` para formas geométricas).
- **Cámara IP:** Servidor dual Python con HTTPS (8443) y WebSockets para navegadores móviles.

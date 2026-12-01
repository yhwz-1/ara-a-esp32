# Robot Araña ESP32 con Visión Artificial (YOLO + OpenCV) y Prevención Activa de Colisión

Proyecto de robótica bioinspirada y visión por computadora desarrollado en la asignatura **Tecnologías Disruptivas — Procesamiento de Imágenes** (Universidad Andrés Bello, Chile).

Repositorio oficial: [https://github.com/yhwz-1/ara-a-esp32.git](https://github.com/yhwz-1/ara-a-esp32.git)

---

## 📌 Descripción del Proyecto

El sistema integra un robot caminador articulado controlado por un microcontrolador **ESP32** conectado por WiFi con un servidor anfitrión (PC o Raspberry Pi) que ejecuta procesamiento de imágenes en tiempo real mediante **Ultralytics YOLO** y **OpenCV**.

### Funcionalidades Clave:
1. **Detección Híbrida Ambiental (Paso 1):**
   - **Objetos Conocidos:** Identificados por YOLO (personas, sillas, botellas, etc.).
   - **Objetos No Identificados:** Segmentados con OpenCV y categorizados por forma geométrica (`cuadrado`, `rectángulo`, `círculo`, `triángulo`, `polígono irregular`) usando aproximación poligonal (`cv2.approxPolyDP`).
   - **Telemetría JSON:** Transmitida a 5 Hz hacia el ESP32.
2. **Virtual Bumper y Árbitro Antichoque (Paso 2):**
   - Si un obstáculo penetra el pasillo frontal de avance, se activa el flag `bloqueo_avance = true`.
   - **Veto Inquebrantable:** El ESP32 anula mecánicamente cualquier orden humana de "ADELANTE" para impedir el choque, encendiendo el LED de alerta en GPIO 2.
   - **Maniobras Evasivas:** Sí se permite retroceder o girar para despejar el camino.

---

## 📂 Estructura del Repositorio

- `AranaCode/`: Código fuente C++ para ESP32 (`main.ino`, `control.h`, `caminar.h`, `estabilizador.h`).
- `Tecnologias-Disruptivas---Procesamiento-de-imagen/`: Scripts de visión por computadora, servidor web y entrenamiento.
- `AranaMontada.stl`: Modelo tridimensional ensamblado de la araña (1.50 MB, 31.356 triángulos).
- `AranaDesmontada.stl`: Plancha de 24 piezas estructurales independientes (1.48 MB, 30.976 triángulos).
- `CodigoAraña.md`: Documento maestro de instrucciones y arquitectura.
- `instructivoIAdeteccionCaminoYobstaculos.txt`: Guía paso a paso de prueba y validación del sistema.

---

## 🚀 Puesta en Marcha

### 1. Firmware del ESP32
1. Abrir `AranaCode/main.ino` en Arduino IDE.
2. Configurar `SSID_WIFI` y `PASS_WIFI`.
3. Seleccionar la placa ESP32 Dev Module y cargar el programa.
4. Abrir el Monitor Serie a 115200 baudios y anotar la IP asignada.

### 2. Sistema de Visión (Python 3.12+)
```bash
# Instalar dependencias
python -m pip install ultralytics opencv-python requests numpy

# Ejecutar visión conectada a la IP del ESP32
python Tecnologias-Disruptivas---Procesamiento-de-imagen/practica_vision/vision_arana_obstaculos.py --esp32 IP_DEL_ESP32
```

### 3. Visualizador Web 3D
Abrir la carpeta `aranaweb/` y levantar el servidor local:
```bash
cd aranaweb
python -m http.server 8000
```
Ingresar a `http://localhost:8000`.

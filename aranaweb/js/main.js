/**
 * ROBOT ARAÑA ESP32 - EXPERIENCIA CINEMATOGRÁFICA 3D & SCROLLYTELLING
 * Vanilla JS + Three.js + STLLoader + OrbitControls + BufferGeometryUtils
 * Asignatura: Tecnologías Disruptivas - UNAB Chile
 */

import * as THREE from 'three';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// =============================================================================
// 1. CONFIGURACIÓN Y PRESETS DE FONDO
// =============================================================================
const DEFAULT_BACKGROUND_PRESET = 'estudio'; // 'estudio' | 'blueprint' | 'vacio'
const PREFERS_REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const MODEL_URLS = {
  montada: 'assets/AranaMontada.stl',
  desmontada: 'assets/AranaDesmontada.stl'
};

const BACKGROUND_PRESETS = {
  estudio: {
    bgHex: 0x181615,
    fogHex: 0x181615,
    fogDensity: 0.038,
    rimColor: 0xff7847,
    rimIntensity: 3.4,
    fillColor: 0xa89f96,
    fillIntensity: 1.0,
    keyIntensity: 1.8,
    showCyclorama: true,
    showSpotLight: true,
    showDust: true,
    showBlueprintGrid: false,
    showVacioGrid: false
  },
  blueprint: {
    bgHex: 0x06182c,
    fogHex: 0x06182c,
    fogDensity: 0.042,
    rimColor: 0x38bdf8,
    rimIntensity: 3.8,
    fillColor: 0x60a5fa,
    fillIntensity: 1.1,
    keyIntensity: 2.0,
    showCyclorama: false,
    showSpotLight: false,
    showDust: false,
    showBlueprintGrid: true,
    showVacioGrid: false
  },
  vacio: {
    bgHex: 0x08090d,
    fogHex: 0x08090d,
    fogDensity: 0.072,
    rimColor: 0xff7847,
    rimIntensity: 4.5,
    fillColor: 0x6488b4,
    fillIntensity: 0.85,
    keyIntensity: 2.3,
    showCyclorama: false,
    showSpotLight: false,
    showDust: false,
    showBlueprintGrid: false,
    showVacioGrid: true
  }
};

// Mapeo narrativo de secciones -> modelo activo
// Justificación: Hero/Manifiesto/Pipeline presentan la araña completa; Anatomía despliega las 24 piezas en knolling; IA/Bumper/Código/Cierre retornan al robot armado.
const SECTION_MODEL_MAP = {
  hero: 'montada',
  manifesto: 'montada',
  'how-it-works': 'montada',
  hardware: 'desmontada',
  ai: 'montada',
  bumper: 'montada',
  code: 'montada',
  making: 'montada',
  credits: 'montada'
};

// =============================================================================
// 2. ESTADO GLOBAL
// =============================================================================
const state = {
  montadaLoaded: false,
  desmontadaLoaded: false,
  desmontadaLoading: false,
  montadaFailed: false,
  desmontadaFailed: false,
  activeAssemblyMode: 'montada', // 'montada' | 'desmontada'
  manualAssemblyOverride: false,
  autoRotate: true,
  currentRenderMode: 'solid', // 'solid' | 'wireframe' | 'blueprint'
  backgroundPreset: DEFAULT_BACKGROUND_PRESET,
  activeSection: 'hero',
  obstacleBlocked: false,
  isInteracting: false,
  renderVisible: true,
  sharedScale: null,
  hoveredPieceIdx: -1,
  focusedPieceIdx: -1,
  selectedPieceIdx: -1
};

// Estado de transición entre Montada y Desmontada
const transition = {
  active: false,
  from: 'montada',
  to: 'desmontada',
  progress: 0,
  duration: 0.95
};

// Estado de acercamiento suave a pieza individual
const pieceCameraFocus = {
  active: false,
  pos: new THREE.Vector3(),
  target: new THREE.Vector3()
};

// =============================================================================
// 3. VARIABLES THREE.JS
// =============================================================================
const canvas = document.getElementById('canvas-3d');
const preloader = document.getElementById('preloader-3d');
const progressBar = document.getElementById('loader-progress-bar');
const percentageText = document.getElementById('loader-percentage');
const webglFallback = document.getElementById('webgl-fallback');
const deferredPill = document.getElementById('deferred-loader-pill');
const deferredPillText = document.getElementById('deferred-loader-text');
const modelToast = document.getElementById('model-toast');
const modelToastText = document.getElementById('model-toast-text');
const pieceHoverTooltip = document.getElementById('piece-hover-tooltip');
const pieceDetailCard = document.getElementById('piece-detail-card');
const pieceKeyboardBar = document.getElementById('piece-keyboard-bar');

let scene, camera, renderer, controls;
let montadaGroup = new THREE.Group();
let desmontadaGroup = new THREE.Group();
let montadaMesh = null;
let desmontadaMeshes = [];

// Elementos de escenografía
let cycloramaMesh = null;
let floorShadowMesh = null;
let floorLightPoolMesh = null;
let blueprintGridGroup = new THREE.Group();
let vacioGridGroup = new THREE.Group();
let dustPoints = null;
let dustPositions = null;

// Luces
let ambientLight, keyLight, fillLight, rimLight, studioSpotLight;

// Materiales base compartidos para cada modo de render
let solidBaseMaterial, wireframeBaseMaterial, blueprintBaseMaterial;

// Raycaster para hover/clic sobre piezas desmontadas
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2(-99, -99);
let pointerClientPos = { x: 0, y: 0 };
let pointerDownPos = { x: 0, y: 0 };

// Hotspots aproximados para el modelo montado
const hotspots = [
  {
    id: 'hotspot-esp32',
    name: 'ESP32 DevKit',
    desc: 'Dual Core 240MHz, WiFi AP/STA, Servidor Web HTTP',
    pos: new THREE.Vector3(0, 0.85, 0),
    approx: true
  },
  {
    id: 'hotspot-servos',
    name: 'Servomotores Cinemáticos',
    desc: 'Actuación articular para marcha y reposo [POR COMPLETAR: pines]',
    pos: new THREE.Vector3(1.15, 0.72, 0.45),
    approx: true
  },
  {
    id: 'hotspot-vision',
    name: 'Módulo de Visión IP',
    desc: 'Captura frontal 720p / Stream WebSockets hacia YOLO26n',
    pos: new THREE.Vector3(0, 0.78, 0.85),
    approx: true
  }
];
const hotspotElements = [];

// =============================================================================
// 4. INICIALIZACIÓN THREE.JS Y ESCENOGRAFÍA
// =============================================================================
function initThree() {
  try {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(BACKGROUND_PRESETS[state.backgroundPreset].bgHex);
    scene.fog = new THREE.FogExp2(
      BACKGROUND_PRESETS[state.backgroundPreset].fogHex,
      BACKGROUND_PRESETS[state.backgroundPreset].fogDensity
    );

    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 120);
    camera.position.set(3.4, 2.3, 4.4);

    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.enableZoom = false; // No secuestrar el scroll normal
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.minDistance = 1.1;
    controls.maxDistance = 14;

    // Permitir zoom solo con Ctrl+rueda o gesto pinch de dos dedos
    window.addEventListener('wheel', (e) => {
      controls.enableZoom = Boolean(e.ctrlKey);
    }, { passive: true });

    canvas.addEventListener('touchstart', (e) => {
      controls.enableZoom = e.touches && e.touches.length >= 2;
    }, { passive: true });

    canvas.addEventListener('touchend', (e) => {
      if (!e.touches || e.touches.length < 2) {
        controls.enableZoom = false;
      }
    }, { passive: true });

    controls.addEventListener('start', () => {
      state.isInteracting = true;
      pieceCameraFocus.active = false;
    });
    controls.addEventListener('end', () => {
      setTimeout(() => {
        state.isInteracting = false;
      }, 2800);
    });

    // Luces de tres puntos + foco cenital de estudio
    ambientLight = new THREE.AmbientLight(0x282422, 0.95);
    scene.add(ambientLight);

    keyLight = new THREE.DirectionalLight(0xfff5eb, 1.8);
    keyLight.position.set(5, 7, 4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    fillLight = new THREE.DirectionalLight(0xa89f96, 1.0);
    fillLight.position.set(-6, 3, -4);
    scene.add(fillLight);

    rimLight = new THREE.DirectionalLight(0xff7847, 3.4);
    rimLight.position.set(0, 4, -6);
    scene.add(rimLight);

    // Foco cenital tipo set stop-motion sobre el suelo
    studioSpotLight = new THREE.SpotLight(0xffe7cc, 46, 24, Math.PI / 4.8, 0.78, 1.35);
    studioSpotLight.position.set(0, 7.6, 1.4);
    studioSpotLight.target.position.set(0, 0, 0);
    studioSpotLight.castShadow = true;
    studioSpotLight.shadow.mapSize.width = 2048;
    studioSpotLight.shadow.mapSize.height = 2048;
    studioSpotLight.shadow.bias = -0.0004;
    scene.add(studioSpotLight);
    scene.add(studioSpotLight.target);

    // Crear materiales compartidos base
    initMaterials();

    // Crear escenografía para los 3 presets
    setupCycloramaStudio();
    setupDustParticles();
    setupBlueprintAndVacioGrids();

    // Agregar grupos de modelos
    scene.add(montadaGroup);
    desmontadaGroup.visible = false;
    scene.add(desmontadaGroup);

    // Aplicar preset inicial de fondo (CSS + Three.js sincronizados)
    applyBackgroundPreset(state.backgroundPreset);

    // Cargar primero la araña montada (Hero)
    loadMontadaSTL();

    // Eventos de ventana, visibilidad e interacción con piezas
    window.addEventListener('resize', onWindowResize);
    setupPieceInteractions();

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        state.renderVisible = entry.isIntersecting;
      });
    }, { threshold: 0.05 });
    observer.observe(canvas);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        state.renderVisible = false;
      } else {
        state.renderVisible = true;
        clock.getDelta(); // evitar salto delta al volver
      }
    });

    animate();
  } catch (err) {
    console.error('Error inicializando WebGL:', err);
    if (webglFallback) webglFallback.classList.add('visible');
    if (preloader) preloader.classList.add('loaded');
  }
}

function initMaterials() {
  solidBaseMaterial = new THREE.MeshStandardMaterial({
    color: 0x262425,
    roughness: 0.42,
    metalness: 0.78
  });

  wireframeBaseMaterial = new THREE.MeshStandardMaterial({
    color: 0xff7847,
    wireframe: true,
    roughness: 0.45,
    metalness: 0.5
  });

  blueprintBaseMaterial = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    wireframe: true,
    transparent: true,
    opacity: 0.82
  });
}

// =============================================================================
// 5. ESCENOGRAFÍA: CICLORAMA STOP-MOTION, PARTÍCULAS Y REJILLAS
// =============================================================================
function setupCycloramaStudio() {
  // Ciclorama curvo continuo (suelo plano que se curva suavemente hacia la pared posterior)
  const width = 34;
  const segmentsX = 1;
  const profilePoints = [];

  // Suelo frontal hacia atrás (z de +12 a -4)
  profilePoints.push(new THREE.Vector2(12, -0.002));
  profilePoints.push(new THREE.Vector2(-3.5, -0.002));

  // Curva de radio R = 5.5 sin esquinas
  const radius = 5.5;
  const arcSteps = 22;
  for (let i = 1; i <= arcSteps; i++) {
    const theta = (i / arcSteps) * (Math.PI / 2);
    const z = -3.5 - Math.sin(theta) * radius;
    const y = -0.002 + radius - Math.cos(theta) * radius;
    profilePoints.push(new THREE.Vector2(z, y));
  }
  // Pared vertical trasera hasta y = 14
  profilePoints.push(new THREE.Vector2(-3.5 - radius, 14));

  const positions = [];
  const uvs = [];
  for (let i = 0; i < profilePoints.length - 1; i++) {
    const p0 = profilePoints[i];
    const p1 = profilePoints[i + 1];
    const v0 = i / (profilePoints.length - 1);
    const v1 = (i + 1) / (profilePoints.length - 1);

    // Dos triángulos por banda
    positions.push(-width / 2, p0.y, p0.x, width / 2, p0.y, p0.x, width / 2, p1.y, p1.x);
    positions.push(-width / 2, p0.y, p0.x, width / 2, p1.y, p1.x, -width / 2, p1.y, p1.x);

    uvs.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1);
  }

  const cycGeo = new THREE.BufferGeometry();
  cycGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  cycGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  cycGeo.computeVertexNormals();

  const cycMat = new THREE.MeshStandardMaterial({
    color: 0x221f1d,
    roughness: 0.94,
    metalness: 0.03,
    side: THREE.DoubleSide
  });

  cycloramaMesh = new THREE.Mesh(cycGeo, cycMat);
  cycloramaMesh.receiveShadow = true;
  scene.add(cycloramaMesh);

  // Disco sutil para reforzar el círculo de luz focal sobre el suelo
  const poolCanvas = document.createElement('canvas');
  poolCanvas.width = 256;
  poolCanvas.height = 256;
  const pCtx = poolCanvas.getContext('2d');
  const grad = pCtx.createRadialGradient(128, 128, 12, 128, 128, 126);
  grad.addColorStop(0, 'rgba(255, 224, 190, 0.20)');
  grad.addColorStop(0.55, 'rgba(255, 210, 170, 0.07)');
  grad.addColorStop(1, 'rgba(255, 210, 170, 0)');
  pCtx.fillStyle = grad;
  pCtx.fillRect(0, 0, 256, 256);

  const poolTex = new THREE.CanvasTexture(poolCanvas);
  const poolGeo = new THREE.CircleGeometry(3.7, 64);
  const poolMat = new THREE.MeshBasicMaterial({
    map: poolTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  floorLightPoolMesh = new THREE.Mesh(poolGeo, poolMat);
  floorLightPoolMesh.rotation.x = -Math.PI / 2;
  floorLightPoolMesh.position.y = 0.001;
  scene.add(floorLightPoolMesh);
}

function setupDustParticles() {
  const count = 140;
  dustPositions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * 2.9;
    dustPositions[i * 3] = Math.cos(angle) * rad;
    dustPositions[i * 3 + 1] = 0.12 + Math.random() * 3.8;
    dustPositions[i * 3 + 2] = Math.sin(angle) * rad;
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));

  const dustMat = new THREE.PointsMaterial({
    color: 0xf6ead7,
    size: 0.026,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);
}

function setupBlueprintAndVacioGrids() {
  // Plano receptor de sombra para presets sin ciclorama
  const shadowGeo = new THREE.PlaneGeometry(30, 30);
  const shadowMat = new THREE.ShadowMaterial({ opacity: 0.34 });
  floorShadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  floorShadowMesh.rotation.x = -Math.PI / 2;
  floorShadowMesh.position.y = -0.001;
  floorShadowMesh.receiveShadow = true;
  scene.add(floorShadowMesh);

  // Rejilla técnica azul para Blueprint
  const bpGrid = new THREE.GridHelper(20, 40, 0x38bdf8, 0x0e3a5c);
  bpGrid.material.transparent = true;
  bpGrid.material.opacity = 0.38;
  blueprintGridGroup.add(bpGrid);

  for (const r of [1.6, 3.2, 4.8]) {
    const ringGeo = new THREE.RingGeometry(r - 0.012, r, 72);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.22
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.001;
    blueprintGridGroup.add(ringMesh);
  }
  scene.add(blueprintGridGroup);

  // Rejilla sutil para Vacío
  const vacGrid = new THREE.GridHelper(18, 36, 0xff7847, 0x1c1e26);
  vacGrid.material.transparent = true;
  vacGrid.material.opacity = 0.2;
  vacioGridGroup.add(vacGrid);
  scene.add(vacioGridGroup);
}

// =============================================================================
// 6. PRESETS DE FONDO CONMUTABLES (ESTUDIO | BLUEPRINT | VACÍO)
// =============================================================================
function applyBackgroundPreset(presetName) {
  const preset = BACKGROUND_PRESETS[presetName] || BACKGROUND_PRESETS.estudio;
  state.backgroundPreset = presetName;
  document.body.setAttribute('data-fondo', presetName);

  // Actualizar botones del selector ?dev=1 si existe
  document.querySelectorAll('[data-fondo-btn]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-fondo-btn') === presetName);
  });

  if (!scene) return;

  scene.background = new THREE.Color(preset.bgHex);
  scene.fog = new THREE.FogExp2(preset.fogHex, preset.fogDensity);

  keyLight.intensity = preset.keyIntensity;
  fillLight.color.setHex(preset.fillColor);
  fillLight.intensity = preset.fillIntensity;
  rimLight.color.setHex(preset.rimColor);
  rimLight.intensity = preset.rimIntensity;

  if (cycloramaMesh) cycloramaMesh.visible = preset.showCyclorama;
  if (floorLightPoolMesh) floorLightPoolMesh.visible = preset.showSpotLight;
  if (studioSpotLight) studioSpotLight.visible = preset.showSpotLight;
  if (dustPoints) dustPoints.visible = preset.showDust;
  if (blueprintGridGroup) blueprintGridGroup.visible = preset.showBlueprintGrid;
  if (vacioGridGroup) vacioGridGroup.visible = preset.showVacioGrid;
  if (floorShadowMesh) floorShadowMesh.visible = !preset.showCyclorama;
}

window.setBackgroundPreset = function(presetName) {
  if (!BACKGROUND_PRESETS[presetName]) return;
  applyBackgroundPreset(presetName);
};

// =============================================================================
// 7. CARGA DE STL: MONTADA (HERO) + DESMONTADA (DIFERIDA & SEPARADA EN PIEZAS)
// =============================================================================
function showModelToast(msg) {
  if (!modelToast || !modelToastText) return;
  modelToastText.textContent = msg;
  modelToast.classList.add('visible');
}

window.hideModelToast = function() {
  if (modelToast) modelToast.classList.remove('visible');
};

function loadMontadaSTL() {
  const loader = new STLLoader();

  loader.load(
    MODEL_URLS.montada,
    (geometry) => {
      // Orientar Z-up -> Y-up
      geometry.rotateX(-Math.PI / 2);
      geometry.computeBoundingBox();

      const rawSize = new THREE.Vector3();
      geometry.boundingBox.getSize(rawSize);
      const rawCenter = new THREE.Vector3();
      geometry.boundingBox.getCenter(rawCenter);

      // Factor de escala maestro compartido para ambos modelos
      state.sharedScale = 3.8 / Math.max(rawSize.x, rawSize.y, rawSize.z);

      // Centrar XZ y apoyar exactamente sobre y = 0
      geometry.translate(-rawCenter.x, -geometry.boundingBox.min.y, -rawCenter.z);
      geometry.scale(state.sharedScale, state.sharedScale, state.sharedScale);
      geometry.computeVertexNormals();

      const mat = getMaterialForRenderMode(state.currentRenderMode).clone();
      montadaMesh = new THREE.Mesh(geometry, mat);
      montadaMesh.castShadow = true;
      montadaMesh.receiveShadow = true;
      montadaGroup.add(montadaMesh);

      state.montadaLoaded = true;

      setTimeout(() => {
        if (preloader) preloader.classList.add('loaded');
      }, 300);

      initHotspotsDOM();

      // Programar carga diferida de AranaDesmontada.stl cuando el navegador esté inactivo
      scheduleDeferredDesmontadaLoad();
    },
    (xhr) => {
      if (xhr.lengthComputable && xhr.total > 0) {
        const percent = Math.round((xhr.loaded / xhr.total) * 100);
        if (progressBar) progressBar.style.width = `${percent}%`;
        if (percentageText) percentageText.textContent = `${percent}%`;
      } else {
        const approxPercent = Math.min(Math.round((xhr.loaded / 1567884) * 100), 99);
        if (progressBar) progressBar.style.width = `${approxPercent}%`;
        if (percentageText) percentageText.textContent = `${approxPercent}%`;
      }
    },
    (error) => {
      console.error('Error al cargar AranaMontada.stl:', error);
      state.montadaFailed = true;
      if (preloader) preloader.classList.add('loaded');
      showModelToast('No se pudo cargar AranaMontada.stl. Intentando mostrar piezas desmontadas.');
      loadDesmontadaSTL(true);
    }
  );
}

function scheduleDeferredDesmontadaLoad() {
  if (state.desmontadaLoaded || state.desmontadaLoading) return;
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(() => loadDesmontadaSTL(false), { timeout: 2200 });
  } else {
    setTimeout(() => loadDesmontadaSTL(false), 1200);
  }
}

function loadDesmontadaSTL(autoActivateOnDone = false) {
  if (state.desmontadaLoaded || state.desmontadaLoading || state.desmontadaFailed) return;
  state.desmontadaLoading = true;

  if (deferredPill && deferredPillText) {
    deferredPillText.textContent = 'Cargando piezas (0%)...';
    deferredPill.classList.add('visible');
  }

  const loader = new STLLoader();
  loader.load(
    MODEL_URLS.desmontada,
    (rawGeometry) => {
      try {
        buildDesmontadaPieces(rawGeometry);
        rawGeometry.dispose();

        state.desmontadaLoaded = true;
        state.desmontadaLoading = false;
        if (deferredPill) deferredPill.classList.remove('visible');

        if (autoActivateOnDone || state.activeAssemblyMode === 'desmontada') {
          startAssemblyTransition('desmontada');
        }
      } catch (e) {
        console.error('Error separando piezas STL:', e);
        state.desmontadaLoading = false;
        state.desmontadaFailed = true;
        if (deferredPill) deferredPill.classList.remove('visible');
        showModelToast('No se pudieron procesar las piezas de AranaDesmontada.stl.');
      }
    },
    (xhr) => {
      if (!deferredPillText) return;
      if (xhr.lengthComputable && xhr.total > 0) {
        const pct = Math.round((xhr.loaded / xhr.total) * 100);
        deferredPillText.textContent = `Cargando piezas (${pct}%)...`;
      } else {
        const pct = Math.min(Math.round((xhr.loaded / 1548884) * 100), 99);
        deferredPillText.textContent = `Cargando piezas (${pct}%)...`;
      }
    },
    (error) => {
      console.error('Error al cargar AranaDesmontada.stl:', error);
      state.desmontadaLoading = false;
      state.desmontadaFailed = true;
      if (deferredPill) deferredPill.classList.remove('visible');

      const btnDesm = document.getElementById('btn-model-desmontada');
      if (btnDesm) btnDesm.disabled = true;

      showModelToast('No se pudo cargar AranaDesmontada.stl; manteniendo vista montada.');
      if (state.activeAssemblyMode === 'desmontada') {
        setAssemblyMode('montada', false);
      }
    }
  );
}

/**
 * Separa un STL en sus piezas independientes usando mergeVertices (solo posición) + Union-Find.
 */
function buildDesmontadaPieces(rawGeometry) {
  // 1. Clonar sin normales para fusionar vértices únicamente por coordenadas
  const posOnly = rawGeometry.clone();
  posOnly.deleteAttribute('normal');
  const indexed = mergeVertices(posOnly, 1e-3);
  posOnly.dispose();

  const indexArr = indexed.getIndex().array;
  const numTris = Math.floor(indexArr.length / 3);
  const numVerts = indexed.getAttribute('position').count;

  // Union-Find sobre índices de vértices fusionados
  const parent = new Int32Array(numVerts);
  for (let i = 0; i < numVerts; i++) parent[i] = i;

  function find(x) {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  }

  function union(a, b) {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  }

  for (let t = 0; t < numTris; t++) {
    const a = indexArr[t * 3];
    const b = indexArr[t * 3 + 1];
    const c = indexArr[t * 3 + 2];
    union(a, b);
    union(b, c);
  }

  const groupsMap = new Map();
  for (let t = 0; t < numTris; t++) {
    const root = find(indexArr[t * 3]);
    let list = groupsMap.get(root);
    if (!list) {
      list = [];
      groupsMap.set(root, list);
    }
    list.push(t);
  }
  indexed.dispose();

  // Ordenar componentes de mayor a menor cantidad de triángulos (Pieza 01 .. 24)
  const components = Array.from(groupsMap.values()).sort((a, b) => b.length - a.length);

  // Calcular centro XZ global de la plancha desmontada (ya rotada Z-up -> Y-up)
  const orientedFull = rawGeometry.clone();
  orientedFull.rotateX(-Math.PI / 2);
  orientedFull.computeBoundingBox();
  const fullBox = orientedFull.boundingBox;
  const fullCenter = new THREE.Vector3();
  const fullSize = new THREE.Vector3();
  fullBox.getCenter(fullCenter);
  fullBox.getSize(fullSize);
  orientedFull.dispose();

  // Usar exactamente la misma escala que la montada (o fallback si montada falló)
  const scale = state.sharedScale || (4.4 / Math.max(fullSize.x, fullSize.y, fullSize.z));
  state.sharedScale = scale;

  const srcPos = rawGeometry.getAttribute('position').array;
  desmontadaMeshes = [];

  components.forEach((triIndices, idx) => {
    const piecePos = new Float32Array(triIndices.length * 9);
    for (let i = 0; i < triIndices.length; i++) {
      const t = triIndices[i];
      for (let v = 0; v < 9; v++) {
        piecePos[i * 9 + v] = srcPos[t * 9 + v];
      }
    }

    const pieceGeo = new THREE.BufferGeometry();
    pieceGeo.setAttribute('position', new THREE.BufferAttribute(piecePos, 3));

    // Orientar Z-up -> Y-up
    pieceGeo.rotateX(-Math.PI / 2);
    pieceGeo.computeBoundingBox();

    const pBox = pieceGeo.boundingBox;
    const pSizeMm = new THREE.Vector3();
    pBox.getSize(pSizeMm);

    // Centrar la plancha en XZ y apoyar cada pieza limpiamente sobre y = 0
    pieceGeo.translate(-fullCenter.x, -pBox.min.y, -fullCenter.z);
    pieceGeo.scale(scale, scale, scale);
    pieceGeo.computeBoundingBox();
    pieceGeo.computeVertexNormals();

    const pieceCenter = new THREE.Vector3();
    pieceGeo.boundingBox.getCenter(pieceCenter);
    const pieceSizeWorld = new THREE.Vector3();
    pieceGeo.boundingBox.getSize(pieceSizeWorld);

    const mat = getMaterialForRenderMode(state.currentRenderMode).clone();
    const mesh = new THREE.Mesh(pieceGeo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const numStr = String(idx + 1).padStart(2, '0');
    mesh.userData = {
      pieceIndex: idx,
      label: `Pieza ${numStr}`,
      totalCount: components.length,
      tris: triIndices.length,
      dimsMm: {
        x: pSizeMm.x.toFixed(1),
        y: pSizeMm.z.toFixed(1),
        z: pSizeMm.y.toFixed(1)
      },
      centerLocal: pieceCenter,
      sizeWorld: pieceSizeWorld
    };

    desmontadaGroup.add(mesh);
    desmontadaMeshes.push(mesh);
  });

  const kbdCounter = document.getElementById('piece-kbd-counter');
  if (kbdCounter) kbdCounter.textContent = `Piezas: ${desmontadaMeshes.length}`;
}

function getMaterialForRenderMode(mode) {
  if (mode === 'wireframe') return wireframeBaseMaterial;
  if (mode === 'blueprint') return blueprintBaseMaterial;
  return solidBaseMaterial;
}

// =============================================================================
// 8. SELECTOR MONTADA / DESMONTADA Y TRANSICIÓN FLUIDA (VERSIÓN IDEAL)
// =============================================================================
window.setAssemblyMode = function(mode, isManual = false) {
  if (isManual) {
    state.manualAssemblyOverride = true;
  }

  if (mode === 'desmontada' && state.desmontadaFailed) {
    showModelToast('La vista desmontada no está disponible porque falló la carga del archivo STL.');
    return;
  }

  state.activeAssemblyMode = mode;
  updateAssemblyButtonsUI(mode);

  // Pausar o limpiar selección de piezas al salir de Desmontada
  if (mode === 'montada') {
    clearPieceSelection();
    clearPieceHover();
    if (pieceKeyboardBar) pieceKeyboardBar.classList.remove('visible');
    if (state.montadaLoaded) {
      startAssemblyTransition('montada');
    }
  } else {
    if (pieceKeyboardBar && state.desmontadaLoaded) {
      pieceKeyboardBar.classList.add('visible');
    }
    if (state.desmontadaLoaded) {
      startAssemblyTransition('desmontada');
    } else {
      loadDesmontadaSTL(true);
    }
  }
};

function updateAssemblyButtonsUI(mode) {
  const btnM = document.getElementById('btn-model-montada');
  const btnD = document.getElementById('btn-model-desmontada');
  if (btnM) {
    btnM.classList.toggle('active', mode === 'montada');
    btnM.setAttribute('aria-pressed', mode === 'montada' ? 'true' : 'false');
  }
  if (btnD) {
    btnD.classList.toggle('active', mode === 'desmontada');
    btnD.setAttribute('aria-pressed', mode === 'desmontada' ? 'true' : 'false');
  }
}

function startAssemblyTransition(targetMode) {
  // Si ya está visible y sin transición, evitar reiniciar
  if (!transition.active) {
    if (targetMode === 'montada' && montadaGroup.visible && !desmontadaGroup.visible) return;
    if (targetMode === 'desmontada' && desmontadaGroup.visible && !montadaGroup.visible) return;
  }

  // Modo accesible: corte instantáneo sin vuelos ni fundido largo
  if (PREFERS_REDUCED_MOTION) {
    transition.active = false;
    montadaGroup.visible = targetMode === 'montada' && state.montadaLoaded;
    desmontadaGroup.visible = targetMode === 'desmontada' && state.desmontadaLoaded;
    if (montadaMesh) {
      montadaMesh.material.opacity = 1;
      montadaMesh.material.transparent = (state.currentRenderMode === 'blueprint');
      montadaMesh.material.depthWrite = true;
    }
    desmontadaMeshes.forEach((m) => {
      m.position.y = 0;
      m.material.opacity = 1;
      m.material.transparent = (state.currentRenderMode === 'blueprint');
      m.material.depthWrite = true;
    });
    if (targetMode === 'desmontada' && pieceKeyboardBar) {
      pieceKeyboardBar.classList.add('visible');
    }
    return;
  }

  transition.active = true;
  transition.from = targetMode === 'desmontada' ? 'montada' : 'desmontada';
  transition.to = targetMode;
  transition.progress = 0;

  if (targetMode === 'desmontada' && pieceKeyboardBar) {
    pieceKeyboardBar.classList.add('visible');
  }

  // Preparar transparencias para el fundido cruzado sin salto
  if (montadaMesh) {
    montadaMesh.material.transparent = true;
    montadaMesh.material.depthWrite = false;
  }
  desmontadaMeshes.forEach((m) => {
    m.material.transparent = true;
    m.material.depthWrite = false;
  });
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function updateAssemblyTransition(delta) {
  if (!transition.active) return;

  transition.progress = Math.min(1, transition.progress + delta / transition.duration);
  const p = transition.progress;
  const totalPieces = Math.max(desmontadaMeshes.length, 1);

  if (transition.to === 'desmontada') {
    // Fase 1 (0.0 -> 0.42): La montada se desvanece primero
    if (montadaMesh) {
      const mOut = 1 - Math.min(1, p / 0.42);
      montadaMesh.material.opacity = mOut;
      montadaGroup.visible = mOut > 0.01;
    }

    // Fase 2 (0.28 -> 1.0): Las 24 piezas aparecen cayendo suavemente con escalonado
    if (p >= 0.28) {
      desmontadaGroup.visible = true;
      desmontadaMeshes.forEach((mesh, idx) => {
        const start = 0.28 + (idx / totalPieces) * 0.28;
        const localP = Math.max(0, Math.min(1, (p - start) / 0.42));
        const eased = easeOutCubic(localP);
        mesh.position.y = (1 - eased) * (0.48 + (idx % 4) * 0.08);
        mesh.material.opacity = eased * (state.currentRenderMode === 'blueprint' ? 0.82 : 1);
      });
    } else {
      desmontadaGroup.visible = false;
    }
  } else {
    // Desmontada -> Montada
    // Fase 1 (0.0 -> 0.45): Las piezas se elevan ligeramente y se desvanecen
    if (p < 0.45) {
      desmontadaGroup.visible = true;
      desmontadaMeshes.forEach((mesh, idx) => {
        const start = (idx / totalPieces) * 0.16;
        const localP = Math.max(0, Math.min(1, (p - start) / 0.29));
        const eased = easeOutCubic(localP);
        mesh.position.y = eased * 0.34;
        mesh.material.opacity = (1 - eased) * (state.currentRenderMode === 'blueprint' ? 0.82 : 1);
      });
    } else {
      desmontadaGroup.visible = false;
      desmontadaMeshes.forEach((m) => { m.position.y = 0; });
    }

    // Fase 2 (0.32 -> 1.0): La montada aparece suavemente
    if (montadaMesh && p >= 0.32) {
      montadaGroup.visible = true;
      const mIn = easeOutCubic(Math.min(1, (p - 0.32) / 0.68));
      montadaMesh.material.opacity = mIn * (state.currentRenderMode === 'blueprint' ? 0.82 : 1);
    } else if (montadaMesh) {
      montadaGroup.visible = false;
    }
  }

  // Finalizar transición restaurando depthWrite para shading sólido nítido
  if (p >= 1) {
    transition.active = false;
    const isBp = state.currentRenderMode === 'blueprint';
    if (montadaMesh) {
      montadaMesh.material.opacity = isBp ? 0.82 : 1;
      montadaMesh.material.transparent = isBp;
      montadaMesh.material.depthWrite = true;
    }
    desmontadaMeshes.forEach((m) => {
      m.position.y = 0;
      m.material.opacity = isBp ? 0.82 : 1;
      m.material.transparent = isBp;
      m.material.depthWrite = true;
    });
  }
}

// =============================================================================
// 9. INTERACCIÓN CON PIEZAS INDIVIDUALES (HOVER, CLIC, TECLADO)
// =============================================================================
function setupPieceInteractions() {
  canvas.addEventListener('pointerdown', (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  });

  canvas.addEventListener('pointermove', (e) => {
    if (state.activeAssemblyMode !== 'desmontada' || !state.desmontadaLoaded) {
      clearPieceHover();
      return;
    }

    const rect = canvas.getBoundingClientRect();
    pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    pointerClientPos = { x: e.clientX, y: e.clientY };

    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(desmontadaMeshes, false);

    if (hits.length > 0) {
      const idx = hits[0].object.userData.pieceIndex;
      setHoveredPiece(idx, pointerClientPos.x, pointerClientPos.y);
      canvas.style.cursor = 'pointer';
    } else {
      clearPieceHover();
      canvas.style.cursor = 'grab';
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    if (state.activeAssemblyMode !== 'desmontada' || !state.desmontadaLoaded) return;

    const dx = e.clientX - pointerDownPos.x;
    const dy = e.clientY - pointerDownPos.y;
    // Ignorar arrastres de OrbitControls
    if (Math.hypot(dx, dy) > 6) return;

    const rect = canvas.getBoundingClientRect();
    pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(desmontadaMeshes, false);
    if (hits.length > 0) {
      selectPiece(hits[0].object.userData.pieceIndex);
    }
  });

  // Navegación por teclado cuando el foco está en el canvas o en Desmontada
  window.addEventListener('keydown', (e) => {
    if (state.activeAssemblyMode !== 'desmontada' || !state.desmontadaLoaded) return;

    // No capturar teclas si el usuario escribe en un input
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.key === 'Escape') {
      if (state.selectedPieceIdx !== -1 || state.focusedPieceIdx !== -1) {
        clearPieceSelection();
        clearPieceHover();
      }
      return;
    }

    if (document.activeElement === canvas) {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        window.stepPieceFocus(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        window.stepPieceFocus(-1);
      } else if (e.key === 'Enter' && state.focusedPieceIdx !== -1) {
        e.preventDefault();
        selectPiece(state.focusedPieceIdx);
      }
    }
  });
}

function applyHighlightToPiece(mesh, active) {
  if (!mesh || !mesh.material) return;
  if ('emissive' in mesh.material) {
    if (active) {
      mesh.material.emissive.setHex(state.backgroundPreset === 'blueprint' ? 0x38bdf8 : 0xff7847);
      mesh.material.emissiveIntensity = 0.45;
    } else {
      mesh.material.emissive.setHex(0x000000);
      mesh.material.emissiveIntensity = 0;
    }
  } else if (state.currentRenderMode === 'blueprint') {
    mesh.material.color.setHex(active ? 0xffb08e : 0x38bdf8);
  }
}

function setHoveredPiece(idx, screenX, screenY) {
  if (state.hoveredPieceIdx !== idx) {
    if (state.hoveredPieceIdx !== -1 && state.hoveredPieceIdx !== state.selectedPieceIdx) {
      applyHighlightToPiece(desmontadaMeshes[state.hoveredPieceIdx], false);
    }
    state.hoveredPieceIdx = idx;
    if (idx !== -1) {
      applyHighlightToPiece(desmontadaMeshes[idx], true);
    }
  }

  if (idx !== -1 && pieceHoverTooltip) {
    const data = desmontadaMeshes[idx].userData;
    pieceHoverTooltip.textContent = `${data.label} · ${data.dimsMm.x} × ${data.dimsMm.y} × ${data.dimsMm.z} mm`;
    pieceHoverTooltip.style.left = `${screenX}px`;
    pieceHoverTooltip.style.top = `${screenY}px`;
    pieceHoverTooltip.classList.add('visible');
  }
}

function clearPieceHover() {
  if (state.hoveredPieceIdx !== -1 && state.hoveredPieceIdx !== state.selectedPieceIdx) {
    applyHighlightToPiece(desmontadaMeshes[state.hoveredPieceIdx], false);
  }
  state.hoveredPieceIdx = -1;
  if (pieceHoverTooltip) pieceHoverTooltip.classList.remove('visible');
}

function selectPiece(idx) {
  if (idx < 0 || idx >= desmontadaMeshes.length) return;

  if (state.selectedPieceIdx !== -1) {
    applyHighlightToPiece(desmontadaMeshes[state.selectedPieceIdx], false);
  }

  state.selectedPieceIdx = idx;
  state.focusedPieceIdx = idx;
  const mesh = desmontadaMeshes[idx];
  applyHighlightToPiece(mesh, true);

  // Calcular posición mundial de la pieza para acercar la cámara suavemente
  desmontadaGroup.updateMatrixWorld(true);
  const centerWorld = mesh.userData.centerLocal.clone().applyMatrix4(desmontadaGroup.matrixWorld);
  const span = Math.max(mesh.userData.sizeWorld.x, mesh.userData.sizeWorld.y, mesh.userData.sizeWorld.z, 0.35);

  pieceCameraFocus.target.copy(centerWorld);
  pieceCameraFocus.pos.set(
    centerWorld.x + span * 0.65,
    centerWorld.y + span * 1.45 + 0.45,
    centerWorld.z + span * 1.35 + 0.35
  );
  pieceCameraFocus.active = true;
  state.isInteracting = false;

  // Mostrar ficha de pieza
  const d = mesh.userData;
  const kicker = document.getElementById('piece-detail-kicker');
  const title = document.getElementById('piece-detail-title');
  const meta = document.getElementById('piece-detail-meta');

  if (kicker) kicker.textContent = `COMPONENTE ${String(idx + 1).padStart(2, '0')} / ${d.totalCount}`;
  if (title) title.textContent = d.label;
  if (meta) {
    meta.innerHTML = `
      <div>Dimensiones: <strong>${d.dimsMm.x} × ${d.dimsMm.y} × ${d.dimsMm.z} mm</strong></div>
      <div>Geometría: <strong>${d.tris.toLocaleString('es-CL')} triángulos</strong></div>
      <div>Función en ensamblaje: <span class="badge-pending">[POR COMPLETAR]</span></div>
    `;
  }
  if (pieceDetailCard) pieceDetailCard.classList.add('visible');
}

window.clearPieceSelection = function() {
  if (state.selectedPieceIdx !== -1 && desmontadaMeshes[state.selectedPieceIdx]) {
    applyHighlightToPiece(desmontadaMeshes[state.selectedPieceIdx], false);
  }
  state.selectedPieceIdx = -1;
  state.focusedPieceIdx = -1;
  pieceCameraFocus.active = false;
  if (pieceDetailCard) pieceDetailCard.classList.remove('visible');
};

window.stepPieceSelection = function(dir) {
  if (desmontadaMeshes.length === 0) return;
  const next = state.selectedPieceIdx === -1
    ? 0
    : (state.selectedPieceIdx + dir + desmontadaMeshes.length) % desmontadaMeshes.length;
  selectPiece(next);
};

window.stepPieceFocus = function(dir) {
  if (desmontadaMeshes.length === 0) return;
  if (state.focusedPieceIdx !== -1 && state.focusedPieceIdx !== state.selectedPieceIdx) {
    applyHighlightToPiece(desmontadaMeshes[state.focusedPieceIdx], false);
  }
  const next = state.focusedPieceIdx === -1
    ? 0
    : (state.focusedPieceIdx + dir + desmontadaMeshes.length) % desmontadaMeshes.length;
  state.focusedPieceIdx = next;

  const mesh = desmontadaMeshes[next];
  applyHighlightToPiece(mesh, true);

  // Proyectar centro de la pieza a pantalla para posicionar el tooltip
  desmontadaGroup.updateMatrixWorld(true);
  const worldPos = mesh.userData.centerLocal.clone().applyMatrix4(desmontadaGroup.matrixWorld);
  const screen = worldPos.project(camera);
  const sx = (screen.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-screen.y * 0.5 + 0.5) * window.innerHeight;
  setHoveredPiece(next, sx, sy);

  const kbdCounter = document.getElementById('piece-kbd-counter');
  if (kbdCounter) kbdCounter.textContent = `${mesh.userData.label} / ${desmontadaMeshes.length}`;
};

window.focusSelectedPieceByKeyboard = function() {
  if (desmontadaMeshes.length === 0) return;
  const idx = state.focusedPieceIdx !== -1 ? state.focusedPieceIdx : 0;
  selectPiece(idx);
};

// =============================================================================
// 10. HOTSPOTS TÉCNICOS (MODELO MONTADO)
// =============================================================================
function initHotspotsDOM() {
  if (hotspotElements.length > 0) return;
  const container = document.body;

  hotspots.forEach((spot) => {
    const el = document.createElement('div');
    el.className = 'hotspot-label';
    el.id = spot.id;
    el.innerHTML = `
      <div class="hotspot-card">
        <div class="hotspot-title">
          <span>${spot.name}</span>
          <span class="badge-pending" title="Ubicación estimada geométricamente">APROX</span>
        </div>
        <div class="hotspot-desc">${spot.desc}</div>
      </div>
      <div class="hotspot-pin"></div>
    `;
    container.appendChild(el);
    hotspotElements.push({ el, spot });
  });
}

function updateHotspots() {
  if (!state.montadaLoaded || hotspotElements.length === 0) return;

  const showInSections = ['how-it-works'];
  const shouldShow = state.activeAssemblyMode === 'montada' && showInSections.includes(state.activeSection);

  hotspotElements.forEach(({ el, spot }) => {
    if (!shouldShow) {
      el.classList.remove('visible');
      return;
    }

    const worldPos = spot.pos.clone().applyMatrix4(montadaGroup.matrixWorld);
    const screenPos = worldPos.clone().project(camera);
    if (screenPos.z > 1) {
      el.classList.remove('visible');
      return;
    }

    const x = (screenPos.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-screenPos.y * 0.5 + 0.5) * window.innerHeight;

    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.classList.add('visible');
  });
}

// =============================================================================
// 11. SCROLLYTELLING Y CÁMARA KNOLLING RESPONSIVA
// =============================================================================
const cameraWaypoints = {
  hero: { pos: new THREE.Vector3(3.4, 2.3, 4.4), target: new THREE.Vector3(0, 0.45, 0) },
  manifesto: { pos: new THREE.Vector3(-2.9, 3.2, 3.8), target: new THREE.Vector3(0, 0.45, 0) },
  'how-it-works': { pos: new THREE.Vector3(4.2, 1.8, 1.3), target: new THREE.Vector3(0, 0.38, 0) },
  hardware: null, // Usa cámara knolling calculada dinámicamente según viewport
  ai: { pos: new THREE.Vector3(0.0, 1.75, 4.1), target: new THREE.Vector3(0, 0.4, 0) },
  bumper: { pos: new THREE.Vector3(0.0, 3.6, 3.2), target: new THREE.Vector3(0, 0.25, 0.35) },
  code: { pos: new THREE.Vector3(-3.4, 2.2, 3.4), target: new THREE.Vector3(0, 0.35, 0) },
  making: { pos: new THREE.Vector3(3.6, 2.6, 2.8), target: new THREE.Vector3(0, 0.35, 0) },
  credits: { pos: new THREE.Vector3(0.0, 4.2, 4.8), target: new THREE.Vector3(0, 0.25, 0) }
};

function getKnollingWaypoint() {
  const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
  // Asegurar que la plancha completa (~4.81 x 4.44 u) encaje tanto en escritorio como en móvil
  const height = aspect < 1.15
    ? Math.min(12.2, 6.2 / Math.max(aspect, 0.48))
    : 6.3;
  return {
    pos: new THREE.Vector3(0, height, 1.25),
    target: new THREE.Vector3(0, 0, 0)
  };
}

let currentCameraPos = cameraWaypoints.hero.pos.clone();
let currentCameraTarget = cameraWaypoints.hero.target.clone();

function updateScrollytelling() {
  const sections = document.querySelectorAll('section[data-section]');
  const vh = window.innerHeight;

  sections.forEach((sec) => {
    const rect = sec.getBoundingClientRect();
    if (rect.top <= vh * 0.45 && rect.bottom >= vh * 0.2) {
      const sectionName = sec.getAttribute('data-section');
      if (state.activeSection !== sectionName) {
        state.activeSection = sectionName;
        state.manualAssemblyOverride = false;
        updateActiveNavLink(sectionName);

        const mappedMode = SECTION_MODEL_MAP[sectionName] || 'montada';
        if (mappedMode !== state.activeAssemblyMode) {
          window.setAssemblyMode(mappedMode, false);
        }
      }
    }
  });

  if (state.isInteracting) return;

  let targetWaypoint;
  if (state.activeAssemblyMode === 'desmontada') {
    targetWaypoint = pieceCameraFocus.active
      ? { pos: pieceCameraFocus.pos, target: pieceCameraFocus.target }
      : getKnollingWaypoint();
  } else {
    targetWaypoint = cameraWaypoints[state.activeSection] || cameraWaypoints.hero;
  }

  const lerpSpeed = PREFERS_REDUCED_MOTION ? 1.0 : 0.055;
  currentCameraPos.lerp(targetWaypoint.pos, lerpSpeed);
  currentCameraTarget.lerp(targetWaypoint.target, lerpSpeed);
  camera.position.copy(currentCameraPos);
  controls.target.copy(currentCameraTarget);
}

function updateActiveNavLink(sectionName) {
  document.querySelectorAll('.nav-link').forEach((link) => {
    link.classList.toggle('active', link.getAttribute('href') === `#${sectionName}`);
  });
}

// =============================================================================
// 12. BUCLE DE RENDERIZADO
// =============================================================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  if (!state.renderVisible) return;

  const delta = Math.min(clock.getDelta(), 0.1);
  const elapsed = clock.getElapsedTime();

  // Actualizar transición Montada <-> Desmontada
  updateAssemblyTransition(delta);

  // Autorrotación lenta solo en vista montada (en knolling desmontada las piezas quedan estables)
  if (
    state.autoRotate &&
    !PREFERS_REDUCED_MOTION &&
    !state.isInteracting &&
    state.activeAssemblyMode === 'montada' &&
    montadaGroup
  ) {
    montadaGroup.rotation.y += delta * 0.18;
  }

  // Deriva sutil de motas de polvo en el haz de luz de estudio
  if (dustPoints && dustPoints.visible && !PREFERS_REDUCED_MOTION && dustPositions) {
    for (let i = 0; i < dustPositions.length; i += 3) {
      dustPositions[i + 1] += delta * 0.035;
      dustPositions[i] += Math.sin(elapsed * 0.4 + i) * delta * 0.012;
      if (dustPositions[i + 1] > 4.0) {
        dustPositions[i + 1] = 0.12;
      }
    }
    dustPoints.geometry.attributes.position.needsUpdate = true;
  }

  updateScrollytelling();
  controls.update();
  updateHotspots();

  renderer.render(scene, camera);
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
}

// =============================================================================
// 13. CONTROLES DEL MODELO (SÓLIDO / WIREFRAME / BLUEPRINT / ROTACIÓN / RESET)
// =============================================================================
window.setRenderMode = function(mode) {
  state.currentRenderMode = mode;
  document.querySelectorAll('.ctrl-btn[data-mode]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-mode') === mode);
  });

  const baseMat = getMaterialForRenderMode(mode);

  if (montadaMesh) {
    montadaMesh.material.dispose();
    montadaMesh.material = baseMat.clone();
  }

  desmontadaMeshes.forEach((mesh) => {
    const isHighlighted = (mesh.userData.pieceIndex === state.selectedPieceIdx || mesh.userData.pieceIndex === state.hoveredPieceIdx);
    mesh.material.dispose();
    mesh.material = baseMat.clone();
    if (isHighlighted) {
      applyHighlightToPiece(mesh, true);
    }
  });
};

window.toggleAutoRotate = function() {
  state.autoRotate = !state.autoRotate;
  const btn = document.getElementById('btn-rotate-toggle');
  if (btn) {
    btn.classList.toggle('active', state.autoRotate);
    btn.innerHTML = state.autoRotate
      ? `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg><span>Pausar</span>`
      : `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg><span>Girar</span>`;
  }
};

window.resetCameraView = function() {
  state.isInteracting = false;
  window.clearPieceSelection();
  const wp = state.activeAssemblyMode === 'desmontada'
    ? getKnollingWaypoint()
    : (cameraWaypoints[state.activeSection] || cameraWaypoints.hero);
  currentCameraPos.copy(wp.pos);
  currentCameraTarget.copy(wp.target);
  camera.position.copy(wp.pos);
  controls.target.copy(wp.target);
  if (montadaGroup) montadaGroup.rotation.y = 0;
};

// =============================================================================
// 14. SIMULADOR INTERACTIVO DE VISIÓN YOLO & OPENCV (INTACTO)
// =============================================================================
function initVisionSimulation() {
  const visionCanvas = document.getElementById('vision-stream-canvas');
  if (!visionCanvas) return;
  const ctx = visionCanvas.getContext('2d');
  const codeBlock = document.getElementById('telemetry-json-code');

  visionCanvas.width = 640;
  visionCanvas.height = 360;

  let frameCount = 0;

  function renderSimFrame() {
    frameCount++;
    ctx.fillStyle = '#0a0a0e';
    ctx.fillRect(0, 0, visionCanvas.width, visionCanvas.height);

    ctx.strokeStyle = 'rgba(244, 241, 234, 0.05)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= visionCanvas.width; i += 40) {
      ctx.beginPath();
      ctx.moveTo(visionCanvas.width / 2, visionCanvas.height * 0.4);
      ctx.lineTo(i, visionCanvas.height);
      ctx.stroke();
    }
    for (let y = visionCanvas.height * 0.45; y <= visionCanvas.height; y += 30) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(visionCanvas.width, y);
      ctx.stroke();
    }

    const zx1 = visionCanvas.width * 0.28;
    const zx2 = visionCanvas.width * 0.72;
    const zy1 = visionCanvas.height * 0.45;
    const zy2 = visionCanvas.height * 0.95;

    ctx.save();
    ctx.strokeStyle = state.obstacleBlocked ? '#ef4444' : '#10b981';
    ctx.fillStyle = state.obstacleBlocked ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.06)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.strokeRect(zx1, zy1, zx2 - zx1, zy2 - zy1);
    ctx.fillRect(zx1, zy1, zx2 - zx1, zy2 - zy1);

    ctx.font = '10px "Space Mono", monospace';
    ctx.fillStyle = state.obstacleBlocked ? '#ef4444' : '#10b981';
    ctx.fillText(state.obstacleBlocked ? 'ZONA CRÍTICA: BLOQUEADA' : 'ZONA CRÍTICA: DESPEJADA', zx1 + 10, zy1 + 20);
    ctx.restore();

    const px = 80 + Math.sin(frameCount * 0.02) * 15;
    const py = 120;
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2;
    ctx.strokeRect(px, py, 75, 140);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(px, py - 18, 90, 18);
    ctx.fillStyle = '#000';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('person 0.88', px + 4, py - 5);

    if (state.obstacleBlocked) {
      const cx = visionCanvas.width * 0.5;
      const cy = visionCanvas.height * 0.68;
      const r = 38 + Math.sin(frameCount * 0.05) * 2;

      ctx.save();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
      ctx.fill();

      ctx.strokeStyle = '#06b6d4';
      ctx.strokeRect(cx - r - 4, cy - r - 4, (r + 4) * 2, (r + 4) * 2);
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(cx - r - 4, cy - r - 22, 130, 18);
      ctx.fillStyle = '#000';
      ctx.fillText('NO_ID: circulo', cx - r, cy - r - 9);
      ctx.restore();
    } else {
      const sx = visionCanvas.width * 0.78;
      const sy = visionCanvas.height * 0.55;
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx, sy, 85, 90);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(sx, sy - 18, 75, 18);
      ctx.fillStyle = '#000';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('chair 0.82', sx + 4, sy - 5);
    }

    if (frameCount % 15 === 0 && codeBlock) {
      const telemetryData = {
        timestamp: (Date.now() / 1000).toFixed(2),
        fps: (24.2 + Math.random() * 0.8).toFixed(1),
        camino_estado: state.obstacleBlocked ? 'BLOQUEADO' : 'LIBRE',
        bloqueo_avance: state.obstacleBlocked,
        distancia_minima_m: state.obstacleBlocked ? 0.32 : 1.85,
        objetos: [
          {
            id: 1,
            tipo: 'identificado',
            clase: 'person',
            confianza: 0.88,
            posicion: 'izquierda_lejana',
            amenaza_colision: false
          },
          ...(state.obstacleBlocked ? [{
            id: 2,
            tipo: 'no_identificado',
            clase: 'desconocido',
            forma_asociada: 'circulo',
            circularidad: 0.84,
            posicion: 'centro_pasillo',
            amenaza_colision: true
          }] : [{
            id: 2,
            tipo: 'identificado',
            clase: 'chair',
            confianza: 0.82,
            posicion: 'derecha_lateral',
            amenaza_colision: false
          }])
        ]
      };
      codeBlock.textContent = JSON.stringify(telemetryData, null, 2);
    }

    requestAnimationFrame(renderSimFrame);
  }

  renderSimFrame();
}

// =============================================================================
// 15. SIMULADOR DEL ÁRBITRO DE SEGURIDAD (VIRTUAL BUMPER OVERRIDE, INTACTO)
// =============================================================================
window.toggleObstacleSimulation = function() {
  state.obstacleBlocked = !state.obstacleBlocked;
  updateBumperUI();
};

function updateBumperUI() {
  const zoneVisual = document.getElementById('critical-zone-box');
  const obstacleElem = document.getElementById('sim-obstacle-el');
  const titleState = document.getElementById('bumper-state-title');
  const logOutput = document.getElementById('bumper-log-msg');

  if (state.obstacleBlocked) {
    if (zoneVisual) zoneVisual.classList.add('blocked');
    if (obstacleElem) {
      obstacleElem.style.top = '50%';
      obstacleElem.style.left = '42%';
      obstacleElem.style.opacity = '1';
    }
    if (titleState) {
      titleState.className = 'bumper-state-title alert';
      titleState.innerHTML = `<span style="color:#f87171;">● BLOQUEADO</span> (Flag: true)`;
    }
    if (logOutput) {
      logOutput.textContent = '[SEGURIDAD IA] Obstáculo detectado en pasillo frontal. Veto de avance ACTIVADO.';
      logOutput.style.color = '#f87171';
    }
  } else {
    if (zoneVisual) zoneVisual.classList.remove('blocked');
    if (obstacleElem) {
      obstacleElem.style.top = '15%';
      obstacleElem.style.left = '10%';
      obstacleElem.style.opacity = '0.5';
    }
    if (titleState) {
      titleState.className = 'bumper-state-title';
      titleState.innerHTML = `<span style="color:#34d399;">● CAMINO DESPEJADO</span> (Flag: false)`;
    }
    if (logOutput) {
      logOutput.textContent = '[SEGURIDAD IA] Pasillo libre. Avance frontal autorizado.';
      logOutput.style.color = '#34d399';
    }
  }
}

window.enviarComandoRobot = function(cmd) {
  const logOutput = document.getElementById('bumper-log-msg');

  if (cmd === 'ADELANTE') {
    if (state.obstacleBlocked) {
      if (logOutput) {
        logOutput.textContent = '⚠️ [VETO ANTICHOQUE] Intento humano "ADELANTE" BLOQUEADO. Colisión física impedida. LED pin 2 encendido.';
        logOutput.style.color = '#f87171';
      }
    } else {
      if (logOutput) {
        logOutput.textContent = '>> [MARCHA] Ejecutando: darPasoAdelante().';
        logOutput.style.color = '#34d399';
      }
    }
  } else if (cmd === 'ATRAS') {
    if (logOutput) {
      logOutput.textContent = '>> [MANIOBRA EVASIVA] Ejecutando: darPasoAtras() (Siempre permitido para escapar).';
      logOutput.style.color = '#38bdf8';
    }
  } else if (cmd === 'GIRAR_IZQ' || cmd === 'GIRAR_DER') {
    if (logOutput) {
      logOutput.textContent = `>> [MANIOBRA EVASIVA] Ejecutando: ${cmd}() para despejar el campo visual.`;
      logOutput.style.color = '#38bdf8';
    }
  } else if (cmd === 'STOP') {
    if (logOutput) {
      logOutput.textContent = '>> [CONTROL] detenerMarcha() -> Postura Neutral.';
      logOutput.style.color = '#cbc5b8';
    }
  }
};

// =============================================================================
// 16. PESTAÑAS DE CÓDIGO Y PROMPTS (INTACTO)
// =============================================================================
const codeSnippets = {
  'control.h': `// control.h - Árbitro de Control y Seguridad Activa Antichoque (ESP32)
#ifndef CONTROL_H
#define CONTROL_H

#include <Arduino.h>
#include "caminar.h"
#include "estabilizador.h"

extern bool bloqueoObstaculoActivo;
extern String ultimoComandoHumano;

inline void actualizarSeguridadIA(bool hayObstaculo) {
    bloqueoObstaculoActivo = hayObstaculo;
    posturaAlertaColision(hayObstaculo); // LED pin 2
    if (bloqueoObstaculoActivo) {
        Serial.println("[SEGURIDAD IA] ALERTA: Obstáculo detectado. Veto ACTIVADO.");
        if (ultimoComandoHumano == "ADELANTE") detenerMarcha();
    }
}

inline String procesarComandoHumano(String comando) {
    comando.toUpperCase();
    if (comando == "ADELANTE") {
        if (bloqueoObstaculoActivo) {
            // INTERCEPCIÓN DE SEGURIDAD (VIRTUAL BUMPER OVERRIDE)
            detenerMarcha();
            posturaAlertaColision(true);
            return "BLOQUEADO_POR_OBSTACULO";
        } else {
            darPasoAdelante();
            return "EJECUTANDO_ADELANTE";
        }
    } else if (comando == "ATRAS") {
        darPasoAtras(); // Siempre habilitado
        return "EJECUTANDO_ATRAS";
    } else if (comando == "GIRAR_IZQ") {
        girarIzquierda(); // Maniobra evasiva
        return "EJECUTANDO_GIRO_IZQ";
    }
    return "COMANDO_INVALIDO";
}
#endif`,

  'CodigoArana.md': `## Regla Inquebrantable de Seguridad (Human-in-the-loop Override)
- **Regla Fundamental:** Aunque el usuario humano mantenga presionado el botón
  o joystick de "AVANZAR" (adelante), el robot bloquea mecánicamente el avance
  para evitar el choque.
- El robot se detiene (\`STOP\`) o emite alerta visual con el LED pin 2.
- El robot **SÍ permite** maniobras de escape solicitadas por el humano:
  \`RETROCEDER\`, \`GIRAR_IZQUIERDA\` o \`GIRAR_DERECHA\`.
- Cuando el giro o retroceso saque el obstáculo de la zona crítica, el bloqueo
  se libera automáticamente (\`bloqueo_avance = false\`).`,

  'vision.py': `# vision_arana_obstaculos.py - Extracción de formas en objetos no reconocidos
def clasificar_forma(contorno):
    perimetro = cv2.arcLength(contorno, True)
    if perimetro == 0: return "indefinido"
    poligono = cv2.approxPolyDP(contorno, 0.04 * perimetro, True)
    vertices = len(poligono)
    area = cv2.contourArea(contorno)
    x, y, w, h = cv2.boundingRect(poligono)
    aspect_ratio = float(w) / max(h, 1)

    if vertices == 3:
        return "triangulo"
    elif vertices == 4:
        return "cuadrado" if 0.88 <= aspect_ratio <= 1.12 else "rectangulo"
    elif vertices > 4:
        circularidad = 4 * np.pi * (area / (perimetro * perimetro))
        return "circulo" if circularidad > 0.72 else f"poligono_{vertices}_lados"
    return "obstaculo_irregular"`,

  'prompts.md': `# Prompts y Directrices de Desarrollo (Historial Real del Repositorio)

[PROMPT MAESTRO - CodigoAraña.md]
"Cada vez que la IA asista al usuario en este repositorio, debe seguir las directrices,
arquitecturas, protocolos de telemetría y reglas de seguridad descritas...
La visión pesada (YOLO, OpenCV) se ejecuta en la máquina anfitriona (PC / servidor).
El ESP32 no tiene suficiente RAM ni potencia para ejecutar YOLO nativo; se encarga
del control cinemático, servos y la seguridad reactiva."

[PROMPT GUÍA RECONOCIMIENTO IMAGEN - Tecnologías Disruptivas]
"Reglas de trabajo:
1. No inventes datos ni resultados. Nunca generes muestras sintéticas.
2. Lo físico lo hace una persona. Si no puedes usar hardware, entrega el script y espera.
3. Informa cada métrica con su forma de medirla."`
};

window.switchCodeTab = function(tabName, btnElem) {
  document.querySelectorAll('.code-tab-btn').forEach((b) => b.classList.remove('active'));
  btnElem.classList.add('active');

  const filenameElem = document.getElementById('terminal-active-filename');
  const codeBodyElem = document.getElementById('terminal-code-content');

  if (filenameElem) filenameElem.textContent = tabName;
  if (codeBodyElem && codeSnippets[tabName]) {
    codeBodyElem.textContent = codeSnippets[tabName];
  }
};

window.copyActiveCode = function() {
  const codeBodyElem = document.getElementById('terminal-code-content');
  const copyBtn = document.getElementById('copy-code-btn');
  if (!codeBodyElem) return;

  navigator.clipboard.writeText(codeBodyElem.textContent).then(() => {
    if (copyBtn) {
      const originalText = copyBtn.textContent;
      copyBtn.textContent = '¡Copiado!';
      setTimeout(() => {
        copyBtn.textContent = originalText;
      }, 2000);
    }
  }).catch((err) => {
    console.error('Error al copiar:', err);
  });
};

// =============================================================================
// 17. INICIALIZACIÓN Y SELECTOR DEV (?dev=1)
// =============================================================================
document.addEventListener('DOMContentLoaded', () => {
  // Mostrar selector de presets de fondo solo si ?dev=1 está en la URL
  const params = new URLSearchParams(window.location.search);
  if (params.get('dev') === '1') {
    const devBar = document.getElementById('dev-fondo-switcher');
    if (devBar) devBar.classList.add('visible');
  }

  initThree();
  initVisionSimulation();
  updateBumperUI();
});

// Limpieza de recursos Three.js al cerrar la página
window.addEventListener('beforeunload', () => {
  if (montadaMesh) {
    montadaMesh.geometry.dispose();
    montadaMesh.material.dispose();
  }
  desmontadaMeshes.forEach((m) => {
    m.geometry.dispose();
    m.material.dispose();
  });
  if (renderer) renderer.dispose();
});

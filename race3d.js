// --- 3D-ДВИЖОК + НОВЕЛЛА (БЫСТРЫЕ СПРАЙТЫ + НОВЫЕ ФОНЫ + БЕЗ game.js) ---
const loader = new THREE.GLTFLoader();
const texLoader = new THREE.TextureLoader();
const ASSET_BASE = '';
const ASSET_CANDIDATES_PREFIX = ['', 'assets/'];

const BG_ASSETS = {
  hospitalRoom: ['Hospital_room_bg.JPEG', 'Hospital_room_bg.jpeg', 'Hospital_room_bg.jpg'],
  hospital: ['Hospital_bg.JPEG', 'Hospital_bg.jpeg', 'Hospital_bg.jpg'],
  garage: ['Garage_bg.JPEG', 'Garage_bg.jpeg', 'Garage_bg.jpg'],
  trackNight: ['Racetrack_night_bg.JPEG', 'Night_racing_bg.JPEG', 'Racetrack_night_bg.jpg'],
  trackDay: ['Racetrack_day_bg.JPEG', 'Racetrack_day_bg.jpeg', 'Racetrack_day_bg.jpg']
};

const BASE_OVERRIDES = {
  camaro: { x: -2, y: -0.5, z: 0, ry: 0, s: 185.799 },
  camera: { x: -0.377, y: 6.2, z: 10, ry: 0, s: 83 },
  garage_pivot: {
    x: -2, y: 0, z: 0, ry: -1.571, s: 1,
    rig: { distance: 6.2, height: 1.8, targetY: -0.2, fov: 78 }
  },
  obstacles_layer: {
    x: 0, y: 0, z: 0, ry: 0, s: 1,
    itemScale: 1.7, itemRotY: 0, itemOffsetY: -0.2, offsetX: 0, spacingZ: 55
  },
  lamps_group: {
    x: 0, y: 0, z: 0, ry: 0, s: 1,
    itemScale: 1.6, itemRotY: 3.12, itemOffsetY: -1.4, offsetX: 7.6, spacingZ: 18
  },
  billboards_group: {
    x: 0, y: -1, z: 80, ry: 0, s: 0.85,
    itemScale: 12, itemRotY: -0.03, itemOffsetY: -1.25, offsetX: 23, spacingZ: 120
  },
  stadium_group: {
    x: 0, y: 0, z: 0, ry: 0, s: 1,
    itemScale: 0.9, itemRotY: 1.57, itemOffsetY: -5.5, offsetX: 28, spacingZ: 180
  },
  trees_group: {
    x: 0, y: 0, z: 0, ry: 0, s: 1,
    itemScale: 2, itemRotY: 0, itemOffsetY: -1.1, offsetX: 10.2, spacingZ: 18
  }
};

function cloneOverrides(src) {
  return JSON.parse(JSON.stringify(src));
}

function loadSavedOverrides() {
  try {
    const raw = localStorage.getItem('racecar_3d_overrides_final');
    const parsed = raw ? JSON.parse(raw) : {};
    return { ...cloneOverrides(BASE_OVERRIDES), ...parsed };
  } catch (_) {
    return cloneOverrides(BASE_OVERRIDES);
  }
}

function assetUrl(name) {
  const clean = String(name).replace(/^\/+/, '');
  return `${ASSET_BASE}${clean}`;
}

function expandAssetCandidates(candidates) {
  const rawList = Array.isArray(candidates) ? candidates : [candidates];
  const list = [];
  rawList.forEach((n) => {
    ASSET_CANDIDATES_PREFIX.forEach((p) => list.push(p + n));
  });
  return list;
}

function loadTextureSmart(candidates, onLoad, onError) {
  const list = expandAssetCandidates(candidates);
  let idx = 0;
  const tryNext = () => {
    if (idx >= list.length) {
      if (onError) onError();
      return;
    }
    texLoader.load(
      assetUrl(list[idx++]),
      (tex) => {
        if (THREE.SRGBColorSpace && 'colorSpace' in tex) {
          tex.colorSpace = THREE.SRGBColorSpace;
        }
        onLoad(tex);
      },
      undefined,
      tryNext
    );
  };
  tryNext();
}

function normalizeModelSize(obj, targetMaxDim) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  box.getSize(size);
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  obj.scale.multiplyScalar(targetMaxDim / maxDim);
  const box2 = new THREE.Box3().setFromObject(obj);
  obj.position.y -= box2.min.y;
}

function keepNativeMaterials(obj, liftDark = false, envIntensity = 1.05) {
  obj.traverse((child) => {
    if (!child.isMesh || !child.material) return;
    child.castShadow = true;
    child.receiveShadow = true;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach((m) => {
      if ('metalness' in m && m.metalness > 0.72) m.metalness = 0.36;
      if ('roughness' in m && m.roughness < 0.22) m.roughness = 0.30;
      if ('envMapIntensity' in m) m.envMapIntensity = envIntensity;
      if (liftDark && m.color && 'emissive' in m) {
        const lum = (m.color.r + m.color.g + m.color.b) / 3;
        if (lum < 0.35) {
          m.emissive.copy(m.color).multiplyScalar(0.55);
          m.emissive.r = Math.max(m.emissive.r, 0.04);
          m.emissive.g = Math.max(m.emissive.g, 0.18);
          m.emissive.b = Math.max(m.emissive.b, 0.10);
          m.emissiveIntensity = 0.7;
        }
      }
      m.needsUpdate = true;
    });
  });
}

function applyStudioEnvMap(scene, renderer, topHex, midHex, botHex, boxColor = 'rgba(255,255,255,0.52)') {
  if (!renderer || typeof THREE.PMREMGenerator !== 'function') return null;
  if (scene._envRT && typeof scene._envRT.dispose === 'function') {
    scene._envRT.dispose();
    scene._envRT = null;
  }

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.52, midHex);
  grad.addColorStop(1, botHex);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 128);

  g.fillStyle = boxColor;
  g.fillRect(24, 18, 62, 16);
  g.fillRect(148, 24, 78, 12);
  g.fillStyle = 'rgba(52,211,153,0.28)';
  g.fillRect(96, 52, 46, 8);

  const eq = new THREE.CanvasTexture(c);
  eq.mapping = THREE.EquirectangularReflectionMapping;
  if (THREE.SRGBColorSpace && 'colorSpace' in eq) eq.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader?.();
  const rt = pmrem.fromEquirectangular(eq);
  scene.environment = rt.texture;
  scene._envRT = rt;
  eq.dispose();
  pmrem.dispose();
  return rt;
}

function makeFogCloudTexture(rgbaCenter = 'rgba(205,220,235,0.65)', rgbaMid = 'rgba(170,190,210,0.26)') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, rgbaCenter);
  grad.addColorStop(0.55, rgbaMid);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

function makeGroundTexture(isForest) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');

  if (isForest) {
    g.fillStyle = '#1d241b';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4200; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = 1 + Math.random() * 4.5;
      const tone = Math.random();
      g.fillStyle = tone < 0.35 ? 'rgba(15, 20, 14, 0.65)' : (tone < 0.78 ? 'rgba(46, 56, 39, 0.52)' : 'rgba(68, 76, 48, 0.36)');
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  } else {
    g.fillStyle = '#111927';
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(71, 85, 105, 0.25)';
    g.lineWidth = 2;
    for (let i = 0; i <= 512; i += 64) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke();
    }
    for (let i = 0; i < 1800; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      g.fillStyle = Math.random() < 0.5 ? 'rgba(15, 23, 42, 0.45)' : 'rgba(51, 65, 85, 0.22)';
      g.fillRect(x, y, 3, 3);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 22);
  return tex;
}

function makeFinishBannerTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  const size = 32;
  for (let y = 0; y < 128; y += size) {
    for (let x = 0; x < 512; x += size) {
      g.fillStyle = ((x / size + y / size) % 2 === 0) ? '#ffffff' : '#0f172a';
      g.fillRect(x, y, size, size);
    }
  }
  g.fillStyle = 'rgba(16,185,129,0.88)';
  g.fillRect(156, 36, 200, 56);
  g.fillStyle = '#ffffff';
  g.font = 'bold 38px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('FINISH', 256, 65);
  return new THREE.CanvasTexture(c);
}

function makeWaterBillboardTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(235,252,255,0.96)');
  grad.addColorStop(0.55, 'rgba(125,211,252,0.56)');
  grad.addColorStop(1, 'rgba(125,211,252,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  if (THREE.SRGBColorSpace && 'colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const Preloader = {
  total: 0, done: 0, timer: null, _finished: false, _onReady: null,
  begin(total, onReady) {
    this.total = Math.max(1, total);
    this.done = 0;
    const ov = document.getElementById('loading-overlay');
    const btn = document.getElementById('btn-force-start');
    if (ov) ov.style.display = 'flex';
    if (btn) btn.style.display = 'none';
    this.updateUI();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { if (btn) btn.style.display = 'inline-block'; }, 5500);
    if (btn) {
      btn.onclick = () => {
        clearTimeout(this.timer);
        if (ov) ov.style.display = 'none';
        onReady();
      };
    }
    this._onReady = onReady;
    this._finished = false;
  },
  step(label) {
    this.done++;
    const status = document.getElementById('loading-status');
    if (label && status) status.textContent = label;
    this.updateUI();
    if (this.done >= this.total) this.finish();
  },
  finish() {
    if (this._finished) return;
    this._finished = true;
    clearTimeout(this.timer);
    const bar = document.getElementById('loading-bar');
    const ov = document.getElementById('loading-overlay');
    if (bar) bar.style.width = '100%';
    setTimeout(() => {
      if (ov) ov.style.display = 'none';
      if (this._onReady) this._onReady();
    }, 180);
  },
  updateUI() {
    const bar = document.getElementById('loading-bar');
    if (bar) bar.style.width = Math.min(98, Math.round((this.done / this.total) * 100)) + '%';
  }
};

const SceneEditor = {
  open: false,
  targets: {},
  layerConfigs: {},
  customOverrides: loadSavedOverrides(),

  setButtonVisible(v) {
    const btn = document.getElementById('btn-toggle-editor');
    const panel = document.getElementById('scene-editor-panel');
    if (btn) btn.style.display = v ? 'block' : 'none';
    if (!v) {
      this.open = false;
      if (panel) panel.style.display = 'none';
    }
  },
  toggle() {
    this.open = !this.open;
    const panel = document.getElementById('scene-editor-panel');
    if (panel) panel.style.display = this.open ? 'block' : 'none';
    if (this.open) {
      if (ThreeEngine.mode === 'race' && Race.playing) Race.togglePause(true);
      this.refreshTargets();
    }
  },
  register(key, obj, layerConfig = null) {
    this.targets[key] = obj;
    if (layerConfig) this.layerConfigs[key] = layerConfig;

    const isGarageCam = key === 'camera' && ThreeEngine.mode === 'garage';
    const ov = this.customOverrides[key];
    if (!isGarageCam && ov && obj) {
      if (obj.position) obj.position.set(ov.x ?? obj.position.x, ov.y ?? obj.position.y, ov.z ?? obj.position.z);
      if (obj.rotation && ov.ry != null) obj.rotation.y = ov.ry;
      if (obj.isCamera && ov.s != null) {
        ThreeEngine.camera.fov = ov.s;
        ThreeEngine.camera.updateProjectionMatrix();
      } else if (obj.scale && ov.s != null) {
        obj.scale.setScalar(ov.s);
      }
      if (layerConfig) {
        layerConfig.itemScale = ov.itemScale ?? layerConfig.itemScale;
        layerConfig.itemRotY = ov.itemRotY ?? layerConfig.itemRotY;
        layerConfig.itemOffsetY = ov.itemOffsetY ?? layerConfig.itemOffsetY;
        layerConfig.offsetX = ov.offsetX ?? layerConfig.offsetX;
        layerConfig.spacingZ = ov.spacingZ ?? layerConfig.spacingZ;
        Race.applyLayerConfig(key);
      }
      if (key === 'garage_pivot' && ThreeEngine.mode === 'garage' && ov.rig) {
        Object.assign(Garage.rig, ov.rig);
        Garage.updateCameraRig(true);
      }
      if (key === 'camaro' && ThreeEngine.mode === 'garage') {
        Garage.syncDirtToCar();
      }
    }
    if (this.open) this.refreshTargets();
  },
  clear() { this.targets = {}; this.layerConfigs = {}; },
  refreshTargets() {
    const sel = document.getElementById('ed-target');
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = '';
    Object.keys(this.targets).forEach(k => {
      const opt = document.createElement('option');
      opt.value = k; opt.textContent = k;
      sel.appendChild(opt);
    });
    if (prev && this.targets[prev]) sel.value = prev;
    this.syncFromTarget();
  },
  current() {
    const sel = document.getElementById('ed-target');
    const k = sel ? sel.value : '';
    return { key: k, obj: this.targets[k], cfg: this.layerConfigs[k] };
  },
  addSliderRow(parent, key, obj, isCam, cfg, d, onChangeExtra = null) {
    const row = document.createElement('div');
    const numInput = document.createElement('input');
    numInput.type = 'number'; numInput.step = d.step; numInput.value = Number(d.get()).toFixed(2);
    numInput.style.cssText = 'width:78px;padding:2px 5px;border-radius:6px;background:#0f172a;color:#fde68a;border:1px solid #334155;font-size:11px;';

    const rangeInput = document.createElement('input');
    rangeInput.type = 'range'; rangeInput.min = d.min; rangeInput.max = d.max; rangeInput.step = d.step;
    rangeInput.value = Math.max(d.min, Math.min(d.max, d.get()));
    rangeInput.style.width = '100%';

    const applyVal = (v) => {
      if (!Number.isFinite(v)) return;
      d.set(v);
      numInput.value = v.toFixed(2);
      rangeInput.value = Math.max(d.min, Math.min(d.max, v));
      if (onChangeExtra) onChangeExtra();
      this.saveOverride(key, obj, isCam, cfg);
    };

    rangeInput.oninput = () => applyVal(parseFloat(rangeInput.value));
    numInput.onchange = () => applyVal(parseFloat(numInput.value));

    const top = document.createElement('div');
    top.style.cssText = 'display:flex;justify-content:space-between;align-items:center;';
    top.innerHTML = `<span>${d.label}</span>`;
    top.appendChild(numInput);
    row.appendChild(top);
    row.appendChild(rangeInput);
    parent.appendChild(row);
  },
  syncFromTarget() {
    const { key, obj, cfg } = this.current();
    const wrap = document.getElementById('ed-sliders');
    const itemWrap = document.getElementById('ed-item-controls');
    const rigWrap = document.getElementById('ed-rig-controls');
    if (!wrap || !itemWrap || !rigWrap) return;
    wrap.innerHTML = '';
    itemWrap.innerHTML = '';
    rigWrap.innerHTML = '';
    if (!obj) return;

    const isCam = obj.isCamera;
    const getScale = () => (isCam ? ThreeEngine.camera.fov : obj.scale.x);
    const setScale = (v) => {
      if (isCam) { ThreeEngine.camera.fov = v; ThreeEngine.camera.updateProjectionMatrix(); }
      else obj.scale.setScalar(v);
    };

    const defs = [
      { label: 'Слой X', min: -120, max: 120, step: 0.5, get: () => obj.position.x, set: v => obj.position.x = v },
      { label: 'Слой Y', min: -60, max: 80, step: 0.5, get: () => obj.position.y, set: v => obj.position.y = v },
      { label: 'Слой Z', min: -140, max: 80, step: 0.5, get: () => obj.position.z, set: v => obj.position.z = v },
      { label: isCam ? 'FOV' : 'Слой Scale', min: isCam ? 25 : 0.05, max: isCam ? 130 : 20, step: isCam ? 1 : 0.1, get: getScale, set: setScale },
      { label: 'Слой Rot Y', min: -6.28, max: 6.28, step: 0.05, get: () => obj.rotation.y, set: v => obj.rotation.y = v }
    ];
    defs.forEach(d => this.addSliderRow(wrap, key, obj, isCam, cfg, d, () => {
      if (key === 'camaro' && ThreeEngine.mode === 'garage') Garage.syncDirtToCar();
    }));

    if (cfg) {
      const title = document.createElement('div');
      title.style.cssText = 'color:#34d399;font-weight:700;';
      title.textContent = 'Настройки КАЖДОГО элемента отдельно:';
      itemWrap.appendChild(title);

      const itemDefs = [
        { label: 'Размер элемента', min: 0.1, max: 12, step: 0.1, get: () => cfg.itemScale, set: v => cfg.itemScale = v },
        { label: 'Поворот элемента Y', min: -6.28, max: 6.28, step: 0.05, get: () => cfg.itemRotY, set: v => cfg.itemRotY = v },
        { label: 'Высота элемента Y', min: -25, max: 25, step: 0.25, get: () => cfg.itemOffsetY, set: v => cfg.itemOffsetY = v },
        { label: 'Отступ от дороги X', min: 0, max: 80, step: 0.5, get: () => cfg.offsetX, set: v => cfg.offsetX = v },
        { label: 'Шаг между ними Z', min: 4, max: 120, step: 1, get: () => cfg.spacingZ, set: v => cfg.spacingZ = v }
      ];
      itemDefs.forEach(d => this.addSliderRow(itemWrap, key, obj, isCam, cfg, d, () => Race.applyLayerConfig(key)));
    }

    if (key === 'garage_pivot' && ThreeEngine.mode === 'garage') {
      const title = document.createElement('div');
      title.style.cssText = 'color:#38bdf8;font-weight:700;';
      title.textContent = 'Общая орбита камеры (все 4 стороны):';
      rigWrap.appendChild(title);

      const rigDefs = [
        { label: 'Дистанция (зум)', min: 2.0, max: 24.0, step: 0.2, get: () => Garage.rig.distance, set: v => Garage.rig.distance = v },
        { label: 'Высота камеры', min: 0.2, max: 10.0, step: 0.1, get: () => Garage.rig.height, set: v => Garage.rig.height = v },
        { label: 'Точка прицела Y', min: -1.0, max: 5.0, step: 0.1, get: () => Garage.rig.targetY, set: v => Garage.rig.targetY = v },
        { label: 'FOV гаража', min: 30, max: 110, step: 1, get: () => Garage.rig.fov, set: v => Garage.rig.fov = v }
      ];
      rigDefs.forEach(d => this.addSliderRow(rigWrap, key, obj, isCam, cfg, d, () => Garage.updateCameraRig(true)));
    }
  },
  saveOverride(key, obj, isCam, cfg = null) {
    const prev = this.customOverrides[key] || {};
    this.customOverrides[key] = {
      ...prev,
      x: +obj.position.x.toFixed(3),
      y: +obj.position.y.toFixed(3),
      z: +obj.position.z.toFixed(3),
      ry: +(obj.rotation.y || 0).toFixed(3),
      s: +(isCam ? ThreeEngine.camera.fov : obj.scale.x).toFixed(3),
      ...(cfg ? {
        itemScale: +cfg.itemScale.toFixed(3),
        itemRotY: +cfg.itemRotY.toFixed(3),
        itemOffsetY: +cfg.itemOffsetY.toFixed(3),
        offsetX: +cfg.offsetX.toFixed(3),
        spacingZ: +cfg.spacingZ.toFixed(3)
      } : {}),
      ...(key === 'garage_pivot' && ThreeEngine.mode === 'garage' ? {
        rig: { ...Garage.rig }
      } : {})
    };
    try {
      localStorage.setItem('racecar_3d_overrides_final', JSON.stringify(this.customOverrides));
    } catch (_) {}
  },
  rotate90() {
    const { key, obj, cfg } = this.current();
    if (!obj || obj.isCamera) return;
    if (cfg) { cfg.itemRotY += Math.PI * 0.5; Race.applyLayerConfig(key); }
    else obj.rotation.y += Math.PI * 0.5;
    if (key === 'camaro' && ThreeEngine.mode === 'garage') Garage.syncDirtToCar();
    this.saveOverride(key, obj, false, cfg);
    this.syncFromTarget();
  },
  scaleItemMul(k) {
    const { key, obj, cfg } = this.current();
    if (!obj || obj.isCamera) return;
    if (cfg) { cfg.itemScale *= k; Race.applyLayerConfig(key); }
    else obj.scale.multiplyScalar(k);
    if (key === 'camaro' && ThreeEngine.mode === 'garage') Garage.syncDirtToCar();
    this.saveOverride(key, obj, false, cfg);
    this.syncFromTarget();
  },
  centerObject() {
    const { key, obj, cfg } = this.current();
    if (!obj || obj.isCamera) return;
    obj.position.set(0, 0, 0);
    if (key === 'camaro' && ThreeEngine.mode === 'garage') Garage.syncDirtToCar();
    this.saveOverride(key, obj, false, cfg);
    this.syncFromTarget();
  },
  resetCurrent() {
    const { key } = this.current();
    if (BASE_OVERRIDES[key]) this.customOverrides[key] = cloneOverrides(BASE_OVERRIDES[key]);
    else delete this.customOverrides[key];
    try { localStorage.setItem('racecar_3d_overrides_final', JSON.stringify(this.customOverrides)); } catch (_) {}
    alert('Возвращено к базе: ' + key + '. Переоткрой сцену.');
  },
  resetAll() {
    this.customOverrides = cloneOverrides(BASE_OVERRIDES);
    try { localStorage.setItem('racecar_3d_overrides_final', JSON.stringify(this.customOverrides)); } catch (_) {}
    alert('Все слои возвращены к базе. Переоткрой сцену.');
  },
  copyJSON() {
    const txt = JSON.stringify(this.customOverrides, null, 2);
    const out = document.getElementById('ed-json-out');
    if (out) { out.style.display = 'block'; out.value = txt; }
    navigator.clipboard?.writeText(txt).catch(() => {});
  }
};

const ThreeEngine = {
  scene: null, camera: null, renderer: null,
  fxCanvas: null, fxCtx: null,
  mode: 'idle', speedLines: [], shake: 0,
  lastFrameTime: performance.now(),

  init() {
    const canvas = document.getElementById('three-canvas');
    if (!canvas) return;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setClearColor(0x0b0f19, 1);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(78, window.innerWidth / window.innerHeight, 0.1, 450);

    this.fxCanvas = document.getElementById('fx-canvas');
    this.fxCtx = this.fxCanvas ? this.fxCanvas.getContext('2d') : null;
    this.resize();
    window.addEventListener('resize', () => this.resize());

    window.addEventListener('keydown', (e) => {
      if (this.mode !== 'race' || !Race.playing || Race.paused) return;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        if (Race.type !== 'chase') return;
        e.preventDefault();
        Race.triggerBoost();
      } else if (e.code === 'Space' && Race.type === 'chase') {
        e.preventDefault();
        Race.krugerStrike();
      }
    });

    canvas.addEventListener('wheel', (e) => {
      if (this.mode !== 'garage') return;
      e.preventDefault();
      Garage.rig.distance = Math.max(2.0, Math.min(24.0, Garage.rig.distance + e.deltaY * 0.005));
      Garage.updateCameraRig(true);
      if (Garage.pivot) SceneEditor.saveOverride('garage_pivot', Garage.pivot, false);
      if (SceneEditor.open && SceneEditor.current().key === 'garage_pivot') SceneEditor.syncFromTarget();
    }, { passive: false });

    for (let i = 0; i < 42; i++) {
      this.speedLines.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        len: 60 + Math.random() * 160,
        spd: 20 + Math.random() * 26,
        side: i % 2 === 0 ? -1 : 1
      });
    }

    const loop = (now) => {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) * 0.001));
      this.lastFrameTime = now;

      if (this.mode === 'race') Race.update();
      else if (this.mode === 'garage') Garage.update(dt, now * 0.001);
      this.drawFX();
      if (this.renderer && this.scene && this.camera) this.renderer.render(this.scene, this.camera);
    };
    requestAnimationFrame(loop);
  },

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    if (this.camera) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
    if (this.renderer) { this.renderer.setSize(w, h); }
    if (this.fxCanvas) { this.fxCanvas.width = w; this.fxCanvas.height = h; }
  },

  clearScene() {
    while (this.scene.children.length > 0) this.scene.remove(this.scene.children[0]);
    SceneEditor.clear();
  },

  drawFX() {
    if (!this.fxCtx || !this.fxCanvas) return;
    const ctx = this.fxCtx, w = this.fxCanvas.width, h = this.fxCanvas.height;
    ctx.clearRect(0, 0, w, h);
    if (this.mode !== 'race' || !Race.playing || Race.paused) return;

    const isBoost = Race.boostActive;
    ctx.strokeStyle = isBoost ? 'rgba(125,211,252,0.58)' : 'rgba(226,252,239,0.34)';
    ctx.lineWidth = isBoost ? 3.2 : 2.2;
    const spdMul = isBoost ? 1.85 : 1.0;

    this.speedLines.forEach(l => {
      const edgeX = l.side < 0 ? (Math.random() * w * 0.2) : (w - Math.random() * w * 0.2);
      ctx.beginPath();
      ctx.moveTo(edgeX, l.y);
      ctx.lineTo(edgeX + l.side * (isBoost ? -26 : -16), l.y + l.len * (isBoost ? 1.35 : 1));
      ctx.stroke();
      l.y += l.spd * spdMul;
      if (l.y > h) l.y = -l.len;
    });
  },

  loadGLB(candidates, fallbackMesh, onLoad, targetSize = null, liftDark = false, envIntensity = 1.05) {
    const list = expandAssetCandidates(candidates);
    let idx = 0;
    const tryNext = () => {
      if (idx >= list.length) {
        const fb = fallbackMesh();
        if (fb && targetSize) normalizeModelSize(fb, targetSize);
        onLoad(fb, false);
        return;
      }
      loader.load(
        assetUrl(list[idx++]),
        (gltf) => {
          const m = gltf.scene;
          keepNativeMaterials(m, liftDark, envIntensity);
          if (targetSize) normalizeModelSize(m, targetSize);
          onLoad(m, true);
        },
        undefined,
        tryNext
      );
    };
    tryNext();
  }
};

// --- ГОНОЧНЫЙ КОНСТРУКТОР ---
const Race = {
  playing: false, paused: false, type: 'puzzles', biome: 'night',
  lanes: [-4.4, 0, 4.4], lane: 1,
  player: null, rival: null, speed: 0.9,
  roadTex: null, layers: {}, fogSprites: [], items: [], obstacleProtos: [],
  puzzles: 0, target: 5, hp: 3, timeLeft: 40, chaseDist: 0,
  spawnTimer: 0, timerInt: null, onEnd: null, puzzleTex: null,

  distance: 0,
  totalDistance: 2400,
  finishLine: null,
  usedKrugerInRace: false,

  boostActive: false,
  boostTimer: 0,
  boostCooldown: 0,
  boostDurationFrames: 150,
  boostCooldownFrames: 95,
  baseFov: 83,
  boostFov: 102,

  rivalLane: 1,
  rivalTargetX: 0,
  rivalSlowTimer: 0,
  rivalBoostTimer: 0,
  rivalBoostCooldown: 0,
  krugerCooldown: 0,
  krugerAnimTimer: 0,
  krugerReady: false,

  togglePause(forceState = null) {
    if (!this.playing) return;
    this.paused = forceState !== null ? forceState : !this.paused;
    const btn = document.getElementById('btn-pause-race');
    if (btn) btn.textContent = this.paused ? '▶ Продолжить' : '⏸ Пауза';
  },

  triggerBoost() {
    if (!this.playing || this.paused || this.type !== 'chase') return;
    if (this.boostActive || this.boostCooldown > 0) return;
    this.boostActive = true;
    this.boostTimer = this.boostDurationFrames;
    this.boostCooldown = this.boostCooldownFrames;
    ThreeEngine.shake = Math.max(ThreeEngine.shake, 0.45);
    this.showRadio('Турбо! Держи траекторию, выходим на корпус!', false);
  },

  canKrugerStrike() {
    if (!this.playing || this.paused || this.type !== 'chase' || !this.rival || !this.player) return false;
    if (this.krugerCooldown > 0) return false;
    const dz = Math.abs(this.rival.position.z - this.player.position.z);
    const dx = Math.abs(this.rival.position.x - this.player.position.x);
    return dz < 13.5 && dx < 6.8;
  },

  updateKrugerHUD() {
    const btn = document.getElementById('btn-kruger-strike');
    if (!btn || this.type !== 'chase') return;
    const ready = this.canKrugerStrike();
    this.krugerReady = ready;
    btn.disabled = !ready;
    btn.classList.toggle('ready', ready);
    if (this.krugerCooldown > 0) {
      btn.textContent = `Удар Крюгера (КД ${(this.krugerCooldown / 60).toFixed(1)}s)`;
    } else {
      btn.textContent = ready ? '💥 Удар Крюгера (ГОТОВ)' : 'Удар Крюгера (сблизься)';
    }
  },

  updateBoostHUD() {
    const el = document.getElementById('boost-status');
    if (!el) return;
    if (this.type !== 'chase') {
      el.style.display = 'none';
      return;
    }
    el.style.display = '';
    if (this.boostActive) {
      el.textContent = `БУСТ ${(this.boostTimer / 60).toFixed(1)}s`;
    } else if (this.boostCooldown > 0) {
      el.textContent = `КД ${(this.boostCooldown / 60).toFixed(1)}s`;
    } else {
      el.textContent = 'БУСТ ГОТОВ [SHIFT]';
    }
  },

  pickSafeRivalLane() {
    const rz = this.rival ? this.rival.position.z : -13.5;
    const scores = this.lanes.map((lx, idx) => {
      let danger = 0;
      for (const it of this.items) {
        if (it.kind !== 'obs') continue;
        const worldX = it.inObsLayer && this.layers.obstacles_layer
          ? it.mesh.position.x + this.layers.obstacles_layer.position.x
          : it.mesh.position.x;
        const dz = rz - it.mesh.position.z;
        if (dz > -4 && dz < 42 && Math.abs(worldX - lx) < 2.6) {
          danger += (46 - dz);
        }
      }
      danger += Math.abs(idx - this.rivalLane) * 6;
      return { idx, danger };
    });

    scores.sort((a, b) => a.danger - b.danger);
    this.rivalLane = scores[0].idx;
    this.rivalTargetX = this.lanes[this.rivalLane];
  },

  buildFinishLine() {
    const grp = new THREE.Group();
    const bannerTex = makeFinishBannerTexture();

    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(16.5, 4.2),
      new THREE.MeshBasicMaterial({ map: bannerTex, side: THREE.DoubleSide })
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.y = 0.08;
    grp.add(strip);

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x10b981, emissiveIntensity: 0.35 });
    const leftP = new THREE.Mesh(new THREE.BoxGeometry(0.9, 10.5, 0.9), pillarMat);
    leftP.position.set(-8.6, 5.25, 0);
    grp.add(leftP);

    const rightP = new THREE.Mesh(new THREE.BoxGeometry(0.9, 10.5, 0.9), pillarMat);
    rightP.position.set(8.6, 5.25, 0);
    grp.add(rightP);

    const topBanner = new THREE.Mesh(
      new THREE.BoxGeometry(18.2, 2.8, 0.6),
      new THREE.MeshBasicMaterial({ map: bannerTex })
    );
    topBanner.position.set(0, 9.8, 0);
    grp.add(topBanner);

    grp.visible = false;
    ThreeEngine.scene.add(grp);
    this.finishLine = grp;
  },

  applyLayerConfig(key) {
    const layer = this.layers[key];
    const cfg = SceneEditor.layerConfigs[key];
    if (!layer || !cfg) return;
    layer.children.forEach((cl, i) => {
      const side = cl.userData.side ?? (i % 2 === 0 ? -1 : 1);
      cl.scale.setScalar(cfg.itemScale);
      cl.position.x = side * cfg.offsetX;
      cl.position.y = cfg.itemOffsetY;
      cl.position.z = -(cl.userData.index ?? i) * cfg.spacingZ + (cl.userData.zBias ?? 0);
      if (key === 'billboards_group') {
        cl.position.z -= 38;
      }
      const baseYaw = cfg.faceRoad ? (side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5) : 0;
      cl.rotation.y = baseYaw + cfg.itemRotY;
    });
  },

  start({ type = 'puzzles', biome = 'night', onEnd = null } = {}) {
    this.playing = false; this.paused = false; clearInterval(this.timerInt);
    this.type = type; this.biome = biome; this.onEnd = onEnd;
    this.puzzles = 0; this.target = type === 'puzzles' ? 5 : 1;
    this.hp = 3;
    this.timeLeft = type === 'chase' ? 80 : 50;
    this.chaseDist = 0;
    this.distance = 0;
    this.totalDistance = type === 'chase' ? 2800 : 1800;
    this.usedKrugerInRace = false;
    this.finishLine = null;
    this.lane = 1; this.items = []; this.layers = {}; this.fogSprites = []; this.obstacleProtos = []; this.spawnTimer = 0;

    this.boostActive = false; this.boostTimer = 0; this.boostCooldown = 0;
    this.rivalLane = 1; this.rivalTargetX = 0; this.rivalSlowTimer = 0;
    this.rivalBoostTimer = 0; this.rivalBoostCooldown = 0; this.krugerCooldown = 0;
    this.krugerAnimTimer = 0; this.krugerReady = false;
    this.speed = type === 'chase' ? 0.96 : 0.9;

    ThreeEngine.clearScene();
    ThreeEngine.mode = 'race';
    ThreeEngine.camera.fov = this.baseFov;
    ThreeEngine.camera.updateProjectionMatrix();
    ThreeEngine.camera.position.set(-0.377, 6.2, 10);
    ThreeEngine.camera.lookAt(0, 1.4, -18);
    SceneEditor.register('camera', ThreeEngine.camera);

    const isForest = biome === 'forest';
    const fogColor = isForest ? 0x9db0a6 : 0x223352;
    ThreeEngine.scene.fog = new THREE.FogExp2(fogColor, isForest ? 0.015 : 0.013);
    ThreeEngine.renderer.toneMappingExposure = isForest ? 1.06 : 1.18;

    applyStudioEnvMap(
      ThreeEngine.scene,
      ThreeEngine.renderer,
      isForest ? '#bbf7d0' : '#60a5fa',
      isForest ? '#2f483b' : '#1e293b',
      isForest ? '#121a14' : '#090d16',
      isForest ? 'rgba(240,253,244,0.35)' : 'rgba(125,211,252,0.48)'
    );

    ThreeEngine.scene.add(new THREE.HemisphereLight(isForest ? 0xf0fdf4 : 0x93c5fd, isForest ? 0x2f483b : 0x0f172a, 1.75));
    const keyLight = new THREE.DirectionalLight(isForest ? 0xfef9c3 : 0xe0f2fe, 2.25);
    keyLight.position.set(14, 24, 14);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    ThreeEngine.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(isForest ? 0x34d399 : 0x38bdf8, 1.05);
    rimLight.position.set(-16, 12, -28);
    ThreeEngine.scene.add(rimLight);

    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#182232'; g.fillRect(0, 0, 512, 512);
    g.fillStyle = isForest ? '#4b6b5a' : '#10b981';
    g.fillRect(6, 0, 10, 512); g.fillRect(496, 0, 10, 512);
    g.fillStyle = '#e2e8f0';
    for (let y = 0; y < 512; y += 128) { g.fillRect(170, y, 8, 64); g.fillRect(334, y, 8, 64); }
    this.roadTex = new THREE.CanvasTexture(c);
    this.roadTex.wrapS = this.roadTex.wrapT = THREE.RepeatWrapping;
    this.roadTex.repeat.set(1, 14);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(16.5, 360), new THREE.MeshStandardMaterial({ map: this.roadTex, roughness: 0.72, metalness: 0.08 }));
    road.rotation.x = -Math.PI / 2; road.position.z = -155;
    road.receiveShadow = true;
    ThreeEngine.scene.add(road);

    const groundTex = makeGroundTexture(isForest);
    const skirt = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 520),
      new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.96, metalness: 0.04 })
    );
    skirt.rotation.x = -Math.PI / 2;
    skirt.position.set(0, -1.35, -195);
    ThreeEngine.scene.add(skirt);

    const roadBase = new THREE.Mesh(
      new THREE.BoxGeometry(17.6, 1.4, 365),
      new THREE.MeshStandardMaterial({ color: isForest ? 0x1b2821 : 0x0d1422, roughness: 0.95 })
    );
    roadBase.position.set(0, -0.78, -155);
    ThreeEngine.scene.add(roadBase);

    const lowFogTex = makeFogCloudTexture(
      isForest ? 'rgba(182, 204, 191, 0.58)' : 'rgba(56, 86, 126, 0.46)',
      isForest ? 'rgba(130, 158, 142, 0.22)' : 'rgba(26, 42, 68, 0.16)'
    );
    for (let i = 0; i < 28; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const band = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: lowFogTex,
          transparent: true,
          opacity: isForest ? 0.52 : 0.42,
          depthWrite: false
        })
      );
      band.position.set(side * (24 + (i % 4) * 16), 0.4 + (i % 2) * 0.8, -i * 14);
      band.scale.set(78, 12, 1);
      ThreeEngine.scene.add(band);
      this.fogSprites.push(band);
    }

    this.buildFogCurtain(isForest);
    this.buildFinishLine();

    const fallbackCar = (color) => {
      const grp = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 5.2), new THREE.MeshStandardMaterial({ color }));
      b.position.y = 0.6; grp.add(b); return grp;
    };
    this.player = fallbackCar(0x10b981);
    ThreeEngine.scene.add(this.player);
    SceneEditor.register('player_aston', this.player);

    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = String(val); };
    setTxt('race-mode-label', type === 'puzzles' ? 'Сбор фрагментов пазла' : 'Погоня: обгони до финиша!');
    setTxt('race-puzzles', '0');
    setTxt('race-target', this.target);
    setTxt('race-hp', '3');
    setTxt('race-time', this.timeLeft);
    const chaseWrap = document.getElementById('chase-bar-wrap');
    if (chaseWrap) chaseWrap.style.display = type === 'chase' ? 'block' : 'none';
    const bar = document.getElementById('chase-progress');
    if (bar) bar.style.width = '0%';
    this.updateBoostHUD();
    this.updateKrugerHUD();

    App?.goTo?.('race-hud');
    SceneEditor.setButtonVisible(true);
    const pauseBtn = document.getElementById('btn-pause-race');
    if (pauseBtn) { pauseBtn.style.display = 'inline-block'; pauseBtn.textContent = '⏸ Пауза'; }

    const obsSize = type === 'chase' ? 2.1 : 3.0;
    const obsFiles = isForest
      ? [{ file: 'concrete_road_barrier.glb', size: obsSize }]
      : [
          { file: 'obstacle_city.glb', size: obsSize },
          { file: 'road_blocker_city.glb', size: obsSize },
          { file: 'concrete_road_barrier.glb', size: obsSize }
        ];

    const totalSteps = 2 + (type === 'chase' ? 1 : 0) + obsFiles.length + 1;
    Preloader.begin(totalSteps, () => {
      this.playing = true;
      this.showRadio(type === 'puzzles' ? 'Собирай пазлы. Трек готов!' : 'Жми SHIFT для буста, обгони его до финиша!', type === 'chase');
      this.timerInt = setInterval(() => {
        if (!this.playing || this.paused) return;
        this.timeLeft--;
        setTxt('race-time', this.timeLeft);
        if (this.timeLeft <= 0) {
          const won = this.type === 'puzzles'
            ? this.puzzles >= this.target
            : (this.rival ? this.rival.position.z > this.player.position.z : false);
          this.finish(won, this.usedKrugerInRace);
        }
      }, 1000);
    });

    loadTextureSmart(
      isForest ? ['Forest_racing_bg.JPEG', ...BG_ASSETS.trackDay] : BG_ASSETS.trackNight,
      (tex) => { ThreeEngine.scene.background = tex; Preloader.step('Фон загружен'); },
      () => { ThreeEngine.scene.background = new THREE.Color(fogColor); Preloader.step('Фон (запасной)'); }
    );

    loadTextureSmart(['Puzzle_asset.PNG', 'Puzzle_asset.png'], (tex) => {
      this.puzzleTex = tex; Preloader.step('Пазл загружен');
    }, () => Preloader.step('Пазл (заглушка)'));

    ThreeEngine.loadGLB(['Aston_martin.glb', 'aston_martin.glb'], () => fallbackCar(0x10b981), (m) => {
      ThreeEngine.scene.remove(this.player);
      m.rotation.y = Math.PI;
      this.player = m;
      ThreeEngine.scene.add(this.player);
      SceneEditor.register('player_aston', this.player);
      Preloader.step('Aston Martin готов');
    }, 7.4, true, 1.25);

    if (type === 'chase') {
      this.rival = fallbackCar(0xe11d48);
      this.rival.position.set(0, 0, -14.5);
      ThreeEngine.scene.add(this.rival);
      ThreeEngine.loadGLB(['Car1.glb', 'car1.glb'], () => fallbackCar(0xe11d48), (m) => {
        ThreeEngine.scene.remove(this.rival);
        m.rotation.y = Math.PI;
        m.position.set(0, 0, -14.5);
        this.rival = m;
        ThreeEngine.scene.add(this.rival);
        SceneEditor.register('rival', this.rival);
        Preloader.step('Соперник готов');
      }, 7.4, true, 1.25);
    }

    const obsGroup = new THREE.Group();
    ThreeEngine.scene.add(obsGroup);
    this.layers.obstacles_layer = obsGroup;
    const obsCfg = { itemScale: type === 'chase' ? 1.35 : 1.7, itemRotY: 0, itemOffsetY: -0.2, offsetX: 0, spacingZ: 55, faceRoad: false };
    SceneEditor.register('obstacles_layer', obsGroup, obsCfg);

    obsFiles.forEach(({ file, size }) => {
      ThreeEngine.loadGLB([file], () => null, (m, ok) => {
        if (ok && m) { normalizeModelSize(m, size); this.obstacleProtos.push(m); }
        Preloader.step('Препятствия готовы');
      }, null, false, 0.9);
    });

    this.buildSeparateLayers(isForest);
  },

  buildFogCurtain(isForest) {
    const tex = makeFogCloudTexture(
      isForest ? 'rgba(218,230,224,0.74)' : 'rgba(130,165,205,0.60)',
      isForest ? 'rgba(165,186,175,0.30)' : 'rgba(65,95,135,0.24)'
    );
    for (let i = 0; i < 12; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.75, depthWrite: false }));
      sp.position.set((i - 5.5) * 18, 6 + (i % 3) * 3, -185 - (i % 2) * 18);
      sp.scale.set(62, 30, 1);
      ThreeEngine.scene.add(sp);
    }
    for (let i = 0; i < 20; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.58, depthWrite: false }));
      sp.position.set(side * (15 + (i % 3) * 11), 1.4 + (i % 2) * 1.4, -i * 16);
      sp.scale.set(36, 13, 1);
      ThreeEngine.scene.add(sp);
      this.fogSprites.push(sp);
    }
  },

  buildSeparateLayers(isForest) {
    const addLayer = (key, files, count, cfg, baseSize) => {
      const g = new THREE.Group();
      ThreeEngine.scene.add(g);
      this.layers[key] = g;
      const layerCfg = { ...cfg };
      SceneEditor.register(key, g, layerCfg);

      ThreeEngine.loadGLB(files, () => null, (m, ok) => {
        if (!ok || !m) return;
        normalizeModelSize(m, baseSize);
        for (let i = 0; i < count; i++) {
          const side = cfg.altSide ? (i % 2 === 0 ? -1 : 1) : (cfg.side || -1);
          const cl = m.clone();
          cl.userData = { index: i, side, zBias: cfg.zBias || 0 };
          g.add(cl);
        }
        this.applyLayerConfig(key);
      }, null, false, 0.85);
    };

    if (isForest) {
      addLayer('trees_group', ['tree1.glb'], 16, { itemScale: 2, itemRotY: 0, itemOffsetY: -1.1, offsetX: 10.2, spacingZ: 18, altSide: true, faceRoad: false }, 13);
      Preloader.step('Лес готов');
      return;
    }

    addLayer('lamps_group', ['streetlight.glb'], 20, { itemScale: 1.6, itemRotY: 3.12, itemOffsetY: -1.4, offsetX: 7.6, spacingZ: 18, altSide: true, faceRoad: true }, 9.5);
    addLayer('stadium_group', ['Stadium_seating.glb'], 2, { itemScale: 0.9, itemRotY: 1.57, itemOffsetY: -5.5, offsetX: 28, spacingZ: 220, altSide: true, zBias: -75, faceRoad: true }, 22);
    addLayer('billboards_group', ['billboard.glb'], 4, { itemScale: 12, itemRotY: -0.03, itemOffsetY: -1.25, offsetX: 25, spacingZ: 220, altSide: true, zBias: -185, faceRoad: true }, 14);
    Preloader.step('Город готов');
  },

  showRadio(text, isGlitch = false) {
    const box = document.getElementById('radio-box');
    const sender = document.getElementById('radio-sender');
    const body = document.getElementById('radio-text');
    if (!box || !sender || !body) return;
    sender.textContent = isGlitch ? 'ПОМЕХА КАНАЛА · ???' : 'РАЦИЯ · ЛИАН';
    body.textContent = text;
    box.classList.toggle('glitch', isGlitch);
    box.style.display = 'block';
    clearTimeout(this._rt);
    this._rt = setTimeout(() => { box.style.display = 'none'; }, 4200);
  },

  krugerStrike() {
    if (this.type !== 'chase') return;
    if (!this.canKrugerStrike()) {
      this.showRadio('Рано! Подтянись ближе и бей!', false);
      return;
    }

    const sideDir = this.rival.position.x >= this.player.position.x ? 1 : -1;
    this.krugerAnimTimer = 18;
    this.rivalSlowTimer = 120;
    this.usedKrugerInRace = true;
    ThreeEngine.shake = 1.25;

    this.rival.position.x += sideDir * 2.4;
    this.rival.position.z = Math.min(18, this.rival.position.z + 8.5);
    this.rival.rotation.z = -sideDir * 0.48;
    this.player.position.x -= sideDir * 0.45;
    this.speed = Math.min(1.95, this.speed + 0.35);
    this.boostActive = true;
    this.boostTimer = Math.max(this.boostTimer, 75);

    this.krugerCooldown = 240;
    this.showRadio('Щёлк… [помеха]: «Красиво! Вперёд, до финиша!»', true);
  },

  spawnItem() {
    const x = this.lanes[Math.floor(Math.random() * 3)];
    const isPuzzle = this.type === 'puzzles' && Math.random() < 0.52;
    let mesh;
    if (isPuzzle) {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 0.3), new THREE.MeshBasicMaterial({ map: this.puzzleTex || null, color: this.puzzleTex ? 0xffffff : 0xfbbf24, transparent: true }));
      mesh.position.set(x, 1.4, -135);
    } else if (this.obstacleProtos.length > 0) {
      const proto = this.obstacleProtos[Math.floor(Math.random() * this.obstacleProtos.length)];
      mesh = proto.clone();
      const obsCfg = SceneEditor.layerConfigs.obstacles_layer;
      if (obsCfg) {
        mesh.scale.multiplyScalar(obsCfg.itemScale);
        mesh.rotation.y += obsCfg.itemRotY;
        mesh.position.set(x + (this.layers.obstacles_layer?.position.x || 0), obsCfg.itemOffsetY, -135);
      } else {
        mesh.position.set(x, -0.2, -135);
      }
      if (this.layers.obstacles_layer) this.layers.obstacles_layer.add(mesh);
      else ThreeEngine.scene.add(mesh);
      this.items.push({ mesh, kind: 'obs', inObsLayer: true });
      return;
    } else {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 1.4), new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x991b1b, emissiveIntensity: 0.4 }));
      mesh.position.set(x, 0.5, -135);
    }
    ThreeEngine.scene.add(mesh);
    this.items.push({ mesh, kind: isPuzzle ? 'puzzle' : 'obs', inObsLayer: false });
  },

  update() {
    if (!this.playing || this.paused) return;

    if (this.boostActive) {
      this.boostTimer--;
      if (this.boostTimer <= 0) this.boostActive = false;
    } else if (this.boostCooldown > 0) {
      this.boostCooldown--;
    }

    const targetSpeed = this.type === 'chase'
      ? (this.boostActive ? 1.68 : 0.96)
      : 0.9;
    this.speed += (targetSpeed - this.speed) * 0.09;

    const targetFov = (this.type === 'chase' && this.boostActive) ? this.boostFov : this.baseFov;
    if (!SceneEditor.open && Math.abs(ThreeEngine.camera.fov - targetFov) > 0.15) {
      ThreeEngine.camera.fov += (targetFov - ThreeEngine.camera.fov) * 0.12;
      ThreeEngine.camera.updateProjectionMatrix();
    }
    this.updateBoostHUD();

    this.distance += this.speed;
    const distRemaining = this.totalDistance - this.distance;

    if (this.finishLine) {
      if (distRemaining < 260) {
        this.finishLine.visible = true;
        this.finishLine.position.z = -distRemaining;
      } else {
        this.finishLine.visible = false;
      }
    }

    if (this.roadTex) this.roadTex.offset.y -= 0.048 * (this.speed / 0.9);

    const tx = this.lanes[this.lane];
    const dx = tx - this.player.position.x;
    this.player.position.x += dx * 0.17;
    if (this.krugerAnimTimer > 0) {
      this.krugerAnimTimer--;
      this.player.rotation.z = (this.rival && this.rival.position.x >= this.player.position.x ? 0.24 : -0.24);
    } else {
      this.player.rotation.z = -dx * 0.07;
    }

    ThreeEngine.shake = Math.max(0.05, ThreeEngine.shake * 0.88);
    if (!SceneEditor.open) {
      ThreeEngine.camera.position.x = -0.377 + (Math.random() - 0.5) * ThreeEngine.shake;
      ThreeEngine.camera.position.y = 6.2 + (Math.random() - 0.5) * ThreeEngine.shake * 0.45;
    }

    const loopSpan = this.biome === 'forest' ? 300 : 360;
    Object.entries(this.layers).forEach(([key, layer]) => {
      if (key === 'obstacles_layer') return;
      layer.children.forEach(p => {
        p.position.z += this.speed;
        if (p.position.z > 24) p.position.z -= loopSpan;
      });
    });

    this.fogSprites.forEach(sp => {
      sp.position.z += this.speed * 0.85;
      if (sp.position.z > 20) sp.position.z -= 320;
    });

    if (this.type === 'chase' && this.rival) {
      if (this.krugerCooldown > 0) this.krugerCooldown--;

      const elapsedRatio = Math.min(1, this.distance / this.totalDistance);
      if (this.rivalBoostTimer > 0) {
        this.rivalBoostTimer--;
      } else if (this.rivalBoostCooldown > 0) {
        this.rivalBoostCooldown--;
      } else if (this.rival.position.z > -16 && Math.random() < (0.008 + elapsedRatio * 0.015)) {
        this.rivalBoostTimer = 95;
        this.rivalBoostCooldown = 260;
        this.showRadio('В зеркалах огонь! Он включил нитро!', false);
      }

      if (this.spawnTimer % 12 === 0) this.pickSafeRivalLane();
      const rdx = this.rivalTargetX - this.rival.position.x;
      this.rival.position.x += rdx * 0.085;

      const rubberBand = elapsedRatio * 0.16;
      const rivalPace = this.rivalSlowTimer > 0
        ? 0.64
        : (this.rivalBoostTimer > 0 ? 1.56 : (1.04 + rubberBand));
      const relZ = (this.speed - rivalPace) * 0.62;
      this.rival.position.z += relZ;
      this.rival.position.z = Math.max(-24, Math.min(15, this.rival.position.z));

      const minGapZ = 6.2;
      const minGapX = 3.1;
      const dz = this.rival.position.z - this.player.position.z;
      const dxR = this.rival.position.x - this.player.position.x;
      if (Math.abs(dz) < minGapZ && Math.abs(dxR) < minGapX) {
        const pushSide = dxR >= 0 ? 1 : -1;
        this.rival.position.x += pushSide * 0.55;
        this.player.position.x -= pushSide * 0.25;
        if (dz >= 0) this.rival.position.z = this.player.position.z + minGapZ;
        else this.rival.position.z = this.player.position.z - minGapZ;
        ThreeEngine.shake = Math.max(ThreeEngine.shake, 0.35);
      }

      if (this.rivalSlowTimer > 0) {
        this.rivalSlowTimer--;
      } else {
        this.rival.rotation.z *= 0.88;
      }

      const overtakePct = Math.max(0, Math.min(100, ((this.rival.position.z + 14.5) / 28) * 100));
      this.chaseDist = overtakePct;
      const bar = document.getElementById('chase-progress');
      if (bar) bar.style.width = overtakePct.toFixed(1) + '%';

      this.updateKrugerHUD();
    }

    if (this.distance >= this.totalDistance) {
      if (this.type === 'chase') {
        const isAhead = this.rival ? (this.rival.position.z > this.player.position.z) : true;
        if (isAhead) this.puzzles = 1;
        this.finish(isAhead, this.usedKrugerInRace);
      } else {
        this.finish(this.puzzles >= this.target, false);
      }
      return;
    }

    const spawnInterval = this.type === 'chase' ? 68 : 26;
    const canSpawn = this.type === 'chase' ? (distRemaining > 180) : true;
    if (canSpawn) {
      this.spawnTimer++;
      if (this.spawnTimer > spawnInterval) { this.spawnItem(); this.spawnTimer = 0; }
    }

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.mesh.position.z += this.speed;
      if (it.kind === 'puzzle') it.mesh.rotation.y += 0.06;
      const worldX = it.inObsLayer && this.layers.obstacles_layer ? it.mesh.position.x + this.layers.obstacles_layer.position.x : it.mesh.position.x;
      if (it.mesh.position.z > -2.4 && it.mesh.position.z < 2.4 && Math.abs(worldX - this.player.position.x) < 1.8) {
        if (it.kind === 'puzzle') {
          this.puzzles++;
          const puz = document.getElementById('race-puzzles');
          if (puz) puz.textContent = String(this.puzzles);
        } else {
          this.hp--;
          ThreeEngine.shake = 0.9;
          const hpEl = document.getElementById('race-hp');
          if (hpEl) hpEl.textContent = String(this.hp);
          if (this.hp <= 0) { this.finish(false); return; }
        }
        if (it.inObsLayer && this.layers.obstacles_layer) this.layers.obstacles_layer.remove(it.mesh);
        else ThreeEngine.scene.remove(it.mesh);
        this.items.splice(i, 1); continue;
      }
      if (it.mesh.position.z > 16) {
        if (it.inObsLayer && this.layers.obstacles_layer) this.layers.obstacles_layer.remove(it.mesh);
        else ThreeEngine.scene.remove(it.mesh);
        this.items.splice(i, 1);
      }
    }
  },

  finish(win, usedKruger = false) {
    this.playing = false; this.paused = false; clearInterval(this.timerInt);
    SceneEditor.setButtonVisible(false);
    const pauseBtn = document.getElementById('btn-pause-race');
    if (pauseBtn) pauseBtn.style.display = 'none';
    if (this.onEnd) this.onEnd({ win, puzzles: this.puzzles, target: this.target, usedKruger, type: this.type });
  }
};

// --- 3D-ГАРАЖ ---
const Garage = {
  views: [
    { name: 'Перед', yaw: 0 },
    { name: 'Право', yaw: -Math.PI / 2 },
    { name: 'Зад',   yaw: Math.PI },
    { name: 'Лево',  yaw: Math.PI / 2 }
  ],
  rig: { distance: 6.2, height: 1.8, targetY: -0.2, fov: 78 },
  pivot: null, dirtGroup: null,
  viewIdx: 0, tool: 'foam', camaro: null, dirtSpots: [],
  sprayParticles: null, sprayActive: false,
  holdTimer: null, holdKey: null, holdPct: 0,

  washTextures: {},
  foamGroup: null,
  foamItems: [],
  foamMaxCount: 280,
  foamMinSpacing: 0.24,
  foamDecayPerSec: 0,
  nozzleSprite: null,
  hoseCylinder: null,
  waterGroup: null,
  waterBillboards: [],
  raycaster: new THREE.Raycaster(),
  pointerNDC: new THREE.Vector2(0.55, -0.55),
  pointerActive: false,
  pointerDown: false,
  lastFoamWorld: new THREE.Vector3(),
  hasLastFoamWorld: false,
  toolCursorEl: null,
  _inputBound: false,

  toolCursorMap: {
    foam: 'sponge',
    sponge: 'sponge',
    rag: 'rag',
    wipe: 'rag'
  },

  normalizeToolName(t) {
    return t === 'wipe' ? 'rag' : t;
  },

  loadWashTextures() {
    const defs = [
      ['foam', ['Foam.PNG', 'foam.png']],
      ['sponge', ['Sponge.PNG', 'sponge.png']],
      ['rag', ['Rag.PNG', 'rag.png']],
      ['hosepipe', ['Hosepipe.PNG', 'hosepipe.png']]
    ];
    defs.forEach(([key, files]) => {
      loadTextureSmart(files, (tex) => {
        this.washTextures[key] = tex;
        if (key === 'hosepipe' && this.nozzleSprite) {
          this.nozzleSprite.material.map = tex;
          this.nozzleSprite.material.color.setHex(0xffffff);
          this.nozzleSprite.material.needsUpdate = true;
        }
        this.updateToolCursor();
      });
    });
  },

  ensureToolCursor() {
    if (this.toolCursorEl) return;
    const el = document.createElement('img');
    el.id = 'garage-tool-cursor';
    el.style.cssText = 'position:fixed;width:78px;height:78px;object-fit:contain;pointer-events:none;z-index:95;display:none;transform:translate(-35%,-35%);filter:drop-shadow(0 6px 12px rgba(0,0,0,0.55));';
    document.body.appendChild(el);
    this.toolCursorEl = el;
  },

  updateToolCursor() {
    if (!this.toolCursorEl) return;
    const activeTool = this.normalizeToolName(this.tool);
    if (ThreeEngine.mode !== 'garage' || !this.pointerActive || activeTool === 'water') {
      this.toolCursorEl.style.display = 'none';
      return;
    }
    const texKey = this.toolCursorMap[activeTool] || activeTool;
    const tex = this.washTextures[texKey];
    const src = tex?.image?.currentSrc || tex?.image?.src;
    if (src) {
      this.toolCursorEl.src = src;
      this.toolCursorEl.style.display = 'block';
    } else {
      this.toolCursorEl.style.display = 'none';
    }
  },

  bindWashPointer() {
    if (this._inputBound) return;
    const dom = ThreeEngine.renderer?.domElement;
    if (!dom) return;
    this._inputBound = true;

    const updateFromEvent = (e) => {
      const rect = dom.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      this.pointerNDC.set(x, y);
      this.pointerActive = true;
      if (this.toolCursorEl) {
        this.toolCursorEl.style.left = `${e.clientX}px`;
        this.toolCursorEl.style.top = `${e.clientY}px`;
      }
      this.updateToolCursor();
    };

    dom.addEventListener('pointermove', (e) => {
      updateFromEvent(e);
      if (this.pointerDown && ThreeEngine.mode === 'garage') {
        this.scrub();
      }
    });

    dom.addEventListener('pointerdown', (e) => {
      updateFromEvent(e);
      this.pointerDown = true;
      this.hasLastFoamWorld = false;
      if (ThreeEngine.mode === 'garage') {
        this.scrub();
      }
    });

    window.addEventListener('pointerup', () => {
      this.pointerDown = false;
      this.hasLastFoamWorld = false;
    });

    dom.addEventListener('pointerleave', () => {
      this.pointerActive = false;
      this.pointerDown = false;
      this.updateToolCursor();
    });
  },

  initWashRig() {
    this.loadWashTextures();
    this.ensureToolCursor();
    this.bindWashPointer();

    this.foamGroup = new THREE.Group();
    ThreeEngine.scene.add(this.foamGroup);
    this.foamItems = [];

    const nozzleMat = new THREE.SpriteMaterial({
      map: this.washTextures.hosepipe || null,
      color: this.washTextures.hosepipe ? 0xffffff : 0x2e7d5b,
      transparent: true,
      depthTest: false,
      depthWrite: false
    });
    this.nozzleSprite = new THREE.Sprite(nozzleMat);
    this.nozzleSprite.scale.set(0.72, 0.72, 1);
    this.nozzleSprite.visible = false;
    ThreeEngine.scene.add(this.nozzleSprite);

    const cylGeo = new THREE.CylinderGeometry(0.032, 0.032, 1, 10, 1, true);
    const cylMat = new THREE.MeshStandardMaterial({
      color: 0x1e4d3b,
      roughness: 0.65,
      metalness: 0.08
    });
    this.hoseCylinder = new THREE.Mesh(cylGeo, cylMat);
    this.hoseCylinder.visible = false;
    ThreeEngine.scene.add(this.hoseCylinder);

    this.waterGroup = new THREE.Group();
    const dropTex = makeWaterBillboardTexture();
    this.waterBillboards = [];
    for (let i = 0; i < 30; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: dropTex,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        })
      );
      sp.visible = false;
      this.waterGroup.add(sp);
      this.waterBillboards.push({
        sprite: sp,
        t: i / 30,
        angle: (Math.random() - 0.5) * Math.PI * 2,
        spreadRatio: Math.random()
      });
    }
    ThreeEngine.scene.add(this.waterGroup);
  },

  getCarHitPoint(fallbackDist = 4.6) {
    this.raycaster.setFromCamera(this.pointerNDC, ThreeEngine.camera);
    if (this.camaro) {
      const hits = this.raycaster.intersectObject(this.camaro, true);
      if (hits.length > 0) {
        const normal = hits[0].face?.normal || new THREE.Vector3(0, 1, 0);
        return hits[0].point.clone().addScaledVector(normal, 0.08);
      }
    }
    const spot = this.dirtSpots[this.viewIdx];
    if (spot) {
      const wp = new THREE.Vector3();
      spot.getWorldPosition(wp);
      return wp;
    }
    const out = new THREE.Vector3();
    this.raycaster.ray.at(fallbackDist, out);
    return out;
  },

  spawnFoamAtWorld(worldPos) {
    if (!this.foamGroup || !this.camaro) return;
    if (this.hasLastFoamWorld && worldPos.distanceTo(this.lastFoamWorld) < this.foamMinSpacing) return;
    this.lastFoamWorld.copy(worldPos);
    this.hasLastFoamWorld = true;

    const relPos = worldPos.clone().sub(this.camaro.position);
    const mat = new THREE.SpriteMaterial({
      map: this.washTextures.foam || null,
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      depthWrite: false
    });
    const sp = new THREE.Sprite(mat);
    sp.position.copy(relPos);

    const baseScale = THREE.MathUtils.clamp(0.22 * (0.8 + Math.random() * 0.4), 0.14, 0.32);
    sp.scale.set(baseScale, baseScale, 1);

    this.foamGroup.add(sp);
    this.foamItems.push({
      sprite: sp,
      basePos: relPos.clone(),
      baseScale,
      phase: Math.random() * Math.PI * 2,
      speed: 3.6 + Math.random() * 3.4,
      life: 1.0
    });

    if (this.foamItems.length > this.foamMaxCount) {
      const oldest = this.foamItems.shift();
      this.foamGroup.remove(oldest.sprite);
      oldest.sprite.material.dispose();
    }
  },

  washFoamNearWorld(worldPos, radius = 1.25, amount = 0.28) {
    if (!this.foamGroup) return;
    const tmp = new THREE.Vector3();
    for (let i = this.foamItems.length - 1; i >= 0; i--) {
      const item = this.foamItems[i];
      item.sprite.getWorldPosition(tmp);
      if (tmp.distanceTo(worldPos) <= radius) {
        item.life -= amount;
        if (item.life <= 0.05) {
          this.foamGroup.remove(item.sprite);
          item.sprite.material.dispose();
          this.foamItems.splice(i, 1);
        }
      }
    }
  },

  open() {
    const pauseBtn = document.getElementById('btn-pause-race');
    if (pauseBtn) pauseBtn.style.display = 'none';

    ThreeEngine.clearScene();
    ThreeEngine.mode = 'garage';
    ThreeEngine.scene.fog = new THREE.FogExp2(0x0b0f19, 0.024);
    ThreeEngine.renderer.toneMappingExposure = 1.18;

    loadTextureSmart(
      BG_ASSETS.garage,
      (tex) => { ThreeEngine.scene.background = tex; },
      () => { ThreeEngine.scene.background = new THREE.Color(0x0b0f19); }
    );

    applyStudioEnvMap(
      ThreeEngine.scene,
      ThreeEngine.renderer,
      '#93c5fd',
      '#1e293b',
      '#090d16',
      'rgba(255,255,255,0.58)'
    );

    ThreeEngine.scene.add(new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 1.35));

    const keyDir = new THREE.DirectionalLight(0xfff7ed, 1.85);
    keyDir.position.set(6, 9, 7);
    keyDir.castShadow = true;
    keyDir.shadow.mapSize.set(1024, 1024);
    ThreeEngine.scene.add(keyDir);

    const rimDir = new THREE.DirectionalLight(0x34d399, 1.25);
    rimDir.position.set(-8, 6, -7);
    ThreeEngine.scene.add(rimDir);

    const spot = new THREE.PointLight(0x7dd3fc, 2.4, 24);
    spot.position.set(0, 5.2, 1.5);
    ThreeEngine.scene.add(spot);

    this.pivot = new THREE.Group();
    this.pivot.position.set(-2, 0, 0);
    ThreeEngine.scene.add(this.pivot);
    SceneEditor.register('garage_pivot', this.pivot);

    const fbCamaro = () => {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 4.8), new THREE.MeshStandardMaterial({ color: 0x111827 }));
      b.position.y = 0.7; g.add(b); return g;
    };
    this.camaro = fbCamaro();
    ThreeEngine.scene.add(this.camaro);
    SceneEditor.register('camaro', this.camaro);
    SceneEditor.register('camera', ThreeEngine.camera);

    const dirtState = App?.state?.dirt || [60, 60, 60, 60];
    this.dirtGroup = new THREE.Group();
    ThreeEngine.scene.add(this.dirtGroup);
    this.dirtSpots = [];
    const dirtPools = [['Dirt1.PNG', 'Dirt1.png'], ['Dirt2.PNG', 'Dirt2.png'], ['Dirt3.PNG', 'Dirt3.png']];
    const coords = [[0, 1.15, 2.85, 0], [1.5, 1.15, 0, Math.PI / 2], [0.4, 1.1, -2.85, Math.PI], [-1.5, 1.15, 0, -Math.PI / 2]];
    coords.forEach(([x, y, z, ry], i) => {
      const mat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: ((dirtState[i] ?? 60) / 100) * 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2
      });
      loadTextureSmart(dirtPools[i % 3], (tex) => { mat.map = tex; mat.needsUpdate = true; });
      const spotMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.05), mat);
      spotMesh.position.set(x, y, z); spotMesh.rotation.y = ry;
      this.dirtGroup.add(spotMesh);
      this.dirtSpots.push(spotMesh);
    });

    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(90 * 3);
    for (let i = 0; i < 90; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 1.8;
      pPos[i * 3 + 1] = 2.4 + Math.random() * 0.6;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 1.8;
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    this.sprayParticles = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0x7dd3fc, size: 0.09, transparent: true, opacity: 0.8 }));
    this.sprayParticles.visible = false;
    ThreeEngine.scene.add(this.sprayParticles);

    this.initWashRig();
    this.updateCameraRig(true);
    this.updateUI();
    App?.goTo?.('garage-hud');
    SceneEditor.setButtonVisible(true);

    Preloader.begin(2, () => this.say('База готова. Переходим к механике игры.'));

    ThreeEngine.loadGLB(['garage.glb', 'Garage.glb'], () => new THREE.Group(), (m) => {
      m.position.set(0, 0.6, 0); m.rotation.y = 0; m.scale.setScalar(1.38);
      ThreeEngine.scene.add(m);
      SceneEditor.register('garage_room', m);
      Preloader.step('Гараж загружен');
    }, null, false, 0.55);

    ThreeEngine.loadGLB(['Camaro.glb', 'camaro.glb'], fbCamaro, (m) => {
      ThreeEngine.scene.remove(this.camaro);
      this.camaro = m;
      ThreeEngine.scene.add(this.camaro);
      SceneEditor.register('camaro', this.camaro);
      this.syncDirtToCar();
      Preloader.step('Камаро загружена');
    }, null, true, 1.35);
  },

  syncDirtToCar() {
    if (!this.dirtGroup || !this.camaro) return;

    this.camaro.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.camaro);
    if (box.isEmpty()) return;

    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    this.dirtGroup.position.copy(center);
    this.dirtGroup.rotation.set(0, this.camaro.rotation.y || 0, 0);

    if (this.foamGroup) {
      this.foamGroup.position.copy(this.camaro.position);
      this.foamGroup.rotation.copy(this.camaro.rotation);
      this.foamGroup.scale.set(1, 1, 1);
    }

    const pad = 0.14;
    const hx = size.x * 0.5 + pad;
    const hz = size.z * 0.5 + pad;
    const planeW = Math.max(1.4, Math.min(size.x, size.z) * 0.72);
    const planeH = Math.max(0.8, size.y * 0.55);

    const sides = [
      { x: 0,   y: 0, z: hz,  ry: 0 },
      { x: hx,  y: 0, z: 0,   ry: Math.PI / 2 },
      { x: 0,   y: 0, z: -hz, ry: Math.PI },
      { x: -hx, y: 0, z: 0,   ry: -Math.PI / 2 }
    ];

    this.dirtSpots.forEach((spot, i) => {
      const s = sides[i];
      if (!s) return;
      spot.position.set(s.x, s.y, s.z);
      spot.rotation.set(0, s.ry, 0);
      spot.scale.set(planeW / 1.7, planeH / 1.05, 1);
    });

    if (this.sprayParticles) {
      const active = sides[this.viewIdx] || sides[0];
      this.sprayParticles.position.set(
        center.x + active.x * 0.65,
        center.y + size.y * 0.55,
        center.z + active.z * 0.65
      );
    }
  },

  updateCameraRig(instant = false) {
    if (!this.pivot) return;
    const targetYaw = this.views[this.viewIdx].yaw;
    if (instant) {
      this.pivot.rotation.y = targetYaw;
    } else {
      let diff = targetYaw - this.pivot.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.pivot.rotation.y += diff * 0.14;
    }

    const desiredPos = new THREE.Vector3(0, this.rig.height, this.rig.distance);
    desiredPos.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.pivot.rotation.y);
    desiredPos.add(this.pivot.position);

    if (ThreeEngine.camera.fov !== this.rig.fov) {
      ThreeEngine.camera.fov = this.rig.fov;
      ThreeEngine.camera.updateProjectionMatrix();
    }

    const k = instant ? 1 : 0.16;
    ThreeEngine.camera.position.lerp(desiredPos, k);
    ThreeEngine.camera.lookAt(
      this.pivot.position.x,
      this.pivot.position.y + this.rig.targetY,
      this.pivot.position.z
    );
  },

  prevView() { this.viewIdx = (this.viewIdx + 3) % 4; this.updateUI(); },
  nextView() { this.viewIdx = (this.viewIdx + 1) % 4; this.updateUI(); },
  setTool(t) {
    const normalized = this.normalizeToolName(t);
    this.tool = normalized;
    document.querySelectorAll('.tool-btn').forEach(b => {
      const btnTool = this.normalizeToolName(b.dataset.tool);
      b.classList.toggle('active', btnTool === normalized);
    });
    this.updateToolCursor();
  },
  scrub() {
    if (ThreeEngine.mode !== 'garage' || !App?.state?.dirt) return;
    const i = this.viewIdx;
    const hitPos = this.getCarHitPoint(4.6);
    const activeTool = this.normalizeToolName(this.tool);

    if (activeTool === 'foam') {
      this.spawnFoamAtWorld(hitPos);
    } else if (activeTool === 'sponge') {
      this.spawnFoamAtWorld(hitPos);
      App.state.dirt[i] = Math.max(0, App.state.dirt[i] - 3);
    } else if (activeTool === 'rag') {
      App.state.dirt[i] = Math.max(0, App.state.dirt[i] - 5);
      this.washFoamNearWorld(hitPos, 1.1, 0.35);
    } else if (activeTool === 'water') {
      App.state.dirt[i] = Math.max(0, App.state.dirt[i] - 6);
      this.washFoamNearWorld(hitPos, 1.35, 0.26);
      this.sprayActive = true;
      clearTimeout(this._sp);
      this._sp = setTimeout(() => { this.sprayActive = false; }, 260);
    }

    if (this.dirtSpots[i]) this.dirtSpots[i].material.opacity = (App.state.dirt[i] / 100) * 0.9;
    App.save?.();
    this.updateUI();
  },
  startHold(key) {
    this.holdKey = key; this.holdPct = 0; clearInterval(this.holdTimer);
    this.holdTimer = setInterval(() => {
      this.holdPct += 5;
      const bar = document.getElementById('hold-progress-bar');
      if (bar) bar.style.width = this.holdPct + '%';
      if (this.holdPct >= 100) {
        this.stopHold();
        if (App?.state?.checks) {
          App.state.checks[key] = Math.min(100, (App.state.checks[key] || 0) + 25);
          App.state.care = Math.min(100, (App.state.care || 0) + 4);
          App.save?.();
        }
        this.say('Подровнял. Хуже точно не будет.');
        this.updateUI();
      }
    }, 60);
  },
  stopHold() {
    clearInterval(this.holdTimer);
    const bar = document.getElementById('hold-progress-bar');
    if (bar) bar.style.width = '0%';
  },
  funAction(kind) {
    if (kind === 'dust') this.say('Пылинка сдута. Всё, официально схожу с ума.');
    else if (kind === 'pet') this.say('Ну-ну, тише. Обещаю больше не царапать на поворотах.');
    else this.say('«Не оторви колёса, Крюгер...» Да помню я, помню.');
  },
  say(text) {
    const el = document.getElementById('garage-quote');
    if (!el) return;
    el.textContent = text; el.style.opacity = '1';
    clearTimeout(this._qt); this._qt = setTimeout(() => { el.style.opacity = '0'; }, 3000);
  },
  updateUI() {
    const st = App?.state || { dirt: [60, 60, 60, 60], care: 50, checks: { oil: 50, brakes: 50, tires: 50 } };
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
    setTxt('garage-side-name', this.views[this.viewIdx].name);
    const avgDirt = st.dirt.reduce((a, b) => a + b, 0) / 4;
    setTxt('garage-clean', Math.round(100 - avgDirt));
    setTxt('garage-care', st.care);
    setTxt('chk-oil', st.checks.oil);
    setTxt('chk-brakes', st.checks.brakes);
    setTxt('chk-tires', st.checks.tires);
  },
  update(dt = 0.016, timeSec = performance.now() * 0.001) {
    if (SceneEditor.open) return;
    this.updateCameraRig(false);
    this.syncDirtToCar();

    for (let i = this.foamItems.length - 1; i >= 0; i--) {
      const it = this.foamItems[i];
      if (this.foamDecayPerSec > 0) {
        it.life -= this.foamDecayPerSec * dt;
      }
      const pulse = 1 + Math.sin(timeSec * it.speed + it.phase) * 0.06;
      const jx = Math.sin(timeSec * 18 + it.phase * 1.7) * 0.012;
      const jy = Math.cos(timeSec * 22 + it.phase * 2.1) * 0.012;
      it.sprite.position.set(it.basePos.x + jx, it.basePos.y + jy, it.basePos.z);
      const s = THREE.MathUtils.clamp(it.baseScale * pulse * Math.max(0.25, it.life), 0.06, 0.38);
      it.sprite.scale.set(s, s, 1);
      it.sprite.material.opacity = Math.min(1, it.life);
    }

    const isWaterTool = this.normalizeToolName(this.tool) === 'water';
    if (this.nozzleSprite) this.nozzleSprite.visible = isWaterTool;
    if (this.hoseCylinder) this.hoseCylinder.visible = isWaterTool;
    this.waterBillboards.forEach((d) => { d.sprite.visible = false; });

    if (isWaterTool && this.nozzleSprite && this.hoseCylinder) {
      const afkCornerPos = new THREE.Vector3(0.76, -0.72, 0.55).unproject(ThreeEngine.camera);
      const edgeWorld = new THREE.Vector3(0.98, -0.98, 0.65).unproject(ThreeEngine.camera);

      let nozzlePos = afkCornerPos;
      let hitPos = null;

      if (this.pointerActive) {
        hitPos = this.getCarHitPoint(4.6);
        const toCam = ThreeEngine.camera.position.clone().sub(hitPos).normalize();
        nozzlePos = hitPos.clone().addScaledVector(toCam, 1.35);
      }

      this.nozzleSprite.position.copy(nozzlePos);
      const hoseDir = nozzlePos.clone().sub(edgeWorld);
      const hoseLen = Math.max(0.01, hoseDir.length());
      this.hoseCylinder.position.copy(edgeWorld).addScaledVector(hoseDir, 0.5);
      this.hoseCylinder.scale.set(1, hoseLen, 1);
      this.hoseCylinder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), hoseDir.clone().normalize());

      if (hitPos && (this.sprayActive || this.pointerDown)) {
        const sprayDir = hitPos.clone().sub(nozzlePos);
        const sprayLen = Math.max(0.2, sprayDir.length());
        const normDir = sprayDir.clone().normalize();
        const upRef = Math.abs(normDir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
        const right = normDir.clone().cross(upRef).normalize();
        const up = right.clone().cross(normDir).normalize();

        for (const d of this.waterBillboards) {
          d.t = (d.t + dt * 2.8) % 1;
          const spread = 0.04 + d.t * 0.45;
          const ang = d.angle + timeSec * 7;
          const rad = d.spreadRatio * spread;
          const pos = nozzlePos
            .clone()
            .addScaledVector(normDir, d.t * sprayLen)
            .addScaledVector(right, Math.cos(ang) * rad)
            .addScaledVector(up, Math.sin(ang) * rad);
          d.sprite.visible = true;
          d.sprite.position.copy(pos);
          const sz = 0.14 + d.t * 0.44;
          d.sprite.scale.set(sz, sz, 1);
          d.sprite.material.opacity = (1 - d.t * 0.65) * 0.84;
        }
        this.washFoamNearWorld(hitPos, 1.3, dt * 1.6);
      }
    }

    if (this.sprayParticles) {
      this.sprayParticles.visible = this.sprayActive;
      if (this.sprayActive) {
        const arr = this.sprayParticles.geometry.attributes.position.array;
        for (let i = 0; i < 90; i++) {
          arr[i * 3 + 1] -= 0.08;
          if (arr[i * 3 + 1] < 0.2) { arr[i * 3] = (Math.random() - 0.5) * 1.8; arr[i * 3 + 1] = 2.6; arr[i * 3 + 2] = (Math.random() - 0.5) * 1.8; }
        }
        this.sprayParticles.geometry.attributes.position.needsUpdate = true;
      }
    }
  }
};

// --- ХЕЛПЕР БЫСТРЫХ СПРАЙТОВ И ФОНОВ НОВЕЛЛЫ ---
const VN = {
  setBackground(keyOrCandidates) {
    const bg = document.getElementById('vn-bg');
    if (!bg) return;
    const candidates = typeof keyOrCandidates === 'string' && BG_ASSETS[keyOrCandidates]
      ? BG_ASSETS[keyOrCandidates]
      : (Array.isArray(keyOrCandidates) ? keyOrCandidates : [keyOrCandidates]);
    const list = expandAssetCandidates(candidates);
    let idx = 0;
    const tryNext = () => {
      if (idx >= list.length) return;
      const url = assetUrl(list[idx++]);
      const probe = new Image();
      probe.onload = () => { bg.style.backgroundImage = `url("${url}")`; };
      probe.onerror = tryNext;
      probe.src = url;
    };
    tryNext();
  },

  setSprite(slotId, candidates) {
    const img = document.getElementById(slotId);
    if (!img) return;
    if (!candidates) {
      img.style.transition = 'none';
      img.classList.remove('visible');
      img.removeAttribute('src');
      return;
    }
    const list = expandAssetCandidates(candidates);
    let idx = 0;
    img.style.transition = 'none';
    img.classList.remove('visible');

    const tryNext = () => {
      if (idx >= list.length) {
        img.removeAttribute('src');
        return;
      }
      const url = assetUrl(list[idx++]);
      img.onerror = tryNext;
      img.onload = () => {
        img.onerror = null;
        void img.offsetWidth;
        img.style.transition = 'opacity 0.12s ease-out, transform 0.14s ease-out';
        img.classList.add('visible');
      };
      img.src = url;
    };
    tryNext();
  },

  showSprites({ left = null, center = null, right = null } = {}) {
    this.setSprite('sprite-left', left);
    this.setSprite('sprite-center', center);
    this.setSprite('sprite-right', right);
  }
};

// --- БЕЗОПАСНЫЙ КАРКАС App (без game.js) ---
if (!window.App) {
  window.App = {
    state: {
      honesty: 50,
      bond: 50,
      care: 50,
      dirt: [60, 60, 60, 60],
      checks: { oil: 80, brakes: 75, tires: 90 }
    },
    goTo(screenName) {
      document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
      const el = document.getElementById(`screen-${screenName}`);
      if (el) el.classList.add('active');
      if (screenName !== 'race-hud' && screenName !== 'garage-hud') {
        SceneEditor.setButtonVisible(false);
        const p = document.getElementById('btn-pause-race');
        if (p) p.style.display = 'none';
      }
    },
    save() {
      try { localStorage.setItem('racecar_app_state', JSON.stringify(this.state)); } catch (_) {}
    },
    sendFeedback() {
      const inp = document.getElementById('feedback-input');
      const st = document.getElementById('feedback-status');
      const text = inp?.value?.trim() || '';
      try {
        const list = JSON.parse(localStorage.getItem('racecar_feedback_local') || '[]');
        list.push({ text, ts: Date.now() });
        localStorage.setItem('racecar_feedback_local', JSON.stringify(list));
      } catch (_) {}
      if (st) st.textContent = 'Сохранено локально (подключи Google Apps Script URL в race3d.js).';
    }
  };
}

window.addEventListener('DOMContentLoaded', () => {
  ThreeEngine.init();

  const byId = (id) => document.getElementById(id);
  byId('btn-open-garage')?.addEventListener('click', () => Garage.open());
  byId('btn-quick-race')?.addEventListener('click', () => Race.start({ type: 'puzzles', biome: 'night' }));
  byId('btn-quick-chase')?.addEventListener('click', () => Race.start({ type: 'chase', biome: 'night' }));
  byId('btn-new-game')?.addEventListener('click', () => {
    VN.setBackground('hospital');
    App.goTo('vn');
  });

  window.addEventListener('keydown', (e) => {
    if (ThreeEngine.mode !== 'race' || !Race.playing || Race.paused) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      Race.lane = Math.max(0, Race.lane - 1);
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      Race.lane = Math.min(2, Race.lane + 1);
    }
  });
});

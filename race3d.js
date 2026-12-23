// --- ОБЩИЙ 3D-ДВИЖОК: ГОНКИ + ГАРАЖ + PRELOADER + РЕДАКТОР + ПАУЗА ---
const loader = new THREE.GLTFLoader();
const texLoader = new THREE.TextureLoader();
const ASSET_BASE = '';

function assetUrl(name) {
  return `${ASSET_BASE}${encodeURIComponent(name)}`;
}

function loadTextureSmart(candidates, onLoad, onError) {
  const list = Array.isArray(candidates) ? candidates : [candidates];
  let idx = 0;
  const tryNext = () => {
    if (idx >= list.length) { if (onError) onError(); return; }
    texLoader.load(assetUrl(list[idx++]), (tex) => onLoad(tex), undefined, tryNext);
  };
  tryNext();
}

function normalizeModelSize(obj, targetMaxDim) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  box.getSize(size);
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const factor = targetMaxDim / maxDim;
  obj.scale.multiplyScalar(factor);

  const box2 = new THREE.Box3().setFromObject(obj);
  obj.position.y -= box2.min.y;
}

function boostModelVisibility(obj, minMetalness = 0.25) {
  obj.traverse((child) => {
    if (!child.isMesh || !child.material) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach((m) => {
      if (m.color && m.color.r < 0.08 && m.color.g < 0.08 && m.color.b < 0.08) {
        m.color.setHex(0x2b3544);
      }
      if ('metalness' in m && m.metalness > 0.75) m.metalness = minMetalness;
      if ('roughness' in m && m.roughness < 0.25) m.roughness = 0.45;
      m.needsUpdate = true;
    });
  });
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

function pickWeighted(pool) {
  const total = pool.reduce((s, item) => s + item.weight, 0);
  let r = Math.random() * total;
  for (const item of pool) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return pool[pool.length - 1];
}

const Preloader = {
  total: 0, done: 0, timer: null,
  begin(total, onReady) {
    this.total = Math.max(1, total);
    this.done = 0;
    const ov = document.getElementById('loading-overlay');
    const btn = document.getElementById('btn-force-start');
    ov.style.display = 'flex';
    btn.style.display = 'none';
    this.updateUI();

    clearTimeout(this.timer);
    this.timer = setTimeout(() => { btn.style.display = 'inline-block'; }, 5500);
    btn.onclick = () => { clearTimeout(this.timer); ov.style.display = 'none'; onReady(); };
    this._onReady = onReady;
    this._finished = false;
  },
  step(label) {
    this.done++;
    if (label) document.getElementById('loading-status').textContent = label;
    this.updateUI();
    if (this.done >= this.total) this.finish();
  },
  finish() {
    if (this._finished) return;
    this._finished = true;
    clearTimeout(this.timer);
    document.getElementById('loading-bar').style.width = '100%';
    setTimeout(() => {
      document.getElementById('loading-overlay').style.display = 'none';
      if (this._onReady) this._onReady();
    }, 180);
  },
  updateUI() {
    const pct = Math.min(98, Math.round((this.done / this.total) * 100));
    document.getElementById('loading-bar').style.width = pct + '%';
  }
};

const SceneEditor = {
  open: false,
  targets: {},
  customOverrides: JSON.parse(localStorage.getItem('racecar_3d_overrides_v1') || '{}'),

  setButtonVisible(v) {
    document.getElementById('btn-toggle-editor').style.display = v ? 'block' : 'none';
    if (!v) {
      this.open = false;
      document.getElementById('scene-editor-panel').style.display = 'none';
    }
  },
  toggle() {
    this.open = !this.open;
    document.getElementById('scene-editor-panel').style.display = this.open ? 'block' : 'none';
    if (this.open) {
      if (ThreeEngine.mode === 'race' && Race.playing) Race.togglePause(true);
      this.refreshTargets();
    }
  },
  register(key, obj) {
    this.targets[key] = obj;
    if (!(key === 'camera' && ThreeEngine.mode === 'garage')) {
      const ov = this.customOverrides[key];
      if (ov && obj && obj.position) {
        obj.position.set(ov.x ?? obj.position.x, ov.y ?? obj.position.y, ov.z ?? obj.position.z);
        if (obj.rotation && ov.ry != null) obj.rotation.y = ov.ry;
        if (obj.scale && ov.s != null) obj.scale.setScalar(ov.s);
      }
    }
    if (this.open) this.refreshTargets();
  },
  clear() { this.targets = {}; },
  refreshTargets() {
    const sel = document.getElementById('ed-target');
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
    const k = document.getElementById('ed-target').value;
    return { key: k, obj: this.targets[k] };
  },
  syncFromTarget() {
    const { key, obj } = this.current();
    const wrap = document.getElementById('ed-sliders');
    wrap.innerHTML = '';
    if (!obj) return;

    const isCam = obj.isCamera;
    const getScale = () => (isCam ? ThreeEngine.camera.fov : obj.scale.x);
    const setScale = (v) => {
      if (isCam) { ThreeEngine.camera.fov = v; ThreeEngine.camera.updateProjectionMatrix(); }
      else obj.scale.setScalar(v);
    };

    const defs = [
      { label: 'X', min: -30, max: 30, step: 0.2, get: () => obj.position.x, set: v => obj.position.x = v },
      { label: 'Y', min: -15, max: 30, step: 0.2, get: () => obj.position.y, set: v => obj.position.y = v },
      { label: 'Z', min: -40, max: 30, step: 0.2, get: () => obj.position.z, set: v => obj.position.z = v },
      { label: isCam ? 'FOV' : 'Scale', min: isCam ? 35 : 0.02, max: isCam ? 110 : 12, step: isCam ? 1 : 0.05, get: getScale, set: setScale },
      { label: 'Rot Y', min: -3.14, max: 3.14, step: 0.05, get: () => obj.rotation.y, set: v => obj.rotation.y = v }
    ];

    defs.forEach(d => {
      const row = document.createElement('div');
      const valSpan = document.createElement('b');
      valSpan.textContent = d.get().toFixed(2);
      const input = document.createElement('input');
      input.type = 'range'; input.min = d.min; input.max = d.max; input.step = d.step; input.value = d.get();
      input.style.width = '100%';
      input.oninput = () => {
        const num = parseFloat(input.value);
        d.set(num);
        valSpan.textContent = num.toFixed(2);
        this.saveOverride(key, obj, isCam);
      };
      row.innerHTML = `<div style="display:flex;justify-content:space-between;"><span>${d.label}</span></div>`;
      row.firstChild.appendChild(valSpan);
      row.appendChild(input);
      wrap.appendChild(row);
    });
  },
  saveOverride(key, obj, isCam) {
    this.customOverrides[key] = {
      x: +obj.position.x.toFixed(3),
      y: +obj.position.y.toFixed(3),
      z: +obj.position.z.toFixed(3),
      ry: +(obj.rotation.y || 0).toFixed(3),
      s: +(isCam ? ThreeEngine.camera.fov : obj.scale.x).toFixed(3)
    };
    localStorage.setItem('racecar_3d_overrides_v1', JSON.stringify(this.customOverrides));
  },
  autoFitCar() {
    const { key, obj } = this.current();
    if (!obj || obj.isCamera) return;
    normalizeModelSize(obj, 7.2);
    this.saveOverride(key, obj, false);
    this.syncFromTarget();
  },
  centerObject() {
    const { key, obj } = this.current();
    if (!obj || obj.isCamera) return;
    obj.position.set(0, 0, 0);
    this.saveOverride(key, obj, false);
    this.syncFromTarget();
  },
  resetCurrent() {
    const { key } = this.current();
    delete this.customOverrides[key];
    localStorage.setItem('racecar_3d_overrides_v1', JSON.stringify(this.customOverrides));
    alert('Сброшено для ' + key + '. Переоткрой сцену, чтобы применить.');
  },
  copyJSON() {
    const txt = JSON.stringify(this.customOverrides, null, 2);
    const out = document.getElementById('ed-json-out');
    out.style.display = 'block';
    out.value = txt;
    navigator.clipboard?.writeText(txt).catch(() => {});
  }
};

const ThreeEngine = {
  scene: null, camera: null, renderer: null,
  fxCanvas: null, fxCtx: null,
  mode: 'idle',
  speedLines: [], shake: 0,

  init() {
    const canvas = document.getElementById('three-canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(78, window.innerWidth / window.innerHeight, 0.1, 340);

    this.fxCanvas = document.getElementById('fx-canvas');
    this.fxCtx = this.fxCanvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());

    for (let i = 0; i < 28; i++) {
      this.speedLines.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        len: 50 + Math.random() * 140,
        spd: 18 + Math.random() * 24,
        side: i % 2 === 0 ? -1 : 1
      });
    }

    const loop = () => {
      requestAnimationFrame(loop);
      if (this.mode === 'race') Race.update();
      else if (this.mode === 'garage') Garage.update();
      this.drawFX();
      if (this.renderer && this.scene && this.camera) this.renderer.render(this.scene, this.camera);
    };
    loop();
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
    const ctx = this.fxCtx, w = this.fxCanvas.width, h = this.fxCanvas.height;
    ctx.clearRect(0, 0, w, h);
    if (this.mode !== 'race' || !Race.playing || Race.paused) return;
    ctx.strokeStyle = 'rgba(255,255,255,0.24)';
    ctx.lineWidth = 2;
    this.speedLines.forEach(l => {
      const edgeX = l.side < 0 ? (Math.random() * w * 0.14) : (w - Math.random() * w * 0.14);
      ctx.beginPath(); ctx.moveTo(edgeX, l.y); ctx.lineTo(edgeX + l.side * -14, l.y + l.len); ctx.stroke();
      l.y += l.spd;
      if (l.y > h) l.y = -l.len;
    });
  },

  loadGLB(candidates, fallbackMesh, onLoad, targetSize = null, boostLight = true) {
    const list = Array.isArray(candidates) ? candidates : [candidates];
    let idx = 0;
    const tryNext = () => {
      if (idx >= list.length) { onLoad(fallbackMesh(), false); return; }
      loader.load(assetUrl(list[idx++]), (gltf) => {
        const m = gltf.scene;
        if (boostLight) boostModelVisibility(m);
        if (targetSize) normalizeModelSize(m, targetSize);
        onLoad(m, true);
      }, undefined, tryNext);
    };
    tryNext();
  }
};

// --- РЕЖИМ ГОНОК ---
const Race = {
  playing: false, paused: false, type: 'puzzles', biome: 'night',
  lanes: [-4.4, 0, 4.4], lane: 1,
  player: null, rival: null, speed: 0.9,
  roadTex: null, props: [], fogSprites: [], items: [], obstacleProtos: [],
  puzzles: 0, target: 5, hp: 3, timeLeft: 40, chaseDist: 35,
  spawnTimer: 0, timerInt: null, onEnd: null, puzzleTex: null,

  togglePause(forceState = null) {
    if (!this.playing) return;
    this.paused = forceState !== null ? forceState : !this.paused;
    const btn = document.getElementById('btn-pause-race');
    if (btn) btn.textContent = this.paused ? '▶ Продолжить' : '⏸ Пауза';
  },

  start({ type = 'puzzles', biome = 'night', onEnd = null } = {}) {
    this.playing = false;
    this.paused = false;
    clearInterval(this.timerInt);
    this.type = type; this.biome = biome; this.onEnd = onEnd;
    this.puzzles = 0; this.target = type === 'puzzles' ? 5 : 1;
    this.hp = 3; this.timeLeft = 40; this.chaseDist = 35;
    this.lane = 1; this.items = []; this.props = []; this.fogSprites = []; this.obstacleProtos = []; this.spawnTimer = 0;

    ThreeEngine.clearScene();
    ThreeEngine.mode = 'race';
    ThreeEngine.camera.fov = 80;
    ThreeEngine.camera.updateProjectionMatrix();
    ThreeEngine.camera.position.set(-0.4, 6.2, 10.6);
    ThreeEngine.camera.lookAt(0, 1.4, -18);
    SceneEditor.register('camera', ThreeEngine.camera);

    const isForest = biome === 'forest';
    const fogColor = isForest ? 0x9db0a6 : 0x223352;
    ThreeEngine.scene.fog = new THREE.FogExp2(fogColor, isForest ? 0.014 : 0.012);

    const hemi = new THREE.HemisphereLight(isForest ? 0xeef5f0 : 0x93c5fd, isForest ? 0x2f483b : 0x1e293b, 1.75);
    ThreeEngine.scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    keyLight.position.set(10, 22, 14);
    ThreeEngine.scene.add(keyLight);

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
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(16.5, 360),
      new THREE.MeshStandardMaterial({ map: this.roadTex, roughness: 0.82, metalness: 0.08 })
    );
    road.rotation.x = -Math.PI / 2; road.position.z = -155;
    ThreeEngine.scene.add(road);

    const skirt = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 420),
      new THREE.MeshBasicMaterial({ color: fogColor })
    );
    skirt.rotation.x = -Math.PI / 2;
    skirt.position.set(0, -1.6, -165);
    ThreeEngine.scene.add(skirt);

    this.buildFogCurtain(isForest);

    const fallbackCar = (color) => {
      const grp = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 5.2), new THREE.MeshStandardMaterial({ color, metalness: 0.4, roughness: 0.4 }));
      b.position.y = 0.6; grp.add(b); return grp;
    };
    this.player = fallbackCar(0x10b981);
    ThreeEngine.scene.add(this.player);
    SceneEditor.register('player_aston', this.player);

    document.getElementById('race-mode-label').textContent = type === 'puzzles' ? 'Сбор фрагментов пазла' : 'Погоня: забери фрагмент';
    document.getElementById('race-puzzles').textContent = '0';
    document.getElementById('race-target').textContent = String(this.target);
    document.getElementById('race-hp').textContent = '3';
    document.getElementById('race-time').textContent = String(this.timeLeft);
    document.getElementById('chase-bar-wrap').style.display = type === 'chase' ? 'block' : 'none';

    App.goTo('race-hud');
    SceneEditor.setButtonVisible(true);
    const pauseBtn = document.getElementById('btn-pause-race');
    if (pauseBtn) { pauseBtn.style.display = 'inline-block'; pauseBtn.textContent = '⏸ Пауза'; }

    const totalSteps = 2 + (type === 'chase' ? 1 : 0) + 4;
    Preloader.begin(totalSteps, () => {
      this.playing = true;
      this.showRadio(type === 'puzzles' ? 'Собирай пазлы. Трек готов!' : 'Жми «Удар Крюгера» (ПРОБЕЛ)!', type === 'chase');
      this.timerInt = setInterval(() => {
        if (!this.playing || this.paused) return;
        this.timeLeft--;
        document.getElementById('race-time').textContent = String(this.timeLeft);
        if (this.timeLeft <= 0) this.finish(this.type === 'puzzles' ? this.puzzles >= this.target : this.chaseDist >= 100);
      }, 1000);
    });

    loadTextureSmart(
      isForest ? ['Forest_racing_bg.JPEG', 'Forest_racing_bg.jpeg'] : ['Night_racing_bg.JPEG', 'Night_racing_bg.jpeg'],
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
    }, 7.2);

    if (type === 'chase') {
      this.rival = fallbackCar(0xe11d48);
      this.rival.position.set(0, 0, -18);
      ThreeEngine.scene.add(this.rival);
      ThreeEngine.loadGLB(['Car1.glb', 'car1.glb'], () => fallbackCar(0xe11d48), (m) => {
        ThreeEngine.scene.remove(this.rival);
        m.rotation.y = Math.PI;
        m.position.set(0, 0, -18);
        this.rival = m;
        ThreeEngine.scene.add(this.rival);
        SceneEditor.register('rival', this.rival);
        Preloader.step('Соперник готов');
      }, 7.2);
    }

    const obsFiles = isForest
      ? ['wood_obstacle.glb', 'concrete_road_barrier.glb']
      : ['obstacle_city.glb', 'road_blocker_city.glb', 'concrete_road_barrier.glb'];
    obsFiles.forEach((file) => {
      ThreeEngine.loadGLB([file], () => null, (m, ok) => {
        if (ok && m) {
          normalizeModelSize(m, 3.2);
          this.obstacleProtos.push(m);
        }
        Preloader.step('Препятствия готовы');
      });
    });

    this.buildWeightedProps(isForest);
  },

  buildFogCurtain(isForest) {
    const tex = makeFogCloudTexture(
      isForest ? 'rgba(218,230,224,0.74)' : 'rgba(130,165,205,0.60)',
      isForest ? 'rgba(165,186,175,0.30)' : 'rgba(65,95,135,0.24)'
    );

    for (let i = 0; i < 12; i++) {
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.75, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      sp.position.set((i - 5.5) * 18, 6 + (i % 3) * 3, -185 - (i % 2) * 18);
      sp.scale.set(62, 30, 1);
      ThreeEngine.scene.add(sp);
    }

    for (let i = 0; i < 20; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.58, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      sp.position.set(side * (15 + (i % 3) * 11), 1.4 + (i % 2) * 1.4, -i * 16);
      sp.scale.set(36, 13, 1);
      ThreeEngine.scene.add(sp);
      this.fogSprites.push(sp);
    }
  },

  buildWeightedProps(isForest) {
    const group = new THREE.Group();
    ThreeEngine.scene.add(group);
    SceneEditor.register('props_group', group);

    const defs = isForest
      ? [
          { key: 'tree1', files: ['tree1.glb'], weight: 55, size: 13, offsetX: 10.2, rotY: 0, yOffset: -1.1, rare: false },
          { key: 'tree2', files: ['Tree2.glb'], weight: 45, size: 12, offsetX: 11.2, rotY: Math.PI * 0.5, yOffset: -1.1, rare: false }
        ]
      : [
          { key: 'lamp', files: ['streetlight.glb'], weight: 100, size: 9.2, offsetX: 7.4, rotY: 0, yOffset: -1.5, rare: false },
          { key: 'billboard', files: ['billboard.glb'], weight: 22, size: 13, offsetX: 15.0, rotY: Math.PI, yOffset: -1.2, rare: true },
          { key: 'stadium', files: ['Stadium_seating.glb'], weight: 14, size: 20, offsetX: 24.5, rotY: Math.PI, yOffset: -6.8, rare: true }
        ];

    const loaded = {};
    let pending = defs.length;

    defs.forEach((d) => {
      ThreeEngine.loadGLB(d.files, () => null, (m, ok) => {
        if (ok && m) {
          normalizeModelSize(m, d.size);
          loaded[d.key] = { ...d, proto: m };
        }
        pending--;
        if (pending === 0) {
          const pool = Object.values(loaded);
          if (!pool.length) { Preloader.step('Окружение (заглушка)'); return; }

          const baseDef = loaded.lamp || loaded.tree1 || pool[0];
          const stepZ = isForest ? 15 : 18;
          const totalCount = 20;

          for (let i = 0; i < totalCount; i++) {
            const side = i % 2 === 0 ? -1 : 1;
            const z = -i * stepZ;

            let chosen = baseDef;
            if (isForest && loaded.tree2 && i % 3 === 1) {
              chosen = loaded.tree2;
            }

            const clone = chosen.proto.clone();
            const baseYaw = side < 0 ? Math.PI : 0;
            clone.position.set(side * chosen.offsetX, chosen.yOffset, z);
            clone.rotation.y = baseYaw + (chosen.rotY || 0);
            group.add(clone);
            this.props.push(clone);
          }

          const rares = [loaded.billboard, loaded.stadium].filter(Boolean);
          if (!isForest && rares.length) {
            let rareSide = -1;
            for (let z = -55; z > -totalCount * stepZ; z -= 85) {
              const rDef = pickWeighted(rares.map(r => ({ ...r, weight: r.weight || 10 })));
              const clone = rDef.proto.clone();
              const yaw = rareSide < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
              clone.position.set(rareSide * rDef.offsetX, rDef.yOffset, z);
              clone.rotation.y = yaw + (rDef.rotY || 0);
              group.add(clone);
              this.props.push(clone);
              rareSide *= -1;
            }
          }

          Preloader.step('Окружение готово');
        }
      });
    });
  },

  showRadio(text, isGlitch = false) {
    const box = document.getElementById('radio-box');
    document.getElementById('radio-sender').textContent = isGlitch ? 'ПОМЕХА КАНАЛА · ???' : 'РАЦИЯ · ЛИАН';
    document.getElementById('radio-text').textContent = text;
    box.classList.toggle('glitch', isGlitch);
    box.style.display = 'block';
    clearTimeout(this._rt);
    this._rt = setTimeout(() => { box.style.display = 'none'; }, 4200);
  },

  krugerStrike() {
    if (!this.playing || this.paused || this.type !== 'chase') return;
    ThreeEngine.shake = 0.65;
    this.chaseDist = Math.min(100, this.chaseDist + 24);
    document.getElementById('chase-progress').style.width = this.chaseDist + '%';
    this.showRadio('Щёлк… [помеха]: «Да, вот так. Прижми его к борту.»', true);
    if (this.chaseDist >= 100) {
      this.puzzles = 1; document.getElementById('race-puzzles').textContent = '1';
      this.finish(true, true);
    }
  },

  spawnItem() {
    const x = this.lanes[Math.floor(Math.random() * 3)];
    const isPuzzle = this.type === 'puzzles' && Math.random() < 0.52;
    let mesh;
    if (isPuzzle) {
      mesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 1.6, 0.3),
        new THREE.MeshBasicMaterial({ map: this.puzzleTex || null, color: this.puzzleTex ? 0xffffff : 0xfbbf24, transparent: true })
      );
      mesh.position.set(x, 1.4, -135);
    } else if (this.obstacleProtos.length > 0) {
      const proto = this.obstacleProtos[Math.floor(Math.random() * this.obstacleProtos.length)];
      mesh = proto.clone();
      mesh.position.set(x, -0.15, -135);
    } else {
      mesh = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 1.2, 1.6),
        new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x991b1b, emissiveIntensity: 0.4 })
      );
      mesh.position.set(x, 0.6, -135);
    }
    ThreeEngine.scene.add(mesh);
    this.items.push({ mesh, kind: isPuzzle ? 'puzzle' : 'obs' });
  },

  update() {
    if (!this.playing || this.paused) return;
    if (this.roadTex) this.roadTex.offset.y -= 0.048;

    const tx = this.lanes[this.lane];
    const dx = tx - this.player.position.x;
    this.player.position.x += dx * 0.17;
    this.player.rotation.z = -dx * 0.07;

    ThreeEngine.shake = Math.max(0.02, ThreeEngine.shake * 0.88);
    if (!SceneEditor.open) {
      ThreeEngine.camera.position.x = -0.4 + (Math.random() - 0.5) * ThreeEngine.shake;
    }

    const loopSpan = this.biome === 'forest' ? 300 : 360;
    this.props.forEach(p => {
      p.position.z += this.speed;
      if (p.position.z > 20) p.position.z -= loopSpan;
    });
    this.fogSprites.forEach(sp => {
      sp.position.z += this.speed * 0.85;
      if (sp.position.z > 20) sp.position.z -= 320;
    });

    if (this.type === 'chase' && this.rival) {
      this.rival.position.x = Math.sin(Date.now() * 0.0014) * 4.0;
      this.chaseDist = Math.min(100, this.chaseDist + 0.045);
      document.getElementById('chase-progress').style.width = this.chaseDist + '%';
      if (this.chaseDist >= 100) { this.puzzles = 1; this.finish(true, false); return; }
    }

    this.spawnTimer++;
    if (this.spawnTimer > 38) { this.spawnItem(); this.spawnTimer = 0; }

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.mesh.position.z += this.speed;
      if (it.kind === 'puzzle') it.mesh.rotation.y += 0.06;

      if (it.mesh.position.z > -2.4 && it.mesh.position.z < 2.4 && Math.abs(it.mesh.position.x - this.player.position.x) < 1.8) {
        if (it.kind === 'puzzle') {
          this.puzzles++; document.getElementById('race-puzzles').textContent = String(this.puzzles);
        } else {
          this.hp--; ThreeEngine.shake = 0.7; document.getElementById('race-hp').textContent = String(this.hp);
          if (this.hp <= 0) { this.finish(false); return; }
        }
        ThreeEngine.scene.remove(it.mesh); this.items.splice(i, 1); continue;
      }
      if (it.mesh.position.z > 16) { ThreeEngine.scene.remove(it.mesh); this.items.splice(i, 1); }
    }
  },

  finish(win, usedKruger = false) {
    this.playing = false;
    this.paused = false;
    clearInterval(this.timerInt);
    SceneEditor.setButtonVisible(false);
    const pauseBtn = document.getElementById('btn-pause-race');
    if (pauseBtn) pauseBtn.style.display = 'none';
    if (this.onEnd) this.onEnd({ win, puzzles: this.puzzles, target: this.target, usedKruger, type: this.type });
  }
};

// --- 3D-ГАРАЖ ---
const Garage = {
  views: [
    { name: 'Перед', pos: [0, 1.2, 5.0],   look: [0, 1.15, 0], ry: 0.01,  fov: 62 },
    { name: 'Право', pos: [-4.8, 1.2, -0.2], look: [0, 1.15, 0], ry: -1.44, fov: 62 },
    { name: 'Зад',   pos: [0, 1.2, -4.8],  look: [0, 1.15, 0], ry: 0.01,  fov: 62 },
    { name: 'Лево',  pos: [5.7, 1.75, -0.2], look: [0, 1.15, 0], ry: 1.36,  fov: 62 }
  ],
  viewIdx: 0, tool: 'foam', camaro: null, dirtSpots: [], sprayParticles: null, sprayActive: false,
  holdTimer: null, holdKey: null, holdPct: 0,

  open() {
    delete SceneEditor.customOverrides.camera;
    const pauseBtn = document.getElementById('btn-pause-race');
    if (pauseBtn) pauseBtn.style.display = 'none';

    ThreeEngine.clearScene();
    ThreeEngine.mode = 'garage';
    ThreeEngine.camera.fov = 62;
    ThreeEngine.camera.updateProjectionMatrix();
    ThreeEngine.scene.background = new THREE.Color(0x0b0f19);
    ThreeEngine.scene.fog = new THREE.FogExp2(0x0b0f19, 0.025);
    ThreeEngine.scene.add(new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 1.35));
    const spot = new THREE.PointLight(0x34d399, 2.8, 30);
    spot.position.set(0, 5.5, 2.5);
    ThreeEngine.scene.add(spot);

    const fbCamaro = () => {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 4.8), new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.6, roughness: 0.35 }));
      b.position.y = 0.7; g.add(b); return g;
    };
    this.camaro = fbCamaro();
    ThreeEngine.scene.add(this.camaro);
    SceneEditor.register('camaro', this.camaro);
    SceneEditor.register('camera', ThreeEngine.camera);

    this.dirtSpots = [];
    const dirtPools = [['Dirt1.PNG', 'Dirt1.png'], ['Dirt2.PNG', 'Dirt2.png'], ['Dirt3.PNG', 'Dirt3.png']];
    const coords = [[0, 1.15, 2.85, 0], [0.4, 1.1, -2.85, Math.PI], [1.5, 1.15, 0, Math.PI / 2], [-1.5, 1.15, 0, -Math.PI / 2]];
    coords.forEach(([x, y, z, ry], i) => {
      const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: (App.state.dirt[i] / 100) * 0.9, side: THREE.DoubleSide });
      loadTextureSmart(dirtPools[i % 3], (tex) => { mat.map = tex; mat.needsUpdate = true; });
      const spot = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.05), mat);
      spot.position.set(x, y, z); spot.rotation.y = ry;
      ThreeEngine.scene.add(spot);
      this.dirtSpots.push(spot);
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

    const v0 = this.views[this.viewIdx];
    ThreeEngine.camera.position.set(v0.pos[0], v0.pos[1], v0.pos[2]);
    ThreeEngine.camera.lookAt(v0.look[0], v0.look[1], v0.look[2]);

    this.updateUI();
    App.goTo('garage-hud');
    SceneEditor.setButtonVisible(true);

    Preloader.begin(2, () => this.say('Ладно, малышка… теперь ты заметнее.'));

    ThreeEngine.loadGLB(['garage.glb', 'Garage.glb'], () => new THREE.Group(), (m) => {
      m.position.set(0, 0.6, 0);
      m.rotation.y = 0;
      m.scale.setScalar(1.38);
      ThreeEngine.scene.add(m);
      SceneEditor.register('garage_room', m);
      Preloader.step('Гараж загружен');
    });

    ThreeEngine.loadGLB(['Camaro.glb', 'camaro.glb'], fbCamaro, (m) => {
      ThreeEngine.scene.remove(this.camaro);
      m.position.set(0, 0.15, 0);
      this.camaro = m;
      ThreeEngine.scene.add(this.camaro);
      SceneEditor.register('camaro', this.camaro);
      Preloader.step('Камаро загружена');
    }, 5.8);
  },

  prevView() { this.viewIdx = (this.viewIdx + 3) % 4; this.updateUI(); },
  nextView() { this.viewIdx = (this.viewIdx + 1) % 4; this.updateUI(); },
  setTool(t) { this.tool = t; document.querySelectorAll('.tool-btn').forEach(b => b.classList.toggle('active', b.dataset.tool === t)); },
  scrub() {
    if (ThreeEngine.mode !== 'garage') return;
    const i = this.viewIdx;
    const delta = this.tool === 'water' ? 6 : this.tool === 'foam' ? 4 : 3;
    App.state.dirt[i] = Math.max(0, App.state.dirt[i] - delta);
    if (this.dirtSpots[i]) this.dirtSpots[i].material.opacity = (App.state.dirt[i] / 100) * 0.9;
    if (this.tool === 'water') { this.sprayActive = true; clearTimeout(this._sp); this._sp = setTimeout(() => { this.sprayActive = false; }, 260); }
    App.save(); this.updateUI();
  },
  startHold(key) {
    this.holdKey = key; this.holdPct = 0; clearInterval(this.holdTimer);
    this.holdTimer = setInterval(() => {
      this.holdPct += 5;
      document.getElementById('hold-progress-bar').style.width = this.holdPct + '%';
      if (this.holdPct >= 100) {
        this.stopHold();
        App.state.checks[key] = Math.min(100, App.state.checks[key] + 25);
        App.state.care = Math.min(100, App.state.care + 4);
        this.say('Подровнял. Хуже точно не будет.');
        App.save(); this.updateUI();
      }
    }, 60);
  },
  stopHold() { clearInterval(this.holdTimer); document.getElementById('hold-progress-bar').style.width = '0%'; },
  funAction(kind) {
    if (kind === 'dust') this.say('Пылинка сдута. Всё, официально схожу с ума.');
    else if (kind === 'pet') this.say('Ну-ну, тише. Обещаю больше не царапать на поворотах.');
    else this.say('«Не оторви колёса, Крюгер...» Да помню я, помню.');
  },
  say(text) {
    const el = document.getElementById('garage-quote');
    el.textContent = text; el.style.opacity = '1';
    clearTimeout(this._qt); this._qt = setTimeout(() => { el.style.opacity = '0'; }, 3000);
  },
  updateUI() {
    document.getElementById('garage-side-name').textContent = this.views[this.viewIdx].name;
    const avgDirt = App.state.dirt.reduce((a, b) => a + b, 0) / 4;
    document.getElementById('garage-clean').textContent = String(Math.round(100 - avgDirt));
    document.getElementById('garage-care').textContent = String(App.state.care);
    document.getElementById('chk-oil').textContent = String(App.state.checks.oil);
    document.getElementById('chk-brakes').textContent = String(App.state.checks.brakes);
    document.getElementById('chk-tires').textContent = String(App.state.checks.tires);
  },
  update() {
    if (SceneEditor.open) return;
    const v = this.views[this.viewIdx];
    if (ThreeEngine.camera.fov !== v.fov) {
      ThreeEngine.camera.fov = v.fov;
      ThreeEngine.camera.updateProjectionMatrix();
    }
    ThreeEngine.camera.position.x += (v.pos[0] - ThreeEngine.camera.position.x) * 0.12;
    ThreeEngine.camera.position.y += (v.pos[1] - ThreeEngine.camera.position.y) * 0.12;
    ThreeEngine.camera.position.z += (v.pos[2] - ThreeEngine.camera.position.z) * 0.12;
    ThreeEngine.camera.lookAt(v.look[0], v.look[1], v.look[2]);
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

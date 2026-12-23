// --- ОБЩИЙ 3D-ДВИЖОК: ГОНКИ + ГАРАЖ (пути от корня репозитория) ---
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
    if (idx >= list.length) {
      if (onError) onError();
      return;
    }
    const name = list[idx++];
    texLoader.load(
      assetUrl(name),
      (tex) => onLoad(tex, name),
      undefined,
      () => tryNext()
    );
  };
  tryNext();
}

const ThreeEngine = {
  scene: null, camera: null, renderer: null,
  fxCanvas: null, fxCtx: null,
  mode: 'idle', // 'idle' | 'race' | 'garage'
  speedLines: [],
  shake: 0,

  init() {
    const canvas = document.getElementById('three-canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 220);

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
      if (this.renderer && this.scene && this.camera) {
        this.renderer.render(this.scene, this.camera);
      }
    };
    loop();
  },

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    if (this.camera) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
    if (this.renderer) this.renderer.setSize(w, h);
    if (this.fxCanvas) { this.fxCanvas.width = w; this.fxCanvas.height = h; }
  },

  clearScene() {
    while (this.scene.children.length > 0) this.scene.remove(this.scene.children[0]);
  },

  drawFX() {
    const ctx = this.fxCtx, w = this.fxCanvas.width, h = this.fxCanvas.height;
    ctx.clearRect(0, 0, w, h);
    if (this.mode !== 'race' || !Race.playing) return;

    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    this.speedLines.forEach(l => {
      const edgeX = l.side < 0 ? (Math.random() * w * 0.18) : (w - Math.random() * w * 0.18);
      ctx.beginPath();
      ctx.moveTo(edgeX, l.y);
      ctx.lineTo(edgeX + l.side * -14, l.y + l.len);
      ctx.stroke();
      l.y += l.spd;
      if (l.y > h) { l.y = -l.len; l.x = edgeX; }
    });
  },

  loadGLB(candidates, fallbackMesh, onLoad) {
    const list = Array.isArray(candidates) ? candidates : [candidates];
    let idx = 0;

    const tryNext = () => {
      if (idx >= list.length) {
        onLoad(fallbackMesh());
        return;
      }
      const name = list[idx++];
      loader.load(
        assetUrl(name),
        (gltf) => onLoad(gltf.scene),
        undefined,
        () => tryNext()
      );
    };
    tryNext();
  }
};

// --- РЕЖИМ ГОНОК (ПАЗЛЫ + ПОГОНЯ / КРЮГЕР) ---
const Race = {
  playing: false,
  type: 'puzzles', // 'puzzles' | 'chase'
  biome: 'night',  // 'night' | 'forest'
  lanes: [-4.2, 0, 4.2],
  lane: 1,
  player: null,
  rival: null,
  speed: 0.9,
  roadTex: null,
  props: [],
  items: [],
  puzzles: 0, target: 5, hp: 3, timeLeft: 30,
  chaseDist: 35,
  spawnTimer: 0, timerInt: null, onEnd: null,

  start({ type = 'puzzles', biome = 'night', onEnd = null } = {}) {
    this.type = type; this.biome = biome; this.onEnd = onEnd;
    this.puzzles = 0; this.target = type === 'puzzles' ? 5 : 1;
    this.hp = 3; this.timeLeft = 30; this.chaseDist = 35;
    this.lane = 1; this.items = []; this.props = []; this.spawnTimer = 0;

    ThreeEngine.clearScene();
    ThreeEngine.mode = 'race';
    ThreeEngine.camera.position.set(0, 4.1, 8.6);
    ThreeEngine.camera.lookAt(0, 1.0, -12);

    const fogColor = biome === 'forest' ? 0x0b1a1c : 0x060914;
    ThreeEngine.scene.fog = new THREE.FogExp2(fogColor, 0.018);

    const bgCandidates = biome === 'forest'
      ? ['Forest_racing_bg.JPEG', 'Forest_racing_bg.jpeg', 'Forest_racing_bg.jpg']
      : ['Night_racing_bg.JPEG', 'Night_racing_bg.jpeg', 'Night_racing_bg.jpg'];

    loadTextureSmart(
      bgCandidates,
      (tex) => { ThreeEngine.scene.background = tex; },
      () => { ThreeEngine.scene.background = new THREE.Color(fogColor); }
    );

    ThreeEngine.scene.add(new THREE.AmbientLight(0xa5b4fc, 0.85));
    const dir = new THREE.DirectionalLight(biome === 'forest' ? 0x6ee7b7 : 0x34d399, 1.2);
    dir.position.set(6, 14, 10);
    ThreeEngine.scene.add(dir);

    // Бесконечная дорога
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#111827'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
      g.fillRect(Math.random() * 512, Math.random() * 512, 2, 4);
    }
    g.fillStyle = biome === 'forest' ? '#94a3b8' : '#10b981';
    g.fillRect(10, 0, 8, 512); g.fillRect(494, 0, 8, 512);
    g.fillStyle = '#e2e8f0';
    for (let y = 0; y < 512; y += 128) { g.fillRect(170, y, 8, 64); g.fillRect(334, y, 8, 64); }

    this.roadTex = new THREE.CanvasTexture(c);
    this.roadTex.wrapS = THREE.RepeatWrapping;
    this.roadTex.wrapT = THREE.RepeatWrapping;
    this.roadTex.repeat.set(1, 10);
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(14.5, 220),
      new THREE.MeshStandardMaterial({ map: this.roadTex, roughness: 0.75 })
    );
    road.rotation.x = -Math.PI / 2; road.position.z = -90;
    ThreeEngine.scene.add(road);

    // Машина игрока (Aston Martin)
    const fallbackCar = (color) => {
      const grp = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.65, 3.9), new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.3 }));
      b.position.y = 0.55; grp.add(b); return grp;
    };
    this.player = fallbackCar(0x059669);
    ThreeEngine.scene.add(this.player);
    ThreeEngine.loadGLB(['Aston_martin.glb', 'aston_martin.glb'], () => fallbackCar(0x059669), (m) => {
      ThreeEngine.scene.remove(this.player);
      m.scale.set(1.2, 1.2, 1.2);
      m.rotation.y = Math.PI;
      this.player = m;
      ThreeEngine.scene.add(this.player);
    });

    // Соперник для погони
    if (type === 'chase') {
      this.rival = fallbackCar(0xe11d48);
      this.rival.position.set(0, 0, -14);
      ThreeEngine.scene.add(this.rival);
      ThreeEngine.loadGLB(['Car1.glb', 'car1.glb', 'Car2.glb'], () => fallbackCar(0xe11d48), (m) => {
        ThreeEngine.scene.remove(this.rival);
        m.scale.set(1.15, 1.15, 1.15);
        m.rotation.y = Math.PI;
        m.position.set(0, 0, -14);
        this.rival = m;
        ThreeEngine.scene.add(this.rival);
      });
    }

    // Декорации по бокам
    const sideModels = biome === 'forest'
      ? [['tree1.glb', 'Tree1.glb'], ['Tree2.glb', 'tree2.glb']]
      : [['streetlight.glb', 'Streetlight.glb'], ['Stadium_seating.glb', 'stadium_seating.glb']];
    for (let i = 0; i < 14; i++) {
      [-9.5, 9.5].forEach(sideX => {
        const fb = () => new THREE.Mesh(
          new THREE.BoxGeometry(1.1, biome === 'forest' ? 5 : 4, 1.1),
          new THREE.MeshStandardMaterial({ color: biome === 'forest' ? 0x065f46 : 0x1e293b })
        );
        const obj = fb();
        obj.position.set(sideX, 2, -i * 15);
        ThreeEngine.scene.add(obj);
        this.props.push(obj);
        const candidates = sideModels[i % sideModels.length];
        ThreeEngine.loadGLB(candidates, fb, (m) => {
          obj.add(m);
        });
      });
    }

    document.getElementById('race-mode-label').textContent = type === 'puzzles'
      ? 'Сбор фрагментов пазла'
      : 'Погоня: забери фрагмент';
    document.getElementById('race-puzzles').textContent = '0';
    document.getElementById('race-target').textContent = String(this.target);
    document.getElementById('race-hp').textContent = '3';
    document.getElementById('race-time').textContent = '30';
    document.getElementById('chase-bar-wrap').style.display = type === 'chase' ? 'block' : 'none';

    App.goTo('race-hud');
    this.showRadio(
      type === 'puzzles'
        ? 'Собирай фрагменты пазла. Пропустишь пару — не страшно, на трассе их с запасом.'
        : 'Он ушёл с фрагментом! Держись рядом и жми «Удар Крюгера» — так быстрее.',
      type === 'chase'
    );

    this.playing = true;
    clearInterval(this.timerInt);
    this.timerInt = setInterval(() => {
      if (!this.playing) return;
      this.timeLeft--;
      document.getElementById('race-time').textContent = String(this.timeLeft);
      if (this.timeLeft <= 0) this.finish(this.type === 'puzzles' ? this.puzzles >= this.target : this.chaseDist >= 100);
    }, 1000);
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
    if (!this.playing || this.type !== 'chase') return;
    ThreeEngine.shake = 0.65;
    this.chaseDist = Math.min(100, this.chaseDist + 24);
    document.getElementById('chase-progress').style.width = this.chaseDist + '%';
    this.showRadio('Щёлк… [помеха]: «Да, вот так. Прижми его к борту.»', true);
    if (this.chaseDist >= 100) {
      this.puzzles = 1;
      document.getElementById('race-puzzles').textContent = '1';
      this.finish(true, true);
    }
  },

  spawnItem() {
    const x = this.lanes[Math.floor(Math.random() * 3)];
    const r = Math.random();
    const isPuzzle = this.type === 'puzzles' && r < 0.55;
    let mesh;
    if (isPuzzle) {
      mesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 1.3, 0.25),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true })
      );
      loadTextureSmart(['Puzzle_asset.PNG', 'Puzzle_asset.png'], (tex) => {
        mesh.material.map = tex;
        mesh.material.needsUpdate = true;
      });
      mesh.position.set(x, 1.15, -110);
      ThreeEngine.scene.add(mesh);
      this.items.push({ mesh, kind: 'puzzle' });
    } else {
      mesh = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, 1.1, 1.5),
        new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x991b1b, emissiveIntensity: 0.4 })
      );
      mesh.position.set(x, 0.55, -110);
      ThreeEngine.scene.add(mesh);
      this.items.push({ mesh, kind: 'obs' });
    }
  },

  update() {
    if (!this.playing) return;
    if (this.roadTex) this.roadTex.offset.y -= 0.045;

    const tx = this.lanes[this.lane];
    const dx = tx - this.player.position.x;
    this.player.position.x += dx * 0.17;
    this.player.rotation.z = -dx * 0.07;

    ThreeEngine.shake = Math.max(0.03, ThreeEngine.shake * 0.88);
    ThreeEngine.camera.position.x = (Math.random() - 0.5) * ThreeEngine.shake;
    ThreeEngine.camera.position.y = 4.1 + (Math.random() - 0.5) * ThreeEngine.shake * 0.6;

    this.props.forEach(p => {
      p.position.z += this.speed;
      if (p.position.z > 16) p.position.z -= 210;
    });

    if (this.type === 'chase' && this.rival) {
      this.rival.position.x = Math.sin(Date.now() * 0.0014) * 3.8;
      this.chaseDist = Math.min(100, this.chaseDist + 0.045);
      document.getElementById('chase-progress').style.width = this.chaseDist + '%';
      if (this.chaseDist >= 100) { this.puzzles = 1; this.finish(true, false); return; }
    }

    this.spawnTimer++;
    if (this.spawnTimer > 34) { this.spawnItem(); this.spawnTimer = 0; }

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.mesh.position.z += this.speed;
      if (it.kind === 'puzzle') it.mesh.rotation.y += 0.06;

      if (it.mesh.position.z > -2.0 && it.mesh.position.z < 2.0 &&
          Math.abs(it.mesh.position.x - this.player.position.x) < 1.5) {
        if (it.kind === 'puzzle') {
          this.puzzles++;
          document.getElementById('race-puzzles').textContent = String(this.puzzles);
          if (this.puzzles >= this.target) this.showRadio('Фрагменты собраны! Можешь добить до финиша ради полного пазла.');
        } else {
          this.hp--;
          ThreeEngine.shake = 0.7;
          document.getElementById('race-hp').textContent = String(this.hp);
          if (this.hp <= 0) { this.finish(false); return; }
        }
        ThreeEngine.scene.remove(it.mesh);
        this.items.splice(i, 1);
        continue;
      }
      if (it.mesh.position.z > 14) { ThreeEngine.scene.remove(it.mesh); this.items.splice(i, 1); }
    }
  },

  finish(win, usedKruger = false) {
    this.playing = false;
    clearInterval(this.timerInt);
    if (this.onEnd) this.onEnd({ win, puzzles: this.puzzles, target: this.target, usedKruger, type: this.type });
  }
};

// --- 3D-ГАРАЖ: УХОД ЗА КАМАРО ---
const Garage = {
  views: [
    { name: 'Перед', pos: [0, 1.8, 5.4], look: [0, 0.7, 0] },
    { name: 'Право', pos: [5.4, 1.8, 0], look: [0, 0.7, 0] },
    { name: 'Зад',   pos: [0, 1.8, -5.4], look: [0, 0.7, 0] },
    { name: 'Лево',  pos: [-5.4, 1.8, 0], look: [0, 0.7, 0] }
  ],
  viewIdx: 0,
  tool: 'foam',
  camaro: null,
  dirtSpots: [],
  sprayParticles: null,
  sprayActive: false,
  holdTimer: null,
  holdKey: null,
  holdPct: 0,

  open() {
    ThreeEngine.clearScene();
    ThreeEngine.mode = 'garage';
    ThreeEngine.scene.background = new THREE.Color(0x0b0f19);
    ThreeEngine.scene.fog = new THREE.FogExp2(0x0b0f19, 0.045);

    ThreeEngine.scene.add(new THREE.AmbientLight(0xcbd5e1, 0.9));
    const spot = new THREE.PointLight(0x34d399, 2.2, 20);
    spot.position.set(0, 4.5, 2.5);
    ThreeEngine.scene.add(spot);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 })
    );
    floor.rotation.x = -Math.PI / 2;
    ThreeEngine.scene.add(floor);
    ThreeEngine.loadGLB(['garage.glb', 'Garage.glb'], () => new THREE.Group(), (m) => {
      ThreeEngine.scene.add(m);
    });

    const fbCamaro = () => {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.8, 4.2), new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.8, roughness: 0.25 }));
      b.position.y = 0.7; g.add(b); return g;
    };
    this.camaro = fbCamaro();
    ThreeEngine.scene.add(this.camaro);
    ThreeEngine.loadGLB(['Camaro.glb', 'camaro.glb'], fbCamaro, (m) => {
      ThreeEngine.scene.remove(this.camaro);
      m.scale.set(1.25, 1.25, 1.25);
      this.camaro = m;
      ThreeEngine.scene.add(this.camaro);
    });

    this.dirtSpots = [];
    const dirtPools = [
      ['Dirt1.PNG', 'Dirt1.png'],
      ['Dirt2.PNG', 'Dirt2.png'],
      ['Dirt3.PNG', 'Dirt3.png']
    ];
    const coords = [
      [0, 0.9, 2.2, 0], [0.6, 0.8, -2.2, Math.PI],
      [1.15, 0.9, 0.2, Math.PI / 2], [-1.15, 0.9, -0.2, -Math.PI / 2]
    ];
    coords.forEach(([x, y, z, ry], i) => {
      const mat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: (App.state.dirt[i] / 100) * 0.9,
        side: THREE.DoubleSide
      });
      loadTextureSmart(dirtPools[i % 3], (tex) => {
        mat.map = tex;
        mat.needsUpdate = true;
      });
      const spot = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), mat);
      spot.position.set(x, y, z); spot.rotation.y = ry;
      ThreeEngine.scene.add(spot);
      this.dirtSpots.push(spot);
    });

    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(90 * 3);
    for (let i = 0; i < 90; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 1.4;
      pPos[i * 3 + 1] = 2.2 + Math.random() * 0.6;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 1.4;
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    this.sprayParticles = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0x7dd3fc, size: 0.09, transparent: true, opacity: 0.8 }));
    this.sprayParticles.visible = false;
    ThreeEngine.scene.add(this.sprayParticles);

    this.updateUI();
    App.goTo('garage-hud');
    this.say('Ладно, малышка… сейчас наведём порядок.');
  },

  prevView() { this.viewIdx = (this.viewIdx + 3) % 4; this.updateUI(); },
  nextView() { this.viewIdx = (this.viewIdx + 1) % 4; this.updateUI(); },
  setTool(t) {
    this.tool = t;
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.toggle('active', b.dataset.tool === t));
  },

  scrub() {
    if (ThreeEngine.mode !== 'garage') return;
    const i = this.viewIdx;
    const delta = this.tool === 'water' ? 6 : this.tool === 'foam' ? 4 : 3;
    App.state.dirt[i] = Math.max(0, App.state.dirt[i] - delta);
    if (this.dirtSpots[i]) this.dirtSpots[i].material.opacity = (App.state.dirt[i] / 100) * 0.9;
    if (this.tool === 'water') {
      this.sprayActive = true;
      clearTimeout(this._sp);
      this._sp = setTimeout(() => { this.sprayActive = false; }, 260);
    }
    if (App.state.dirt[i] === 0) {
      App.state.care = Math.min(100, App.state.care + 3);
      this.say('О, блестит! Минхо бы оценил.');
    }
    App.save();
    this.updateUI();
  },

  startHold(key) {
    this.holdKey = key; this.holdPct = 0;
    clearInterval(this.holdTimer);
    this.holdTimer = setInterval(() => {
      this.holdPct += 5;
      document.getElementById('hold-progress-bar').style.width = this.holdPct + '%';
      if (this.holdPct >= 100) {
        this.stopHold();
        const prev = App.state.checks[key];
        App.state.checks[key] = Math.min(100, prev + 25);
        App.state.care = Math.min(100, App.state.care + 4);
        if (prev >= 85) this.say('Серьёзно? Там всё в норме, ты просто соскучился по звуку мотора.');
        else if (prev < 35) this.say('Чёрт… спасибо, что заглянул. Ещё бы круг — и я бы себе не простил.');
        else this.say('Подровнял. Хуже точно не будет.');
        App.save();
        this.updateUI();
      }
    }, 60);
  },

  stopHold() {
    clearInterval(this.holdTimer);
    document.getElementById('hold-progress-bar').style.width = '0%';
  },

  funAction(kind) {
    if (kind === 'dust') this.say('Пылинка сдута. Всё, официально схожу с ума.');
    else if (kind === 'pet') this.say('Ну-ну, тише. Обещаю больше не царапать на поворотах.');
    else this.say('«Не оторви колёса, Крюгер...» Да помню я, помню.');
  },

  say(text) {
    const el = document.getElementById('garage-quote');
    el.textContent = text; el.style.opacity = '1';
    clearTimeout(this._qt);
    this._qt = setTimeout(() => { el.style.opacity = '0'; }, 3000);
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
    const v = this.views[this.viewIdx];
    ThreeEngine.camera.position.x += (v.pos[0] - ThreeEngine.camera.position.x) * 0.1;
    ThreeEngine.camera.position.y += (v.pos[1] - ThreeEngine.camera.position.y) * 0.1;
    ThreeEngine.camera.position.z += (v.pos[2] - ThreeEngine.camera.position.z) * 0.1;
    ThreeEngine.camera.lookAt(v.look[0], v.look[1], v.look[2]);

    if (this.sprayParticles) {
      this.sprayParticles.visible = this.sprayActive;
      if (this.sprayActive) {
        const arr = this.sprayParticles.geometry.attributes.position.array;
        for (let i = 0; i < 90; i++) {
          arr[i * 3 + 1] -= 0.08;
          if (arr[i * 3 + 1] < 0.2) {
            arr[i * 3] = (Math.random() - 0.5) * 1.6;
            arr[i * 3 + 1] = 2.4;
            arr[i * 3 + 2] = (Math.random() - 0.5) * 1.6;
          }
        }
        this.sprayParticles.geometry.attributes.position.needsUpdate = true;
      }
    }
  }
};

const STORAGE_KEY = 'racecar_afterimage_save_v1';
const FEEDBACK_URL = '';

function assetCandidates(name) {
  const list = Array.isArray(name) ? name : [name];
  const out = [];
  list.forEach((n) => {
    const clean = String(n).replace(/^\/+/, '');
    out.push(encodeURIComponent(clean));
    out.push(`assets/${encodeURIComponent(clean)}`);
  });
  return out;
}

function setSpriteWithFallback(img, candidates) {
  if (!img) return;
  const list = assetCandidates(candidates);
  let idx = 0;

  img.style.transition = 'none';
  img.classList.remove('visible');

  const tryNext = () => {
    if (idx >= list.length) {
      img.removeAttribute('src');
      return;
    }
    const url = list[idx++];
    img.onerror = () => tryNext();
    img.onload = () => {
      img.onerror = null;
      void img.offsetWidth;
      img.style.transition = 'opacity 0.12s ease-out, transform 0.14s ease-out';
      img.classList.add('visible');
    };
    img.src = url;
  };
  tryNext();
}

const STORY = [
  {
    speaker: 'Рассказчик',
    text: 'Ночной тест-драйв. Мокрый асфальт и свет фар в тумане.',
    bg: ['Racetrack_night_bg.JPEG', 'Night_racing_bg.JPEG', 'Night_racing_bg.jpeg']
  },
  {
    speaker: 'Минхо',
    sprite: { right: ['Minho_smirk.PNG', 'Minho_smirk.png', 'Minho.PNG'] },
    text: '«Джисон, ты отстаёшь. Боишься мокрого поворота?»'
  },
  {
    speaker: 'Джисон',
    sprite: { left: ['Jisung_determined_grin.PNG', 'Jisung_determined_grin.png', 'Jisung.PNG'] },
    text: '«Мечтай, чемпион. Просто любуюсь твоим задом.»'
  },
  {
    speaker: 'Лиан',
    sprite: { right: ['Lian_smile.PNG', 'Lian_smile.png', 'Lian.PNG'] },
    text: '«Сначала проверим связь. Готов собрать осколки памяти на трассе?»',
    choices: [
      { label: 'Выехать на ночную трассу (Сбор пазлов)', action: () => App.startStoryRace('puzzles', 'night') },
      { label: 'Сначала заглянуть к Камаро в гараж', action: () => Garage.open() }
    ]
  }
];

const App = {
  state: {
    honesty: 50,
    bond: 50,
    care: 50,
    dirt: [65, 55, 50, 60],
    checks: { oil: 80, brakes: 75, tires: 90 },
    lastSeen: Date.now(),
    sceneIdx: 0,
    chapter1Scene: '0.1',
    flags: {}
  },

  init() {
    this.load();
    if (window.ThreeEngine?.init && !window.ThreeEngine.scene) {
      ThreeEngine.init();
    }

    const byId = (id) => document.getElementById(id);

    const newGameBtn = byId('btn-new-game');
    if (newGameBtn) {
      newGameBtn.onclick = () => {
        this.state.sceneIdx = 0;
        this.state.chapter1Scene = '0.1';
        this.save();
        if (window.Chapter1Runner?.start) {
          window.Chapter1Runner.start('0.1');
        } else {
          this.showScene(0);
        }
      };
    }

    const contBtn = byId('btn-continue');
    if (contBtn) {
      contBtn.onclick = () => {
        if (window.Chapter1Runner?.start && this.state.chapter1Scene) {
          window.Chapter1Runner.start(this.state.chapter1Scene);
        } else {
          this.showScene(this.state.sceneIdx);
        }
      };
    }

    byId('btn-open-garage')?.addEventListener('click', () => Garage.open());
    byId('btn-quick-race')?.addEventListener('click', () => this.startStoryRace('puzzles', 'night'));
    byId('btn-quick-chase')?.addEventListener('click', () => this.startStoryRace('chase', 'forest'));

    const dialogClick = byId('vn-dialog-click');
    if (dialogClick) {
      dialogClick.onclick = (e) => {
        if (e.target.closest('button')) return;
        if (window.Chapter1Runner?.waitingChoice) return;
        if (window.Chapter1Runner && document.getElementById('screen-vn')?.classList.contains('active')) {
          return;
        }
        const cur = STORY[this.state.sceneIdx];
        if (cur && cur.choices) return;
        if (this.state.sceneIdx + 1 < STORY.length) {
          this.state.sceneIdx++;
          this.save();
          this.showScene(this.state.sceneIdx);
        } else {
          this.goTo('feedback');
        }
      };
    }

    window.addEventListener('keydown', (e) => {
      if (!window.Race?.playing || Race.paused || window.SceneEditor?.open) return;
      const key = (e.key || '').toLowerCase();
      if (e.code === 'ArrowLeft' || key === 'a' || key === 'ф') {
        e.preventDefault();
        Race.lane = Math.max(0, Race.lane - 1);
      } else if (e.code === 'ArrowRight' || key === 'd' || key === 'в') {
        e.preventDefault();
        Race.lane = Math.min(2, Race.lane + 1);
      } else if (e.code === 'Space' && Race.type === 'chase') {
        e.preventDefault();
        Race.krugerStrike();
      }
    }, { passive: false });

    const krugerBtn = byId('btn-kruger') || byId('btn-kruger-strike');
    if (krugerBtn) krugerBtn.onclick = () => Race.krugerStrike();

    const canvas = byId('three-canvas');
    if (canvas) {
      canvas.addEventListener('pointerdown', (e) => {
        if (ThreeEngine.mode === 'race' && Race.playing && !Race.paused) {
          if (e.clientX < window.innerWidth / 2) Race.lane = Math.max(0, Race.lane - 1);
          else Race.lane = Math.min(2, Race.lane + 1);
        } else if (ThreeEngine.mode === 'garage') {
          Garage.scrub();
        }
      });
    }
  },

  goTo(name) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const screen = document.getElementById('screen-' + name);
    if (screen) screen.classList.add('active');

    const is3D = name === 'race-hud' || name === 'garage-hud';
    document.body.classList.toggle('mode-3d', is3D);
    const c3 = document.getElementById('three-canvas');
    const cf = document.getElementById('fx-canvas');
    if (c3) c3.style.display = is3D ? 'block' : 'none';
    if (cf) cf.style.display = is3D ? 'block' : 'none';

    if (!is3D && window.ThreeEngine) {
      ThreeEngine.mode = 'idle';
      window.SceneEditor?.setButtonVisible?.(false);
      const p = document.getElementById('btn-pause-race');
      if (p) p.style.display = 'none';
    }
  },

  showScene(idx) {
    const s = STORY[idx];
    if (!s) return;
    this.goTo('vn');

    const setTxt = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(v);
    };
    setTxt('vn-honesty', this.state.honesty);
    setTxt('vn-bond', this.state.bond);
    setTxt('vn-care', this.state.care);

    if (s.bg) {
      const bgList = assetCandidates(s.bg);
      const bgEl = document.getElementById('vn-bg');
      let bi = 0;
      const tryBg = () => {
        if (bi >= bgList.length || !bgEl) return;
        const url = bgList[bi++];
        const probe = new Image();
        probe.onload = () => { bgEl.style.backgroundImage = `url("${url}")`; };
        probe.onerror = tryBg;
        probe.src = url;
      };
      tryBg();
    }

    setTxt('vn-speaker', s.speaker);
    setTxt('vn-text', s.text);

    ['left', 'center', 'right'].forEach(side => {
      const img = document.getElementById('sprite-' + side);
      const src = s.sprite && s.sprite[side];
      if (src) setSpriteWithFallback(img, src);
      else if (img) {
        img.classList.remove('visible');
        img.removeAttribute('src');
      }
    });

    const ch = document.getElementById('vn-choices');
    if (ch) {
      ch.innerHTML = '';
      if (s.choices) {
        s.choices.forEach(c => {
          const b = document.createElement('button');
          b.className = 'vn-choice-btn';
          b.textContent = c.label;
          b.onclick = c.action;
          ch.appendChild(b);
        });
      }
    }
    const hint = document.getElementById('vn-next-hint');
    if (hint) hint.style.display = s.choices ? 'none' : 'block';
  },

  startStoryRace(type, biome) {
    Race.start({
      type,
      biome,
      onEnd: (res) => {
        this.goTo('race-result');
        const title = document.getElementById('res-title');
        const desc = document.getElementById('res-desc');
        if (title) title.textContent = res.win ? 'Заезд завершён!' : 'Сход с трассы';
        if (desc) {
          desc.textContent = res.type === 'puzzles'
            ? `Собрано фрагментов: ${res.puzzles} из ${res.target}. Как поступишь с этим воспоминанием?`
            : (res.usedKruger ? 'Ты выбил фрагмент ударом «Крюгера». Рассказать Минхо всю правду?' : 'Чистый обгон! Фрагмент у тебя.');
        }

        const wrap = document.getElementById('res-choices');
        if (wrap) {
          wrap.innerHTML = `
            <button class="btn btn-primary" onclick="App.afterChoice('show')">Показать правду (+Честность)</button>
            <button class="btn btn-secondary" onclick="App.afterChoice('hide')">Скрыть боль (+Сближение)</button>
            <button class="btn btn-danger" onclick="App.goTo('menu')">В меню</button>
          `;
        }
      }
    });
  },

  afterChoice(mode) {
    if (mode === 'show') {
      this.state.honesty = Math.min(100, this.state.honesty + 12);
      this.state.bond = Math.max(0, this.state.bond - 6);
    } else {
      this.state.honesty = Math.max(0, this.state.honesty - 10);
      this.state.bond = Math.min(100, this.state.bond + 10);
    }
    this.save();
    this.goTo('feedback');
  },

  async sendFeedback() {
    const input = document.getElementById('feedback-input');
    const st = document.getElementById('feedback-status');
    const text = input ? input.value.trim() : '';
    if (!text) {
      if (st) st.textContent = 'Напиши хоть пару слов!';
      return;
    }
    if (!FEEDBACK_URL) {
      if (st) st.textContent = 'Сохранено локально (подключи Google Apps Script URL в game.js).';
      return;
    }
    try {
      await fetch(FEEDBACK_URL, {
        method: 'POST',
        mode: 'no-cors',
        body: JSON.stringify({ text, ...this.state })
      });
      if (st) st.textContent = 'Отправлено автору! Спасибо.';
    } catch {
      if (st) st.textContent = 'Ошибка сети, попробуй позже.';
    }
  },

  save() {
    this.state.lastSeen = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (_) {}
  },

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      Object.assign(this.state, saved);
      const minsAway = Math.min(120, Math.floor((Date.now() - (saved.lastSeen || Date.now())) / 60000));
      const dustGain = Math.floor(minsAway * 0.25);
      this.state.dirt = (this.state.dirt || [65, 55, 50, 60]).map(v => Math.min(70, v + dustGain));
      const cont = document.getElementById('btn-continue');
      if (cont) cont.style.display = 'block';
    } catch {}
  }
};

window.App = App;
window.addEventListener('DOMContentLoaded', () => App.init());

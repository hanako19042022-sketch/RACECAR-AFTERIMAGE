const STORAGE_KEY = 'racecar_afterimage_save_v1';
const FEEDBACK_URL = ''; // Сюда вставишь ссылку на Web App из Google Apps Script

function spriteUrl(name) {
  return encodeURIComponent(name);
}

function setSpriteWithFallback(img, candidates) {
  const list = Array.isArray(candidates) ? candidates : [candidates];
  let idx = 0;

  const tryNext = () => {
    if (idx >= list.length) {
      img.classList.remove('visible');
      img.removeAttribute('src');
      return;
    }
    const current = list[idx++];
    img.onerror = () => tryNext();
    img.onload = () => { img.onerror = null; img.classList.add('visible'); };
    img.src = spriteUrl(current);
  };
  tryNext();
}

const STORY = [
  { speaker: 'Рассказчик', text: 'Ночной тест-драйв. Мокрый асфальт и свет фар в тумане.', bg: ['Night_racing_bg.JPEG', 'Night_racing_bg.jpeg', 'Night_racing_bg.jpg'] },
  { speaker: 'Минхо', sprite: { right: ['Minho_smirk.PNG', 'Minho_smirk.png'] }, text: '«Джисон, ты отстаёшь. Боишься мокрого поворота?»' },
  { speaker: 'Джисон', sprite: { left: ['Jisung_determined_grin.PNG', 'Jisung_determined_grin.png'] }, text: '«Мечтай, чемпион. Просто любуюсь твоим задом.»' },
  {
    speaker: 'Лиан',
    sprite: { right: ['Lian_smile.PNG', 'Lian_smile.png'] },
    text: '«Сначала проверим связь. Готов собрать осколки памяти на трассе?»',
    choices: [
      { label: 'Выехать на ночную трассу (Сбор пазлов)', action: () => App.startStoryRace('puzzles', 'night') },
      { label: 'Сначала заглянуть к Камаро в гараж', action: () => Garage.open() }
    ]
  }
];

const App = {
  state: {
    honesty: 50, bond: 50, care: 50,
    dirt: [65, 55, 50, 60],
    checks: { oil: 80, brakes: 75, tires: 90 },
    lastSeen: Date.now(),
    sceneIdx: 0
  },

  init() {
    this.load();
    ThreeEngine.init();

    document.getElementById('btn-new-game').onclick = () => { this.state.sceneIdx = 0; this.save(); this.showScene(0); };
    document.getElementById('btn-continue').onclick = () => this.showScene(this.state.sceneIdx);
    document.getElementById('btn-open-garage').onclick = () => Garage.open();
    document.getElementById('btn-quick-race').onclick = () => this.startStoryRace('puzzles', 'night');
    document.getElementById('btn-quick-chase').onclick = () => this.startStoryRace('chase', 'forest');

    document.getElementById('vn-dialog-click').onclick = (e) => {
      if (e.target.classList.contains('vn-choice-btn')) return;
      const cur = STORY[this.state.sceneIdx];
      if (cur && cur.choices) return;
      if (this.state.sceneIdx + 1 < STORY.length) {
        this.state.sceneIdx++; this.save(); this.showScene(this.state.sceneIdx);
      } else {
        this.goTo('feedback');
      }
    };

    window.addEventListener('keydown', (e) => {
      if (!Race.playing) return;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') Race.lane = Math.max(0, Race.lane - 1);
      else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') Race.lane = Math.min(2, Race.lane + 1);
      else if (e.code === 'Space') Race.krugerStrike();
    });
    document.getElementById('btn-kruger').onclick = () => Race.krugerStrike();

    document.getElementById('three-canvas').addEventListener('pointerdown', (e) => {
      if (ThreeEngine.mode === 'race' && Race.playing) {
        if (e.clientX < window.innerWidth / 2) Race.lane = Math.max(0, Race.lane - 1);
        else Race.lane = Math.min(2, Race.lane + 1);
      } else if (ThreeEngine.mode === 'garage') {
        Garage.scrub();
      }
    });
  },

  goTo(name) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById('screen-' + name).classList.add('active');
    if (name !== 'race-hud' && name !== 'garage-hud') ThreeEngine.mode = 'idle';
  },

  showScene(idx) {
    const s = STORY[idx]; if (!s) return;
    this.goTo('vn');
    document.getElementById('vn-honesty').textContent = String(this.state.honesty);
    document.getElementById('vn-bond').textContent = String(this.state.bond);
    document.getElementById('vn-care').textContent = String(this.state.care);

    if (s.bg) {
      const bgList = Array.isArray(s.bg) ? s.bg : [s.bg];
      const bgEl = document.getElementById('vn-bg');
      let bi = 0;
      const tryBg = () => {
        if (bi >= bgList.length) return;
        const url = spriteUrl(bgList[bi++]);
        const probe = new Image();
        probe.onload = () => { bgEl.style.backgroundImage = `url('${url}')`; };
        probe.onerror = tryBg;
        probe.src = url;
      };
      tryBg();
    }

    document.getElementById('vn-speaker').textContent = s.speaker;
    document.getElementById('vn-text').textContent = s.text;

    ['left', 'center', 'right'].forEach(side => {
      const img = document.getElementById('sprite-' + side);
      const src = s.sprite && s.sprite[side];
      if (src) setSpriteWithFallback(img, src);
      else { img.classList.remove('visible'); img.removeAttribute('src'); }
    });

    const ch = document.getElementById('vn-choices');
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
    document.getElementById('vn-next-hint').style.display = s.choices ? 'none' : 'block';
  },

  startStoryRace(type, biome) {
    Race.start({
      type, biome,
      onEnd: (res) => {
        this.goTo('race-result');
        document.getElementById('res-title').textContent = res.win ? 'Заезд завершён!' : 'Сход с трассы';
        document.getElementById('res-desc').textContent = res.type === 'puzzles'
          ? `Собрано фрагментов: ${res.puzzles} из ${res.target}. Как поступишь с этим воспоминанием?`
          : (res.usedKruger ? 'Ты выбил фрагмент ударом «Крюгера». Рассказать Минхо всю правду?' : 'Чистый обгон! Фрагмент у тебя.');

        const wrap = document.getElementById('res-choices');
        wrap.innerHTML = `
          <button class="btn btn-primary" onclick="App.afterChoice('show')">Показать правду (+Честность)</button>
          <button class="btn btn-secondary" onclick="App.afterChoice('hide')">Скрыть боль (+Сближение)</button>
          <button class="btn btn-danger" onclick="App.goTo('menu')">В меню</button>
        `;
      }
    });
  },

  afterChoice(mode) {
    if (mode === 'show') { this.state.honesty = Math.min(100, this.state.honesty + 12); this.state.bond = Math.max(0, this.state.bond - 6); }
    else { this.state.honesty = Math.max(0, this.state.honesty - 10); this.state.bond = Math.min(100, this.state.bond + 10); }
    this.save();
    this.goTo('feedback');
  },

  async sendFeedback() {
    const text = document.getElementById('feedback-input').value.trim();
    const st = document.getElementById('feedback-status');
    if (!text) { st.textContent = 'Напиши хоть пару слов!'; return; }
    if (!FEEDBACK_URL) { st.textContent = 'Сохранено локально (подключи Google Apps Script URL в game.js).'; return; }
    try {
      await fetch(FEEDBACK_URL, { method: 'POST', mode: 'no-cors', body: JSON.stringify({ text, ...this.state }) });
      st.textContent = 'Отправлено автору! Спасибо.';
    } catch {
      st.textContent = 'Ошибка сети, попробуй позже.';
    }
  },

  save() {
    this.state.lastSeen = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
  },

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      Object.assign(this.state, saved);
      const minsAway = Math.min(120, Math.floor((Date.now() - (saved.lastSeen || Date.now())) / 60000));
      const dustGain = Math.floor(minsAway * 0.25);
      this.state.dirt = this.state.dirt.map(v => Math.min(70, v + dustGain));
      document.getElementById('btn-continue').style.display = 'block';
    } catch {}
  }
};

window.addEventListener('DOMContentLoaded', () => App.init());

// chapter1.js — Пролог «Осколки под капотом» + Глава 1 «Не оторви колёса»
// Полностью совместим с обновлёнными index.html и race3d.js (VN, Garage, Race, App).
// Подключается в index.html ПОСЛЕ <script src="race3d.js"></script>:
//   <script src="chapter1.js"></script>

const CHAPTER_1_ASSETS = {
  bg: {
    black: null,
    hospital: 'hospital',           // Hospital_bg.JPEG
    hospitalRoom: 'hospitalRoom',   // Hospital_room_bg.JPEG
    garage: 'garage',               // Garage_bg.JPEG
    trackNight: 'trackNight',       // Racetrack_night_bg.JPEG
    trackDay: 'trackDay',           // Racetrack_day_bg.JPEG
  },
  sprites: {
    // Замени имена файлов на свои, если они отличаются — массив сработает как fallback
    jisung: ['Jisung.PNG', 'Jisung.png', 'jisung.png'],
    minho: ['Minho.PNG', 'Minho.png', 'minho.png'],
    lian: ['Lian.PNG', 'Lian.png', 'lian.png'],
    doctor: ['Doctor.PNG', 'Doctor.png', 'doctor.png'],
  },
};

const CHAPTER_1_SCRIPT = {
  '0.1': {
    bg: 'black',
    sprites: {},
    lines: [
      { speaker: 'Рассказчик', text: 'У них был договор. Негласный, но железный: после того как Toronto Dangerous Speed выкупил старую трассу и начал готовиться к сезону GT, больше никакой грязной езды, никаких тайн и никакой крови на асфальте.' },
      { bg: 'trackNight', speaker: 'Рассказчик', text: 'На первом ночном тест-драйве шёл мелкий осенний дождь. Чёрный Камаро — новая, пересобранная копия той самой машины, которую Минхо собрал по подобию GT3 — шёл впереди, рассекая туман фарами.' },
      { speaker: 'Минхо', stage: 'рация, спокойно, с лёгкой усмешкой', text: 'Джисон, ты отстаёшь. Боишься мокрого поворота?' },
      { speaker: 'Джисон', stage: 'за рулём изумрудного Астон Мартина, ухмыляется', text: 'Мечтай, чемпион. Просто любуюсь твоим задом. Давай на петле встретимся.' },
      { speaker: 'SFX', text: '[Резкий металлический треск. Скрежет тормозов, которые не сработали. В рации — короткий выдох Минхо и оглушительный грохот удара о стальное ограждение.]' },
      { speaker: 'Джисон', stage: 'голос срывается', text: 'Минхо?! Минхо, отвечай! БЛЯТЬ, ОТВЕЧАЙ!' },
      { bg: 'black', speaker: 'SFX', text: '[Вспышка белого света. Затемнение.]' },
    ],
    next: '0.2',
  },

  '0.2': {
    bg: 'hospital',
    sprites: { left: 'jisung', right: 'doctor' },
    lines: [
      { speaker: 'Рассказчик', text: 'Прошло три дня. За эти три дня Джисон спал от силы часа четыре — и то в кресле у палаты, боясь, что если закроет глаза, то снова проснётся в той самой ночи на трассе.' },
      { speaker: 'Рассказчик', text: 'Врач вышел из палаты, поправил очки и устало выдохнул.' },
      { speaker: 'Врач', text: 'Угрозы жизни нет. Переломов минимум, но удар головой пришёлся неудачно. У мистера Ли... ретроградная амнезия.' },
      { speaker: 'Джисон', stage: 'резко поднимается, стаканчик мнётся в ладони', text: 'В смысле? Он… что он забыл?' },
      { speaker: 'Врач', text: 'Последние несколько лет. Он помнит детство, семью, помнит базовые навыки — даже знает, что он автогонщик. Но новый клуб, аварии, последние соревнования и… боюсь, людей, с которыми он сблизился за это время, — всё стёрлось.' },
      { speaker: 'Мысли Джисона', text: 'Несколько лет. Значит, ни TDS. Ни ралли в Альберте. Ни меня.' },
      { speaker: 'Врач', stage: 'кладёт руку ему на плечо', text: 'Не давите на него. Резкий стресс или попытки «заставить вспомнить» через боль могут сделать только хуже. Дайте ему зацепки — фотографии, вещи, знакомые места. Пусть его память возвращается сама.' },
    ],
    choices: [
      {
        label: '«Я сделаю всё, чтобы он вспомнил. Даже если придётся рассказать ему то, за что он меня снова возненавидит.»',
        effects: { honesty: +2, bond: 0 },
        next: '0.3',
      },
      {
        label: '«Я буду рядом. Пусть он помнит только хорошее — хватит с него грязи.»',
        effects: { bond: +2, honesty: -1 },
        next: '0.3',
      },
    ],
  },

  '0.3': {
    bg: 'hospitalRoom',
    sprites: { left: 'jisung', right: 'minho' },
    lines: [
      { speaker: 'Рассказчик', text: 'Когда Джисон зашёл, Минхо даже не вздрогнул. Он просто повернул голову и смерил его тем самым взглядом — холодным, изучающим, до боли знакомым. Но в этом взгляде не было ни капли тепла, к которому Джисон так успел привыкнуть.' },
      { speaker: 'Минхо', stage: 'ровным, почти чужим голосом', text: 'Врач сказал, ты три дня не уходил. Мы знакомы?' },
      { speaker: 'Джисон', stage: 'замирает в дверях, пытается выдавить улыбку', text: 'Можно и так сказать. Меня зовут Джисон. Мы… гоняем за один клуб. Toronto Dangerous Speed.' },
      { speaker: 'Минхо', stage: 'хмурится, глядя на его футболку', text: 'Не помню такого клуба. И тебя тоже. — У тебя взгляд, будто я тебе должен. Или будто я тебя бросил.' },
      { speaker: 'Джисон', stage: 'подходит ближе, тихо', text: 'Ты меня не бросал, Минхо. Просто… врезался в отбойник. Как идиот.' },
      { speaker: 'Минхо', stage: 'уголок губ едва заметно дёргается — старый рефлекс', text: 'Не могу поверить, что я врезался по своей вине.' },
      { speaker: 'Мысли Джисона', text: 'А вот и первый вопрос, который крутится у меня в башке с той ночи: а правда ли по своей?' },
    ],
    next: '0.4',
  },

  '0.4': {
    bg: 'garage',
    sprites: { center: 'jisung' },
    lines: [
      { speaker: 'Рассказчик', text: 'Вчера Минхо отпустили под присмотр в апартаменты клуба. Когда Джисон попытался показать ему фото его машины, Минхо лишь пожал плечами: «Симпатичная. Но зачем мне Камаро? На трассе на такой тяжело.» Тогда Джисон просто спустился в гараж.' },
      { speaker: 'Мысли Джисона', text: 'Я же сам ржал над этой «рухлядью». Называл её ведром с болтами. Говорил, что он трясётся над ней, как над ребёнком. А теперь вот сижу на холодном полу с тряпкой и полиролью, лишь бы на её капоте не осталось ни одной царапины.' },
    ],
    action: {
      type: 'garage',
      next: '0.4_lian',
    },
  },

  '0.4_lian': {
    bg: 'garage',
    sprites: { left: 'jisung', right: 'lian' },
    lines: [
      { speaker: 'Незнакомый голос', stage: 'мягкий, чуть застенчивый', text: 'Эй… ты всё ещё не спишь?' },
      { speaker: 'Рассказчик', text: 'Джисон оборачивается. В дверях стоит Лиан — молодой механик, который устроился в TDS пару месяцев назад, как раз перед выходом в GT. Невысокий, с вечно растрёпанными волосами, в заляпанной маслом толстовке и с тёплой, немного неловкой улыбкой.' },
      { speaker: 'Лиан', stage: 'протягивает два стаканчика из автомата', text: 'Я подумал, ты тут замёрзнешь. Взял чёрный, без сахара — как ты любишь.' },
      { speaker: 'Джисон', stage: 'принимает кофе, удивлённо моргает', text: 'О… спасибо, чувак. Не ожидал, что кто-то ещё в гараже торчит.' },
      { speaker: 'Лиан', stage: 'садится на корточки рядом с Камаро', text: 'Не могу поверить, что с ней такое случилось. Я ведь… ну, до того, как пришёл сюда, я пересматривал все старые гонки Ли Минхо. Он тогда был просто машиной. Непобедимым. Ледяным.' },
      { speaker: 'Джисон', stage: 'тихо фыркает', text: 'Он и сейчас бывает занудой. Просто… стал мягче.' },
      { speaker: 'Лиан', stage: 'встаёт, отряхивает колени', text: 'Да. Заметно. — Кстати, я проверил тормозную систему. Там… странный износ. Не похоже на обычный сбой. Но Чан сказал пока не поднимать панику, чтобы не спугнуть спонсоров.' },
      { speaker: 'Джисон', stage: 'напрягается, сжимает стаканчик', text: 'Что значит «странный»?' },
      { speaker: 'Лиан', stage: 'быстро отводит взгляд, смущённо потирает шею', text: 'Да так, наверное, я просто перестраховываюсь. Я ж всего лишь стажёр-механик, откуда мне знать. Но если хочешь — я помогу тебе её залатать. А ты пока… отдохни.' },
    ],
    choices: [
      {
        label: '«Нет. Я сам. Никто, кроме нас с Минхо, не должен её трогать.»',
        effects: { bond: +1 },
        flags: { lianSoftTrust: false },
        next: '0.4_outro',
      },
      {
        label: '«Спасибо, Лиан. Ты реально выручаешь — я тут скоро с ума сойду один.»',
        effects: { bond: 0, honesty: 0 },
        flags: { lianSoftTrust: true },
        next: '0.4_outro',
      },
    ],
  },

  '0.4_outro': {
    bg: 'garage',
    sprites: { center: 'jisung' },
    lines: [
      { speaker: 'Рассказчик', text: 'Лиан ещё минуту постоял рядом, пожелал спокойной ночи и тихо вышел из гаража. Когда за ним закрылась дверь, Джисон снова повернулся к чёрной машине.' },
      { speaker: 'Джисон', stage: 'шёпотом', text: 'Не волнуйся, малышка. Я тебя соберу. А потом мы заставим этого придурка вспомнить, почему он тебя так любил.' },
      { bg: 'black', speaker: '???', text: '[В кармане Лиана, уже в коридоре, загорается телефон: «Контакт установлен? Как он?» — «Он держится на последнем издыхании. Скоро Минхо сам увидит, кто такой Крюгер.»]' },
    ],
    next: '1.1',
  },

  '1.1': {
    bg: 'trackNight',
    sprites: { center: 'jisung' },
    lines: [
      { speaker: 'Рассказчик', text: 'Врач сказал просто: «Не давите. Дайте ему зацепки». И Джисон поехал туда, где они оба когда-то научились дышать — на пустую ночную трассу.' },
    ],
    action: {
      type: 'race',
      raceType: 'puzzles',
      biome: 'night',
      next: '1.2',
    },
  },

  '1.2': {
    bg: 'trackDay',
    sprites: { left: 'jisung', right: 'minho' },
    lines: [
      { speaker: 'Рассказчик', text: 'Джисон неловко ставит перед Минхо горячий кофе и открывает первый файл — запись с камер автодрома.' },
      { speaker: 'Флешбэк', text: 'Запах резины, шум толпы. Джисон только что проехал шесть кругов на «Зелёнке» — без шлема, против часовой стрелки. Минхо стоит в стороне: «Это было смело. И тупо.» — «А ты просто очередной выскочка. Не оторви колёса, Крюгер.»' },
      { speaker: 'Минхо', stage: 'хмурится, глядя на экран', text: 'Я был таким… заносчивым?' },
    ],
    choices: [
      {
        label: '«Не заносчивым. Просто не терпел, когда лезут к твоей машине. Ну и я сам был редкостным придурком.»',
        effects: { honesty: +1, bond: +1 },
        reply: { speaker: 'Минхо', text: 'Звучит правдоподобно. Значит, я хотя бы в людях не ошибался.' },
        next: '1.3',
      },
      {
        label: '«Ты был холодным, но чертовски красивым. Я с первой секунды решил, что выведу тебя из себя.»',
        effects: { bond: +2, honesty: 0 },
        reply: { speaker: 'Минхо', text: 'Флиртуешь с человеком с амнезией? Низко, Крюгер. Даже для тебя.' },
        next: '1.3',
      },
      {
        label: '«Ты сразу меня возненавидел, и я ответил тем же. Мы оба тогда хотели друг другу глотки перегрызть.»',
        effects: { honesty: +2, bond: -1 },
        reply: { speaker: 'Минхо', text: 'Чудесно. И зачем ты тогда сидишь здесь и приносишь мне кофе? Хочешь закончить начатое?' },
        next: '1.3',
      },
    ],
  },

  '1.3': {
    bg: 'hospitalRoom',
    sprites: { left: 'jisung', right: 'minho' },
    lines: [
      { speaker: 'Минхо', text: 'Врачи сказали, что это не от аварии. Но я не помню, откуда они.' },
      { speaker: 'Рассказчик', text: 'У Джисона внутри всё сжимается. Он мог бы соврать, сказать, что это просто старая рана — и закрыть тему. Но осколок в кармане буквально жжёт пальцы.' },
      { speaker: 'Флешбэк', text: 'Шум ночного города за окном. Минхо проводит пальцем по ожогу на спине Джисона: «Не логичнее было бы спрятать его под татуировками?» Джисон касается шрама на щеке Минхо: «Шрамы не создают нас, но они рассказывают историю. Мне нравятся твои шрамы.» — «А мне твои.»' },
    ],
    choices: [
      {
        label: 'Рассказать всё: как на самом деле появились шрамы и что он сам считает их красивыми.',
        effects: { honesty: +2, bond: +1 },
        reply: { speaker: 'Минхо', text: 'Звучит как больная зависимость. Но… спасибо, что не соврал. Я терпеть не могу, когда меня жалеют.' },
        next: '1.4',
      },
      {
        label: 'Сказать только красивую часть («Мы оба побиты жизнью, но нам нравилось быть такими вместе»).',
        effects: { bond: +2, honesty: -1 },
        reply: { speaker: 'Минхо', text: 'Слишком гладко, как в дешёвом кино. Ты что-то недоговариваешь, и меня это бесит.' },
        next: '1.4',
      },
    ],
  },

  '1.4': {
    bg: 'hospitalRoom',
    sprites: { center: 'jisung' },
    lines: [
      { speaker: 'Рассказчик', text: 'Джисон стоит у двери с тёмным осколком в руке. Он знает, что это воспоминание разозлит Минхо — но если скрыть его сейчас, позже это ударит в разы сильнее.' },
    ],
    choices: [
      {
        label: 'ПОКАЗАТЬ тёмное воспоминание («Ночь у Камаро»)',
        effects: { honesty: +3, bond: -2 },
        flags: { darkShardShown: true },
        next: '1.4_shown',
      },
      {
        label: 'СКРЫТЬ и сказать, что осколок пустой / повреждён',
        effects: { bond: +2, honesty: -3 },
        flags: { darkShardShown: false },
        next: '1.4_hidden',
      },
    ],
  },

  '1.4_shown': {
    bg: 'trackNight',
    sprites: { left: 'jisung', right: 'minho' },
    lines: [
      { speaker: 'Флешбэк', text: 'Ночная трасса. Чёрный Камаро стоит поперёк дороги. Минхо в ярости вытаскивает Джисона: «Меня рвало. Я пью таблетки от укачивания и должен спать. А ты всю ночь прыгал по кровати за стенкой и орал!» Драка, кровь на губе — и в конце Джисон отталкивает Минхо от фар чужой машины.' },
      { bg: 'hospitalRoom', speaker: 'Минхо', stage: 'вскакивает с кровати', text: 'Подожди. Стоп. Во-первых — ты, блять, толкал кровать и орал за стенкой просто чтобы меня позлить?! Из-за тебя меня вывернуло на трассе?!' },
      { speaker: 'Джисон', stage: 'виновато чешет затылок', text: 'Ну… технически я думал, что это будет смешно.' },
      { speaker: 'Минхо', stage: 'раздражённо проводит рукой по лицу', text: 'Ты ненормальный. А во-вторых… ты смеялся, когда я тебя бил. Ты сам нарывался. Что с тобой вообще не так?!' },
    ],
    choices: [
      {
        label: '«Мне тогда не хватало адреналина и контроля. Я был психом, Минхо. Но я оттолкнул тебя от фар, потому что не мог позволить тебе пострадать.»',
        effects: { honesty: +1, bond: +1 },
        flags: { darkShardReply: 'A' },
        next: '1_end',
      },
      {
        label: '«Ну зато я сейчас с твоей Камаро пылинки сдуваю, квиты?»',
        effects: { bond: -1, honesty: 0 },
        flags: { darkShardReply: 'B' },
        next: '1_end',
      },
    ],
  },

  '1.4_hidden': {
    bg: 'hospitalRoom',
    sprites: { left: 'jisung', right: 'minho' },
    lines: [
      { speaker: 'Джисон', stage: 'убирает осколок в карман', text: 'Там… ничего важного. Просто шум и помехи. Пойдём лучше спать.' },
      { speaker: 'Минхо', stage: 'мягко улыбается впервые за вечер', text: 'Ладно. Спасибо, что сидишь со мной. Мне почему-то… спокойно рядом с тобой.' },
      { speaker: 'Мысли Джисона', text: 'Он улыбается. Он не злится. Наверное, я всё делаю правильно.' },
      { bg: 'black', speaker: '???', text: '[Где-то на этаже щёлкает чужой телефон — Лиан сохраняет копию видеозаписи «Ночи у Камаро» в папку «Компромат».]' },
    ],
    next: '1_end',
  },

  '1_end': {
    bg: 'black',
    sprites: {},
    lines: [
      { speaker: 'Система', text: 'Конец Главы 1 «Не оторви колёса». Автосохранение выполнено.' },
    ],
    action: { type: 'feedback' },
  },
};

const Chapter1Runner = {
  sceneId: '0.1',
  lineIdx: 0,
  waitingChoice: false,

  applyBg(bgKey) {
    const bgEl = document.getElementById('vn-bg');
    if (!bgEl) return;
    if (!bgKey || bgKey === 'black') {
      bgEl.style.backgroundImage = 'none';
      bgEl.style.backgroundColor = '#05070e';
      return;
    }
    bgEl.style.backgroundColor = '#05070e';
    if (window.VN?.setBackground) {
      window.VN.setBackground(CHAPTER_1_ASSETS.bg[bgKey] || bgKey);
    }
  },

  applySprites(map = {}) {
    if (!window.VN?.showSprites) return;
    const resolve = (key) => (key ? (CHAPTER_1_ASSETS.sprites[key] || key) : null);
    window.VN.showSprites({
      left: resolve(map.left),
      center: resolve(map.center),
      right: resolve(map.right),
    });
  },

  updateStatsHUD() {
    const st = window.App?.state || { honesty: 50, bond: 50, care: 50 };
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
    set('vn-honesty', st.honesty);
    set('vn-bond', st.bond);
    set('vn-care', st.care);
  },

  applyEffects(effects = {}, flags = {}) {
    if (!window.App?.state) return;
    const st = window.App.state;
    const clamp = (v) => Math.max(0, Math.min(100, v));
    if (effects.honesty) st.honesty = clamp((st.honesty ?? 50) + effects.honesty);
    if (effects.bond) st.bond = clamp((st.bond ?? 50) + effects.bond);
    if (effects.care) st.care = clamp((st.care ?? 50) + effects.care);
    st.flags = { ...(st.flags || {}), ...flags };
    window.App.save?.();
    this.updateStatsHUD();
  },

  start(sceneId = '0.1') {
    this.sceneId = sceneId;
    this.lineIdx = 0;
    this.waitingChoice = false;
    window.App?.goTo?.('vn');
    this.updateStatsHUD();
    this.renderScene();
  },

  renderScene() {
    const scene = CHAPTER_1_SCRIPT[this.sceneId];
    if (!scene) return;
    this.applyBg(scene.bg);
    this.applySprites(scene.sprites || {});
    this.lineIdx = 0;
    this.waitingChoice = false;
    const chBox = document.getElementById('vn-choices');
    if (chBox) chBox.innerHTML = '';
    const hint = document.getElementById('vn-next-hint');
    if (hint) hint.style.display = 'block';
    this.renderLine();
  },

  renderLine() {
    const scene = CHAPTER_1_SCRIPT[this.sceneId];
    if (!scene) return;
    const line = scene.lines[this.lineIdx];
    const spEl = document.getElementById('vn-speaker');
    const txEl = document.getElementById('vn-text');
    const chBox = document.getElementById('vn-choices');
    const hint = document.getElementById('vn-next-hint');

    if (!line) {
      if (scene.choices?.length) {
        this.waitingChoice = true;
        if (hint) hint.style.display = 'none';
        if (chBox) {
          chBox.innerHTML = '';
          scene.choices.forEach((ch) => {
            const btn = document.createElement('button');
            btn.className = 'btn btn-secondary';
            btn.textContent = ch.label;
            btn.onclick = (e) => {
              e.stopPropagation();
              this.applyEffects(ch.effects, ch.flags);
              chBox.innerHTML = '';
              this.waitingChoice = false;
              if (ch.reply) {
                if (spEl) spEl.textContent = ch.reply.speaker || '';
                if (txEl) txEl.textContent = ch.reply.text || '';
                if (hint) hint.style.display = 'block';
                const box = document.getElementById('vn-dialog-click');
                const onceNext = () => {
                  box?.removeEventListener('click', onceNext);
                  this.goNext(ch.next);
                };
                box?.addEventListener('click', onceNext);
              } else {
                this.goNext(ch.next);
              }
            };
            chBox.appendChild(btn);
          });
        }
        return;
      }

      if (scene.action) {
        if (scene.action.type === 'garage' && window.Garage) {
          window.Garage.open();
          // Добавляем аккуратную кнопку возврата в новеллу, если её ещё нет
          let backBtn = document.getElementById('btn-garage-to-story');
          if (!backBtn) {
            backBtn = document.createElement('button');
            backBtn.id = 'btn-garage-to-story';
            backBtn.className = 'btn btn-primary btn-sm';
            backBtn.style.cssText = 'position:fixed;bottom:14px;right:14px;z-index:60;';
            backBtn.textContent = 'Продолжить сюжет ▸';
            document.body.appendChild(backBtn);
          }
          backBtn.style.display = 'inline-block';
          backBtn.onclick = () => {
            backBtn.style.display = 'none';
            this.applyEffects({ care: +15 });
            this.start(scene.action.next);
          };
          return;
        }
        if (scene.action.type === 'race' && window.Race) {
          window.Race.start({
            type: scene.action.raceType || 'puzzles',
            biome: scene.action.biome || 'night',
            onEnd: () => {
              this.start(scene.action.next);
            },
          });
          return;
        }
        if (scene.action.type === 'feedback') {
          window.App?.goTo?.('feedback');
          return;
        }
      }

      if (scene.next) this.goNext(scene.next);
      return;
    }

    if (line.bg) this.applyBg(line.bg);
    if (line.sprites) this.applySprites(line.sprites);
    if (spEl) spEl.textContent = line.stage ? `${line.speaker} (${line.stage})` : (line.speaker || '');
    if (txEl) txEl.textContent = line.text || '';
  },

  advance() {
    if (this.waitingChoice) return;
    this.lineIdx++;
    this.renderLine();
  },

  goNext(nextId) {
    if (!nextId) return;
    this.sceneId = nextId;
    this.renderScene();
  },
};

window.Chapter1Runner = Chapter1Runner;

window.addEventListener('DOMContentLoaded', () => {
  const newGameBtn = document.getElementById('btn-new-game');
  if (newGameBtn) {
    // Переопределяем стандартный переход на пустой экран VN
    newGameBtn.onclick = () => Chapter1Runner.start('0.1');
  }

  const dialogClick = document.getElementById('vn-dialog-click');
  dialogClick?.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    Chapter1Runner.advance();
  });
});

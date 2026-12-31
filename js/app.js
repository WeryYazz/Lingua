/* lingua — Учить турецкий
   Приложение на чистом HTML/CSS/JS, работает без сервера и интернета.
   Всё хранится в localStorage. Данные: js/data-words.js, js/data-lessons.js. */

(function () {
  'use strict';

  const WORDS = (window.WORDS || []).map(w => ({ tr: w[0], ru: w[1], trn: w[2], lvl: w[3] || 1, note: w[4] || '' }));
  const LESSONS = window.LESSONS || [];

  const STORE_BASE = 'lingua_tr_v1';
  function storeKey() { const u = window.AUTH && window.AUTH.current(); return u ? STORE_BASE + ':' + u.login : STORE_BASE; }
  const DEFAULT_SETTINGS = {
    brand: 'lingua',
    title: 'Учить турецкий',
    sub: 'Не просто запоминай. Понимай и используй.',
    kicker: 'СЛОВО ЗА СЛОВОМ',
    heroKicker: 'ТВОЁ ЕЖЕДНЕВНОЕ ОТКРЫТИЕ',
    heroTitle: 'Merhaba!\nМир ближе, чем кажется.',
    heroText: 'Один язык. Тысячи возможностей.\nНачни с нескольких слов сегодня.',
    accent: '#e5385a',
    bg: '#12090c',
    panel: '#1b1116',
    text: '#f4ecef',
    panelOpacity: 82,
    panelBlur: 6,
    heroImage: '',
    bgImage: '',
    radius: 16,
    dailyGoal: 10
  };

  let S = load();

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(storeKey()) || 'null');
      if (raw && typeof raw === 'object') return Object.assign(blank(), raw);
    } catch (e) {}
    return blank();
  }
  function blank() {
    return {
      progress: {},      // tr -> {ok: 0..5, bad: 0}
      seen: {},          // tr -> {ok, bad}
      stats: { answered: 0, correct: 0, days: {}, sessions: 0 },
      custom: [],        // [{tr, ru, trn}]
      mistakes: {},      // ключ -> {text, answer, kind, count}
      settings: Object.assign({}, DEFAULT_SETTINGS),
      plan: { date: todayStr(), goal: 10, done: 0 },
      lessonProgress: {}, // "lesson|block|n" -> {ok, tries}
      lessonOverrides: {}, // "lesson|block" -> refreshed task set
      friends: []         // [{login, learned, acc, streak, date}]
    };
  }
  function save() { try { localStorage.setItem(storeKey(), JSON.stringify(S)); } catch (e) {} }
  function todayStr() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  /* ---------- утилиты ---------- */
  const $ = (sel, el) => (el || document).querySelector(sel);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const trLower = s => String(s).replace(/İ/g, 'i').replace(/I/g, 'ı').toLocaleLowerCase('tr');
  function norm(s) {
    return trLower(String(s).replace(/[.,!?;:()«»"'—–-]/g, ' ')).replace(/\s+/g, ' ').trim();
  }
  function shuffle(a) { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; }

  /* ---------- данные словаря ---------- */
  function allWords() { return WORDS.concat(S.custom.map(w => ({ tr: w.tr, ru: w.ru, trn: w.trn || '', note: w.note || '', lvl: 4, custom: true }))); }
  function tiers() {
    const all = allWords();
    const t = [1, 2, 3].map(lvl => ({ lvl, words: all.filter(w => w.lvl === lvl) }));
    t.push({ lvl: 4, custom: true, words: all.filter(w => w.custom) });
    return t;
  }
  function wordState(w) { return S.progress[w.tr] || { ok: 0, bad: 0 }; }
  function mastered(w) { return wordState(w).ok >= 5; }
  const NUMERIC_WORDS = new Set(['bir','iki','üç','dört','beş','altı','yedi','sekiz','dokuz','on','yirmi','otuz','kırk','elli','altmış','yetmiş','seksen','doksan','yüz','bin','milyon','миллиард']);
  function isNumericWord(w) { return /^[0-9]+([.,][0-9]+)?$/.test(w.tr) || NUMERIC_WORDS.has(trLower(w.tr)) || /^(один|два|три|четыре|пять|шесть|семь|восемь|девять|десять|двадцать|тридцать|сорок|пятьдесят|сто|тысяча|миллион|миллиард)$/.test(String(w.ru).toLocaleLowerCase('ru')); }
  const WORD_NOTES = {
    ile: 'Обычно значит «с, вместе с» и указывает на спутника или средство: arkadaşla — «с другом», otobüsle — «на автобусе». Отдельное ile часто присоединяется к слову как -le/-la. Это не русское «с» во всех значениях: для происхождения «из» используется другой падеж',
    de: 'Частица добавляет значение «тоже, также»: Ben de geliyorum — «Я тоже иду». Пишется отдельно, когда это частица. Не путай с окончанием местного падежа -de/-da, которое пишется слитно: evde — «дома»',
    da: 'Может быть отдельной частицей «тоже» либо окончанием местного падежа «в/на». Частица пишется отдельно: Ben de. Падежное окончание пишется слитно: evde — «в доме»; после глухих согласных принимает форму -ta/-te',
    baba: 'Означает «отец, папа» и употребляется как название члена семьи или при обращении. Для нейтрального «отец» подходит baba, а «папа» передаёт более разговорный или близкий тон',
    için: 'Означает «для, ради» и обычно ставится после слова или местоимения: senin için — «для тебя», çocuklar için — «для детей». Не заменяет автоматически русские «за» и «из-за»: значение зависит от сочетания',
    gibi: 'Сравнительная послеложная форма «как, подобно». Ставится после слова: çocuk gibi — «как ребёнок», senin gibi — «как ты». Не ставится перед определяемым словом, как русское «как» в начале сравнения',
    kadar: 'Означает предел или меру: «до, вплоть до, настолько». Обычно следует за словом: akşama kadar — «до вечера», senin kadar — «настолько, как ты». Конкретный перевод зависит от сочетания',
    bir: 'Основное значение — «один», но перед существительным bir также часто работает как неопределённый артикль «какой-то/один»: bir kitap — «книга, одна книга». Само по себе число обычно не требует отдельного окончания',
    'с': 'В русском предлог «с» имеет несколько значений: совместность («с другом»), средство («писать ручкой») и начало движения («с улицы»). В турецком это разные конструкции: ile/-le, творительный способа или исходный падеж -dan/-den',
    'в': 'Русский предлог «в» выражает место или направление: «в доме» / «в дом». В турецком обычно используется местный падеж -da/-de для места и дательный -a/-e для направления; выбор зависит от смысла',
    'тоже, также': 'Добавляет значение «также, и ещё». В турецком частица de/da пишется отдельно от слова: Ben de — «я тоже». Не путай её с одноимённым слитным окончанием местного падежа',
    'отец': 'Нейтральное название мужчины-родителя. В разговорной речи часто говорят «папа»; по-турецки обычно baba. Слово не требует специального предлога, а отношения в предложении показываются падежом или притяжательным окончанием'
  };
  function wordGuideText(w) {
    if (w.note) return w.note;
    const exact = WORD_NOTES[trLower(w.tr)] || WORD_NOTES[String(w.ru).toLocaleLowerCase('ru')];
    if (exact) return exact;
    const source = String(w.tr), meaning = String(w.ru);
    if (/(mak|mek)$/i.test(source)) return `Это глагол со значением «${meaning}». В словаре дана начальная форма; в предложении к основе добавляются окончания времени и лица, а отрицание обычно образуется суффиксом -ma/-me`;
    if (/(ать|ять|еть|ить|ыть|уть|ти)$/i.test(meaning)) return `Это глагол «${meaning}». Здесь указана начальная форма; в русском предложении глагол изменяется по лицу, времени и числу. Турецкий перевод тоже меняет форму по времени и лицу`;
    if (/(ый|ий|ой|ая|яя|ое|ее|ые|ие)(,|$)/i.test(meaning)) return `Обозначает признак «${meaning}». Турецкое прилагательное обычно ставится перед существительным и, в отличие от русского, не согласуется с ним по роду и числу`;
    if (/ly|ce|ca|ça|çe$/i.test(source)) return `Обычно описывает способ или степень действия («${meaning}»). В турецком такие слова часто образуются суффиксом -ca/-ce; конкретное значение проверяй по сочетанию в предложении`;
    return `Основное значение — «${meaning}». Обычно это слово употребляется именно в этом значении; точный перевод зависит от контекста и соседних слов. Если рядом есть суффикс или послелог, он может уточнять роль слова в предложении`;
  }
  function wordGuideMarkup(w) {
    if (isNumericWord(w)) return '';
    return `<div class="word-guide"><div class="word-guide-title">Шпаргалка к слову</div><div>${esc(wordGuideText(w))}</div></div>`;
  }
  function pageLearned() {
    const learned = allWords().filter(mastered);
    $('#view').innerHTML = `<h3 class="sect">Выучено</h3><div class="panel">${learned.length ? learned.map(w => `<div class="row learned-row"><div><b>${esc(w.tr)}</b><div class="small">${esc(w.ru)}${w.trn ? ' · [' + esc(w.trn) + ']' : ''}</div>${wordGuideMarkup(w)}</div><span class="small">5/5</span></div>`).join('') : '<div class="empty">Пока нет выученных слов</div>'}</div>`;
  }
  function tierMastered(t) { return t.words.filter(mastered).length; }
  function tierUnlocked(t) {
    if (t.custom || t.lvl === 1) return true;
    const prev = tiers().find(x => x.lvl === t.lvl - 1);
    return prev ? tierMastered(prev) >= prev.words.length : false;
  }

  /* ---------- шапка/стиль ---------- */
  function applySettings() {
    const s = S.settings;
    $('#siteTitle').textContent = s.title;
    $('#siteSub').textContent = s.sub;
    $('#heroKicker').textContent = s.kicker;
    $('#brandName').innerHTML = esc(s.brand) + '<span class="dot">.</span>';
    const root = document.documentElement.style;
    root.setProperty('--accent', s.accent || DEFAULT_SETTINGS.accent);
    root.setProperty('--bg', s.bg || DEFAULT_SETTINGS.bg);
    root.setProperty('--panel', s.panel || DEFAULT_SETTINGS.panel);
    root.setProperty('--text', s.text || DEFAULT_SETTINGS.text);
    root.setProperty('--glass-alpha', (Number(s.panelOpacity) || 82) / 100);
    root.setProperty('--glass-blur', (Number(s.panelBlur ?? 6)) + 'px');
    if (s.radius) root.setProperty('--radius', s.radius + 'px');
    document.body.classList.toggle('has-bg-image', !!s.bgImage);
    document.body.style.backgroundImage = s.bgImage ? `url("${s.bgImage}")` : '';
    document.title = s.brand + ' — ' + s.title;
  }

  /* ---------- маршруты ---------- */
  const routes = {
    slovar: pageSlovar,
    lessons: pageLessons,
    stats: pageStats,
    mistakes: pageMistakes,
    profile: pageProfile,
    friends: pageFriends,
    theory: (args) => (args && args[0] ? pageTheoryItem(args) : pageTheory()),
    learned: pageLearned,
    trainWord: pageTrainWord,
    sentence: pageSentence
  };
  function go(hash) { location.hash = hash; }
  function route() {
    const h = (location.hash || '#/slovar').replace(/^#\/?/, '');
    const [name, ...rest] = h.split('/');
    const fn = routes[name] || pageSlovar;
    document.querySelectorAll('#nav a[data-page]').forEach(a => a.classList.toggle('active', a.dataset.page === name || (name === 'trainWord' || name === 'learned') && a.dataset.page === 'slovar' || name === 'sentence' && a.dataset.page === 'lessons'));
    fn(rest);
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  /* ---------- Словарь: главная ---------- */
  function pageSlovar() {
    const all = allWords();
    const learned = all.filter(mastered).length;
    const acc = S.stats.answered ? Math.round(S.stats.correct / S.stats.answered * 100) : 0;
    const streak = streakDays();
    const t = tiers();
    const plan = planState();

    const tierSub = { 1: 'Понимай 50% языка', 2: 'Понимай 70% языка', 3: 'Понимай 90% языка', 4: 'Слова, которые добавил ты' };
    const tierGoal = { 1: 300, 2: 1000, 3: 3000, 4: null };

    let cards = t.map(x => {
      const unlocked = tierUnlocked(x);
      const m = tierMastered(x);
      const pct = x.words.length ? Math.round(m / x.words.length * 100) : 0;
      return `<div class="card ${unlocked && x.words.length ? 'click' : ''}" ${unlocked && x.words.length ? `onclick="location.hash='#/trainWord/${x.lvl}'"` : ''}>
        <div class="ico">${x.custom ? '✎' : '📚'}</div>
        ${x.lvl === 1 ? '<span class="tag">С ЧЕГО НАЧАТЬ</span>' : ''}
        ${x.lvl === 2 ? '<span class="tag">СЛЕДУЮЩИЙ ШАГ</span>' : ''}
        <div class="num">${x.custom ? x.words.length : tierGoal[x.lvl]} слов</div>
        <div class="lbl">${tierSub[x.lvl]}</div>
        <div class="progress"><i style="width:${pct}%"></i></div>
        <div class="small" style="margin-top:8px">${x.words.length ? `Изучено ${m} из ${x.words.length}` : 'Пока пусто — добавь свои слова ниже'}${''}${unlocked ? '' : ' · 🔒'}</div>
      </div>`;
    }).join('');

    $('#view').innerHTML = `
      <div class="hero ${S.settings.heroImage ? 'with-img' : ''}">
        ${S.settings.heroImage ? `<img class="hero-img" src="${esc(S.settings.heroImage)}" alt="">` : ''}
        <div class="hk">${esc(S.settings.heroKicker)}</div>
        <h2>${esc(S.settings.heroTitle).replace(/\n/g, '<br>')}</h2>
        <p>${esc(S.settings.heroText).replace(/\n/g, '<br>')}</p>
        <button class="btn" onclick="location.hash='#/trainWord/${nextTierToTrain()}';startToday()">Начать с основ →</button>
      </div>
      <div class="strip">
        <div class="stat"><div><div class="v">${learned}</div><div class="k">СЛОВ ИЗУЧЕНО</div></div></div>
        <div class="stat"><div><div class="v">${streak}</div><div class="k">ДНЕЙ ПОДРЯД</div></div></div>
        <div class="stat"><div><div class="v">${acc}%</div><div class="k">ТОЧНОСТЬ ОТВЕТОВ</div></div></div>
      </div>
      <h3 class="sect">Твой словарный запас</h3>
      <div class="cards">${cards}</div>
      <div class="row" style="margin-top:12px"><div><b>Выучено</b><div class="small">Слова с пятью правильными ответами и их шпаргалки</div></div><a class="btn ghost sm" href="#/learned">Открыть →</a></div>
      <h3 class="sect">План на сегодня</h3>
      <div class="panel pad">
        <div class="row" style="padding:0 0 10px;border:none">
          <div><b>${plan.done} из ${plan.goal}</b> <span class="small">— слов сегодня</span></div>
          <div class="small">${plan.done >= plan.goal ? 'План выполнен 🎉' : 'Осталось ' + (plan.goal - plan.done)}</div>
        </div>
        <div class="progress"><i style="width:${Math.min(100, plan.goal ? plan.done / plan.goal * 100 : 0)}%"></i></div>
      </div>
    `;
  }
  function nextTierToTrain() {
    const t = tiers();
    for (const x of t) if (tierUnlocked(x) && x.words.length && tierMastered(x) < x.words.length) return x.lvl;
    return 1;
  }
  function planState() {
    const d = todayStr();
    if (S.plan.date !== d) S.plan = { date: d, goal: S.settings.dailyGoal || 10, done: 0 };
    return S.plan;
  }
  function startToday() { planState(); }
  function streakDays() {
    const days = S.stats.days || {};
    let n = 0; const d = new Date();
    for (;;) {
      const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (days[k]) { n++; d.setDate(d.getDate() - 1); } else break;
    }
    return n;
  }

  /* ---------- тренировка слов ---------- */
  let trainer = null;
  function pageTrainWord(args) {
    const lvl = parseInt(args[0] || '1', 10);
    const tier = tiers().find(x => x.lvl === lvl);
    if (!tier || !tier.words.length) { $('#view').innerHTML = `<div class="empty">В этом уровне пока нет слов. Добавь свои на странице «Свои слова».</div>`; return; }
    if (!tierUnlocked(tier)) { $('#view').innerHTML = `<div class="empty">Уровень заблокирован. Выучи больше слов предыдущего уровня, чтобы открыть этот.</div>`; return; }

    const queue = pickQueue(tier);
    if (!queue.length) { $('#view').innerHTML = `<div class="empty">Все слова уровня выучены! 🎉<br><br><button class="btn" onclick="location.hash='#/slovar'">К словарю</button></div>`; return; }
    trainer = { lvl, tier, word: queue[0], queue, step: 0 };
    renderWordTrainer();
  }
  function pickQueue(tier) {
    // слова, где ok<5, сначала те, что ближе к 5 (повторение), с перемешиванием
    const arr = tier.words.filter(w => !mastered(w));
    arr.sort((a, b) => wordState(b).ok - wordState(a).ok);
    const take = arr.slice(0, 20);
    return shuffle(take).sort((a, b) => wordState(b).ok - wordState(a).ok);
  }
  function pickOptions(word, tier) {
    const pool = shuffle(allWords().filter(w => w.tr !== word.tr && w.ru !== word.ru)).slice(0, 10);
    const opts = [word].concat(pool.slice(0, 3));
    return shuffle(opts);
  }
  function renderWordTrainer(state) {
    const t = trainer, w = t.word;
    const st = wordState(w);
    const opts = t.opts || (t.opts = pickOptions(w, t.tier));
    const dots = Array.from({ length: 5 }, (_, i) => `<i class="${i < st.ok ? 'done' : i === st.ok ? 'now' : ''}"></i>`).join('');
    $('#view').innerHTML = `<div class="train">
      <div class="tbar">
        <button onclick="location.hash='#/slovar'">← Назад</button>
        <div class="small">${t.lvl === 4 ? 'Свои слова' : 'Уровень ' + t.lvl} · выучено ${tierMastered(t.tier)}/${t.tier.words.length}</div>
      </div>
      <div class="tdots">${dots}</div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
        <button class="btn ghost sm" onclick="speakWord()" title="Послушать">🔊</button>
        <div style="text-align:center;flex:1"><div class="tword">${esc(w.tr)}</div>
          <div class="ttrans">[${esc(w.trn || '')}]</div>
          ${st.ok >= 4 ? `<div class="small">шаг ${st.ok + 1} из 5 — почти выучено</div>` : ''}</div>
        <button class="btn ghost sm" onclick="showHint()" title="Подсказка">💡</button>
      </div>
      <div class="answers" id="answers">
        ${opts.map(o => `<button class="ans" data-tr="${esc(o.tr)}" onclick="answerWord(this,'${esc(o.tr).replace(/'/g, "\\'")}')">${esc(o.ru)}</button>`).join('')}
      </div>
      <div class="explain" id="explain">Выбери перевод слова «${esc(w.tr)}» (шаг ${st.ok + 1} из 5)</div>
    </div>`;
  }
  function answerWord(btn, tr) {
    const t = trainer; if (!t) return;
    const w = t.word; const ok = tr === w.tr;
    const st = S.progress[w.tr] || (S.progress[w.tr] = { ok: 0, bad: 0 });
    S.stats.answered++;
    const day = planState(); 
    document.querySelectorAll('.ans').forEach(b => b.style.pointerEvents = 'none');
    if (ok) {
      S.stats.correct++; st.ok = Math.min(5, st.ok + 1); btn.classList.add('right');
      day.done = (day.done || 0) + 1;
      S.stats.days[day.date] = (S.stats.days[day.date] || 0) + 1;
      $('#explain').innerHTML = `<span class="message ok">Верно: ${esc(w.tr)} — ${esc(w.ru)}</span>`;
    } else {
      st.ok = 0; st.bad = (st.bad || 0) + 1; btn.classList.add('wrong');
      document.querySelectorAll('.ans').forEach(b => { if (b.dataset.tr === w.tr) b.classList.add('right'); });
      recordMistake('w|' + w.tr, w.tr + ' — ' + w.ru, w.tr, 'word');
      $('#explain').innerHTML = `<span class="message bad">Ошибка — прогресс слова сброшен. Правильно: ${esc(w.tr)} — ${esc(w.ru)}</span>${wordGuideMarkup(w)}`;
    }
    const isMastered = st.ok >= 5;
    save();
    $('#explain').innerHTML += `<div style="margin-top:14px"><button class="btn" onclick="${isMastered ? 'nextWord()' : 'nextWord()'}">${isMastered ? 'Слово выучено! Дальше →' : 'Дальше →'}</button></div>`;
  }
  function nextWord() {
    const t = trainer; if (!t) return;
    const done = mastered(t.word);
    const w = t.word;
    t.queue = t.queue.filter(x => x.tr !== w.tr);
    if (!done) t.queue.push(w); // не выучено — вернётся в очередь позже
    if (!t.queue.length) {
      const fresh = pickQueue(t.tier);
      if (!fresh.length) { $('#view').innerHTML = `<div class="empty">Все слова уровня выучены! 🎉<br><br><button class="btn" onclick="location.hash='#/slovar'">К словарю</button></div>`; return; }
      t.queue = fresh;
    }
    t.word = t.queue[0]; t.opts = null; renderWordTrainer();
  }
  function showHint() {
    const w = trainer && trainer.word; if (!w) return;
    $('#explain').textContent = 'Подсказка: ' + (w.trn ? w.trn + ' · ' : '') + w.ru.slice(0, 1) + '…';
  }
  function speakWord() {
    const w = trainer && trainer.word; if (!w || !window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(w.tr); u.lang = 'tr-TR'; u.rate = 0.9;
    try { speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {}
  }
  function recordMistake(key, text, answer, kind) {
    const m = S.mistakes[key] || { text, answer, kind, count: 0 };
    m.count++; S.mistakes[key] = m;
  }

  /* ---------- Уроки / предложения ---------- */
  function pageLessons() {
    const plan = planState();
    let html = `<div class="hero">
      <div class="hk">ПРОГОНЫ И УРОКИ</div>
      <h2>${esc(S.settings.lessonTitle || 'Практика предложений')}</h2>
      <p>${esc(S.settings.lessonText || 'Собери предложение из слов, добавь окончание — как в Duolingo. Задания берутся из твоих прогонов.')}</p>
    </div>`;
    html += `<div class="strip"><div class="stat"><div><div class="v">${plan.done}</div><div class="k">СЛОВ СЕГОДНЯ</div></div></div>
      <div class="stat"><div><div class="v">${Object.keys(S.lessonProgress).length}</div><div class="k">ЗАДАНИЙ ПРОЙДЕНО</div></div></div>
      <div class="stat"><div><div class="v">${LESSONS.reduce((a, l) => a + l.blocks.reduce((b, bl) => b + bl.tasks.length, 0), 0)}</div><div class="k">ЗАДАНИЙ ВСЕГО</div></div></div></div>`;
    html += `<h3 class="sect">Прогоны</h3>`;
    html += LESSONS.map((L, li) => {
      const total = L.blocks.reduce((b, bl, bi) => b + lessonTasks(li, bi).length, 0);
      const blocks = L.blocks.map((b, bi) => {
        const tasks = lessonTasks(li, bi);
        const done = tasks.filter(t => S.lessonProgress[`${li}|${bi}|${t.n}`] && S.lessonProgress[`${li}|${bi}|${t.n}`].ok).length;
        return `<div class="row lesson-row"><div><b>${esc(b.name.replace('🥊 ', ''))}</b><div class="small">${done} из ${tasks.length} заданий</div></div>
          <div class="lesson-actions"><button class="btn ghost sm" onclick="resetLesson(${li},${bi},false)">Сбросить урок</button><button class="btn ghost sm" onclick="resetLesson(${li},${bi},true)">Обновить урок</button><button class="btn sm" onclick="location.hash='#/sentence/${li}/${bi}'">Начать →</button></div></div>`;
      }).join('');
      return `<h3 class="sect">${esc(L.name)} <span class="small">· ${total} заданий</span></h3><div class="panel">${blocks}</div>`;
    }).join('');
    $('#view').innerHTML = html;
  }

  function lessonTasks(li, bi) {
    const key = `${li}|${bi}`;
    return (S.lessonOverrides && S.lessonOverrides[key]) || LESSONS[li].blocks[bi].tasks;
  }
  function resetLesson(li, bi, refresh) {
    const block = LESSONS[li] && LESSONS[li].blocks[bi];
    if (!block) return;
    const key = `${li}|${bi}`;
    if (refresh) {
      const unlockedLvl = tierUnlocked({ lvl: 3 }) ? 3 : tierUnlocked({ lvl: 2 }) ? 2 : 1;
      const known = new Set(WORDS.filter(w => w.lvl <= unlockedLvl).map(w => trLower(w.tr)));
      const current = lessonTasks(li, bi);
      const currentIds = new Set(current.map(t => `${t.ru}|${t.tr}`));
      const all = LESSONS.flatMap((L, lj) => L.blocks.flatMap((B, bj) => lessonTasks(lj, bj)));
      const candidates = all.filter(t => !currentIds.has(`${t.ru}|${t.tr}`));
      const ranked = candidates.map(t => {
        const listed = (t.dict || '').match(/[A-Za-zÇĞİÖŞÜçğıöşüıâîû]+(?=\s*[—-])/g) || [];
        const hits = listed.filter(word => known.has(trLower(word))).length;
        return { task: t, score: listed.length ? hits / listed.length : 0 };
      }).filter(x => x.score === 1).map(x => x.task);
      if (!ranked.length) return alert('Пока не нашёл другого набора заданий, составленного из уже открытых слов. Открой больше слов или попробуй обновить позже');
      const next = shuffle(ranked).slice(0, block.tasks.length);
      while (next.length < block.tasks.length) next.push(...shuffle(ranked).slice(0, block.tasks.length - next.length));
      S.lessonOverrides = S.lessonOverrides || {};
      S.lessonOverrides[key] = next.map((t, i) => Object.assign({}, t, { n: i + 1 }));
    }
    const prefix = `${li}|${bi}|`;
    Object.keys(S.lessonProgress).forEach(k => { if (k.startsWith(prefix)) delete S.lessonProgress[k]; });
    save();
    if (location.hash.startsWith(`#/sentence/${li}/${bi}`)) location.hash = '#/lessons';
    else pageLessons();
  }
  let sent = null;
  function pageSentence(args) {
    const li = parseInt(args[0] || '0', 10), bi = parseInt(args[1] || '0', 10);
    const L = LESSONS[li]; if (!L) { $('#view').innerHTML = '<div class="empty">Нет такого прогона</div>'; return; }
    const B = L.blocks[bi]; if (!B) { $('#view').innerHTML = '<div class="empty">Нет такого блока</div>'; return; }
    const tasks = shuffle(lessonTasks(li, bi).slice());
    sent = { li, bi, L, B, tasks, i: 0 };
    renderSentence();
  }
  function renderSentence() {
    const s = sent, t = s.tasks[s.i];
    if (!t) { $('#view').innerHTML = `<div class="empty">Блок пройден! 🎉<br><br><button class="btn" onclick="location.hash='#/lessons'">К урокам</button></div>`; return; }
    const words = t.tr.replace(/[.!?]+$/g, '').split(/\s+/).filter(Boolean);
    const chips = shuffle(words.map((w, i) => ({ w, i })));
    s.answer = [];
    s.pool = chips;
    s.suffix = '';
    s.locked = false;
    $('#view').innerHTML = `<div class="train">
      <div class="tbar"><button onclick="location.hash='#/lessons'">← К урокам</button>
        <div class="small">${esc(s.L.name)} · ${esc(s.B.name.replace('🥊 ', ''))} · ${s.i + 1}/${s.tasks.length}</div></div>
      <div class="lesson-actions lesson-actions-top"><button class="btn ghost sm" onclick="resetLesson(${s.li},${s.bi},false)">Сбросить урок</button><button class="btn ghost sm" onclick="resetLesson(${s.li},${s.bi},true)">Обновить урок</button></div>
      <div class="panel pad" style="margin-bottom:14px">
        <div class="small">ПЕРЕВЕДИ НА ТУРЕЦКИЙ</div>
        <div style="font-size:20px;font-weight:700;margin:8px 0">${esc(t.ru)}</div>
        <div class="small">${esc(t.dict || '')}</div>
      </div>
      <div class="slot" id="slot"><span class="small">Нажми на слова ниже, чтобы собрать предложение…</span></div>
      <div class="suffix-row">
        <span class="small">Окончание (если нужно):</span>
        <input id="suffix" placeholder="напр. -de" value="">
        <span class="small">добавится к последнему слову</span>
      </div>
      <div class="chips" id="chips">${chips.map((c, ci) => `<button class="chip" data-i="${c.i}" onclick="pickChip(${c.i})">${esc(c.w)}</button>`).join('')}</div>
      <div class="row" style="border:none;padding:0;gap:10px">
        <button class="btn ghost" onclick="clearAnswer()">Очистить</button>
        <button class="btn" onclick="checkSentence()">Проверить</button>
        <button class="btn ghost" onclick="skipSentence()">Пропустить</button>
      </div>
      <div class="message" id="smsg"></div>
      <div id="snext" style="margin-top:14px"></div>
    </div>`;
    $('#suffix').oninput = e => { s.suffix = e.target.value; };
  }
  function pickChip(i) {
    const s = sent; if (!s || s.locked) return;
    if (s.answer.includes(i)) return;
    s.answer.push(i);
    const w = s.pool.find(c => c.i === i);
    const slot = $('#slot');
    if (s.answer.length === 1) slot.innerHTML = '';
    slot.insertAdjacentHTML('beforeend', `<span class="w" onclick="unpickChip(${i})" title="Убрать">${esc(w.w)}</span>`);
    const b = document.querySelector(`#chips .chip[data-i="${i}"]`); if (b) b.classList.add('used');
  }
  function unpickChip(i) {
    const s = sent; if (!s || s.locked) return;
    const at = s.answer.indexOf(i); if (at < 0) return;
    s.answer.splice(at, 1);
    const slot = $('#slot');
    if (!s.answer.length) slot.innerHTML = '<span class="small">Нажми на слова ниже, чтобы собрать предложение…</span>';
    else slot.innerHTML = s.answer.map(k => { const c = s.pool.find(x => x.i === k); return `<span class="w" onclick="unpickChip(${k})" title="Убрать">${esc(c.w)}</span>`; }).join('');
    const b = document.querySelector(`#chips .chip[data-i="${i}"]`); if (b) b.classList.remove('used');
  }
  function clearAnswer() {
    const s = sent; if (!s || s.locked) return;
    s.answer = []; $('#slot').innerHTML = '<span class="small">Нажми на слова ниже, чтобы собрать предложение…</span>';
    document.querySelectorAll('#chips .chip').forEach(c => c.classList.remove('used'));
  }
  function sentenceUser() {
    const s = sent;
    const ws = s.answer.map(i => s.pool.find(c => c.i === i).w);
    let suf = (s.suffix || '').replace(/^-/, '').trim();
    if (suf && ws.length) ws[ws.length - 1] = ws[ws.length - 1] + suf;
    return ws.join(' ');
  }
  function checkSentence() {
    const s = sent, t = s.tasks[s.i];
    if (s.locked) return;
    const user = norm(sentenceUser());
    const right = norm(t.tr);
    const key = `${s.li}|${s.bi}|${t.n}`;
    S.stats.answered++;
    if (user && user === right) {
      S.stats.correct++;
      S.lessonProgress[key] = { ok: true, tries: (S.lessonProgress[key]?.tries || 0) + 1 };
      $('#smsg').className = 'message ok'; $('#smsg').textContent = 'Верно! ✓ ' + t.tr;
      save();
      $('#snext').innerHTML = `<button class="btn" onclick="nextSentence()">Дальше →</button>`;
      s.locked = true;
    } else {
      S.lessonProgress[key] = { ok: S.lessonProgress[key]?.ok || false, tries: (S.lessonProgress[key]?.tries || 0) + 1 };
      recordMistake('s|' + key, t.ru, t.tr, 'sentence');
      $('#smsg').className = 'message bad';
      $('#smsg').innerHTML = `Не совсем. Правильно:<br><b>${esc(t.tr)}</b>`;
      save();
      $('#snext').innerHTML = `<button class="btn ghost" onclick="nextSentence()">Дальше →</button>`;
    }
  }
  function skipSentence() { sent && (sent.locked = true); nextSentence(); }
  function nextSentence() { const s = sent; if (!s) return; s.i++; renderSentence(); }

  /* ---------- Статистика ---------- */
  function pageStats() {
    const days = S.stats.days || {};
    const keys = Object.keys(days).sort().slice(-14);
    const max = Math.max(1, ...keys.map(k => days[k]));
    const bars = keys.length ? keys.map(k => `<div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:6px;min-width:26px">
      <div style="width:100%;background:linear-gradient(180deg,var(--accent),#ff7b93);border-radius:6px 6px 0 0;height:${Math.round(days[k] / max * 120)}px"></div>
      <div class="small">${k.slice(5)}</div></div>`).join('') : '<div class="empty">Пока нет данных</div>';
    const all = allWords();
    const masteredList = all.filter(mastered);
    const learning = all.filter(w => !mastered(w) && (S.progress[w.tr]?.ok || 0) > 0);
    const acc = S.stats.answered ? Math.round(S.stats.correct / S.stats.answered * 100) : 0;
    $('#view').innerHTML = `
      <div class="strip">
        <div class="stat"><div><div class="v">${masteredList.length}</div><div class="k">ВЫУЧЕНО СЛОВ</div></div></div>
        <div class="stat"><div><div class="v">${learning.length}</div><div class="k">В ПРОЦЕССЕ</div></div></div>
        <div class="stat"><div><div class="v">${acc}%</div><div class="k">ТОЧНОСТЬ</div></div></div>
      </div>
      <h3 class="sect">Активность за 14 дней</h3>
      <div class="panel pad" style="display:flex;gap:6px;align-items:flex-end;height:200px">${bars}</div>
      <h3 class="sect">Прогресс по словам</h3>
      <div class="panel">${all.filter(w => S.progress[w.tr]).slice(0, 60).map(w => `<div class="row"><div><b>${esc(w.tr)}</b> <span class="small">${esc(w.ru)}</span></div>
        <div class="small">${wordState(w).ok}/5 ${wordState(w).bad ? '· ошибок ' + wordState(w).bad : ''}</div></div>`).join('') || '<div class="empty">Пока пусто — начни тренировку в «Словаре»</div>'}</div>
      <div style="margin-top:16px"><button class="btn ghost sm" onclick="resetProgress()">Сбросить прогресс</button></div>
    `;
  }

  /* ---------- Мои ошибки ---------- */
  function pageMistakes() {
    const list = Object.values(S.mistakes || {});
    $('#view').innerHTML = `<h3 class="sect">Мои ошибки</h3>
      <div class="panel">${list.length ? list.sort((a, b) => b.count - a.count).map(m => `<div class="row">
        <div><b>${esc(m.text)}</b><div class="small">${m.kind === 'word' ? 'слово' : 'предложение'} · ошибок: ${m.count}</div></div>
        <div class="small" style="max-width:45%;text-align:right">${esc(m.answer)}</div></div>`).join('') : '<div class="empty">Ошибок пока нет — отличная работа!</div>'}</div>
      <div style="margin-top:16px"><button class="btn ghost sm" onclick="clearMistakes()">Очистить список ошибок</button></div>`;
  }

  /* ---------- Профиль / настройки / свои слова / экспорт ---------- */
  function pageProfile() {
    const s = S.settings;
    const custom = S.custom || [];
    $('#view').innerHTML = `
      <h3 class="sect">Настройки вида</h3>
      <div class="panel pad">
        <div class="form-row">
          <div class="field"><label>Название бренда</label><input id="st_brand" value="${esc(s.brand)}"></div>
          <div class="field"><label>Заголовок</label><input id="st_title" value="${esc(s.title)}"></div>
          <div class="field"><label>Подзаголовок</label><input id="st_sub" value="${esc(s.sub)}"></div>
        </div>
        <div class="form-row">
          <div class="field"><label>Надпись сверху</label><input id="st_kicker" value="${esc(s.kicker)}"></div>
          <div class="field"><label>Акцентный цвет</label><input id="st_accent" type="color" value="${esc(s.accent || '#e5385a')}" style="height:44px"></div>
          <div class="field"><label>Фон сайта</label><input id="st_bg" type="color" value="${esc(s.bg || '#12090c')}" style="height:44px"></div>
          <div class="field"><label>Цвет панелей</label><input id="st_panel" type="color" value="${esc(s.panel || '#1b1116')}" style="height:44px"></div>
          <div class="field"><label>Цвет текста</label><input id="st_text" type="color" value="${esc(s.text || '#f4ecef')}" style="height:44px"></div>
          <div class="field"><label>Скругление углов (px)</label><input id="st_radius" type="number" min="0" max="40" value="${esc(s.radius || 16)}"></div>
          <div class="field"><label>План слов в день</label><input id="st_goal" type="number" min="1" value="${esc(s.dailyGoal || 10)}"></div>
          <div class="field"><label>Прозрачность панелей, %</label><input id="st_opacity" type="range" min="55" max="98" value="${esc(s.panelOpacity || 82)}" oninput="document.getElementById('st_opacity_value').textContent=this.value+'%'"><span class="small" id="st_opacity_value">${esc(s.panelOpacity || 82)}%</span></div>
          <div class="field"><label>Размытие фона, px</label><input id="st_blur" type="range" min="0" max="16" value="${esc(s.panelBlur || 6)}"></div>
        </div>
        <div class="form-row">
          <div class="field"><label>Картинка баннера (jpg/png, до 2 МБ)</label><input id="st_img" type="file" accept="image/*" onchange="pickHeroImage(this)"></div>
          <div class="field"><label>Фон сайта (картинка, до 2 МБ)</label><input id="st_bgimg" type="file" accept="image/*" onchange="pickBgImage(this)"></div>
          <div class="field"><label>Готовые темы</label>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn ghost sm" onclick="applyPreset('dark')">Тёмно-красная</button>
              <button class="btn ghost sm" onclick="applyPreset('night')">Ночная синяя</button>
              <button class="btn ghost sm" onclick="applyPreset('light')">Светлая</button>
              <button class="btn ghost sm" onclick="applyPreset('forest')">Зелёная</button>
            </div>
          </div>
        </div>
        ${s.heroImage ? `<div class="small" style="margin-bottom:10px">Картинка баннера выбрана · <button class="btn ghost sm" onclick="clearHeroImage()">Убрать картинку</button></div>` : ''}
        ${s.bgImage ? `<div class="small" style="margin-bottom:10px">Фон сайта выбран · <button class="btn ghost sm" onclick="clearBgImage()">Убрать фон</button></div>` : ''}
        <div class="form-row">
          <div class="field"><label>Заголовок экрана «Уроки»</label><input id="st_lt" value="${esc(s.lessonTitle || '')}" placeholder="Практика предложений"></div>
          <div class="field"><label>Текст экрана «Уроки»</label><input id="st_lx" value="${esc(s.lessonText || '')}" placeholder="Собери предложение из слов..."></div>
        </div>
        <div class="form-row">
          <div class="field"><label>Заголовок баннера (можно с переносом строки)</label><textarea id="st_ht">${esc(s.heroTitle)}</textarea></div>
          <div class="field"><label>Текст баннера</label><textarea id="st_hx">${esc(s.heroText)}</textarea></div>
        </div>
        <button class="btn" onclick="saveSettings()">Сохранить настройки</button>
      </div>

      <h3 class="sect">Свои слова</h3>
      <div class="panel pad">
        <div class="form-row">
          <div class="field"><label>По-турецки</label><input id="cw_tr" placeholder="пример: kapı"></div>
          <div class="field"><label>Перевод</label><input id="cw_ru" placeholder="дверь"></div>
          <div class="field"><label>Транскрипция</label><input id="cw_trn" placeholder="капы"></div>
          <div class="field"><label>Шпаргалка к слову</label><textarea id="cw_note" placeholder="Значение и употребление — по желанию"></textarea></div>
          <button class="btn" style="align-self:flex-end" onclick="addWord()">Добавить</button>
        </div>
        <div class="panel" style="border:none">${custom.length ? custom.map((w, i) => `<div class="row"><div><b>${esc(w.tr)}</b> <span class="small">${esc(w.ru)} · ${esc(w.trn || '')}</span></div>
          <button class="btn ghost sm" onclick="delWord(${i})">Удалить</button></div>`).join('') : '<div class="empty">Своих слов пока нет</div>'}</div>
        <div class="small" style="margin-top:10px">Добавленные слова попадают в уровень «Свои слова» и учатся так же — 5 правильных ответов.</div>
      </div>

      <h3 class="sect">Данные</h3>
      <div class="panel pad">
        <div class="row" style="border:none;padding:0;gap:10px;flex-wrap:wrap">
          <button class="btn ghost sm" onclick="exportData()">Скачать резервную копию (JSON)</button>
          <button class="btn ghost sm" onclick="document.getElementById('imp').click()">Загрузить копию</button>
          <input id="imp" type="file" accept="application/json" style="display:none" onchange="importData(this)">
          <button class="btn ghost sm" onclick="resetProgress()">Сбросить прогресс</button>
        </div>
        <div class="small" style="margin-top:12px">Всё хранится только в этом браузере (localStorage). Копия — чтобы перенести на другое устройство.</div>
      </div>

      <h3 class="sect">Друзья</h3>
      <div class="panel pad">
        <div class="small" style="margin-bottom:10px">Сайт работает без сервера, поэтому друзья добавляются кодом: скопируй свой код и отправь другу, а его код вставь сюда.</div>
        <div class="form-row">
          <div class="field" style="flex:1"><label>Мой код прогресса</label><input id="fr_my" readonly value="${esc(myFriendCode())}"></div>
          <button class="btn ghost sm" style="align-self:flex-end" onclick="copyFriendCode()">Скопировать</button>
        </div>
        <div class="form-row">
          <div class="field" style="flex:1"><label>Код друга</label><input id="fr_code" placeholder="вставь сюда код друга"></div>
          <button class="btn sm" style="align-self:flex-end" onclick="addFriend()">Добавить</button>
        </div>
        <div class="small" id="fr_msg"></div>
        <div class="panel" style="border:none;margin-top:10px">${(S.friends || []).length ? S.friends.map((f, i) => `<div class="row"><div><b>${esc(f.login)}</b> <span class="small">${esc(f.date || '')}</span></div>
          <div class="small" style="text-align:right">слов: ${f.learned} · ${f.acc}% · ${f.streak} дн. подряд <button class="btn ghost sm" style="margin-left:8px" onclick="delFriend(${i})">×</button></div></div>`).join('') : '<div class="empty">Друзей пока нет</div>'}</div>
      </div>

      <h3 class="sect">Аккаунт</h3>
      <div class="panel pad" id="accPanel"></div>
    `;
    renderAccount();
  }
  function renderAccount() {
    const el = document.getElementById('accPanel'); if (!el || !window.AUTH) return;
    const u = window.AUTH.current();
    if (!u) { el.innerHTML = '<div class="small">Ты не вошёл</div>'; return; }
    const isOwner = window.AUTH.isOwner();
    const us = window.AUTH.users();
    el.innerHTML = `<div class="row" style="border:none;padding:0 0 10px"><div><b>${esc(u.login)}</b> <span class="small">· ${isOwner ? 'владелец' : 'пользователь'}</span></div>
      <button class="btn ghost sm" onclick="window.AUTH.logout();location.reload()">Выйти</button></div>
      <div class="form-row">
        <div class="field"><label>Старый пароль</label><input id="cp_old" type="password"></div>
        <div class="field"><label>Новый пароль</label><input id="cp_new" type="password"></div>
        <button class="btn sm" style="align-self:flex-end" onclick="doChangePass()">Сменить пароль</button>
      </div>
      <div class="small" id="cp_msg"></div>
      ${isOwner ? `<div style="margin-top:14px;border-top:1px solid var(--line);padding-top:12px">
        <div class="row" style="border:none;padding:0"><b>Пользователи сайта</b><span class="small">${us.length}</span></div>
        <div class="form-row"><div class="field"><label>Новый логин</label><input id="new_user_login" autocomplete="off"></div><div class="field"><label>Временный пароль</label><input id="new_user_pass" type="password" autocomplete="new-password"></div><button class="btn sm" style="align-self:flex-end" onclick="createSiteUser()">Добавить</button></div><div class="small" id="new_user_msg"></div>
        ${us.map(x => `<div class="row"><div><b>${esc(x.login)}</b> <span class="small">${x.role === 'owner' ? '· владелец' : ''}</span></div>${x.login === u.login ? '' : `<button class="btn ghost sm" onclick="window.AUTH.removeUser('${esc(x.login)}');renderAccount()">Удалить</button>`}</div>`).join('')}
      </div>` : ''}`;
  }
  async function createSiteUser() {
    const login = document.getElementById('new_user_login').value;
    const pass = document.getElementById('new_user_pass').value;
    const result = await window.AUTH.createUser(login, pass);
    const msg = document.getElementById('new_user_msg');
    msg.textContent = result.ok ? 'Аккаунт создан. Передай пользователю логин и пароль безопасным способом' : result.err;
    if (result.ok) { document.getElementById('new_user_login').value = ''; document.getElementById('new_user_pass').value = ''; renderAccount(); }
  }

  async function doChangePass() {
    const o = document.getElementById('cp_old').value, n = document.getElementById('cp_new').value;
    const r = await window.AUTH.changePass(o, n);
    document.getElementById('cp_msg').textContent = r.ok ? 'Пароль изменён' : (r.err || 'Ошибка');
  }
  Object.assign(window, { renderAccount, doChangePass, createSiteUser, copyFriendCode, addFriend, delFriend });
  /* ---------- друзья (обмен кодом прогресса) ---------- */
  function myStats() {
    const all = allWords();
    return {
      login: (window.AUTH && window.AUTH.current() ? window.AUTH.current().login : 'гость'),
      learned: all.filter(mastered).length,
      acc: S.stats.answered ? Math.round(S.stats.correct / S.stats.answered * 100) : 0,
      streak: streakDays(),
      date: todayStr()
    };
  }
  function myFriendCode() {
    try { return 'LNG1.' + btoa(unescape(encodeURIComponent(JSON.stringify(myStats())))); } catch (e) { return ''; }
  }
  function copyFriendCode() {
    const el = document.getElementById('fr_my'); if (!el) return;
    el.select(); try { document.execCommand('copy'); } catch (e) {}
    if (navigator.clipboard) navigator.clipboard.writeText(el.value).catch(() => {});
    const m = document.getElementById('fr_msg'); if (m) m.textContent = 'Код скопирован — отправь другу';
  }
  function addFriend() {
    const raw = (document.getElementById('fr_code').value || '').trim();
    const msg = document.getElementById('fr_msg');
    if (!raw) { msg.textContent = 'Вставь код друга'; return; }
    try {
      const body = raw.replace(/^LNG1\./, '');
      const d = JSON.parse(decodeURIComponent(escape(atob(body))));
      if (!d || !d.login) throw new Error('bad');
      S.friends = S.friends || [];
      const i = S.friends.findIndex(f => f.login === d.login);
      const rec = { login: String(d.login).slice(0, 40), learned: +d.learned || 0, acc: +d.acc || 0, streak: +d.streak || 0, date: String(d.date || '') };
      if (i >= 0) S.friends[i] = rec; else S.friends.push(rec);
      save(); pageProfile();
    } catch (e) { msg.textContent = 'Не похоже на код друга — проверь, что скопировал целиком'; }
  }
  function delFriend(i) { S.friends.splice(i, 1); save(); pageProfile(); }
  function pageFriends() { pageProfile(); }

  function saveSettings() {
    const g = v => document.getElementById(v) ? document.getElementById(v).value : '';
    S.settings = Object.assign(S.settings, {
      brand: g('st_brand'), title: g('st_title'), sub: g('st_sub'), kicker: g('st_kicker'),
      accent: g('st_accent'), bg: g('st_bg'), panel: g('st_panel'), text: g('st_text'),
      radius: parseInt(g('st_radius'), 10) || 16, dailyGoal: parseInt(g('st_goal'), 10) || 10,
      panelOpacity: parseInt(g('st_opacity'), 10) || 82, panelBlur: g('st_blur') === '' ? 6 : Number(g('st_blur')),
      lessonTitle: g('st_lt'), lessonText: g('st_lx'),
      heroTitle: g('st_ht'), heroText: g('st_hx')
    });
    S.plan.goal = S.settings.dailyGoal;
    save(); applySettings(); alert('Сохранено');
  }
  function pickHeroImage(input) {
    const f = input.files && input.files[0]; if (!f) return;
    if (f.size > 2 * 1024 * 1024) { alert('Картинка больше 2 МБ — выбери поменьше'); return; }
    const r = new FileReader();
    r.onload = () => { S.settings.heroImage = r.result; save(); applySettings(); renderHeroPreview(); alert('Картинка баннера добавлена — нажми «Сохранить настройки»'); };
    r.readAsDataURL(f);
  }
  function clearHeroImage() { S.settings.heroImage = ''; save(); pageProfile(); }
  function pickBgImage(input) {
    const f = input.files && input.files[0]; if (!f) return;
    if (f.size > 2 * 1024 * 1024) { alert('Картинка больше 2 МБ — выбери поменьше'); return; }
    const r = new FileReader();
    r.onload = () => { S.settings.bgImage = r.result; save(); applySettings(); pageProfile(); alert('Фон сайта добавлен и сохранён'); };
    r.readAsDataURL(f);
  }
  function clearBgImage() { S.settings.bgImage = ''; save(); applySettings(); pageProfile(); }
  function renderHeroPreview() { if (location.hash.indexOf('profile') >= 0) pageProfile(); }
  function applyPreset(name) {
    const P = {
      dark: { accent: '#e5385a', bg: '#12090c', panel: '#1b1116', text: '#f4ecef' },
      night: { accent: '#4c8dff', bg: '#0b1020', panel: '#141b2e', text: '#e8eefc' },
      light: { accent: '#c22a4a', bg: '#f6f2f4', panel: '#ffffff', text: '#201418' },
      forest: { accent: '#2fae7a', bg: '#0a1510', panel: '#112019', text: '#e6f3ec' }
    };
    Object.assign(S.settings, P[name] || P.dark);
    save(); applySettings(); pageProfile();
  }
  function addWord() {
    const tr = $('#cw_tr').value.trim(), ru = $('#cw_ru').value.trim(), trn = $('#cw_trn').value.trim(), note = $('#cw_note').value.trim();
    if (!tr || !ru) return alert('Нужно слово и перевод');
    if (allWords().some(w => trLower(w.tr) === trLower(tr))) return alert('Такое слово уже есть');
    S.custom.push({ tr, ru, trn, note }); save(); pageProfile();
  }
  function delWord(i) { S.custom.splice(i, 1); save(); pageProfile(); }
  function exportData() {
    const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'lingua-tr-backup-' + todayStr() + '.json'; a.click();
  }
  function importData(input) {
    const f = input.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => { try { S = Object.assign(blank(), JSON.parse(r.result)); save(); applySettings(); route(); alert('Загружено'); } catch (e) { alert('Не получилось прочитать файл'); } };
    r.readAsText(f);
  }
  function resetProgress() {
    if (!confirm('Сбросить весь прогресс по словам, урокам и статистику? Свои слова и настройки останутся.')) return;
    S.progress = {}; S.stats = { answered: 0, correct: 0, days: {}, sessions: 0 }; S.lessonProgress = {}; S.mistakes = {};
    S.plan = { date: todayStr(), goal: S.settings.dailyGoal || 10, done: 0 };
    save(); route();
  }
  function clearMistakes() { S.mistakes = {}; save(); pageMistakes(); }

  /* ---------- экспорт наружу для inline-обработчиков ---------- */
  Object.assign(window, { answerWord, nextWord, showHint, speakWord, pickChip, unpickChip, clearAnswer, checkSentence, skipSentence, nextSentence, resetLesson,
    saveSettings, addWord, delWord, exportData, importData, resetProgress, clearMistakes, startToday, pickChip,
    pickHeroImage, clearHeroImage, pickBgImage, clearBgImage, applyPreset });

  /* ---------- теория ---------- */
  function pageTheory() {
    const T = window.THEORY || [];
    document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('active', a.dataset.page === 'theory'));
    $('#view').innerHTML = `<div class="hero"><div class="hk">ОБЪЯСНЕНИЯ ПРАВИЛ</div>
      <h2>Уроки: теория</h2><p>Алфавит, падежи, гармония гласных, времена — коротко и с примерами. Прочитал правило — иди в прогон.</p></div>
      <div class="cards">${T.map(t => `<div class="card click" onclick="location.hash='#/theory/${t.id}'">
        <div class="ico">📘</div><div class="num" style="font-size:20px">${esc(t.title)}</div>
        <div class="lbl">${esc(t.lead).slice(0, 110)}</div></div>`).join('')}</div>`;
  }
  function pageTheoryItem(args) {
    const t = (window.THEORY || []).find(x => x.id === args[0]);
    if (!t) { $('#view').innerHTML = '<div class="empty">Не найдено</div>'; return; }
    const practice = { cumle: [3, 0], olumsuz: [3, 1], ilgec: [3, 2], iyelik: [3, 3] }[t.id];
    document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('active', a.dataset.page === 'theory'));
    $('#view').innerHTML = `<div style="margin-bottom:14px"><button class="btn ghost sm" onclick="location.hash='#/theory'">← Все темы</button></div>
      <h2 style="margin:0 0 6px">${esc(t.title)}</h2><p class="sub">${esc(t.lead)}</p>
      ${t.blocks.map(b => `<div class="panel pad" style="margin-bottom:14px">
        <h3 style="margin:0 0 8px;font-size:18px">${esc(b.h)}</h3>
        ${b.p.map(x => `<p style="margin:0 0 8px;line-height:1.55;color:#e6d6dc;font-size:15px">${esc(x)}</p>`).join('')}
        ${b.table && b.table.length ? `<div class="tbl-wrap"><table class="tbl">${b.table.map((r, ri) => `<tr>${r.map(c => ri === 0 ? `<th>${esc(c)}</th>` : `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>` : ''}
        ${b.ex && b.ex.length ? `<div style="margin-top:10px">${b.ex.map(e => `<div class="row" style="border-bottom:1px solid var(--line)">
          <div><b>${esc(e[0])}</b> <span class="small">— ${esc(e[1])}</span></div><div class="small">${esc(e[2] || '')}</div></div>`).join('')}</div>` : ''}
      </div>`).join('')}
      <div style="margin-top:6px"><button class="btn" onclick="location.hash='${practice ? `#/sentence/${practice[0]}/${practice[1]}` : '#/lessons'}'">${practice ? 'Практика по теме →' : 'К прогонам →'}</button></div>`;
  }

  /* ---------- старт ---------- */
  function boot() {
    if (window.AUTH && (!window.AUTH.hasOwner() || !window.AUTH.current())) {
      window.AUTH.loginScreen(() => { S = load(); applySettings(); route(); });
      return;
    }
    S = load(); applySettings(); route();
  }
  Object.assign(window, { pageTheory, pageTheoryItem, boot });
  boot();
})();

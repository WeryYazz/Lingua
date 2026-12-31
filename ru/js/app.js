/* lingua — Rusça öğren (Rusça sözlük, Türkler için)
   Sadece sözlük: 3000 Rusça kelime, Türkçe karşılıklarıyla.
   Saf HTML/CSS/JS, sunucusuz. Her şey tarayıcının localStorage'ında. */

(function () {
  'use strict';

  // data-ru.js: [rusça, türkçe, okunuş, seviye]
  const WORDS = (window.WORDS || []).map(w => ({ ru: w[0], tr: w[1], lat: w[2], lvl: w[3] || 1, note: w[4] || '' }));
  const STORE_BASE = 'lingua_ru_v1';

  const DEFAULT_SETTINGS = {
    brand: 'lingua',
    title: 'Rusça öğren',
    sub: 'Ezberleme. Anla ve kullan.',
    kicker: 'KELİME KELİME',
    heroKicker: 'HER GÜN YENİ BİR KEŞİF',
    heroTitle: 'Привет!\nDil, düşündüğünden yakın.',
    heroText: 'Tek bir dil. Binlerce fırsat.\nBugün birkaç kelimeyle başla.',
    accent: '#e5385a',
    bg: '#12090c',
    panel: '#1b1116',
    text: '#f4ecef',
    panelOpacity: 82,
    panelBlur: 6,
    radius: 16,
    dailyGoal: 10,
    bgImage: ''
  };

  function todayStr() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function blank() {
    return {
      progress: {},   // ru -> {ok: 0..5, bad: 0}
      stats: { answered: 0, correct: 0, days: {} },
      custom: [],     // [{ru, tr, lat}]
      mistakes: {},   // key -> {text, answer, count}
      settings: Object.assign({}, DEFAULT_SETTINGS),
      plan: { date: todayStr(), goal: 10, done: 0 }
    };
  }
  let S = load();
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_BASE) || 'null');
      if (raw && typeof raw === 'object') return Object.assign(blank(), raw);
    } catch (e) {}
    return blank();
  }
  function save() { try { localStorage.setItem(STORE_BASE, JSON.stringify(S)); } catch (e) {} }

  /* ---------- yardımcılar ---------- */
  const $ = (sel, el) => (el || document).querySelector(sel);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ruLower = s => String(s).toLocaleLowerCase('ru');
  function shuffle(a) { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; }

  /* ---------- sözlük verisi ---------- */
  function allWords() { return WORDS.concat(S.custom.map(w => ({ ru: w.ru, tr: w.tr, lat: w.lat || '', note: w.note || '', lvl: 4, custom: true }))); }
  function tiers() {
    const all = allWords();
    const t = [1, 2, 3].map(lvl => ({ lvl, words: all.filter(w => w.lvl === lvl) }));
    t.push({ lvl: 4, custom: true, words: all.filter(w => w.custom) });
    return t;
  }
  function wordState(w) { return S.progress[w.ru] || { ok: 0, bad: 0 }; }
  function mastered(w) { return wordState(w).ok >= 5; }
  const NUMERIC_WORDS = new Set(['один','два','три','четыре','пять','шесть','семь','восемь','девять','десять','двадцать','тридцать','сорок','сто','тысяча','миллион','миллиард']);
  const WORD_NOTES = {
    'с': 'Rusçada “с” birlikte olmayı, aracı ve bir yerden ayrılmayı anlatabilir. Türkçede bunlar farklı yapılarla kurulur: birlikte/araç için ile veya -le/-la; “bir yerden” anlamı için -dan/-den. Bu yüzden her cümlede aynı karşılığı kullanma',
    'в': '“В” bir yerde bulunmayı ya da bir yere yönelmeyi anlatır. Rusçada “в доме” yer bildirir, “в дом” yön bildirir. Türkçede yer için -da/-de, yön için -a/-e kullanılır; anlamı bağlam belirler',
    'и': 'İki sözcüğü veya düşünceyi birbirine bağlayan temel bağlaçtır. Türkçedeki ve ile karşılanır. Rusçada cümle başında “и” devam veya vurgu bildirebilir; Türkçe çeviride her zaman ayrı bir “ve” gerekmez',
    'тоже, также': 'Bir şeyin başka bir şeyle ortak olduğunu, “o da / aynı şekilde” anlamını verir. Türkçede genellikle de/da ayrı parçacığıyla anlatılır: Ben de geliyorum — “Ben de geliyorum”. Türkçedeki bitişik bulunma ekiyle karıştırma',
    'один': 'Sayı olarak “bir” demektir; Rusçada eril, dişil ve nötr adlarla biçimi değişir: один дом, одна книга, одно окно. Sayı anlamı dışında bazı bağlamlarda “tek / yalnız” anlamı da verir',
    'быть': '“Olmak” anlamındaki temel fiildir. Rusçada şimdiki zamanda isim cümlelerinde çoğu kez söylenmez: Я дома — “Evdeyim”. Geçmiş ve gelecek zamanda ise biçimleri kullanılır: был, будет',
    'дом': 'İnsanların yaşadığı yapıyı veya evi anlatır. Türkçedeki ev karşılığı çoğu bağlamda uygundur. Rusçada yönelme için в дом, bulunma için в доме kullanılır; biçim ve edat birlikte anlamı belirler',
    'мама': 'Anne anlamında, günlük ve yakın bir aile sözcüğüdür. Resmî veya nötr kullanımda мать da görülebilir; konuşmada мама daha doğaldır. Kime ait olduğunu belirtmek için iyelik biçimi kullanılır: моя мама'
  };
  function isNumericWord(w) { return NUMERIC_WORDS.has(ruLower(w.ru)) || /^[0-9]+([.,][0-9]+)?$/.test(w.ru); }
  function wordGuideText(w) {
    if (w.note) return w.note;
    const exact = WORD_NOTES[ruLower(w.ru)];
    if (exact) return exact;
    const source = String(w.ru), meaning = String(w.tr);
    if (/(ать|ять|еть|ить|ыть|уть|ти)$/i.test(source)) return `Bu bir fiildir: “${meaning}” anlamı taşır. Sözlükte mastar hâli verilmiştir; Rusçada fiil kişi ve zamana göre çekimlenir, Türkçe karşılığı da cümlede zaman ve kişiye göre biçim alır`;
    if (/(ый|ий|ой|ая|яя|ое|ее|ые|ие)(,|$)/i.test(source)) return `Bir niteliği anlatır: “${meaning}”. Rusçada sıfat, bağlı olduğu ismin cinsiyetine, sayısına ve hâline göre değişir; Türkçede sıfat genellikle isimden önce gelir ve bu biçimde çekimlenmez`;
    if (/(ly|ce|ca|ça|çe)$/i.test(meaning)) return `Genellikle eylemin nasıl yapıldığını veya derecesini anlatır (“${meaning}”). Cümlede çoğunlukla fiili niteler; tam kullanımını birlikte olduğu sözcüklerle değerlendir`;
    return `Temel anlamı “${meaning}”dir. Rusçada bu sözcük çoğunlukla bu anlamda kullanılır; tam karşılık bağlama ve çevresindeki sözcüklere bağlıdır. Bir edatla kullanıldığında anlamı değişebilir`;
  }
  function wordGuideMarkup(w) { return isNumericWord(w) ? '' : `<div class="word-guide"><div class="word-guide-title">Kelime notu</div><div>${esc(wordGuideText(w))}</div></div>`; }
  function pageLearned() {
    const learned = allWords().filter(mastered);
    $('#view').innerHTML = `<h3 class="sect">Öğrenildi</h3><div class="panel">${learned.length ? learned.map(w => `<div class="row learned-row"><div><b>${esc(w.ru)}</b><div class="small">${esc(w.tr)}${w.lat ? ' · [' + esc(w.lat) + ']' : ''}</div>${wordGuideMarkup(w)}</div><span class="small">5/5</span></div>`).join('') : '<div class="empty">Henüz öğrenilmiş kelime yok</div>'}</div>`;
  }
  function tierMastered(t) { return t.words.filter(mastered).length; }
  function tierUnlocked(t) {
    if (t.custom || t.lvl === 1) return true;
    const prev = tiers().find(x => x.lvl === t.lvl - 1);
    return prev ? tierMastered(prev) >= prev.words.length : false;
  }

  /* ---------- başlık / stil ---------- */
  function applySettings(settings = S.settings) {
    const s = settings;
    $('#siteTitle').textContent = s.title;
    $('#siteSub').textContent = s.sub;
    $('#heroKicker').textContent = s.kicker;
    document.querySelector('.brand-name').textContent = s.brand;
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

  /* ---------- rotalar ---------- */
  const routes = { slovar: pageSlovar, stats: pageStats, profile: pageProfile, learned: pageLearned, trainWord: pageTrainWord };
  function route() {
    applySettings();
    const h = (location.hash || '#/slovar').replace(/^#\/?/, '');
    const [name, ...rest] = h.split('/');
    const fn = routes[name] || pageSlovar;
    document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('active',
      a.dataset.page === name || (name === 'trainWord' && a.dataset.page === 'slovar')));
    fn(rest);
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  function planState() {
    const d = todayStr();
    if (S.plan.date !== d) S.plan = { date: d, goal: S.settings.dailyGoal || 10, done: 0 };
    return S.plan;
  }
  function streakDays() {
    const days = S.stats.days || {};
    let n = 0; const d = new Date();
    for (;;) {
      const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (days[k]) { n++; d.setDate(d.getDate() - 1); } else break;
    }
    return n;
  }

  /* ---------- Sözlük: ana sayfa ---------- */
  function pageSlovar() {
    const all = allWords();
    const learned = all.filter(mastered).length;
    const acc = S.stats.answered ? Math.round(S.stats.correct / S.stats.answered * 100) : 0;
    const streak = streakDays();
    const t = tiers();
    const plan = planState();

    const tierSub = { 1: 'Dilin %50\'sini anla', 2: 'Dilin %70\'ini anla', 3: 'Dilin %90\'ını anla', 4: 'Kendi eklediğin kelimeler' };
    const tierGoal = { 1: 300, 2: 1000, 3: 3000, 4: null };
    const cards = t.map(x => {
      const unlocked = tierUnlocked(x);
      const m = tierMastered(x);
      const pct = x.words.length ? Math.round(m / x.words.length * 100) : 0;
      return `<div class="card ${unlocked && x.words.length ? 'click' : ''}" ${unlocked && x.words.length ? `onclick="location.hash='#/trainWord/${x.lvl}'"` : ''}>
        <div class="ico">${x.custom ? '✎' : '📚'}</div>
        ${x.lvl === 1 ? '<span class="tag">BURADAN BAŞLA</span>' : ''}
        ${x.lvl === 2 ? '<span class="tag">SONRAKİ ADIM</span>' : ''}
        <div class="num">${x.custom ? x.words.length : tierGoal[x.lvl]} kelime</div>
        <div class="lbl">${tierSub[x.lvl]}</div>
        <div class="progress"><i style="width:${pct}%"></i></div>
        <div class="small" style="margin-top:8px">${x.words.length ? `Öğrenilen ${m} / ${x.words.length}` : 'Henüz boş — aşağıdan kendi kelimelerini ekle'}${unlocked ? '' : ' · 🔒'}</div>
      </div>`;
    }).join('');

    $('#view').innerHTML = `
      <div class="hero">
        <div class="hk">${esc(S.settings.heroKicker)}</div>
        <h2>${esc(S.settings.heroTitle).replace(/\n/g, '<br>')}</h2>
        <p>${esc(S.settings.heroText).replace(/\n/g, '<br>')}</p>
        <button class="btn" onclick="location.hash='#/trainWord/${nextTierToTrain()}';startToday()">Temelden başla →</button>
      </div>
      <div class="strip">
        <div class="stat"><div><div class="v">${learned}</div><div class="k">ÖĞRENİLEN KELİME</div></div></div>
        <div class="stat"><div><div class="v">${streak}</div><div class="k">GÜN ÜST ÜSTE</div></div></div>
        <div class="stat"><div><div class="v">${acc}%</div><div class="k">DOĞRULUK</div></div></div>
      </div>
      <h3 class="sect">Kelime hazinen</h3>
      <div class="cards">${cards}</div>
      <div class="row" style="margin-top:12px"><div><b>Öğrenildi</b><div class="small">Beş doğru cevapla öğrendiğin kelimeler ve notları</div></div><a class="btn ghost sm" href="#/learned">Aç →</a></div>
      <h3 class="sect">Bugünün planı</h3>
      <div class="panel pad">
        <div class="row" style="padding:0 0 10px;border:none">
          <div><b>${plan.done} / ${plan.goal}</b> <span class="small">— bugünkü kelime</span></div>
          <div class="small">${plan.done >= plan.goal ? 'Plan tamam 🎉' : 'Kalan ' + (plan.goal - plan.done)}</div>
        </div>
        <div class="progress"><i style="width:${Math.min(100, plan.goal ? plan.done / plan.goal * 100 : 0)}%"></i></div>
      </div>`;
  }
  function nextTierToTrain() {
    const t = tiers();
    for (const x of t) if (tierUnlocked(x) && x.words.length && tierMastered(x) < x.words.length) return x.lvl;
    return 1;
  }
  function startToday() { planState(); }

  /* ---------- kelime antrenmanı ---------- */
  let trainer = null;
  function pageTrainWord(args) {
    const lvl = parseInt(args[0] || '1', 10);
    const tier = tiers().find(x => x.lvl === lvl);
    if (!tier || !tier.words.length) { $('#view').innerHTML = `<div class="empty">Bu seviyede henüz kelime yok. «Kendi kelimelerim» bölümünden ekleyebilirsin.</div>`; return; }
    if (!tierUnlocked(tier)) { $('#view').innerHTML = `<div class="empty">Seviye kilitli. Önceki seviyeden daha fazla kelime öğren.</div>`; return; }
    const queue = pickQueue(tier);
    if (!queue.length) { $('#view').innerHTML = `<div class="empty">Bu seviyedeki tüm kelimeler öğrenildi! 🎉<br><br><button class="btn" onclick="location.hash='#/slovar'">Sözlüğe dön</button></div>`; return; }
    trainer = { lvl, tier, word: queue[0], queue };
    renderWordTrainer();
  }
  function pickQueue(tier) {
    const arr = tier.words.filter(w => !mastered(w));
    arr.sort((a, b) => wordState(b).ok - wordState(a).ok);
    return shuffle(arr.slice(0, 20)).sort((a, b) => wordState(b).ok - wordState(a).ok);
  }
  function pickOptions(word) {
    const pool = shuffle(allWords().filter(w => w.ru !== word.ru && w.tr !== word.tr)).slice(0, 10);
    return shuffle([word].concat(pool.slice(0, 3)));
  }
  function renderWordTrainer() {
    const t = trainer, w = t.word;
    const st = wordState(w);
    const opts = t.opts || (t.opts = pickOptions(w));
    const dots = Array.from({ length: 5 }, (_, i) => `<i class="${i < st.ok ? 'done' : i === st.ok ? 'now' : ''}"></i>`).join('');
    $('#view').innerHTML = `<div class="train">
      <div class="tbar">
        <button onclick="location.hash='#/slovar'">← Geri</button>
        <div class="small">${t.lvl === 4 ? 'Kendi kelimelerim' : 'Seviye ' + t.lvl} · öğrenilen ${tierMastered(t.tier)}/${t.tier.words.length}</div>
      </div>
      <div class="tdots">${dots}</div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
        <button class="btn ghost sm" onclick="speakWord()" title="Dinle">🔊</button>
        <div style="text-align:center;flex:1">
          <div class="tword">${esc(w.ru)}</div>
          <div class="ttrans">[${esc(w.lat || '')}]</div>
          ${st.ok >= 4 ? `<div class="small">adım ${st.ok + 1} / 5 — neredeyse öğrendin</div>` : ''}
        </div>
        <button class="btn ghost sm" onclick="showHint()" title="İpucu">💡</button>
      </div>
      <div class="answers" id="answers">
        ${opts.map(o => `<button class="ans" data-ru="${esc(o.ru)}" onclick="answerWord(this, this.dataset.ru)">${esc(o.tr)}</button>`).join('')}
      </div>
      <div class="explain" id="explain">«${esc(w.ru)}» kelimesinin Türkçe karşılığını seç (adım ${st.ok + 1} / 5)</div>
    </div>`;
  }
  function answerWord(btn, ru) {
    const t = trainer; if (!t) return;
    const w = t.word; const ok = ru === w.ru;
    const st = S.progress[w.ru] || (S.progress[w.ru] = { ok: 0, bad: 0 });
    S.stats.answered++;
    const day = planState();
    document.querySelectorAll('.ans').forEach(b => b.style.pointerEvents = 'none');
    if (ok) {
      S.stats.correct++; st.ok = Math.min(5, st.ok + 1); btn.classList.add('right');
      day.done = (day.done || 0) + 1;
      S.stats.days[day.date] = (S.stats.days[day.date] || 0) + 1;
      $('#explain').innerHTML = `<span class="message ok">Doğru: ${esc(w.ru)} — ${esc(w.tr)}</span>`;
    } else {
      st.ok = 0; st.bad = (st.bad || 0) + 1; btn.classList.add('wrong');
      document.querySelectorAll('.ans').forEach(b => { if (b.dataset.ru === w.ru) b.classList.add('right'); });
      const key = 'w|' + w.ru;
      const m = S.mistakes[key] || { text: w.ru, answer: w.tr, count: 0 };
      m.count++; S.mistakes[key] = m;
      $('#explain').innerHTML = `<span class="message bad">Yanlış — kelimenin ilerlemesi sıfırlandı. Doğrusu: ${esc(w.ru)} — ${esc(w.tr)}</span>${wordGuideMarkup(w)}`;
    }
    const isMastered = st.ok >= 5;
    save();
    $('#explain').innerHTML += `<div style="margin-top:14px"><button class="btn" onclick="nextWord()">${isMastered ? 'Kelime öğrenildi! Devam →' : 'Devam →'}</button></div>`;
  }
  function nextWord() {
    const t = trainer; if (!t) return;
    const done = mastered(t.word);
    const w = t.word;
    t.queue = t.queue.filter(x => x.ru !== w.ru);
    if (!done) t.queue.push(w);
    if (!t.queue.length) {
      const fresh = pickQueue(t.tier);
      if (!fresh.length) { $('#view').innerHTML = `<div class="empty">Bu seviyedeki tüm kelimeler öğrenildi! 🎉<br><br><button class="btn" onclick="location.hash='#/slovar'">Sözlüğe dön</button></div>`; return; }
      t.queue = fresh;
    }
    t.word = t.queue[0]; t.opts = null; renderWordTrainer();
  }
  function showHint() {
    const w = trainer && trainer.word; if (!w) return;
    $('#explain').textContent = 'İpucu: ' + (w.lat ? w.lat + ' · ' : '') + w.tr.slice(0, 1) + '…';
  }
  function speakWord() {
    const w = trainer && trainer.word; if (!w || !window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(w.ru); u.lang = 'ru-RU'; u.rate = 0.9;
    try { speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {}
  }

  /* ---------- İstatistik ---------- */
  function pageStats() {
    const days = S.stats.days || {};
    const keys = Object.keys(days).sort().slice(-14);
    const max = Math.max(1, ...keys.map(k => days[k]));
    const bars = keys.length ? keys.map(k => `<div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:6px;min-width:26px">
      <div style="width:100%;background:linear-gradient(180deg,var(--accent),#ff7b93);border-radius:6px 6px 0 0;height:${Math.round(days[k] / max * 120)}px"></div>
      <div class="small">${k.slice(5)}</div></div>`).join('') : '<div class="empty">Henüz veri yok</div>';
    const all = allWords();
    const masteredList = all.filter(mastered);
    const learning = all.filter(w => !mastered(w) && (S.progress[w.ru]?.ok || 0) > 0);
    const acc = S.stats.answered ? Math.round(S.stats.correct / S.stats.answered * 100) : 0;
    $('#view').innerHTML = `
      <div class="strip">
        <div class="stat"><div><div class="v">${masteredList.length}</div><div class="k">ÖĞRENİLEN KELİME</div></div></div>
        <div class="stat"><div><div class="v">${learning.length}</div><div class="k">DEVAM EDEN</div></div></div>
        <div class="stat"><div><div class="v">${acc}%</div><div class="k">DOĞRULUK</div></div></div>
      </div>
      <h3 class="sect">Son 14 gün</h3>
      <div class="panel pad" style="display:flex;gap:6px;align-items:flex-end;height:200px">${bars}</div>
      <h3 class="sect">Kelimelere göre ilerleme</h3>
      <div class="panel">${all.filter(w => S.progress[w.ru]).slice(0, 60).map(w => `<div class="row"><div><b>${esc(w.ru)}</b> <span class="small">${esc(w.tr)}</span></div>
        <div class="small">${wordState(w).ok}/5 ${wordState(w).bad ? '· hata ' + wordState(w).bad : ''}</div></div>`).join('') || '<div class="empty">Henüz boş — sözlükte antrenmana başla</div>'}</div>
      <div style="margin-top:16px"><button class="btn ghost sm" onclick="resetProgress()">İlerlemeyi sıfırla</button></div>`;
  }

  /* ---------- Ayarlar / kendi kelimeler / yedek ---------- */
  function pageProfile() {
    const s = S.settings;
    const custom = S.custom || [];
    $('#view').innerHTML = `
      <h3 class="sect">Görünüm ayarları</h3>
      <div class="panel pad">
        <div class="form-row">
          <div class="field"><label>Site adı</label><input id="st_brand" value="${esc(s.brand)}"></div>
          <div class="field"><label>Başlık</label><input id="st_title" value="${esc(s.title)}"></div>
          <div class="field"><label>Alt başlık</label><input id="st_sub" value="${esc(s.sub)}"></div>
        </div>
        <div class="form-row">
          <div class="field"><label>Üst yazı</label><input id="st_kicker" value="${esc(s.kicker)}"></div>
          <div class="field"><label>Vurgu rengi</label><input id="st_accent" type="color" value="${esc(s.accent || '#e5385a')}" style="height:44px"></div>
          <div class="field"><label>Arka plan</label><input id="st_bg" type="color" value="${esc(s.bg || '#12090c')}" style="height:44px"></div>
          <div class="field"><label>Panel rengi</label><input id="st_panel" type="color" value="${esc(s.panel || '#1b1116')}" style="height:44px"></div>
          <div class="field"><label>Yazı rengi</label><input id="st_text" type="color" value="${esc(s.text || '#f4ecef')}" style="height:44px"></div>
          <div class="field"><label>Köşe yuvarlaklığı (px)</label><input id="st_radius" type="number" min="0" max="40" value="${esc(s.radius || 16)}"></div>
          <div class="field"><label>Günlük kelime planı</label><input id="st_goal" type="number" min="1" value="${esc(s.dailyGoal || 10)}"></div>
          <div class="field"><label>Panel saydamlığı, %</label><input id="st_opacity" type="range" min="55" max="98" value="${esc(s.panelOpacity || 82)}" oninput="updateAppearanceSetting('panelOpacity',this.value);document.getElementById('st_opacity_value').textContent=this.value+'%'"><span class="small" id="st_opacity_value">${esc(s.panelOpacity || 82)}%</span></div>
          <div class="field"><label>Arka plan bulanıklığı, px</label><input id="st_blur" type="range" min="0" max="16" value="${esc(s.panelBlur ?? 6)}" oninput="updateAppearanceSetting('panelBlur',this.value)"></div>
        </div>
        <div class="form-row">
          <div class="field"><label>Hazır temalar</label>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn ghost sm" onclick="applyPreset('dark')">Koyu kırmızı</button>
              <button class="btn ghost sm" onclick="applyPreset('night')">Gece mavisi</button>
              <button class="btn ghost sm" onclick="applyPreset('light')">Açık</button>
              <button class="btn ghost sm" onclick="applyPreset('forest')">Yeşil</button>
            </div>
          </div>
        </div>
        <div class="form-row">
          <div class="field"><label>Site arka planı (resim, 2 MB'a kadar)</label><input id="st_bgimg" type="file" accept="image/*" onchange="pickBgImage(this)"></div>
        </div>
        ${s.bgImage ? `<div class="small" style="margin-bottom:10px">Arka plan seçildi · <button class="btn ghost sm" onclick="clearBgImage()">Arka planı kaldır</button></div>` : ''}
        <div class="form-row">
          <div class="field"><label>Banner başlığı (satır kırılabilir)</label><textarea id="st_ht">${esc(s.heroTitle)}</textarea></div>
          <div class="field"><label>Banner yazısı</label><textarea id="st_hx">${esc(s.heroText)}</textarea></div>
        </div>
        <button class="btn" onclick="saveSettings()">Kaydet</button>
      </div>

      <h3 class="sect">Kendi kelimelerim</h3>
      <div class="panel pad">
        <div class="form-row">
          <div class="field"><label>Rusça</label><input id="cw_ru" placeholder="örnek: дверь"></div>
          <div class="field"><label>Türkçe karşılığı</label><input id="cw_tr" placeholder="kapı"></div>
          <div class="field"><label>Okunuş</label><input id="cw_lat" placeholder="dver"></div>
          <div class="field"><label>Kelime notu</label><textarea id="cw_note" placeholder="Anlamı ve kullanımı — isteğe bağlı"></textarea></div>
          <button class="btn" style="align-self:flex-end" onclick="addWord()">Ekle</button>
        </div>
        <div class="panel" style="border:none">${custom.length ? custom.map((w, i) => `<div class="row"><div><b>${esc(w.ru)}</b> <span class="small">${esc(w.tr)} · ${esc(w.lat || '')}</span></div>
          <button class="btn ghost sm" onclick="delWord(${i})">Sil</button></div>`).join('') : '<div class="empty">Henüz kendi kelimen yok</div>'}</div>
      </div>

      <h3 class="sect">Veriler</h3>
      <div class="panel pad">
        <div class="row" style="border:none;padding:0;gap:10px;flex-wrap:wrap">
          <button class="btn ghost sm" onclick="exportData()">Yedeği indir (JSON)</button>
          <button class="btn ghost sm" onclick="document.getElementById('imp').click()">Yedeği yükle</button>
          <input id="imp" type="file" accept="application/json" style="display:none" onchange="importData(this)">
          <button class="btn ghost sm" onclick="resetProgress()">İlerlemeyi sıfırla</button>
        </div>
        <div class="small" style="margin-top:12px">Her şey yalnızca bu tarayıcıda saklanır (localStorage).</div>
      </div>`;
    $('#view').addEventListener('input', previewAppearance);
  }
  function previewAppearance() {
    const draft = Object.assign({}, S.settings);
    const fields = { st_brand: 'brand', st_title: 'title', st_sub: 'sub', st_kicker: 'kicker', st_accent: 'accent', st_bg: 'bg', st_panel: 'panel', st_text: 'text', st_radius: 'radius', st_opacity: 'panelOpacity', st_blur: 'panelBlur' };
    for (const [id, key] of Object.entries(fields)) {
      const el = document.getElementById(id);
      if (el) draft[key] = el.type === 'range' || el.type === 'number' ? Number(el.value) : el.value;
    }
    applySettings(draft);
  }
  function updateAppearanceSetting() { previewAppearance(); }

  function saveSettings() {
    const g = v => document.getElementById(v) ? document.getElementById(v).value : '';
    S.settings = Object.assign(S.settings, {
      brand: g('st_brand'), title: g('st_title'), sub: g('st_sub'), kicker: g('st_kicker'),
      accent: g('st_accent'), bg: g('st_bg'), panel: g('st_panel'), text: g('st_text'),
      radius: parseInt(g('st_radius'), 10) || 16, dailyGoal: parseInt(g('st_goal'), 10) || 10,
      panelOpacity: parseInt(g('st_opacity'), 10) || 82, panelBlur: g('st_blur') === '' ? 6 : Number(g('st_blur')),
      heroTitle: g('st_ht'), heroText: g('st_hx')
    });
    S.plan.goal = S.settings.dailyGoal;
    save(); applySettings(); alert('Kaydedildi');
  }
  function pickBgImage(input) {
    const f = input.files && input.files[0]; if (!f) return;
    if (f.size > 2 * 1024 * 1024) { alert('Resim 2 MB\'tan büyük — daha küçüğünü seç'); return; }
    const r = new FileReader();
    r.onload = () => { S.settings.bgImage = r.result; save(); applySettings(); pageProfile(); alert('Arka plan eklendi ve kaydedildi'); };
    r.readAsDataURL(f);
  }
  function clearBgImage() { S.settings.bgImage = ''; save(); applySettings(); pageProfile(); }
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
    const ru = $('#cw_ru').value.trim(), tr = $('#cw_tr').value.trim(), lat = $('#cw_lat').value.trim(), note = $('#cw_note').value.trim();
    if (!ru || !tr) return alert('Kelime ve karşılığı gerekli');
    if (allWords().some(w => ruLower(w.ru) === ruLower(ru))) return alert('Bu kelime zaten var');
    S.custom.push({ ru, tr, lat, note }); save(); pageProfile();
  }
  function delWord(i) { S.custom.splice(i, 1); save(); pageProfile(); }
  function exportData() {
    const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'lingua-ru-' + todayStr() + '.json'; a.click();
  }
  function importData(input) {
    const f = input.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => { try { S = Object.assign(blank(), JSON.parse(r.result)); save(); applySettings(); route(); alert('Yüklendi'); } catch (e) { alert('Dosya okunamadı'); } };
    r.readAsText(f);
  }
  function resetProgress() {
    if (!confirm('Kelime ilerlemesi ve istatistikler sıfırlansın mı? Kendi kelimelerin ve ayarlar kalır.')) return;
    S.progress = {}; S.stats = { answered: 0, correct: 0, days: {} }; S.mistakes = {};
    S.plan = { date: todayStr(), goal: S.settings.dailyGoal || 10, done: 0 };
    save(); route();
  }

  Object.assign(window, { answerWord, nextWord, showHint, speakWord, saveSettings, updateAppearanceSetting, addWord, delWord,
    exportData, importData, resetProgress, startToday, applyPreset, pickBgImage, clearBgImage });

  S = load(); applySettings(); route();
})();

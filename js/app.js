/* 升中面試 · 練習
   資料全部來自 data/questions.json 與 data/demos.json，程式碼不寫死題目。 */

(function () {
  'use strict';

  const LS = {
    lang: 'si.lang', cur: 'si.cur', star: 'si.star', pick: 'si.pick',
    done: 'si.done', set: 'si.set', self: 'si.self',
    auto: 'si.auto', tts: 'si.accent', filter: 'si.filter',
  };
  const readLS = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const saveLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  const T = (zh, en) => (state.lang === 'zh' ? zh : en);
  const LEVEL_LABEL = { standard: '標準版', advance: '進階版' };
  const LEVEL_LABEL_EN = { standard: 'Standard', advance: 'Advanced' };
  const levelLabel = lv => (state.lang === 'zh' ? LEVEL_LABEL : LEVEL_LABEL_EN)[lv] || lv;
  const LEVEL_ORDER = ['standard', 'advance'];

  let GROUPS = [], ITEMS = [], ITEM_MAP = {}, DEMOS = {}, AUDIO = {};
  const savedPicks = readLS(LS.pick, null);
  let state = {
    lang: readLS(LS.lang, 'zh'),
    curId: readLS(LS.cur, '') || 'A1',
    level: 'standard',
    stars: new Set(readLS(LS.star, [])),
    picks: new Set(savedPicks || []),
    hasSavedPicks: Array.isArray(savedPicks),
    filter: readLS(LS.filter, 'all') === 'star' ? 'star' : 'all',
    done: readLS(LS.done, {}),
    self: readLS(LS.self, {}),
    set: Object.assign({ limit: 60, rate: 0.8 }, readLS(LS.set, {})),
    accent: readLS(LS.tts, 'gb'),
    autoPlay: readLS(LS.auto, true),
  };

  /* 音軌語言跟介面走：中文用粵語（yue）、英文用 en；普通話軌不再提供入口 */
  const voice = () => (state.lang === 'zh' ? 'yue' : 'en');
  const audioOf = id => AUDIO[id] || {};
  const audioIn = (id, voiceCode) => audioOf(id)[voiceCode] || {};
  const voiceAudio = id => audioIn(id, voice());
  /* 中文版暫不提供音頻：沒有檔就整顆鈕收起；英文版必有聲（本地 mp3 優先，缺檔用瀏覽器 TTS） */
  const showPlay = file => !!file || state.lang !== 'zh';

  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = s => {
    s = Math.max(0, Math.floor(s || 0));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  const cur = () => ITEM_MAP[state.curId];
  const t = (obj, base) => obj[base + (state.lang === 'zh' ? 'Zh' : 'En')] || obj[base + 'Zh'] || '';

  /* ---------------- 載入 ---------------- */
  function bootError(msg) {
    $('#bootError').innerHTML =
      '<div class="boot"><h2>資料未載入</h2><p>' + esc(msg) + '</p>' +
      '<p>請在資料夾執行 <code>python scripts/build_data_js.py</code>，或改用伺服器：</p>' +
      '<p><code>python scripts/serve.py</code>，然後開 <code>http://127.0.0.1:8770</code>。</p></div>';
  }

  /* 先用 fetch 讀 JSON（經 http 開啟時最準）；雙擊 index.html 時 file:// 會被 CORS 擋，
     此時直接用 data/*.js 預先打包好的同一份資料（不再發出必敗的 fetch，避免 console 紅字）。 */
  function loadJSON(url, fallback) {
    const pre = window[fallback];
    if (location.protocol === 'file:' && pre) return Promise.resolve(pre);
    return fetch(url, { cache: 'no-store' }).then(r => {
      if (!r.ok) throw new Error(url + ' 讀取失敗（HTTP ' + r.status + '）');
      return r.json();
    }).catch(err => {
      if (pre) return pre;
      throw new Error((err.message || String(err)) + '；備用資料 ' + fallback + ' 亦未載入');
    });
  }

  /* 載入畫面：只在超過 250ms 還沒好時才顯示，本地瞬開不會閃一下白屏 */
  const bootLoad = $('#bootLoad');
  let bootTimer = null, bootShown = false, bootFinished = false;
  function setBootProgress(frac) {
    const bar = $('#bootBar');
    if (bar) bar.style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + '%';
  }
  function finishLoader() {
    bootFinished = true;
    clearTimeout(bootTimer);
    if (!bootShown) { bootLoad.hidden = true; return; }
    setBootProgress(1);
    setTimeout(() => {
      bootLoad.classList.remove('on');
      setTimeout(() => { bootLoad.hidden = true; }, 220);
    }, 260);
  }
  bootTimer = setTimeout(() => {
    if (bootFinished) return;
    bootShown = true;
    bootLoad.hidden = false;
    requestAnimationFrame(() => bootLoad.classList.add('on'));
  }, 250);

  let loadedParts = 0;
  const track = p => p.then(v => { loadedParts++; setBootProgress(loadedParts / 3); return v; });

  Promise.all([
    track(loadJSON('data/questions.json', '__QUESTION_DATA')),
    track(loadJSON('data/demos.json', '__DEMO_DATA')),
    track(loadJSON('data/audio.json', '__AUDIO_DATA').catch(() => ({})))
  ])
    .then(([q, d, a]) => {
      GROUPS = q.groups;
      DEMOS = (d && d.demos) || {};
      AUDIO = a || {};
      ITEMS = [];
      GROUPS.forEach(g => g.items.forEach(it => { it.group = g; ITEMS.push(it); ITEM_MAP[it.id] = it; }));
      measureCardHeights();   /* 首次繪製前先量好，避免卡片先矮後高 */
      boot();
      finishLoader();
    })
    .catch(err => { finishLoader(); bootError(err.message || String(err)); });

  /* ---------------- 工具 ---------------- */
  /* 本輪＝當前模式內的勾選題：只練收藏＝收藏 ∩ 勾選；全部題＝所有勾選 */
  function roundIds() {
    const picked = ITEMS.filter(it => state.picks.has(it.id));
    const scope = state.filter === 'star' ? picked.filter(it => state.stars.has(it.id)) : picked;
    return scope.map(it => it.id);
  }
  function idxInRound(id) {
    const ids = roundIds();
    const i = ids.indexOf(id);
    return i < 0 ? 0 : i;
  }
  /* 上下題的鄰居（跟手翻卡要在拖動時就知道會翻到哪一題），到端點回 null */
  function neighborId(delta) {
    const ids = roundIds();
    if (!ids.length) return null;
    const i = ids.indexOf(state.curId);
    if (i === -1) return delta > 0 ? ids[0] : ids[ids.length - 1];
    const j = Math.min(ids.length - 1, Math.max(0, i + delta));
    return ids[j] === state.curId ? null : ids[j];
  }
  function goQuestion(id) {
    if (!ITEM_MAP[id]) return;
    if (rec.active) stopRec(true);
    state.curId = id; saveLS(LS.cur, id);
    $('#panelPractice').scrollTop = 0;
    $('#panelDemo').scrollTop = 0;
    renderAll();
  }
  function step(delta) {
    const ids = roundIds();
    if (!ids.length) return;
    const before = state.curId;
    const i = ids.indexOf(state.curId);
    if (i === -1) { goQuestion(delta > 0 ? ids[0] : ids[ids.length - 1]); }
    else {
      const next = Math.min(ids.length - 1, Math.max(0, i + delta));
      goQuestion(ids[next]);
    }
    if (state.curId !== before) animateQuestion(delta > 0 ? 'next' : 'prev');
  }
  /* 卡框不動、內文依方向滑入；外框只做一次 1px 邊線回應 */
  let skipQin = false;
  function animateQuestion(dir) {
    const body = $('#qBody'), card = $('#teacherCard');
    if (!body || !card) return;
    if (skipQin) { skipQin = false; return; }
    body.classList.remove('qin-next', 'qin-prev');
    void body.offsetWidth;
    body.classList.add(dir === 'prev' ? 'qin-prev' : 'qin-next');
    card.classList.remove('snap');
    void card.offsetWidth;
    card.classList.add('snap');
    setTimeout(() => card.classList.remove('snap'), 420);
  }
  function closeSheets() {
    $('#mask').classList.remove('on');
    $$('.sheet').forEach(s => s.classList.remove('on'));
  }
  function openSheet(id) {
    closeLang();
    $('#mask').classList.add('on');
    $('#' + id).classList.add('on');
  }

  /* ---------------- 畫面：題目 ---------------- */
  /* 「作答時限」不再顯示數字：麥克風外圈是剩餘比例環，
     只有錄音中最後 10 秒才破例顯示小數字，其他時候一眼看比例即可。 */
  function renderTimer(sec) {
    const disc = $('#micDisc'), secEl = $('#timerSec');
    if (!disc || !secEl) return;
    const limit = Number(state.set.limit) || 0;
    const remain = limit ? Math.max(0, limit - sec) : 0;
    disc.classList.toggle('none', !limit);
    disc.classList.toggle('rec', rec.active);
    disc.classList.toggle('warn', !!limit && rec.active && remain <= 10);
    disc.style.setProperty('--p', limit ? String((rec.active ? remain / limit : 1) * 100) : '0');
    const showNum = !!limit && rec.active && remain <= 10;
    secEl.hidden = !showNum;
    if (showNum) secEl.textContent = String(Math.max(0, remain));
  }

  /* 題目卡高度：每題、每種語言各自量，短題不再被其他題或英文版撐高；
     切換語言時卡片貼合該語言實際行數。 */
  const qh = { zh: 0, en: 0 };
  const qih = { zh: {}, en: {} };
  const heightFor = (id, lang = state.lang) => Math.max(132, qih[lang][id] || qh[lang] || 0);
  const baseH = () => heightFor(state.curId);
  function measureCardHeights() {
    const card = $('#teacherCard');
    const host = card && card.closest('.panel__in');
    if (!card || !host) return;
    const clone = card.cloneNode(true);
    clone.removeAttribute('id');
    clone.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
    clone.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;pointer-events:none;min-height:0;height:auto';
    clone.style.width = Math.max(240, card.getBoundingClientRect().width) + 'px';
    host.appendChild(clone);
    const qt = clone.querySelector('.qtext');
    const qp = clone.querySelector('.probe');
    const raw = { zh: {}, en: {} };
    ['zh', 'en'].forEach(lang => {
      let max = 0;
      ITEMS.forEach(it => {
        qt.textContent = it[lang];
        const probe = it[lang === 'zh' ? 'probeZh' : 'probeEn'] || '';
        qp.textContent = probe;
        qp.hidden = !probe;
        const h = clone.getBoundingClientRect().height;
        raw[lang][it.id] = h;
        max = Math.max(max, h);
      });
      qh[lang] = Math.max(132, Math.floor(max / 4) * 4);
    });
    clone.remove();
    ITEMS.forEach(it => {
      ['zh', 'en'].forEach(lang => {
        const h = raw[lang][it.id] || 0;
        qih[lang][it.id] = Math.max(132, Math.floor(h / 4) * 4);
      });
    });
    applyCardHeight();
  }
  function applyCardHeight() {
    const card = $('#teacherCard');
    if (card) card.style.minHeight = qih[state.lang][state.curId] || qh.zh || qh.en ? baseH() + 'px' : '';
    syncWin();
  }
  /* 卡窗高度：貼合當前這一題（中英取大）的卡高，不再用全庫最長題撐高；
     多出來的垂直空間全部留在麥克風下方，標題位置不動 */
  function syncWin() {
    const win = $('#cardWin'), card = $('#teacherCard'), panel = $('#panelPractice');
    const inEl = win && win.parentElement;
    if (!win || !card || !panel || !inEl) return;
    const base = baseH();
    const cs = getComputedStyle(panel);
    const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const others = Array.from(inEl.children).filter(el => el !== win).reduce((a, el) => {
      const r = el.getBoundingClientRect(), m = getComputedStyle(el);
      return a + r.height + parseFloat(m.marginTop) + parseFloat(m.marginBottom);
    }, 0);
    const avail = panel.clientHeight - pad - others - 6;
    const target = Math.min(base, Math.max(132, avail));
    card.style.minHeight = Math.round(target) + 'px';
    win.style.height = Math.round(target) + 'px';
  }
  /* 底部面板實際高度寫回 --dock-h，內容底部預留才不會多也不會少 */
  function syncDock() {
    const p = document.querySelector('.player');
    if (!p) return;
    const h = Math.round(p.getBoundingClientRect().height);
    if (h) document.documentElement.style.setProperty('--dock-h', h + 'px');
  }
  /* 把「將要翻到的那一題」放進窗外：上滑時停在卡窗下緣，下滑時停在卡窗上緣 */
  function peekFill(id, dir) {
    const it = ITEM_MAP[id], peek = $('#peekCard');
    if (!it || !peek) return false;
    $('#peekLabel').textContent = T('問題 ' + it.id, 'Question ' + it.id);
    $('#peekText').textContent = it[state.lang];
    const probe = t(it, 'probe');
    $('#peekProbe').textContent = probe;
    $('#peekProbe').hidden = !probe;
    peek.style.minHeight = heightFor(id) + 'px';
    const h = $('#cardWin').clientHeight || $('#teacherCard').getBoundingClientRect().height;
    peek.style.top = (dir > 0 ? h + 12 : -(h + 12)) + 'px';
    peek.style.transform = 'translate3d(0,0,0)';
    peek.hidden = false;
    return true;
  }
  function peekReset() {
    const peek = $('#peekCard'), track = $('#cardTrack');
    if (peek) { peek.hidden = true; peek.classList.remove('armed'); peek.style.transform = ''; }
    if (track) {
      track.style.transition = 'none';
      track.style.transform = 'translate3d(0,0,0)';
      track.classList.remove('armed');
    }
  }

  function renderQuestion() {
    stopSpeak();
    const it = cur();
    if (!it) return;
    $('#qLabel').textContent = T('問題 ' + it.id, 'Question ' + it.id);
    $('#groupName').textContent = it.group[state.lang === 'zh' ? 'zh' : 'en'];
    $('#qText').textContent = it[state.lang];
    const probeText = t(it, 'probe');
    const qProbe = $('#qProbe');
    qProbe.textContent = probeText;
    qProbe.hidden = !probeText;

    const askFile = voiceAudio(it.id).ask;
    const askBtn = $('#askBtn');
    const show = showPlay(askFile);
    askBtn.hidden = !show;
    askBtn.disabled = false;
    askBtn.classList.toggle('on', false);

    const saved = recs[it.id];
    const isRecHere = rec.active && rec.id === it.id;
    $('#playRec').toggleAttribute('hidden', !saved || isRecHere);
    if (!isRecHere) {
      renderTimer(saved ? saved.sec : 0);
      $('#micHint').textContent = '';
      setMicIcon(false);
      $('#wave').hidden = true;
    }
    renderSelfCheck();
    updateDock();
    syncWin();
  }

  function renderSelfCheck() {
    const s = state.self[state.curId] || {};
    $$('#selfcheck .chk').forEach(b => b.classList.toggle('on', !!s[b.dataset.check]));
  }

  /* ---------------- 畫面：示範 ---------------- */
  function demoPack() {
    const d = DEMOS[state.curId] || {};
    return d[state.lang] || null;
  }

  function renderDemo() {
    $$('#demoSeg button').forEach(b => b.classList.toggle('on', b.dataset.lv === state.level));
    const pack = demoPack();
    const card = $('#demoCard');
    if (!pack) {
      card.innerHTML = '<p class="demo-empty">' + T('這一題的示範仍在撰寫，可先切換另一種語言。', 'The model answer for this question is still being written; try the other language.') + '</p>';
      return;
    }
    const text = pack[state.level];
    if (!text) {
      card.innerHTML = '<p class="demo-empty">' + T('這個長度未有示範，請切換另一個版本。', 'No model at this length; try another version.') + '</p>';
      return;
    }
    const a = voiceAudio(state.curId);
    /* 每個段落：有 mp3 就播檔，沒有就用 TTS 讀同一段文字（英文） */
    const segHtml = (txt, file, isProbe) => '<div class="dseg' + (isProbe ? ' dseg--probe' : '') + '"><p>' + esc(txt) + '</p>' +
      (showPlay(file) ? '<div class="dseg__foot"><button class="mini play" data-play-src="' + esc(file || '') +
        '" data-play-text="' + esc(txt) + '">▶ ' + T('播放', 'Play') + '</button></div>' : '') +
      '</div>';
    card.innerHTML = segHtml(text, a[state.level]) +
      (pack.probe ? segHtml(pack.probe, a.probe, true) : '');
  }

  /* ---------------- 底部狀態 ---------------- */
  function updateDock() {
    const ids = roundIds();
    const it = cur();
    if (!rec.active) { const s = recs[state.curId]; renderTimer(s ? s.sec : 0); }
    const inRound = !!it && ids.indexOf(it.id) >= 0;
    $('#posInfo').textContent = it
      ? (inRound ? (ids.indexOf(it.id) + 1) + ' / ' + ids.length : '— / ' + ids.length)
      : '— / ' + ids.length;
    $('#prevQ').disabled = !ids.length || (inRound && ids.indexOf(it.id) === 0);
    /* 下一題同時是完成入口；最後一題變「完成本輪」開結算，所以只在 0 題時停用 */
    const atLast = inRound && ids.indexOf(it.id) === ids.length - 1;
    $('#nextQ').disabled = !ids.length;
    $('#nextQ').textContent = atLast
      ? T('完成本輪', 'Finish')
      : (state.lang === 'zh' ? '下一題 ›' : 'Next ›');
    const starred = it && state.stars.has(it.id);
    $('#actStar').classList.toggle('on', !!starred);
    $('#starLbl').textContent = starred ? T('已收藏', 'Starred') : T('收藏', 'Star');
    $('#langLbl').textContent = state.lang === 'zh' ? '中文' : 'English';
    $('#actLang').classList.toggle('on', state.lang === 'en');

    /* 中文版現時無音檔：圖示固定靜音、不可按；一旦粵語 mp3 到位就自動可用 */
    const audioReady = state.lang !== 'zh' || !!voiceAudio(it ? it.id : state.curId).ask;
    const on = audioReady && state.autoPlay;
    /* SVG 沒有 .hidden 屬性，必須用 hidden 特性才真的切換圖示 */
    $('#icoVol').toggleAttribute('hidden', !on);
    $('#icoMute').toggleAttribute('hidden', on);
    /* 文字固定「聲音／Audio」，只有圖示切換；狀態靠圖示與 aria-label 表達 */
    $('#actAuto').setAttribute('aria-label', T('聲音：', 'Audio: ') + (on ? T('開', 'on') : T('關', 'off')));
    $('#actAuto').classList.toggle('on', on);
    $('#actAuto').disabled = !audioReady;
  }

  function renderAll() {
    applyChrome();
    applyCardHeight();
    renderQuestion();
    renderDemo();
    updateDock();
    syncDock();
    if ($('#listSheet').classList.contains('on')) renderList();
  }

  function applyChrome() {
    const zh = state.lang === 'zh';
    $$('[data-zh]').forEach(el => {
      const v = zh ? el.dataset.zh : el.dataset.en;
      if (v) el.textContent = v;
    });
    $('#askBtn').setAttribute('aria-label', zh ? '播放提問' : 'Play question');
    $('#playRec').setAttribute('aria-label', zh ? '播放錄音' : 'Play recording');
    $('#playRecTxt').textContent = zh ? '播放' : 'Play';
    $('#prevQ').textContent = zh ? '‹ 上一題' : '‹ Previous';
    $('#nextQ').textContent = zh ? '下一題 ›' : 'Next ›';
  }

  /* ---------------- 播放列表 ---------------- */
  /* 顯示範圍：star＝只看收藏；all＝全部。勾選是明確的，空集合＝0 題。 */
  const visibleItems = () => state.filter === 'star' ? ITEMS.filter(i => state.stars.has(i.id)) : ITEMS.slice();
  const visibleIds = () => visibleItems().map(i => i.id);
  const allVisiblePicked = () => { const v = visibleIds(); return v.length > 0 && v.every(id => state.picks.has(id)); };
  function savePicks() { saveLS(LS.pick, Array.from(state.picks)); state.hasSavedPicks = true; }

  function renderList() {
    const vis = visibleItems();
    const starView = state.filter === 'star';
    const n = starView
      ? vis.filter(it => state.picks.has(it.id)).length
      : state.picks.size;
    $('#pickCnt').innerHTML = state.lang === 'zh'
      ? '已選 <b>' + n + '</b> 題' + (starView ? ' · 收藏 ' + vis.length + ' 題' : '')
      : '<b>' + n + '</b> selected' + (starView ? ' · ' + vis.length + ' starred' : '');
    $$('#listFilter button').forEach(b => b.classList.toggle('on', b.dataset.filter === (state.filter === 'star' ? 'star' : 'all')));
    const bulk = $('#pickBulk');
    bulk.textContent = allVisiblePicked() ? T('清除勾選', 'Clear') : T('全部勾選', 'Select all');
    bulk.classList.toggle('on', allVisiblePicked());
    if (!vis.length) {
      $('#listBody').innerHTML = '<p class="list-empty">' + T('尚未收藏任何題目，先按題目右邊的星號。', 'No starred questions yet — tap the star on a question first.') + '</p>';
      return;
    }
    $('#listBody').innerHTML = GROUPS.map(g => {
      const items = vis.filter(i => i.group && i.group.id === g.id);
      if (!items.length) return '';
      const sel = items.filter(i => state.picks.has(i.id)).length;
      const all = items.length;
      const cls = sel === 0 ? '' : (sel === all ? 'on' : 'part');
      const mark = cls === 'on' ? '✓' : (cls === 'part' ? '–' : '');
      return `
      <div class="grp" data-g="${g.id}">
        <div class="grp__head">
          <button class="qbox ${cls}" data-gcheck="${g.id}" aria-label="勾選題組">${mark}</button>
          <button class="gn" data-gjump="${g.id}"><b>${g.id} · ${esc(g[state.lang === 'zh' ? 'zh' : 'en'])}</b>
            <span>${sel} / ${all} ${T('題', 'questions')}${g.advanced ? T(' · 進階', ' · advanced') : ''}</span></button>
        </div>
        <div class="grp__body">
          ${items.map(it => {
            const on = state.picks.has(it.id);
            const star = state.stars.has(it.id);
            return `<div class="qi ${it.id === state.curId ? 'cur' : ''}">
              <button class="qbox ${on ? 'on' : ''}" data-check="${it.id}" aria-label="勾選題目">${on ? '✓' : ''}</button>
              <button class="txt" data-jump="${it.id}"><b>${it.id}</b>${esc(it[state.lang])}</button>
              <button class="star ${star ? 'on' : ''}" data-star="${it.id}" aria-label="收藏">${star ? '★' : '☆'}</button>
            </div>`;
          }).join('')}
        </div>
      </div>`;
    }).join('');
  }

  /* ---------------- 錄音 ---------------- */
  const recs = {}; // id -> {url, sec}
  const rec = { active: false, mr: null, id: null, startedAt: 0, timer: null, stream: null, chunks: [] };

  function setMicIcon(isRec) {
    $('#micBtn').classList.toggle('rec', isRec);
    $('#micIcon').innerHTML = isRec
      ? '<rect x="8.4" y="8.4" width="7.2" height="7.2" rx="2"/>'
      : '<path d="M12 15.4a4.2 4.2 0 0 0 4.2-4.2V6.2a4.2 4.2 0 1 0-8.4 0v5a4.2 4.2 0 0 0 4.2 4.2z"/><path d="M5.6 11.4a6.4 6.4 0 0 0 12.8 0" fill="none" stroke="#fff" stroke-width="2"/><path d="M12 18v3.2M8.6 21.2h6.8" fill="none" stroke="#fff" stroke-width="2"/>';
  }

  async function startRec() {
    const it = cur();
    if (!it) return;
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      $('#micHint').textContent = T('這個瀏覽器不支援錄音，請用 Chrome 或 Edge。', 'This browser cannot record. Please use Chrome or Edge.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      rec.active = true; rec.id = it.id; rec.startedAt = Date.now(); rec.chunks = []; rec.stream = stream;
      const mt = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(m => MediaRecorder.isTypeSupported(m));
      rec.mr = new MediaRecorder(stream, mt ? { mimeType: mt } : undefined);
      rec.mr.ondataavailable = e => { if (e.data && e.data.size) rec.chunks.push(e.data); };
      rec.mr.onstop = () => finishRec();
      rec.mr.start();
      setMicIcon(true);
      $('#wave').hidden = false;
      $('#playRec').hidden = true;
      $('#askBtn').classList.remove('on');
      const limit = Number(state.set.limit) || 0;
      rec.timer = setInterval(() => {
        const sec = (Date.now() - rec.startedAt) / 1000;
        renderTimer(sec);
        if (limit && sec >= limit) stopRec();
      }, 200);
    } catch (e) {
      $('#micHint').textContent = e && e.name === 'NotAllowedError'
        ? T('需要麥克風權限：請在瀏覽器設定允許後再試。', 'Microphone permission needed: allow it in the browser, then try again.')
        : T('未能開始錄音，請檢查麥克風。', 'Could not start recording. Please check your microphone.');
    }
  }

  function stopRec(silent) {
    if (!rec.mr || rec.mr.state === 'inactive') { rec.active = false; return; }
    rec.stopAt = Date.now();
    rec.mr.stop();
    rec.active = false;
    clearInterval(rec.timer); rec.timer = null;
    $('#wave').hidden = true;
    setMicIcon(false);
    if (silent) return;
  }

  function finishRec() {
    const id = rec.id;
    const sec = Math.max(1, Math.round(((rec.stopAt || Date.now()) - rec.startedAt) / 1000));
    try { rec.stream.getTracks().forEach(x => x.stop()); } catch (e) {}
    const blob = new Blob(rec.chunks, { type: rec.mr.mimeType || 'audio/webm' });
    if (recs[id] && recs[id].url) URL.revokeObjectURL(recs[id].url);
    recs[id] = { url: URL.createObjectURL(blob), sec: sec };
    if (id === state.curId) {
      renderTimer(sec);
      $('#playRec').hidden = false;
      $('#micHint').textContent = '';
    }
  }

  /* ---------------- 音檔 ---------------- */
  const demoAudio = new Audio();
  demoAudio.preload = 'metadata';
  let demoRepeatLeft = 0;
  let pvBtn = null;   /* 正在播的那顆按鈕，用來做「再點即停」與圖示復原 */

  function clearPv() {
    if (!pvBtn) return;
    pvBtn.classList.remove('playing');
    pvBtn.setAttribute('aria-pressed', 'false');
    if (pvBtn.id === 'playRec') {
      const t = $('#playRecTxt');
      if (t) t.textContent = T('播放', 'Play');
    }
    if (pvBtn.dataset.pvLabel) {
      pvBtn.textContent = pvBtn.dataset.pvLabel;
      delete pvBtn.dataset.pvLabel;
    }
    pvBtn = null;
  }
  function markPv(btn) {
    pvBtn = btn || null;
    if (!btn) return;
    btn.classList.add('playing');
    btn.setAttribute('aria-pressed', 'true');
    if (btn.id === 'playRec') {
      const t = $('#playRecTxt');
      if (t) t.textContent = T('停止', 'Stop');
    }
    if (btn.matches('[data-play-src]')) {
      btn.dataset.pvLabel = btn.textContent;
      btn.textContent = T('❚❚ 停止', '❚❚ Stop');
    }
  }
  function stopPlayback() {
    if (!demoAudio.paused) demoAudio.pause();
    try { demoAudio.currentTime = 0; } catch (e) { /* 尚無來源 */ }
    demoRepeatLeft = 0;
    if (TTS_OK) speechSynthesis.cancel();
    clearPv();
  }

  demoAudio.addEventListener('ended', () => {
    if (demoRepeatLeft > 1) { demoRepeatLeft--; demoAudio.currentTime = 0; demoAudio.play(); }
    else { demoRepeatLeft = 0; clearPv(); }
  });

  function playFile(src, note, text, btn) {
    if (!src) { speak(text, btn); return; }
    if (btn && pvBtn === btn && !demoAudio.paused) { stopPlayback(); return; }   /* 再點同一顆＝停止 */
    stopPlayback();
    demoAudio.src = src;
    demoAudio.playbackRate = speed();
    demoRepeatLeft = 1;
    demoAudio.currentTime = 0;
    demoAudio.play().catch(() => {
      if (note) note.textContent = T('音檔未能播放，請確認檔案存在。', 'Audio could not play; please check the file.');
    });
    markPv(btn);
  }

  /* 英文沒有 mp3 時用瀏覽器內建 TTS：
     英式（預設）優先 Edge 的 Sonia；美式優先 Aria／Jenny。語速由設定決定（0.8／0.9／1.0）。
     裝置沒有該口音的聲音，設定裡的按鈕會灰掉，不會靜靜換成另一種。 */
  const speed = () => {
    const r = Number(state.set.rate);
    return r === 0.9 || r === 1 ? r : 0.8;
  };
  const TTS_OK = 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  const FEMALE_HINT = /female|woman|sonia|serena|kate|hazel|libby|amy|emma|joanna|joanne|salli|aria|jenny|natasha|zira|michelle|ava|ana|olivia|maisie/i;
  const GB_NAME = /Sonia|Libby|Kate|Hazel|Serena|Maisie|Abbi|Bella|Olivia/;
  const US_NAME = /Aria|Jenny|Michelle|Zira|Ana|Ava|Emma|Monica|Ashley|Guy|Davis/;
  const enVoices = () => (TTS_OK ? (speechSynthesis.getVoices() || []).filter(v => /^en/i.test(v.lang)) : []);

  function voicesFor(acc) {
    const all = enVoices();
    if (acc === 'gb') return all.filter(v => /^en[-_]GB/i.test(v.lang) || GB_NAME.test(v.name));
    return all.filter(v => /^en[-_]US/i.test(v.lang) || US_NAME.test(v.name));
  }
  function pickTTSVoice() {
    const cand = voicesFor(state.accent);
    if (!cand.length) return null;
    const pref = state.accent === 'gb'
      ? ['Sonia', 'Libby', 'Kate', 'Hazel', 'Serena', 'Maisie']
      : ['Aria', 'Jenny', 'Michelle', 'Zira', 'Ana', 'Ava', 'Emma', 'Monica'];
    for (let i = 0; i < pref.length; i++) {
      const hit = cand.find(v => v.name.indexOf(pref[i]) >= 0);
      if (hit) return hit;
    }
    return cand.find(v => FEMALE_HINT.test(v.name)) || cand[0];
  }
  function ensureAccent() {
    if (voicesFor(state.accent).length) return;
    const other = state.accent === 'gb' ? 'us' : 'gb';
    if (voicesFor(other).length) { state.accent = other; saveLS(LS.tts, other); }
  }
  if (TTS_OK) {
    ensureAccent();
    speechSynthesis.addEventListener('voiceschanged', () => {
      ensureAccent();
      if ($('#setSheet').classList.contains('on')) renderSettings();
    });
  }
  function stopSpeak() {
    stopPlayback();
  }
  function speak(text, btn) {
    if (!TTS_OK || !text) return false;
    if (btn && pvBtn === btn && speechSynthesis.speaking) { stopPlayback(); return true; }
    stopPlayback();
    const u = new SpeechSynthesisUtterance(String(text));
    u.lang = state.accent === 'gb' ? 'en-GB' : 'en-US';
    u.rate = speed();
    u.pitch = 1;
    const v = pickTTSVoice();
    if (v) u.voice = v;
    u.onend = u.onerror = () => { if (pvBtn === btn) clearPv(); };
    speechSynthesis.speak(u);
    markPv(btn);
    return true;
  }


  /* ---------------- 語言 ---------------- */
  function openLang() {
    const pop = $('#langPop');
    pop.classList.add('on');
    const b = $('#actLang').getBoundingClientRect();
    const w = 150, h = 112;
    let left = b.left + b.width / 2 - w / 2;
    left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
    pop.style.left = left + 'px';
    pop.style.bottom = (window.innerHeight - b.top + 8) + 'px';
    $$('#langPop button').forEach(x => x.classList.toggle('on', x.dataset.lang === state.lang));
  }
  function closeLang() { $('#langPop').classList.remove('on'); }
  function setLang(lang) {
    if (lang !== 'zh' && lang !== 'en') return;
    if (state.lang === lang) { closeLang(); return; }
    state.lang = lang; saveLS(LS.lang, lang);
    closeLang();
    renderAll();
  }

  /* ---------------- 設定 ---------------- */
  function renderSettings() {
    const limitOpts = [[30, T('30 秒','30 s')], [45, T('45 秒','45 s')], [60, T('60 秒','60 s')], [0, T('不限','No limit')]];
    $('#setLimit').innerHTML = limitOpts.map(([v, l]) =>
      `<button class="opt ${Number(state.set.limit) === v ? 'on' : ''}" data-set="limit" data-v="${v}">${l}</button>`).join('');
    $('#setRate').innerHTML = [[0.8, '0.8×'], [0.9, '0.9×'], [1, '1.0×']].map(([v, l]) =>
      `<button class="opt ${speed() === v ? 'on' : ''}" data-set="rate" data-v="${v}">${l}</button>`).join('');
    /* 英式／美式：這台裝置沒有該口音的聲音就灰掉，不能切過去 */
    $$('#setAccent button').forEach(b => {
      const acc = b.dataset.accent;
      const ok = voicesFor(acc).length > 0;
      b.disabled = !ok;
      b.classList.toggle('on', state.accent === acc && ok);
    });
  }

  /* ---------------- 結算 ---------------- */
  function summary() {
    const ids = roundIds();
    const answered = ids.filter(id => recs[id] || state.done[id]).length;
    const starred = ids.filter(id => state.stars.has(id)).length;
    $('#sumBox').innerHTML =
      '<p class="big">' + T(answered + ' / ' + ids.length + ' 題已作答', answered + ' of ' + ids.length + ' answered') + '</p>' +
      '<p>' + T('本輪範圍：', 'This round: ') + (state.picks.size ? T('自選 ' + ids.length + ' 題', ids.length + ' selected') : T('全部 ' + ids.length + ' 題', 'all ' + ids.length)) + '</p>' +
      '<p>' + T('其中收藏（重點題）：' + starred + ' 題', 'Starred (key questions): ' + starred) + '</p>' +
      '<button class="go" id="sumBack">' + T('回到第一題', 'Back to Q1') + '</button>';
    $('#sumBack').addEventListener('click', () => {
      goQuestion(ids[0]); closeSheets(); goPanel(0);
    });
    openSheet('sumSheet');
  }

  /* ---------------- 兩屏 ---------------- */
  let curPanel = 0;
  function goPanel(i) {
    i = Math.max(0, Math.min(1, i));
    const deck = $('#deck');
    deck.scrollTo({ left: deck.clientWidth * i, behavior: 'smooth' });
  }
  function syncPanel() {
    const deck = $('#deck');
    const i = Math.round(deck.scrollLeft / deck.clientWidth);
    if (i !== curPanel) {
      curPanel = i;
      $$('.dot').forEach(d => d.classList.toggle('on', +d.dataset.p === i));
    }
  }

  /* ---------------- 事件 ---------------- */
  function wire() {
    $('#micBtn').addEventListener('click', () => { rec.active ? stopRec() : startRec(); });
    $('#playRec').addEventListener('click', () => {
      const r = recs[state.curId];
      if (!r) return;
      if (pvBtn === $('#playRec') && !demoAudio.paused) { stopPlayback(); return; }
      stopPlayback();
      demoAudio.src = r.url; demoRepeatLeft = 1; demoAudio.currentTime = 0;
      demoAudio.playbackRate = 1;   /* 自己錄的音用原速回放，不受語速設定影響 */
      demoAudio.play().catch(() => {});
      markPv($('#playRec'));
    });
    $('#selfcheck').addEventListener('click', e => {
      const b = e.target.closest('[data-check]');
      if (!b) return;
      const k = b.dataset.check;
      const s = Object.assign({}, state.self[state.curId] || {});
      s[k] = !s[k];
      state.self[state.curId] = s;
      saveLS(LS.self, state.self);
      b.classList.toggle('on', !!s[k]);
    });

    const askText = () => {
      const it = cur();
      if (!it) return '';
      return state.lang === 'en'
        ? it.en + (t(it, 'probe') ? ' ... ' + t(it, 'probe') : '')
        : it.zh;
    };
    const playAsk = () => {
      const f = voiceAudio(state.curId).ask;
      if (f) playFile(f, null, '', $('#askBtn'));
      else if (state.lang === 'en') speak(askText(), $('#askBtn'));
      else return;
    };
    $('#askBtn').addEventListener('click', playAsk);

    /* 「下一題」同時標記本題完成；在最後一題則開結算 */
    function nextQuestion() {
      const ids = roundIds();
      if (!ids.length) return;
      const i = ids.indexOf(state.curId);
      if (i !== -1) {
        state.done[state.curId] = { at: Date.now() };
        saveLS(LS.done, state.done);
        updateDock();
      }
      if (i === -1) { step(1); goPanel(0); return; }
      if (i >= ids.length - 1) { summary(); return; }
      step(1); goPanel(0);
      if (!state.autoPlay) return;
      const f = voiceAudio(state.curId).ask;
      if (f || state.lang === 'en') setTimeout(playAsk, 260);
    }
    $('#demoSeg').addEventListener('click', e => {
      const b = e.target.closest('[data-lv]');
      if (!b) return;
      state.level = b.dataset.lv;
      renderDemo();
    });
    $('#demoCard').addEventListener('click', e => {
      const b = e.target.closest('[data-play-src]');
      if (!b || b.disabled) return;
      const src = b.dataset.playSrc || '';
      playFile(src, null, b.dataset.playText || '', b);
    });
    $('#actAuto').addEventListener('click', () => {
      if (state.lang === 'zh') return;
      state.autoPlay = !state.autoPlay;
      saveLS(LS.auto, state.autoPlay);
      updateDock();
    });

    $('#actLang').addEventListener('click', e => {
      e.stopPropagation();
      $('#langPop').classList.contains('on') ? closeLang() : openLang();
    });
    $('#langPop').addEventListener('click', e => {
      const b = e.target.closest('[data-lang]');
      if (b) setLang(b.dataset.lang);
    });
    document.addEventListener('click', e => {
      if (!e.target.closest('#langPop') && !e.target.closest('#actLang')) closeLang();
    });

    $('#actStar').addEventListener('click', () => {
      const id = state.curId;
      state.stars.has(id) ? state.stars.delete(id) : state.stars.add(id);
      saveLS(LS.star, Array.from(state.stars));
      renderAll();
    });
    $('#actSet').addEventListener('click', () => { renderSettings(); openSheet('setSheet'); });
    $('#actList').addEventListener('click', () => {
      renderList(); openSheet('listSheet');
      const body = document.querySelector('#listSheet .sh-body');
      const curRow = document.querySelector('.qi.cur');
      if (body && curRow) body.scrollTop = Math.max(0, curRow.offsetTop - 150);
    });

    $('#prevQ').addEventListener('click', () => { step(-1); goPanel(0); });
    $('#nextQ').addEventListener('click', nextQuestion);

    /* 手機／平板（只在題目頁）：向上滑＝下一題，向下滑＝上一題
       卡片跟手移動、下一題卡即時由窗外滑進來；放手過門檻才翻，否則彈回。
       示範頁的上下滑純粹用來滾動閱讀，不觸發跳題 */
    {
      const practiceEl = $('#panelPractice'), win = $('#cardWin'), track = $('#cardTrack'), peek = $('#peekCard');
      let g = null;
      const threshold = h => Math.max(48, h * 0.2);
      const scrollable = (el, dir) => {
        let n = el;
        while (n && n.nodeType === 1) {
          const st = getComputedStyle(n);
          if (/(auto|scroll)/.test(st.overflowY) && n.scrollHeight > n.clientHeight + 2) {
            if (dir > 0 ? n.scrollTop > 2 : n.scrollTop + n.clientHeight < n.scrollHeight - 2) return n;
          }
          n = n.parentElement;
        }
        return null;
      };
      const winH = () => win.clientHeight || $('#teacherCard').getBoundingClientRect().height;
      const move = d => {
        track.style.transform = 'translate3d(0,' + d + 'px,0)';
        if (!peek.hidden) peek.style.transform = 'translate3d(0,' + d + 'px,0)';
      };
      practiceEl.addEventListener('touchstart', e => {
        if (e.touches.length !== 1 || e.target.closest('button, a, input')) { g = null; return; }
        const t = e.touches[0];
        track.classList.remove('armed');
        peek.classList.remove('armed');
        /* 練習頁任何位置上下滑都翻題（按鈕已在上面排除、底欄不在本面板內）；
           只有極矮機整頁溢出、內容真的還能往該方向滾時，才退回原生滾動 */
        g = { x: t.clientX, y: t.clientY, at: Date.now(), dy: 0, active: false, dir: 0, target: null, armed: false };
      }, { passive: true });
      practiceEl.addEventListener('touchmove', e => {
        if (!g) return;
        const t = e.touches[0];
        const dx = t.clientX - g.x, dy = t.clientY - g.y;
        if (!g.active) {
          if (Math.abs(dy) < 10 || Math.abs(dy) < Math.abs(dx) * 1.25) {
            if (Math.abs(dx) > 18) g = null;   /* 明顯是左右滑，交給切屏手勢 */
            return;
          }
          g.dir = dy > 0 ? 1 : -1;
          if (practiceEl.scrollHeight - practiceEl.clientHeight > 12 && scrollable(e.target, g.dir)) { g = null; return; }
          g.active = true;
          g.target = neighborId(-g.dir);
          track.style.transition = 'none';
          peek.style.transition = 'none';
          if (g.target) peekFill(g.target, -g.dir);
          else peek.hidden = true;
        }
        e.preventDefault();
        g.dy = dy;
        const h = winH(), lim = h + 16;
        let d = dy * 0.95;
        if (!g.target) d = Math.max(-72, Math.min(72, dy * 0.28));   /* 端點：橡筋阻抗 */
        d = Math.max(-lim, Math.min(lim, d));
        move(d);
        const armed = !!g.target && Math.abs(d) >= threshold(h);
        if (armed !== g.armed) {
          g.armed = armed;
          peek.classList.toggle('armed', armed);
          track.classList.toggle('armed', armed);
        }
      }, { passive: false });
      practiceEl.addEventListener('touchend', () => {
        if (!g) return;
        const s = g; g = null;
        if (!s.active) return;
        const h = winH();
        const commit = !!s.target && Math.abs(s.dy) >= threshold(h);
        const ease = 'transform .26s cubic-bezier(.2,.8,.2,1)';
        track.style.transition = ease;
        peek.style.transition = ease;
        if (commit) {
          const far = (s.dy > 0 ? 1 : -1) * (h + 12);
          move(far);
          setTimeout(() => {
            skipQin = true;
            if (s.dir < 0) nextQuestion(); else { step(-1); goPanel(0); }
            peekReset();
            syncWin();
          }, 250);
        } else {
          move(0);
          peek.classList.remove('armed');
          track.classList.remove('armed');
          setTimeout(() => { if (!g) { peek.hidden = true; peek.style.transform = ''; } }, 280);
        }
      }, { passive: true });
    }

    $('#navL')?.addEventListener('click', () => goPanel(curPanel - 1));
    $('#navR')?.addEventListener('click', () => goPanel(curPanel + 1));
    $$('.dot').forEach(d => d.addEventListener('click', () => goPanel(+d.dataset.p)));
    $('#deck').addEventListener('scroll', syncPanel, { passive: true });

    $('#mask').addEventListener('click', closeSheets);
    $$('[data-close]').forEach(b => b.addEventListener('click', closeSheets));

    $('#listBody').addEventListener('click', e => {
      const g = e.target.closest('[data-gcheck]');
      if (g) {
        const group = GROUPS.find(x => x.id === g.dataset.gcheck);
        const vis = visibleItems().filter(i => i.group && i.group.id === group.id);
        const turnOff = vis.length && vis.every(i => state.picks.has(i.id));
        vis.forEach(i => turnOff ? state.picks.delete(i.id) : state.picks.add(i.id));
        savePicks();
        renderList(); updateDock(); return;
      }
      const c = e.target.closest('[data-check]');
      if (c) {
        const id = c.dataset.check;
        state.picks.has(id) ? state.picks.delete(id) : state.picks.add(id);
        savePicks();
        renderList(); updateDock(); return;
      }
      const s = e.target.closest('[data-star]');
      if (s) {
        const id = s.dataset.star;
        state.stars.has(id) ? state.stars.delete(id) : state.stars.add(id);
        saveLS(LS.star, Array.from(state.stars));
        renderList(); updateDock(); return;
      }
      const j = e.target.closest('[data-jump]');
      if (j) { goQuestion(j.dataset.jump); closeSheets(); goPanel(0); return; }
      const gj = e.target.closest('[data-gjump]');
      if (gj) {
        const group = GROUPS.find(x => x.id === gj.dataset.gjump);
        goQuestion(group.items[0].id); closeSheets(); goPanel(0);
      }
    });

    /* 顯示收藏／顯示全部：只切換列表視野，不動勾選 */
    $('#listFilter').addEventListener('click', e => {
      const b = e.target.closest('[data-filter]');
      if (!b) return;
      state.filter = b.dataset.filter === 'star' ? 'star' : 'all';
      saveLS(LS.filter, state.filter);
      /* 切換範圍後，若當前題不在本輪，先落到本輪第一題，免得出現「— / 1」 */
      const ids = roundIds();
      if (ids.length && !ids.includes(state.curId)) {
        state.curId = ids[0];
        saveLS(LS.cur, state.curId);
        renderQuestion(); renderDemo();
      }
      renderList(); updateDock();
    });
    /* 一顆鈕兩種狀態：範圍內全勾 → 清除；否則全勾 */
    $('#pickBulk').addEventListener('click', () => {
      const vis = visibleIds();
      if (allVisiblePicked()) vis.forEach(id => state.picks.delete(id));
      else vis.forEach(id => state.picks.add(id));
      savePicks();
      renderList(); updateDock();
    });

    $('#setSheet').addEventListener('click', e => {
      const ab = e.target.closest('[data-accent]');
      if (ab && !ab.disabled) {
        state.accent = ab.dataset.accent;
        saveLS(LS.tts, state.accent);
        renderSettings();
        return;
      }
      const b = e.target.closest('[data-set]');
      if (!b) return;
      const k = b.dataset.set, v = b.dataset.v;
      state.set[k] = Number(v);
      saveLS(LS.set, state.set);
      if (k === 'rate') demoAudio.playbackRate = speed();   /* 正在播的音檔即時跟隨 */
      renderSettings(); updateDock();
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') goPanel(curPanel + 1);
      if (e.key === 'ArrowLeft') goPanel(curPanel - 1);
    });
    window.addEventListener('pagehide', () => { if (rec.active) stopRec(true); });
    /* 轉向／改變視窗大小：重新量卡高（去抖），量完即時套用 */
    let rzTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(rzTimer);
      rzTimer = setTimeout(() => { if (ITEMS.length) { measureCardHeights(); syncDock(); } }, 250);
    });
  }

  /* ---------------- 啟動 ---------------- */
  function boot() {
    if (!ITEM_MAP[state.curId]) state.curId = ITEMS[0].id;
    /* 首次開啟預設全勾；之後尊重使用者清掉的結果，空集合就是 0 題 */
    if (!state.hasSavedPicks) { state.picks = new Set(ITEMS.map(i => i.id)); savePicks(); }
    wire();
    $('#deck').scrollTo({ left: 0, behavior: 'auto' });
    try { localStorage.removeItem('si.notes'); } catch (e) {}
    renderAll();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { if (ITEMS.length) measureCardHeights(); }).catch(() => {});
    }
    $('#bootError').innerHTML = '';
  }
})();




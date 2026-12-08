/* 畫面與流程：地圖、上課（看示範 → 跟著做 → 自己做）、結果、更衣室、家長頁。
 * 規則都在 abacus.js / lessons.js / store.js，這裡只負責畫面和按鈕。
 */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var Z = Zhuyin.html;
  var storage = (function () {
    var s;
    try { s = window.localStorage; s.getItem('x'); }
    catch (e) { return { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} }; }
    if (!window.ABACUS_PREVIEW) return s;
    // 預覽版（/preview/，2026-11-28）：和正式版同一個網域，localStorage 是共用的，
    // 所以 key 都加 preview: 前綴，試玩不會動到小朋友正式的進度；第一次打開時複製一份正式版進度過來
    var P = 'preview:';
    if (s.getItem(P + 'copied') === null) {
      for (var i = 0; i < s.length; i++) {
        var k = s.key(i);
        if (k && k.indexOf('abacus_kids') === 0) s.setItem(P + k, s.getItem(k));
      }
      s.setItem(P + 'copied', '1');
    }
    return {
      getItem: function (k) { return s.getItem(P + k); },
      setItem: function (k, v) { s.setItem(P + k, v); },
      removeItem: function (k) { s.removeItem(P + k); }
    };
  })();
  // 小朋友帳號：每個人一份進度（2026-11-27）
  var meta = Store.loadProfiles(storage), curId = meta.current;
  // 預覽版（2026-11-28 使用者要求）：關卡全部打開，方便試玩新區域；正式版照原本進度一關一關開
  function loadState(id) {
    var x = Store.load(storage, id);
    if (window.ABACUS_PREVIEW && x.unlockAll === undefined) x.unlockAll = true;   // 家長頁可以關掉（試跳級用）
    return x;
  }
  var st = loadState(curId);
  var speaker = Voice.makeSpeaker(window.speechSynthesis || null, function () { return st.voice; });
  // 說話時同時在上課畫面顯示字幕（含注音）；故事、說明這種畫面上已經有字的，傳 {caption: false}
  var say = function (text, opts) {
    opts = opts || {};
    var cap = document.getElementById('caption'), lesson = document.getElementById('scr-lesson');
    if (cap && lesson && !lesson.hidden && opts.caption !== false) cap.innerHTML = Z(Voice.spoken(opts.captionText !== undefined ? opts.captionText : text).replace(/\s+/g, ' '));
    return speaker.say(text, opts);
  };
  function clearCaption() { var cap = document.getElementById('caption'); if (cap) cap.innerHTML = ''; }
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var PRAISE = ['答對了！好棒！', '太棒了！', '好厲害！', '答對了，繼續加油！', '完全正確！'];
  var KIND_NAMES = { direct: '直接撥', five: '五的好朋友', ten: '十的好朋友', set: '撥出數字', read: '看珠說數字', mul: '九九乘法', div: '九九除法', divab: '算盤除法' };
  // 檢定類（級檢定、九九勳章）：不給提示、答錯直接下一題
  function examLike(l) { return !!(l && (l.exam || l.badge)); }

  function persist() { Store.save(storage, st, curId); showStars(); }

  // 💎 大星星（2026-12-01）：47 → 💎4 ⭐7，數字加粗
  function starHtml(n) { return Store.starText(n).replace(/(\d+)/g, '<b>$1</b>'); }
  function showStars() { $('stars').innerHTML = starHtml(st.stars); }

  // 整張角色圖（沒有 crop）才疊舞台特效（2026-12-01）
  function fxKind(wear) { var it = wear && wear.fx ? Store.item(wear.fx) : null; return it ? it.look.kind : ''; }
  // 特效分兩層（2026-12-04 Antigravity 檢查建議）：光芒、魔法陣、流星、煙火這些畫在舞台和角色中間（<!--fxb--> 的位置），
  // 其他的疊在角色前面；原本畫風的角色圖沒有那個位置，就全部疊在前面
  function withFx(svg, wear, form) {
    var k = fxKind(wear);
    if (!k) return svg;
    var backed = svg.indexOf('<!--fxb-->') >= 0 && Fx.hasBack(k);
    if (backed) svg = svg.replace('<!--fxb-->', Fx.back(k));
    // 變身戰士（有 type）：煙火放大；能量核心、雷達攔截要知道是不是機器人型態、哪一台（胸口的燈在哪）
    var type = wear.type ? Store.item(wear.type).look.kind : '', ctx = { form: form, type: type, art: svg.indexOf('<!--fxb-->') >= 0 || backed };
    return '<span class="fxwrap' + (wear.type ? ' fx-truck' : '') + '">' + svg + Fx.layer(k, backed, ctx) + '</span>';
  }
  function heroSvg(state, id, crop) {
    Heroes.setArt(!state.classicArt);
    var w = Store.curWear(state), svg = Heroes.svg(state.char, w, id, crop, state.form);
    return crop ? svg : withFx(svg, w, state.form);
  }
  function faceCrop(ch, form) { return ch === 'truck' ? (form === 'robot' ? 'robohead' : 'side') : 'head'; }
  function curName() { var p = meta.list.filter(function (x) { return x.id === curId; })[0]; return p ? p.name : ''; }
  function renderWhoChip() {
    $('who-name').textContent = curName();
    $('who-face').innerHTML = heroSvg(st, 'whochip', faceCrop(st.char, st.form));
  }

  // ---- 誰要玩？（開始畫面）----
  function renderWhoList() {
    var html = meta.list.map(function (p) {
      var s2 = p.id === curId ? st : Store.load(storage, p.id);
      return '<button class="who-card" data-pid="' + p.id + '"><span class="who-pic">' + heroSvg(s2, 'who' + p.id, faceCrop(s2.char, s2.form)) +
        '</span><b>' + escapeHtml(p.name) + '</b><span class="who-stars">' + starHtml(s2.stars) + '</span></button>';
    }).join('');
    if (meta.list.length < Store.MAX_PROFILES) html += '<button class="who-card add" data-pid="+"><span class="plus">＋</span><span class="addtxt">' + Z('新增小朋友') + '</span></button>';
    $('who-list').innerHTML = html;
  }
  function pickProfile(id) {
    curId = id; meta.current = id; Store.saveProfiles(storage, meta);
    st = loadState(id);
    speaker.refresh();
    renderWhoChip();
    audio();
    say('歡迎來到珠心算小英雄，' + curName() + '！選一個關卡開始吧。');
    goMap();
  }
  function addProfile() {
    var name = window.prompt('小朋友的名字（最多 8 個字）', '');
    if (name === null) return null;
    var p = Store.addProfile(meta, name);
    if (!p) { window.alert('最多 ' + Store.MAX_PROFILES + ' 個小朋友'); return null; }
    Store.saveProfiles(storage, meta);
    return p;
  }
  function showWho() {
    phase = ''; speaker.stop(); stopDemo();
    renderWhoList(); show('scr-start');
  }

  // ---- 音效（WebAudio 簡單的叮聲，不用音檔）----
  var actx = null;
  function audio() {
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
    return actx;
  }
  function tone(freq, at, len, vol) {
    var a = audio(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + len + 0.02);
  }
  function tick() { tone(1200, 0, 0.06, 0.12); }
  // 泡泡破掉的「啵」：很短的音從高滑到低（2026-12-04）
  function pop() {
    var a = audio(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
    o.type = 'triangle';
    o.frequency.setValueAtTime(1100, t); o.frequency.exponentialRampToValueAtTime(220, t + 0.09);
    g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 0.13);
  }
  function chime() { tone(784, 0, 0.25, 0.2); tone(988, 0.12, 0.25, 0.2); tone(1319, 0.24, 0.4, 0.2); }

  function show(id) {
    document.querySelectorAll('.screen').forEach(function (s) { s.hidden = s.id !== id; });
    window.scrollTo(0, 0);
  }
  // 2026-11-27 使用者：撥珠子的時候整個畫面會跟著動。手指從算盤上開始滑，就不捲動頁面（只有珠子會動），
  // iPad Safari 的「橡皮筋」回彈也一起擋（touchmove 要 passive:false 才能 preventDefault）。
  // 只擋算盤上的手勢：手機等小螢幕上課畫面可能比螢幕長，其他地方還是要能捲。
  document.addEventListener('touchmove', function (e) {
    if (e.target.closest && e.target.closest('.abacus')) e.preventDefault();
  }, { passive: false });

  // ---- 算盤畫面 ----
  function AbacusView(el, count) {
    var rods = Abacus.fromValue(0, count), onTap = null, enabled = true, showDigits = true, cols = [];
    el.innerHTML = '';
    for (var i = count - 1; i >= 0; i--) {
      var col = document.createElement('div');
      col.className = 'rod';
      var lower = '';
      for (var k = 0; k < 4; k++) lower += '<button class="bead" data-rod="' + i + '" data-part="l" data-k="' + k + '" aria-label="一珠"></button>';
      col.innerHTML = '<div class="upper"><i class="stick"></i><button class="bead five" data-rod="' + i +
        '" data-part="u" aria-label="五珠"></button></div><div class="beam"></div><div class="lower"><i class="stick"></i>' +
        lower + '</div><div class="rodlabel"><span class="rname">' + Zhuyin.html(Abacus.ROD_NAMES[i]) + '</span><b class="digit"></b></div>';
      el.appendChild(col);
      cols[i] = col;
    }
    el.onpointerdown = function (e) {
      var b = e.target.closest('.bead');
      if (!b || !enabled) return;
      e.preventDefault();
      var r = +b.dataset.rod;
      var next = b.dataset.part === 'u' ? Abacus.tapUpper(rods, r) : Abacus.tapLower(rods, r, +b.dataset.k);
      if (Abacus.same(next, rods)) return;
      set(next); tick();
      if (onTap) onTap(Abacus.clone(rods));
    };
    function render() {
      rods.forEach(function (r, i) {
        var col = cols[i];
        col.querySelector('[data-part="u"]').classList.toggle('on', r.u === 1);
        col.querySelectorAll('[data-part="l"]').forEach(function (b) {
          var k = +b.dataset.k;
          b.classList.toggle('on', k < r.l);
          b.style.setProperty('--pos', k < r.l ? k : k + 1);
        });
        col.querySelector('.digit').textContent = showDigits ? Abacus.digitOf(r) : '';
      });
    }
    function set(r) { rods = Abacus.clone(r); render(); }
    function glow(list) {
      el.querySelectorAll('.bead.glow').forEach(function (b) { b.classList.remove('glow'); });
      (list || []).forEach(function (g) {
        var sel = '[data-rod="' + g.rod + '"][data-part="' + g.part + '"]' + (g.part === 'l' ? '[data-k="' + g.k + '"]' : '');
        var b = el.querySelector(sel);
        if (b) b.classList.add('glow');
      });
    }
    render();
    return {
      get: function () { return Abacus.clone(rods); }, set: set, glow: glow,
      onTap: function (fn) { onTap = fn; },
      enable: function (v) { enabled = v; el.classList.toggle('locked', !v); },
      digits: function (v) { showDigits = v; render(); }
    };
  }

  // 一珠靠樑的珠子（看珠說數字的提示用）
  function activeBeads(rods) {
    var out = [];
    rods.forEach(function (r, i) {
      if (r.u) out.push({ rod: i, part: 'u' });
      for (var k = 0; k < r.l; k++) out.push({ rod: i, part: 'l', k: k });
    });
    return out;
  }

  function readSay(n, rods) {
    var parts = [], names = Abacus.ROD_NAMES;
    for (var i = rods.length - 1; i >= 0; i--) {
      var r = rods[i];
      if (!r.u && !r.l && !(i === 0 && n === 0)) continue;
      var bits = [];
      if (r.u) bits.push('五珠靠樑是 5');
      if (r.l) bits.push('一珠有 ' + r.l + ' 顆');
      if (!bits.length) bits.push('沒有珠子靠樑，是 0');
      parts.push((rods.length > 1 ? names[i] + '：' : '') + bits.join('，'));
    }
    return parts.join('。') + '。所以是 ' + n;
  }

  // ---- 地圖 ----
  // 關卡進度用星星表示（2026-11-26 使用者：小朋友看不懂 %）：最好那次答對幾題就幾顆金星，差的用黑星，旁邊寫「拿到幾顆 / 最多幾顆」
  function starRow(l, rec) {
    var total = l.count || 0, got = Store.lessonStars(rec, total), h = '';
    for (var i = 0; i < total; i++) h += '<i class="' + (i < got ? 'on' : 'off') + '">★</i>';
    return '<span class="srow" aria-label="' + got + ' / ' + total + '">' + h + '<b class="scount">' + got + ' / ' + total + '</b></span>';
  }
  // 地圖一次只顯示一區（2026-11-27 第二區上線後一頁放不下），上面用分頁切換；預設是正在玩的那一區
  var mapWorld = 0;
  // 2026-11-28 心算模式：地圖分「珠算／心算」兩條路，各自的區域
  var mapTrack = 'abacus';
  function trackOf(w) { return w.track || 'abacus'; }
  function playableWorlds() {
    return Lessons.WORLDS.filter(function (w) {
      return trackOf(w) === mapTrack && Lessons.LESSONS.some(function (l) { return l.world === w.id && !l.comingSoon; });
    });
  }
  function currentWorld() {
    // 第一個還沒全部過關的區；全部都過了就停在最後一區
    var ws = playableWorlds();
    for (var i = 0; i < ws.length; i++) if (!Store.worldDone(Lessons.LESSONS, st, ws[i].id)) return ws[i].id;
    return ws[ws.length - 1].id;
  }
  function renderMap() {
    var ws = playableWorlds();
    if (!ws.some(function (w) { return w.id === mapWorld; })) mapWorld = currentWorld();
    var later = Lessons.WORLDS.filter(function (w) { return trackOf(w) === mapTrack && ws.indexOf(w) < 0; });
    var html = '<div class="tracks">' + [['abacus', '🧮', '珠算'], ['mental', '🧠', '心算']].map(function (t) {
      return '<button class="track' + (t[0] === mapTrack ? ' on' : '') + '" data-track="' + t[0] + '">' + t[1] + ' ' + Z(t[2]) + '</button>';
    }).join('') + '</div><div class="wtabs">' + ws.map(function (w) {
      var done = Store.worldDone(Lessons.LESSONS, st, w.id);
      return '<button class="wtab' + (w.id === mapWorld ? ' on' : '') + '" data-world="' + w.id + '">' + Z(w.note) + ' ' + Z(w.place) +
        (done ? ' ✅' : '') + '</button>';
    }).join('') + later.map(function (w) {   // 還沒做的區：灰色分頁＋即將推出
      return '<button class="wtab soon" disabled>🔒 ' + Z(w.note) + ' ' + Z(w.place) + '</button>';
    }).join('') + '</div>';
    var count = Lessons.LESSONS.filter(function (l) { return l.world === mapWorld; }).length;
    html += dailyCards(mapWorld) + mockCard() + '<div class="rooms' + (count > 9 ? ' many' : '') + (count > 12 ? ' more' : '') + '">';
    Lessons.LESSONS.forEach(function (l, idx) {
      if (l.world !== mapWorld) return;
      var rec = st.lessons[l.id], open = Store.isUnlocked(Lessons.LESSONS, st, idx), n = 0;
      Lessons.LESSONS.slice(0, idx + 1).forEach(function (x) { if (x.world === mapWorld) n++; });
      var badge = l.comingSoon ? '<span class="soon">' + Z('即將推出') + '</span>'
        : !open ? '<span class="lock">🔒</span>'
        : starRow(l, rec);
      html += '<button class="room' + (open ? '' : ' closed') + (l.comingSoon ? ' soon' : '') + (l.boss ? ' boss' : '') + '" data-lesson="' + l.id + '"' + (open ? '' : ' disabled') +
        '><span class="num">' + n + '</span><span class="rt">' + Z(l.title) + '</span>' + badge + '</button>';
    });
    html += '</div>';
    $('worlds').innerHTML = html;
    var g = Lessons.gradeOf(st, 'abacus'), gm = Lessons.gradeOf(st, 'mental');   // 珠算、心算級數分開
    $('map-grade').innerHTML = '🏅 ' + Z(g ? '珠算 ' + g + '級' : '珠算還沒有級數') + '<br>🧠 ' + Z(gm ? '心算 ' + gm + '級' : '心算還沒有級數');
    $('map-princess').innerHTML = heroSvg(st, 'map');
    $('map-xform').hidden = st.char !== 'truck';
    // 精靈遊樂園開了新攤位：按鈕上顯示「新」，這次打開程式第一次看到時說一次
    var fresh = Park.newOnes(st, Lessons.LESSONS);
    $('park-new').hidden = !fresh.length;
    if (fresh.length && !parkNoted[fresh[0].id]) {
      fresh.forEach(function (g) { parkNoted[g.id] = true; });
      say('精靈遊樂園開了新攤位喔！');
    }
    showStars();
  }
  var parkNoted = {};

  // ---- 上課 ----
  var L = null, view = null, phase = '', queue = [], qi = 0, q = null, p = null, flat = [];
  var examWrong = [], startedAt = 0;
  var firstTry = true, guiding = false, correct = 0, busy = false, spokenIdx = {}, lastGood = null;

  function setQuestion(text) { $('question').innerHTML = text; }
  function feedback(text, cls) { var f = $('feedback'); f.innerHTML = Z(text || ''); f.className = 'feedback ' + (cls || ''); }

  function buttons(list) {
    var box = $('controls');
    box.innerHTML = '';
    list.forEach(function (b) {
      var el = document.createElement('button');
      el.className = 'btn ' + (b.cls || '');
      el.innerHTML = (b.icon ? '<span class="ic">' + b.icon + '</span>' : '') + Z(b.label);
      el.onclick = function () { if (!busy || b.always) b.fn(); };
      box.appendChild(el);
    });
  }

  function phaseChip(text) { $('phase').innerHTML = Z(text); }

  function dots() {
    if (phase !== 'guided' && phase !== 'practice') { $('dots').innerHTML = ''; return; }
    var h = '';
    for (var i = 0; i < queue.length; i++) h += '<i class="' + (i < qi ? 'done' : i === qi ? 'cur' : '') + '"></i>';
    $('dots').innerHTML = h;
  }

  // 實體算盤模式（2026-11-26）：計算題可以改用自己的算盤，螢幕只負責出題、提示步驟、輸入答案
  function calcLike() { return !!L && (L.type === 'calc' || L.type === 'chain' || L.type === 'mulab' || L.type === 'divab'); }   // 計算題：兩個數字、連加減、算盤乘法（5b）
  function usePhys() { return !!st.physical && calcLike() && !L.track; }   // 心算關卡不用實體算盤
  // 心算（2026-11-28）：mental 1＝算盤變淡、不能撥；2＝算盤消失。自己做的時候都用數字鍵作答（跟著做照常用螢幕算盤）
  function mentalKeypad() { return !!L && L.mental >= 1 && !guiding; }
  function renderMode() {
    var b = $('mode');
    b.hidden = !calcLike() || !!L.track;
    b.innerHTML = st.physical ? '<span class="ic">🧮</span>' + Z('實體算盤') : '<span class="ic">📱</span>' + Z('螢幕算盤');
    b.classList.toggle('phys', !!st.physical);
  }
  // 瀏覽器測試用（2026-12-05）：直接進某一關的「自己做」、把算盤撥成某個數字、看目前題目
  window.AppTest = {
    start: function (id) { startLesson(Lessons.byId(id), true); },
    intro: function (id) { startLesson(Lessons.byId(id)); },
    guided: function () { startRound('guided'); },
    setAbacus: function (n) { view.set(Abacus.fromValue(n, L.rods)); },
    answer: function () { return Lessons.answerOf(q); },
    state: function () { return { qi: qi, reading: reading, phase: phase, busy: busy, wrongs: examWrong.length, guiding: guiding }; }
  };
  $('mode').onclick = function () {
    st.physical = !st.physical; persist(); renderMode();
    say(st.physical ? '換成用你自己的算盤。' : '換成用螢幕上的算盤。');
    if ((phase === 'guided' || phase === 'practice') && q && !busy) setupQuestion(true);
  };

  function startLesson(lesson, skipIntro) {
    // 從結果頁按「下一關／再練習一次」進來時，上一題答對留下的 busy 要清掉，不然按鈕都沒反應（2026-11-26 修正）
    speaker.stop(); busy = false; stopDemo();
    reading = false; readMode(false);
    roundId++; q = null; p = null;   // 上一關還沒跑完的語音回呼不要拿舊題目重擺畫面
    L = lesson;
    show('scr-lesson');
    $('l-title').innerHTML = Z(lesson.title);
    $('choices').innerHTML = ''; $('caption').classList.remove('fixed2');
    view = AbacusView($('abacus'), lesson.rods);
    view.onTap(onTap);
    renderMode(); clearCaption(); showAbacus(!isMD(lesson)); fadeAbacus();   // 乘法、除法不用算盤
    if (skipIntro) return startRound('practice');
    phase = 'intro'; dots();
    phaseChip('看示範');
    view.set(Abacus.fromValue(0, L.rods)); view.enable(true); view.digits(true); view.glow([]);
    setQuestion('<span class="intro">' + Z(lesson.intro || '') + '</span>');
    feedback('');
    var passed = st.lessons[lesson.id] && st.lessons[lesson.id].passed;
    var list = lesson.story
      ? [{ label: '聽故事', icon: '📖', cls: 'main', fn: function () { runStory(0); } }, { label: '看示範', icon: '▶', fn: runDemo }]
      : [{ label: '看示範', icon: '▶', cls: 'main', fn: runDemo }];
    if (lesson.chant) {   // 九九（2026-11-29）：故事 → 背口訣 → 示範
      list.forEach(function (b) { if (b.label === '看示範') b.cls = ''; });
      list.splice(lesson.story ? 1 : 0, 0, { label: '背口訣', icon: '📜', cls: lesson.story ? '' : 'main', fn: function () { startChant(0, 1); } });
    }
    if (isMD(lesson) && !lesson.chant) list.push({ label: '口訣表', icon: '📋', fn: showKouPop });   // 有背口訣的關卡：背口訣第一步就是口訣表，不重複放
    if (examLike(lesson)) {   // 級檢定、勳章：不用跟著做，直接開始
      list.forEach(function (b) { b.cls = ''; });
      list.push({ label: '開始檢定', icon: '🏅', cls: 'main', fn: function () { startRound('practice'); } });
    } else if (passed) list.push({ label: '換我試試', icon: '✋', fn: function () { startRound('guided'); } });
    buttons(list);
    clearCaption();
    say(lesson.intro || '', { caption: false });
  }

  // ---- 主線故事「算盤王國保衛戰」（saga.js）：序章、每一區的勝利故事，用故事頁播 ----
  function worldDoneFn(w) { return Store.worldDone(Lessons.LESSONS, st, w); }
  function pendingSaga() { return Saga.pending(st.seen, worldDoneFn, st.stars); }
  function playSaga(pages, keys, after) {
    speaker.stop(); busy = false; stopDemo();
    (keys || []).forEach(function (k) { st.seen[k] = true; });   // 一開始播就算看過，中途回地圖不會一直重播
    persist();
    L = { id: 'saga', title: '算盤王國保衛戰', rods: 2, story: pages, saga: true, after: after || goMap };
    show('scr-lesson');
    $('l-title').innerHTML = Z(L.title);
    $('choices').innerHTML = '';
    view = AbacusView($('abacus'), 2);
    renderMode(); clearCaption();
    runStory(0);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  // 連加減照考卷直式排：一排一個數字，減的前面有「－」；cur＝正在撥第幾口（跟著做、示範時亮起來）
  function chainHtml(item, ans, cur) {
    return '<div class="chain">' + item.map(function (t, k) {
      return '<span class="t' + (k === cur ? ' cur' : '') + '">' + (t < 0 ? '－' : k ? '<i class="plus">＋</i>' : '') + Math.abs(t) + '</span>';
    }).join('') + '<span class="t sum"><b id="ans" class="ans">' + (ans || '?') + '</b></span></div>';
  }
  function chainSay(item) {
    return item.map(function (t, k) { return (k ? (t < 0 ? '減 ' : '加 ') : '') + Math.abs(t); }).join('，');
  }
  function markTerm(k) {
    document.querySelectorAll('.chain .t').forEach(function (el, i) { el.classList.toggle('cur', i === k); });
  }
  // ---- 5b 用算盤算乘法（2026-12-02）：23 × 4 → 撥 80（20 × 4）再加 12（3 × 4）----
  // parts：跟著做、示範時列出拆法（一行一口，正在撥的那行發亮）；自己做不列
  function mulabHtml(item, ans, parts) {
    var a = item[0], b = item[2], rows = '';
    if (parts) {   // 2026-12-05 支援三位數 × 一位數、兩位數 × 兩位數（每一口＝a 的一位 × b 的一位）
      rows = '<div class="chain mparts">' + Lessons.mulParts(item).map(function (pt) {
        return '<span class="t">' + pt.a + ' × ' + pt.b + ' ＝ ' + pt.v + '</span>';
      }).join('') + '</div>';
    }
    return '<span class="big eq">' + a + ' × ' + b + ' ＝ <b id="ans" class="ans">' + (ans || '?') + '</b></span>' + rows;
  }
  // ---- 魔王塔第二層 算盤除法（2026-12-05）：算盤先撥好被除數；parts：跟著做、示範時列出每一位商怎麼找、減多少 ----
  function divabHtml(item, ans, parts) {
    var a = item[0], b = item[2], rows = '';
    if (parts) {
      rows = '<div class="chain mparts">' + Lessons.divSteps(item).map(function (r) {
        return '<span class="t">' + r.look + ' ÷ ' + b + ' → ' + Z('商') + ' ' + r.qd + (r.sub ? '，' + Z('減') + ' ' + r.sub : '') + '</span>';
      }).join('') + '</div>';
    }
    return '<span class="big eq">' + a + ' ÷ ' + b + ' ＝ <b id="ans" class="ans">' + (ans || '?') + '</b></span>' + rows;
  }
  // 算盤除法：商是 0 的那一位沒有珠子要撥（2026-12-06：208 ÷ 2 的十位、80 ÷ 4 的個位），跟著做時在下一位（或最後）一起念出來
  function divZeroSay(upto) {
    var out = '', rows = Lessons.divSteps(q);
    for (var k = 0; k < Math.min(upto, rows.length); k++) {
      if (rows[k].sub || spokenIdx['t' + k]) continue;
      spokenIdx['t' + k] = true; out += Lessons.divPartSay(q, k);
    }
    return out;
  }
  function bigMul(item) { return item[0] >= 100 || item[2] >= 10; }
  // ---- 乘法王國（2026-11-29）----
  // 「幾隊精靈」的圖：n 隊、每隊 b 個（5 個一排，跟算盤一樣好數）
  function groupsPic(n, b) {
    var box = function () {
      var h = '';
      for (var k = 0; k < b; k++) h += (k === 5 ? '<br>' : '') + '<i></i>';
      return '<span class="grp">' + (h || '<em>0</em>') + '</span>';
    };
    var out = '';
    for (var g = 0; g < n; g++) out += box();
    if (!n) return '<div class="groups none"><span class="nogrp">' + Z('沒有隊伍') + '</span></div>';   // × 0：0 隊
    return '<div class="groups">' + out + '</div>';
  }
  function mulWords(item) { return item[2] + ' 個 ' + item[0]; }
  function isMD(l) { return !!l && (l.type === 'mul' || l.type === 'div'); }   // 乘法、除法：看圖＋口訣＋數字鍵，不用算盤

  // ---- 魔王塔除法（2026-12-05）：[a, '÷', b]，答案 c＝a ÷ b ----
  // 平分（share）：a 個分給 b 隊 → 圖是 b 隊、每隊 c 個；分組（group）和除號：每 b 個一組 → 圖是 c 組、每組 b 個
  // solved＝分好的樣子（跟著做、示範、答錯時）；自己做的時候只給一堆（平分再加 b 個空袋子），不然圖就直接把答案告訴她了
  function divPic(item, solved) {
    var a = item[0], b = item[2], c = a / b;
    if (!solved) {
      var dots = '';
      for (var k = 0; k < a; k++) dots += (k && k % 10 === 0 ? '<br>' : '') + '<i></i>';
      var bags = '';
      if (L.words === 'share') for (var g = 0; g < b; g++) bags += '<span class="grp bag"></span>';
      return '<div class="groups pile"><span class="grp">' + (dots || '<em>0</em>') + '</span>' + (bags ? '<span class="arrow">➜</span>' + bags : '') + '</div>';
    }
    return L.words === 'share' ? groupsPic(b, c) : groupsPic(a ? c : b, a ? b : 0);
  }
  function divHead(item) {
    var a = item[0], b = item[2];
    if (L.words === 'share') return Z(a + ' 個平分給 ' + b + ' 隊，每隊幾個') + '？';
    if (L.words === 'group') return Z(a + ' 個，每 ' + b + ' 個一組，有幾組') + '？';
    return a + ' ÷ ' + b;
  }
  function divSpeech(item) {
    var a = item[0], b = item[2];
    if (L.words === 'share') return a + ' 個平分給 ' + b + ' 隊，每隊幾個？';
    if (L.words === 'group') return a + ' 個，每 ' + b + ' 個一組，可以分幾組？';
    return a + ' 除以 ' + b + ' 等於多少？';
  }
  // 分一分的說法：平分是一輪一輪發，分組是一組一組數
  function divCount(item) {
    var a = item[0], b = item[2], c = a / b, out = [];
    if (!a) return '一個都沒有，每隊都是 0 個。';
    for (var k = 1; k <= c && k <= 9; k++) out.push(b * k);
    if (L.words === 'share') return '一輪發 ' + b + ' 個：' + out.join('、') + '，發了 ' + c + ' 輪，每隊 ' + c + ' 個。';
    return '每 ' + b + ' 個一組數一數：' + out.join('、') + '，一共 ' + c + ' 組。';
  }
  // 口訣反過來：12 ÷ 3 → 想 3 的口訣「三四十二」，所以是 4
  function divKoujue(item) {
    var a = item[0], b = item[2], c = a / b, k = Lessons.koujue(b, c);
    if (!a) return '0 除以幾都是 0。';
    return k ? '想 ' + b + ' 的口訣：' + k + '，所以是 ' + c + '。' : '';
  }
  function mulHtml(item, pic, ans) {
    if (item[1] === '÷') return (pic ? divPic(item, pic === 'solved' || guiding) : '') + '<span class="big eq">' + divHead(item) + ' ＝ <b id="ans" class="ans">' + (ans || '?') + '</b></span>';
    var head = L.words ? Z(mulWords(item)) : item[0] + ' × ' + item[2];
    return (pic ? groupsPic(item[2], item[0]) : '') + '<span class="big eq">' + head + ' ＝ <b id="ans" class="ans">' + (ans || '?') + '</b></span>';
  }
  function mulPic() { return !!(L.pic || guiding); }
  function koujueSay(item) {
    var k = Lessons.koujue(item[0], item[2]);
    if (k) return k + '。';
    if (item[2] === 0) return '0 個 ' + item[0] + '，一隊都沒有，所以是 0。';
    return item[0] === 0 ? item[2] + ' 隊，每隊 0 個，還是 0。' : '';
  }
  function skipCount(item) {   // 一隊一隊數：4、8、12
    var out = [];
    for (var k = 1; k <= item[2]; k++) out.push(item[0] * k);
    return out.join('、');
  }
  function groupsHead(item) { return L.groups ? '<div class="ghead">' + Z(item.length + ' 個 ' + item[0]) + '</div>' : ''; }

  function qText(item) {
    if (isMD(L)) return mulHtml(item, mulPic(), answer);
    if (L.type === 'chain') return groupsHead(item) + chainHtml(item);
    if (L.type === 'mulab') return mulabHtml(item, '', guiding);
    if (L.type === 'divab') return divabHtml(item, '', guiding);
    if (L.type === 'set') return '<span class="big">' + Z('撥出') + ' <b>' + item + '</b></span>';
    if (L.type === 'read') return '<span class="big">' + Z('這是多少') + '？</span>';
    return '<span class="big eq">' + item[0] + ' ' + (item[1] === '+' ? '＋' : '－') + ' ' + item[2] + ' ＝ <b>?</b></span>';
  }
  function qSpeech(item) {
    if (L.type === 'set') return '撥出 ' + item;
    if (L.type === 'read') return '這是多少？';
    if (L.type === 'div') return divSpeech(item);
    if (L.type === 'mul') return L.words ? mulWords(item) + '，一共有幾個？' : item[0] + ' 乘以 ' + item[2] + ' 等於多少？';
    if (L.type === 'chain') return (L.groups ? item.length + ' 個 ' + item[0] + '，就是 ' : '') + chainSay(item) + '，等於多少？';
    if (L.type === 'mulab') return item[0] + ' 乘以 ' + item[2] + ' 等於多少？';
    if (L.type === 'divab') return item[0] + ' 除以 ' + item[2] + ' 等於多少？';
    return item[0] + ' ' + Lessons.opWord(item[1]) + ' ' + item[2] + ' 等於多少？';
  }

  async function showStep(step, my) {
    var cur = view.get(), next = Abacus.applyStep(cur, step);
    view.glow(Abacus.beadsToMove(cur, next));
    await guard(my, say(Abacus.stepSay(step, L.rods)));
    view.set(next); tick(); view.glow([]);
    await guard(my, sleep(350));
  }

  async function demoOne(item, my) {
    setQuestion(qText(item));
    feedback('');
    if (L.type === 'set') {
      view.set(Abacus.fromValue(0, L.rods));
      await guard(my, say('撥出 ' + item + '。'));
      var pl = Abacus.plan(0, '+', item, L.rods);
      if (item >= 5) await guard(my, say('先撥下五珠，是 5。'));
      for (var g = 0; g < pl.groups.length; g++) for (var s = 0; s < pl.groups[g].steps.length; s++) await showStep(pl.groups[g].steps[s], my);
      if (item === 0) await guard(my, say('珠子都不靠樑，就是 0。'));
      await guard(my, say('這樣就是 ' + item + '。'));
      return;
    }
    if (L.type === 'read') {
      var rods = Abacus.fromValue(item, L.rods);
      view.set(rods); view.glow(activeBeads(rods));
      await guard(my, say('這是多少？'));
      await guard(my, say(readSay(item, rods)));
      view.glow([]);
      feedback('答案是 ' + item, 'ok');
      return;
    }
    if (L.type === 'div') {   // 除法示範（2026-12-05）：看圖分一分，再把口訣反過來想
      setQuestion(mulHtml(item, 'solved'));
      await guard(my, say(qSpeech(item)));
      await guard(my, say(divCount(item)));
      await guard(my, say(divKoujue(item)));
      $('ans').textContent = Lessons.answerOf(item);
      feedback(item[0] + ' ÷ ' + item[2] + ' ＝ ' + Lessons.answerOf(item), 'ok');
      await guard(my, say('答案是 ' + Lessons.answerOf(item) + '。'));
      return;
    }
    if (L.type === 'mul') {   // 九九示範：看圖一隊一隊數，再念口訣
      setQuestion(mulHtml(item, true));
      await guard(my, say(qSpeech(item)));
      if (item[0] && item[2] > 1) await guard(my, say('一隊一隊數：' + skipCount(item) + '。'));
      var kj = koujueSay(item);
      if (kj) await guard(my, say('口訣是：' + kj));
      $('ans').textContent = Lessons.answerOf(item);
      feedback(item[0] + ' × ' + item[2] + ' ＝ ' + Lessons.answerOf(item), 'ok');
      await guard(my, say('答案是 ' + Lessons.answerOf(item) + '。'));
      return;
    }
    if (L.type === 'divab') {   // 算盤除法示範（2026-12-05）：一位一位找商、減掉，減到 0
      var dp = Lessons.divPlan(item, L.rods);
      view.set(dp.start);
      setQuestion(divabHtml(item, '', true));
      await guard(my, say(qSpeech(item) + '算盤上先撥好 ' + item[0] + '。', { captionText: '算盤上先撥好 ' + item[0] + '。' }));
      var rowsD = Lessons.divSteps(item);
      for (var r = 0; r < rowsD.length; r++) {
        markTerm(r);
        await guard(my, say(Lessons.divPartSay(item, r)));
        var gs = dp.groups.filter(function (g) { return g.term === r; });
        for (var gi = 0; gi < gs.length; gi++) {
          await guard(my, say(gs[gi].say));
          for (var sj = 0; sj < gs[gi].steps.length; sj++) await showStep(gs[gi].steps[sj], my);
        }
      }
      markTerm(-1); $('ans').textContent = Lessons.answerOf(item);
      feedback(item[0] + ' ÷ ' + item[2] + ' ＝ ' + Lessons.answerOf(item), 'ok');
      await guard(my, say('算盤減到 0 了，商是 ' + Lessons.answerOf(item) + '。'));
      return;
    }
    var mab = L.type === 'mulab', chain = L.type === 'chain' || mab;
    var pp = mab ? Abacus.planChain(Lessons.mulTerms(item), L.rods) : chain ? Abacus.planChain(item, L.rods) : Abacus.plan(item[0], item[1], item[2], L.rods);
    view.set(pp.start);
    if (mab) setQuestion(mulabHtml(item, '', true));
    var startSay = mab ? (bigMul(item) ? '拆開來，每一口用九九乘，再加起來。' : '拆成十位和個位，分開乘，再加起來。') : '從 0 開始，一口一口撥。';
    await guard(my, say(qSpeech(item) + (chain ? startSay : '算盤上先撥好 ' + item[0] + '。'), chain ? { captionText: startSay } : undefined));
    for (var i = 0; i < pp.groups.length; i++) {
      if (chain) markTerm(pp.groups[i].term);
      if (mab && (i === 0 || pp.groups[i - 1].term !== pp.groups[i].term)) await guard(my, say(Lessons.mulPartSay(item, pp.groups[i].term)));
      await guard(my, say(pp.groups[i].say));
      for (var j = 0; j < pp.groups[i].steps.length; j++) await showStep(pp.groups[i].steps[j], my);
    }
    if (chain) { markTerm(-1); $('ans').textContent = pp.result; }
    feedback(mab ? item[0] + ' × ' + item[2] + ' ＝ ' + pp.result : chain ? '答案是 ' + pp.result : item[0] + (item[1] === '+' ? ' ＋ ' : ' － ') + item[2] + ' ＝ ' + pp.result, 'ok');
    await guard(my, say('答案是 ' + pp.result + '。'));
  }

  // ---- 背口訣（2026-11-29）：一段一段「慢慢蓋起來」：① 跟著唸 ② 答案蓋住，照順序按答案 ③ 口訣也蓋住 ----
  var chant = null;
  function chantTables() { return (L.tables || []).filter(function (t) { return t > 0; }); }
  function kouHead(t, b) {   // 「二三得」「三四」：口訣去掉答案的部分
    var p = t * b, cn = '零一二三四五六七八九';
    return cn[t] + cn[b] + (p < 10 ? '得' : '');
  }
  function chantHtml() {   // 直式，跟口訣表一樣；蓋住的句子不能點來聽
    var t = chant.t, rows = '';
    for (var b = 1; b <= 9; b++) {
      var done = chant.stage === 1 || b < chant.b, cur = b === chant.b && chant.stage > 1;
      var ans = done ? '<b>' + t * b + '</b>' : cur ? '<b id="ans" class="ans">' + (answer || '?') + '</b>' : '<b class="hid">?</b>';
      var kj = done ? Z(Lessons.koujue(t, b)) : chant.stage === 2 ? Z(kouHead(t, b)) + '…' : '';
      rows += '<tr class="' + (b === chant.b ? 'cur' : '') + '"' + (done ? ' data-k="' + Lessons.koujue(t, b) + '"' : '') + '><td class="ex">' + t + ' × ' + b + ' ＝ ' + ans +
        '</td><td class="kj">' + kj + '</td></tr>';
    }
    var title = ['', '跟著唸', '蓋住答案，照順序背', '全部蓋住，背背看'][chant.stage];
    return '<div class="chant"><p class="ctitle">' + Z(t + ' 的口訣：' + title) + '</p><div class="kcols"><div class="kcol"><table class="kou">' + rows + '</table></div></div></div>';
  }
  function startChant(ti, stage) {
    stopDemo();
    var ts = chantTables();
    if (ti >= ts.length) return chantDone();
    phase = 'chant'; busy = false; answer = ''; dots();
    chant = { ti: ti, t: ts[ti], stage: stage, b: 1, token: ++demoToken };
    phaseChip('背口訣'); feedback(''); showAbacus(false); $('choices').innerHTML = '';
    if (stage === 1) { $('caption').classList.remove('fixed2'); return chantRead(chant.token); }
    setQuestion(chantHtml());
    renderKeypad(); $('caption').classList.remove('fixed2'); clearCaption();   // 背口訣：表上已經有字，不放字幕
    buttons([{ label: '再聽一次', icon: '🔊', fn: function () { say(kouHead(chant.t, chant.b) + '多少？', { caption: false }); } },
             { label: '好了', icon: '✔', cls: 'main', fn: chantCheck }]);
    say(stage === 2 ? '答案蓋起來了，照順序按出答案。' + kouHead(chant.t, 1) + '多少？' : '口訣也蓋起來了，背背看！' + chant.t + ' 乘以 1 是多少？', { caption: false });
  }
  async function chantRead(my) {
    busy = true;
    buttons([]);
    for (var b = 1; b <= 9; b++) {
      chant.b = b; setQuestion(chantHtml());
      try { await guard(my, say(Lessons.koujue(chant.t, b), { caption: false })); await guard(my, sleep(250)); } catch (e) { if (e === CANCEL) return; throw e; }
    }
    chant.b = 0; setQuestion(chantHtml()); busy = false;
    say('換你背背看！', { caption: false });
    buttons([{ label: '再唸一次', icon: '↺', fn: function () { startChant(chant.ti, 1); } },
             { label: '換我背', icon: '✋', cls: 'main', fn: function () { startChant(chant.ti, 2); } }]);
  }
  function chantCheck() {
    if (!answer) { feedback('先按數字，再按好了', 'warn'); return; }
    var t = chant.t, b = chant.b;
    if (+answer !== t * b) {
      answer = ''; setQuestion(chantHtml());
      feedback(t + ' × ' + b + ' ＝ ' + t * b + '，再按一次', 'warn');
      say('差一點點。' + Lessons.koujue(t, b) + '，再按一次。', { caption: false });
      return;
    }
    tick(); feedback('');
    answer = '';
    if (b < 9) { chant.b++; setQuestion(chantHtml()); say(chant.stage === 2 ? kouHead(t, chant.b) + '多少？' : t + ' 乘以 ' + chant.b + '？', { caption: false }); return; }
    chant.b = 10; setQuestion(chantHtml()); chime();
    if (chant.stage === 2) {
      busy = true;
      say('答對了！現在口訣也要蓋起來了。', { caption: false }).then(function () { busy = false; startChant(chant.ti, 3); });
    } else {
      busy = true;
      say(t + ' 的口訣背好了！', { caption: false }).then(function () { busy = false; startChant(chant.ti + 1, 1); });
    }
  }
  function chantDone() {
    phase = 'intro'; chant = null; busy = false; $('choices').innerHTML = ''; $('caption').classList.remove('fixed2');
    var ts = chantTables();
    setQuestion(kouTable(ts));
    feedback('口訣背好了！', 'ok');
    say('口訣背好了！接著看示範，然後換你做。');
    buttons([{ label: '再背一次', icon: '📜', fn: function () { startChant(0, 1); } },
             { label: '看示範', icon: '▶', cls: 'main', fn: runDemo }]);
  }
  // 「📋 口訣表」：隨時打開看（檢定時不能按）；總複習、勳章、1 和 0 那關看完整的表
  function showKouPop() {
    var ts = chantTables(), full = !L.chant || ts.length > 2 || ts.indexOf(1) >= 0;
    var html = full ? kouTable('all') : kouTable(ts);
    var box = document.createElement('div');
    box.className = 'koupop';
    var lesson = Lessons.byId(L.id);   // 每日挑戰沒有背口訣
    box.innerHTML = '<div class="kin"><p class="ctitle">' + Z(full ? '九九乘法表' : '這一關的口訣') + '</p>' + html +
      '<p class="kbtns">' + (lesson && lesson.chant ? '<button class="btn kchant"><span class="ic">📜</span>' + Z('開始背') + '</button> ' : '') +
      '<button class="btn main kclose">' + Z('關起來') + '</button></p></div>';
    box.onclick = function (e) {
      if (e.target.closest('.kchant')) { box.remove(); kouToken++; startLesson(lesson); startChant(0, 1); return; }   // 想練隨時可以練
      if (e.target === box || e.target.closest('.kclose')) box.remove();
    };
    document.body.appendChild(box);
  }

  // ---- 故事（lessons.js 的 story）：一頁一頁，按「下一頁」才往下，讓小朋友（和家長）有時間想 ----
  var storyToken = 0;

  function fingerDots(a, b, total) {   // a 根彎下（粉紅）、b 根站著（紫色）；total 10 就是兩隻手
    total = total || 5;
    var h = '<span class="fdots' + (total > 5 ? ' ten' : '') + '">';
    for (var i = 0; i < total; i++) {
      if (i === 5) h += '<b class="gap"></b>';
      h += '<i class="' + (i < a ? 'a' : i < a + b ? 'b' : 'e') + '"></i>';
    }
    h += '</span>';
    if (a && b) h += '<span class="flabel"><b class="ca">' + a + '</b> ' + Z('和') + ' <b class="cb">' + b + '</b> ' + Z('是好朋友') + '</span>';
    else h += '<span class="flabel"><b class="cb">' + (a + b) + '</b></span>';
    return h;
  }

  function ruleTable(kind) {
    var ten = kind === 'tenAdd' || kind === 'tenSub', nums = ten ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : [1, 2, 3, 4];
    var rows = nums.map(function (n) {
      if (kind === 'add') return '<tr><td>' + Z('加 ' + n) + '</td><td>→</td><td>' + Z('加 5，再減 ') + '<b>' + (5 - n) + '</b></td></tr>';
      if (kind === 'sub') return '<tr><td>' + Z('減 ' + n) + '</td><td>→</td><td>' + Z('加 ') + '<b>' + (5 - n) + '</b>' + Z('，再減 5') + '</td></tr>';
      if (kind === 'tenAdd') return '<tr><td>' + Z('加 ' + n) + '</td><td>→</td><td>' + Z('減 ') + '<b>' + (10 - n) + '</b>' + Z('，十位加 1') + '</td></tr>';
      return '<tr><td>' + Z('減 ' + n) + '</td><td>→</td><td>' + Z('十位減 1，加 ') + '<b>' + (10 - n) + '</b></td></tr>';
    }).join('');
    if (ten) {   // 9 列分成 3 欄，畫面才放得下
      var list = rows.split('</tr>').filter(Boolean).map(function (r) { return r + '</tr>'; });
      return '<table class="rule ten"><tr>' + [0, 3, 6].map(function (k) {
        return '<td><table>' + list.slice(k, k + 3).join('') + '</table></td>';
      }).join('') + '</tr></table>';
    }
    return '<table class="rule">' + rows + '</table>';
  }

  function sceneVisual(sc) {
    if (sc.dots) return fingerDots(sc.dots[0], sc.dots[1], sc.total);
    if (sc.pairs && sc.total === 10) {
      return '<div class="pairs10">' + [[1, 9], [2, 8], [3, 7], [4, 6], [5, 5]].map(function (pr) {
        return '<span><b class="ca">' + pr[0] + '</b>＋<b class="cb">' + pr[1] + '</b></span>';
      }).join('') + '</div>';
    }
    if (sc.pairs) return fingerDots(1, 4) + fingerDots(2, 3);
    if (sc.rule) return ruleTable(sc.rule);
    if (sc.groups) return groupsPic(sc.groups[0], sc.groups[1]);
    if (sc.table !== undefined) return kouTable(sc.table);
    if (sc.gems) return gemsPic(sc.gems, sc.trade);
    if (sc.compare !== undefined) return comparePic(sc.compare);
    return '';
  }

  // 加 0 和乘 0 比一比（2026-12-02）：n + 0 ＝ n（n 個精靈，再加上「什麼都沒有」）、n × 0 ＝ 0（0 隊）
  function comparePic(n) {
    var dots = '';
    for (var k = 0; k < n; k++) dots += '<i></i>';
    return '<div class="cmp0"><div class="cbox"><b>' + n + ' + 0 ＝ ' + n + '</b><span class="grp">' + dots + '</span></div>' +
      '<div class="cbox"><b>' + n + ' × 0 ＝ 0</b><span class="nogrp">' + Z('沒有隊伍') + '</span></div></div>';
  }

  // 大星星故事的圖（2026-12-01）：trade＝10 顆小星星換 1 顆大星星；不然畫 n 顆是幾顆大星星、幾顆小星星
  function gemsPic(n, trade) {
    var rep = function (ch, k) { return new Array(k + 1).join(ch); };
    if (trade) return '<div class="gems"><span class="gs">' + rep('⭐', 5) + '<br>' + rep('⭐', 5) + '</span><span class="geq">＝</span><span class="gb">💎</span></div>';
    var g = Store.gems(n);
    return '<div class="gems"><span class="gn">' + n + '</span><span class="geq">＝</span><span class="gb">' + rep('💎', g.big) + '</span><span class="gs">' + rep('⭐', g.small) +
      '</span><span class="gt">' + starHtml(n) + '</span></div>';
  }

  // 九九口訣表：t 的 1～9（分 3 欄）
  // 口訣表（2026-11-29 使用者要求改成常見的直式）：一欄一個數字，往下 ×1～×9，中文口訣在右邊；
  // 上面的按鈕念整欄，點哪一句就念哪一句（data-k）
  function kouCol(t) {
    var rows = '';
    for (var b = 1; b <= 9; b++) {
      var k = Lessons.koujue(t, b);
      rows += '<tr data-k="' + k + '"><td class="ex">' + t + ' × ' + b + ' ＝ <b>' + t * b + '</b></td><td class="kj">' + Z(k) + '</td></tr>';
    }
    return '<div class="kcol"><button class="kplay" data-t="' + t + '">🔊 ' + Z(t + ' 的口訣') + '</button><table class="kou">' + rows + '</table></div>';
  }
  function kouTable(t) {
    if (t === 'all') {   // 完整九九乘法表：一欄一個數字，只放算式（81 句放不下中文），點了一樣會念
      var h = '';
      for (var r = 1; r <= 9; r++) {
        h += '<tr>';
        for (var c = 1; c <= 9; c++) h += '<td data-k="' + Lessons.koujue(c, r) + '">' + c + '×' + r + '=<b>' + c * r + '</b></td>';
        h += '</tr>';
      }
      return '<table class="kou all">' + h + '</table>';
    }
    return '<div class="kcols">' + [].concat(t).map(kouCol).join('') + '</div>';
  }
  // 點口訣表：念那一句；按欄位上面的按鈕：一句一句念整欄（亮起來）
  var kouToken = 0;
  document.addEventListener('click', function (e) {
    var pl = e.target.closest('.kplay');
    if (pl) {
      var my = ++kouToken, rows = pl.parentNode.querySelectorAll('tr[data-k]');
      speaker.stop();
      (async function () {
        for (var i = 0; i < rows.length && my === kouToken; i++) {
          rows.forEach(function (x, j) { x.classList.toggle('on', j === i); });
          await say(rows[i].dataset.k, { caption: false });
        }
        if (my === kouToken) rows.forEach(function (x) { x.classList.remove('on'); });
      })();
      return;
    }
    var row = e.target.closest('.kou [data-k]');
    if (row && row.dataset.k && row.dataset.k !== 'null') {
      kouToken++; speaker.stop();
      document.querySelectorAll('.kou .on').forEach(function (x) { x.classList.remove('on'); });
      row.classList.add('on');
      say(row.dataset.k, { caption: false }).then(function () { row.classList.remove('on'); });
    }
  });

  function sceneGlow(kind, rods) {
    var r = rods[0], out = [], k;
    if (kind === 'active') return activeBeads(rods);
    if (kind === 'upper') return [{ rod: 0, part: 'u' }];
    if (kind === 'lower') { for (k = 0; k < r.l; k++) out.push({ rod: 0, part: 'l', k: k }); return out; }
    if (kind === 'free') { for (k = r.l; k < 4; k++) out.push({ rod: 0, part: 'l', k: k }); return out; }
    if (kind === 'tens') return [{ rod: 1, part: 'l', k: 0 }];
    if (kind === 'tensUp') return [{ rod: 1, part: 'u' }];   // 大隊長
    if (kind === 'king') return [{ rod: 2, part: 'l', k: 0 }];   // 精靈國王
    if (/^rod\d$/.test(kind)) return activeBeads(rods).filter(function (b) { return b.rod === +kind[3]; });
    return out;
  }

  // 故事旁邊的人物：hero＝孩子選的角色（頭像）、其他＝亂亂怪一家（saga.js）
  function portrait(who, i) {
    if (!who) return '';
    if (who === 'hero') return '<span class="who">' + heroSvg(st, 'sw' + i, faceCrop(st.char, st.form)) + '</span>';
    return '<span class="who">' + Saga.monster(who, 'sm' + i) + '</span>';
  }

  function storyButtons(i) {
    var last = i >= L.story.length - 1, list = [];
    if (i > 0) list.push({ label: '上一頁', icon: '◀', fn: function () { runStory(i - 1); } });
    list.push({ label: '再聽一次', icon: '🔊', fn: function () { runStory(i); } });
    if (!last) list.push({ label: '下一頁', icon: '▶', cls: 'main', fn: function () { runStory(i + 1); } });
    else if (L.saga) list.push({ label: '出發', icon: '🚩', cls: 'main', fn: L.after });
    else if (L.chant) list.push({ label: '背口訣', icon: '📜', cls: 'main', fn: function () { startChant(0, 1); } });
    else list.push({ label: '看示範', icon: '▶', cls: 'main', fn: runDemo });
    buttons(list);
  }

  async function runStory(i) {
    demoToken++;
    var sc = L.story[i], token = ++storyToken;
    phase = 'story'; busy = false; dots(); $('caption').classList.remove('fixed2');
    phaseChip('聽故事');
    speaker.stop(); feedback(''); $('choices').innerHTML = '';
    view.enable(false); view.digits(true); view.glow([]);
    if (sc.quiz) return storyQuiz(i, sc.quiz, token, sc.total || 5);
    if (sc.ask) return storyAsk(i, sc, token);
    var text = Saga.fill(sc.text, st.char), board = sc.abacus !== undefined || !!sc.play;
    setQuestion('<div class="story"><div class="sline' + (board ? '' : ' solo') + '">' + portrait(sc.who, i) +
      '<p class="stext">' + Z(text) + '</p></div>' + sceneVisual(sc) +
      '<p class="spage">' + (i + 1) + ' / ' + L.story.length + '</p></div>');
    showAbacus(board);
    view.set(Abacus.fromValue(sc.abacus || 0, L.rods));
    if (sc.glow) view.glow(sceneGlow(sc.glow, view.get()));
    storyButtons(i);
    clearCaption();
    await say(text, { caption: false });
    if (token !== storyToken || !sc.play) return;
    for (var k = 0; k < sc.play.length; k++) {   // 一步一步撥給她看
      var cur = view.get(), next = Abacus.applyStep(cur, sc.play[k]);
      view.glow(Abacus.beadsToMove(cur, next));
      await sleep(900);
      if (token !== storyToken) return;
      view.set(next); tick(); view.glow([]);
      await sleep(400);
    }
  }

  // 小測驗：「n 的好朋友是誰？」答對才出現「下一頁」
  function storyQuiz(i, n, token, total) {
    var ans = total - n, nums = [];
    for (var c = 1; c < total; c++) nums.push(c);
    setQuestion('<div class="story"><p class="stext big">' + n + ' ' + Z('的好朋友是誰') + '？</p>' + fingerDots(n, 0, total) +
      '<p class="spage">' + (i + 1) + ' / ' + L.story.length + '</p></div>');
    view.set(Abacus.fromValue(0, L.rods)); showAbacus(false);
    buttons([{ label: '再聽一次', icon: '🔊', fn: function () { runStory(i); } }]);
    var box = $('choices');
    box.innerHTML = '';
    nums.forEach(function (c) {
      var b = document.createElement('button');
      b.className = 'choice'; b.textContent = c;
      b.onclick = function () {
        if (token !== storyToken) return;
        if (c === ans) {
          chime();
          box.innerHTML = '';
          setQuestion('<div class="story"><p class="stext big">' + Z('答對了') + '！</p>' + fingerDots(n, ans, total) +
            '<p class="spage">' + (i + 1) + ' / ' + L.story.length + '</p></div>');
          say('答對了！' + n + ' 和 ' + ans + ' 合起來是 ' + total + '，它們是' + (total === 10 ? '十' : '五') + '的好朋友！');
          storyButtons(i);
        } else {
          b.disabled = true;
          feedback('再想想看', 'warn');
          say('不對喔。' + n + ' 再加多少才會變成 ' + total + ' 呢？數數看空的圓圈有幾個。');
        }
      };
      box.appendChild(b);
    });
    clearCaption();
    say(n + ' 的好朋友是誰？', { caption: false });
  }

  // 故事裡的選擇題（2026-12-02，加 0／乘 0）：sc.ask＝{q, ans, choices, why}，選對才出現「下一頁」
  function storyAsk(i, sc, token) {
    var a = sc.ask, page = '<p class="spage">' + (i + 1) + ' / ' + L.story.length + '</p>';
    setQuestion('<div class="story"><p class="stext big">' + escapeHtml(a.q) + ' ＝ ?</p>' + page + '</div>');
    showAbacus(false);
    buttons([{ label: '再聽一次', icon: '🔊', fn: function () { runStory(i); } }]);
    var box = $('choices');
    box.innerHTML = '';
    a.choices.forEach(function (c) {
      var b = document.createElement('button');
      b.className = 'choice'; b.textContent = c;
      b.onclick = function () {
        if (token !== storyToken) return;
        if (c === a.ans) {
          chime(); box.innerHTML = ''; feedback('');
          setQuestion('<div class="story"><p class="stext big">' + escapeHtml(a.q) + ' ＝ ' + a.ans + '</p><p class="stext">' + Z(a.why) + '</p>' + page + '</div>');
          say(a.why, { caption: false });
          storyButtons(i);
        } else {
          b.disabled = true;
          feedback('再想想看', 'warn');
          say('不對喔，再想想看。', { caption: false });
        }
      };
      box.appendChild(b);
    });
    clearCaption();
    say(sc.text, { caption: false });
  }

  // 示範播到一半離開（回地圖、換關、聽故事…）就要停下來，不然會在別的畫面繼續撥珠、說話
  var demoToken = 0, CANCEL = {};
  function guard(my, p) {
    return p.then(function (v) { if (my !== demoToken) throw CANCEL; return v; });
  }
  function stopDemo() { demoToken++; storyToken++; flashToken++; }

  async function runDemo() {
    storyToken++;
    var my = ++demoToken;
    try { await playDemo(my); } catch (e) { if (e !== CANCEL) throw e; }
  }

  async function playDemo(my) {
    phase = 'demo'; busy = true; dots(); showAbacus(!isMD(L)); $('caption').classList.remove('fixed2');
    phaseChip('看示範');
    view.enable(false); view.digits(true);
    buttons([]);
    for (var i = 0; i < (L.demo || []).length; i++) {
      if (phase !== 'demo') return;   // 中途離開
      await demoOne(L.demo[i], my);
      await guard(my, sleep(600));
    }
    if (phase !== 'demo') return;
    busy = false;
    view.enable(true);
    if (L.review) {
      say('錯的題目都看完了。');
      var orig = Lessons.byId(L.id);
      return buttons([{ label: '再考一次', icon: '↺', cls: 'main', fn: function () { startLesson(orig, true); } },
                      { label: '回地圖', icon: '🏰', fn: goMap }]);
    }
    say('看懂了嗎？換你試試看！');
    buttons([{ label: '再看一次', icon: '↺', fn: runDemo },
             { label: '換我試試', icon: '✋', cls: 'main', fn: function () { startRound('guided'); } }]);
  }

  // 2026-12-05：每開始一輪（或換關）就換號碼，上一輪還沒跑完的語音回呼（答對→下一題、答錯→帶著做）就不會動到新的題目
  var roundId = 0;
  function startRound(kind) {
    roundId++;
    stopDemo();
    phase = kind;
    guiding = kind === 'guided';
    queue = Lessons.generate(Object.assign({}, L, { count: kind === 'guided' ? 3 : L.count }));
    qi = 0; correct = 0; examWrong = []; startedAt = Date.now();   // 2026-11-27 記錄花多少時間（之後高級要限時）
    phaseChip(kind === 'guided' ? '跟著做' : '自己做');
    nextQuestion();
  }

  function item0(item) { return item[0] && item[2] > 1; }
  function startState() {
    if (calcLike()) return p.start;
    if (L.type === 'read') return Abacus.fromValue(q, L.rods);
    return Abacus.fromValue(0, L.rods);
  }

  function showAbacus(on) { $('abacus').hidden = !on; }
  // 心算的算盤一律變淡（2026-11-29 使用者要求）：示範／跟著做／第一段＝半淡可撥；變淡＝28%；消失段＝8% 若有若無的輪廓
  function fadeAbacus() {
    var el = $('abacus'), mental = !!L && L.track === 'mental', mk = mentalKeypad();
    el.classList.toggle('half', mental && !mk);
    el.classList.toggle('faded', mk && L.mental === 1);
    el.classList.toggle('ghost', mk && L.mental === 2);
  }

  function nextQuestion() {
    if (qi >= queue.length) return phase === 'guided' ? afterGuided() : finish();
    q = queue[qi];
    firstTry = true; spokenIdx = {};
    guiding = phase === 'guided';
    p = L.type === 'chain' ? Abacus.planChain(q, L.rods) : L.type === 'mulab' ? Abacus.planChain(Lessons.mulTerms(q), L.rods)
      : L.type === 'divab' ? Lessons.divPlan(q, L.rods)
      : L.type === 'calc' ? Abacus.plan(q[0], q[1], q[2], L.rods) : null;
    flat = p ? Abacus.flatSteps(p) : [];
    setupQuestion(true);
  }

  // 依目前模式擺好這一題的畫面（換模式、答錯改成跟著做時也會重擺）
  function setupQuestion(speak) {
    var phys = usePhys(), mk = mentalKeypad(), mul = isMD(L), dab = L.type === 'divab' && !guiding, keypad = (phys && !guiding) || mk || mul || dab;   // 算盤除法自己做：算盤當計算紙，商用數字鍵寫
    if (!keypad) $('caption').classList.remove('fixed2');
    busy = false; answer = ''; reading = false; readHelped = false; readMode(false);
    dots();
    setQuestion(keypad ? physText(q) : qText(q));
    feedback('');
    view.set(startState()); lastGood = view.get();
    showAbacus(((!keypad || mk) && !mul) || (dab && !phys));     // 乘法：不用算盤，看圖和口訣；心算：算盤留著但變淡（消失段只剩 8% 輪廓）、不能撥
    fadeAbacus();
    view.enable(L.type !== 'read' && !phys && !mk);
    view.digits(guiding && L.type !== 'read');
    $('choices').innerHTML = '';
    var flashing = L.type === 'read' && L.flash && !guiding;
    if (L.type === 'read' && !flashing) renderChoices();
    if (flashing) {   // 心算「腦中的算盤」：算盤只出現幾秒，消失後才出現選項（2026-11-28）
      var my = ++flashToken, item = q;
      busy = true;
      setTimeout(function () {
        if (my !== flashToken || q !== item) return;
        showAbacus(false); busy = false;
        feedback('剛剛的算盤是多少？');
        renderChoices();
      }, L.flash);
    }
    if (keypad) renderKeypad();
    controlsFor();
    if (speak) {
      var extra = '';
      if (L.type === 'chain') {
        extra = phys ? (guiding ? '先把你的算盤歸零，再照著發亮的珠子撥，撥好了就按撥好了。' : '用你的算盤一口一口撥，算好了按數字告訴我。')
          : '從 0 開始，一口一口往下撥。';
        if (phys && !guiding) extra = '用你的算盤算，再按答案。';
        if (mk) extra = L.mental === 1 ? '看著淡淡的算盤，在腦中撥珠子，再按答案。' : '閉上眼睛想像算盤，一口一口撥，再按答案。';
      } else if (L.type === 'mulab') {
        extra = phys ? (guiding ? '先把你的算盤歸零，再照著發亮的珠子撥，撥好了就按撥好了。' : '用你的算盤算，再按答案。')
          : guiding ? (bigMul(q) ? '拆開來，每一口用九九乘，再加起來。' : '拆成十位和個位，分開乘，再加起來。') : '拆開乘，再加起來，撥好了按好了。';
      } else if (L.type === 'divab') {
        extra = phys ? (guiding ? '先在你的算盤撥好 ' + q[0] + '，再照著發亮的珠子撥，撥好了就按撥好了。' : '在你的算盤撥好 ' + q[0] + '，找出商、一位一位減掉，再按出商。')
          : guiding ? '算盤上已經撥好 ' + q[0] + '。從最高位開始，用口訣找商，再減掉。' : '算盤上已經撥好 ' + q[0] + '。找出商、一位一位減掉，再按出商。';
      } else if (L.type === 'div') {
        extra = guiding ? divCount(q) + divKoujue(q) + '按出答案。' : (L.pic ? '看圖分一分，再按答案。' : '');
      } else if (mul) {
        extra = guiding ? (item0(q) ? '看圖一隊一隊數：' + skipCount(q) + '。' + (Lessons.koujue(q[0], q[2]) ? '口訣是 ' + Lessons.koujue(q[0], q[2]) + '。' : '') : koujueSay(q)) + '按出答案。'
          : (L.pic ? '看圖數一數，再按答案。' : '');
      } else if (L.type === 'calc') {
        if (!phys) extra = '算盤上已經撥好 ' + q[0] + ' 了。';
        else if (guiding) extra = '先在你的算盤上撥好 ' + q[0] + '，再照著發亮的珠子撥，撥好了就按撥好了。';
        else extra = '用你的算盤算算看，算好了按數字告訴我。';
      }
      // 連加減的題目畫面上已經有，字幕只放後面的說明（字幕太長 iPad 放不下）
      say(qSpeech(q) + extra, L.type === 'chain' || L.type === 'mulab' || L.type === 'divab' ? { captionText: extra } : undefined).then(function () { if (q && guiding) refreshGlow(true); });
    }
    refreshGlow(false);
  }

  var flashToken = 0;
  // 實體算盤「自己做」：用數字鍵輸入答案
  var answer = '';
  function physText(item) {
    if (isMD(L)) return mulHtml(item, mulPic(), answer);
    if (L.type === 'chain') return groupsHead(item) + chainHtml(item, answer);
    if (L.type === 'mulab') return mulabHtml(item, answer, guiding);
    if (L.type === 'divab') return divabHtml(item, answer, guiding);
    return '<span class="big eq">' + item[0] + ' ' + (item[1] === '+' ? '＋' : '－') + ' ' + item[2] + ' ＝ <b id="ans" class="ans">' +
      (answer || '?') + '</b></span>';
  }
  function renderKeypad() {
    var box = $('choices');
    $('caption').classList.add('fixed2');   // 有數字鍵的畫面：字幕固定兩行高，換句話時數字鍵不會跳（2026-11-29）
    // 跟手機的數字鍵一樣：1 2 3 / 4 5 6 / 7 8 9 / 空 0 ⌫（2026-11-29 使用者要求）
    box.innerHTML = '<div class="keypad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(function (k) {
      if (k === '') return '<span class="key blank"></span>';
      return '<button class="key' + (k === '⌫' ? ' del' : '') + '" data-k="' + k + '">' + k + '</button>';
    }).join('') + '</div>';
    box.querySelector('.keypad').onclick = function (e) {
      var b = e.target.closest('.key');
      if (!b || busy) return;
      var k = b.dataset.k;
      if (k === '⌫') answer = answer.slice(0, -1);
      else if (answer.length < 6) answer = (answer === '0' ? '' : answer) + k;   // 2026-12-06 魔王城乘算 6 級答案到五位數（原本 4 位）
      tick();
      $('ans').textContent = answer || '?';
    };
  }
  function checkAnswer() {
    if (!answer) { feedback('先按數字，再按好了', 'warn'); say('先按數字，再按好了。'); return; }
    if (+answer === Lessons.answerOf(q)) success(); else wrong(false);
  }
  // 實體算盤「跟著做」：她在自己的算盤撥好一步，按「撥好了」，螢幕上的算盤也跟著撥，再亮下一步
  function physStep() {
    var cur = view.get(), idx = Abacus.progressIn(p, cur);
    if (idx < 0) { view.set(lastGood); return refreshGlow(true); }
    if (idx >= flat.length) return success();
    var next = Abacus.applyStep(cur, flat[idx].step);
    view.set(next); lastGood = next; tick();
    if (idx + 1 >= flat.length) return success();
    refreshGlow(true);
  }

  function controlsFor() {
    var list = [{ label: '再聽一次', icon: '🔊', fn: function () { say(qSpeech(q)); } }];
    if (reading) {
      list.push({ label: '回去改算盤', icon: '🧮', fn: backToAbacus });
      list.push({ label: '好了', icon: '✔', cls: 'main', fn: checkRead });
      return buttons(list);
    }
    if (isMD(L)) {
      if (!guiding && !examLike(L)) list.push({ label: '提示', icon: '💡', fn: function () { wrong(true); } });
      if (!examLike(L) && L.id !== 'daily') list.push({ label: '口訣表', icon: '📋', fn: showKouPop });
      list.push({ label: '好了', icon: '✔', cls: 'main', fn: checkAnswer });
      return buttons(list);
    }
    if (L.type === 'divab' && !guiding && !usePhys()) {   // 算盤除法自己做：算盤清空回到被除數、商用數字鍵
      list.push({ label: '清空', icon: '↺', fn: resetQuestion });
      if (!examLike(L)) list.push({ label: '提示', icon: '💡', fn: function () { wrong(true); } });
      list.push({ label: '好了', icon: '✔', cls: 'main', fn: checkAnswer });
      return buttons(list);
    }
    if (usePhys() || mentalKeypad()) {
      if (guiding) list.push({ label: '撥好了', icon: '✔', cls: 'main', fn: physStep });
      else {
        if (!examLike(L)) list.push({ label: '提示', icon: '💡', fn: function () { wrong(true); } });
        list.push({ label: '好了', icon: '✔', cls: 'main', fn: checkAnswer });
      }
      return buttons(list);
    }
    if (L.type !== 'read') list.push({ label: '清空', icon: '↺', fn: resetQuestion });
    if (!guiding && L.type !== 'read' && !examLike(L)) list.push({ label: '提示', icon: '💡', fn: function () { wrong(true); } });
    if (!guiding && L.type !== 'read') list.push({ label: '好了', icon: '✔', cls: 'main', fn: check });
    buttons(list);
  }

  function renderChoices() {
    var box = $('choices');
    box.innerHTML = '';
    Lessons.choices(q, L).forEach(function (n) {
      var b = document.createElement('button');
      b.className = 'choice'; b.textContent = n;
      b.onclick = function () {
        if (busy) return;
        if (n === q) { success(); return; }
        b.disabled = true;
        wrong(false);
      };
      box.appendChild(b);
    });
  }

  function resetQuestion() {
    view.set(startState()); lastGood = view.get(); spokenIdx = {};
    refreshGlow(true);
  }

  // 跟著做：讓下一步要撥的珠子發亮，並念出這一步
  function refreshGlow(speak) {
    if (!guiding || isMD(L)) { view.glow([]); return; }
    var cur = view.get();
    if (L.type === 'read') { view.glow(activeBeads(cur)); return; }
    if (L.type === 'set') {
      var target = Abacus.fromValue(q, L.rods);
      var next = Abacus.nextBeads(cur, target);
      view.glow(next);
      if (speak && next.length && !spokenIdx.set) {
        spokenIdx.set = true;
        say(q >= 5 ? '先撥下五珠，再撥一珠，看發亮的珠子。' : '撥上發亮的一珠。');
      }
      return;
    }
    var idx = Abacus.progressIn(p, cur);
    if (idx < 0) { view.glow(partialGlow(cur)); return; }
    if (idx >= flat.length) { view.glow([]); return; }
    var f = flat[idx], after = Abacus.applyStep(cur, f.step);
    if (L.type === 'chain' || L.type === 'mulab' || L.type === 'divab') markTerm(f.group.term);
    view.glow(Abacus.beadsToMove(cur, after));
    if (speak && !spokenIdx[idx]) {
      spokenIdx[idx] = true;
      var part = '';
      if (L.type === 'mulab' && f.first && !spokenIdx['t' + f.group.term]) { spokenIdx['t' + f.group.term] = true; part = Lessons.mulPartSay(q, f.group.term); }
      if (L.type === 'divab' && f.first && !spokenIdx['t' + f.group.term]) { part = divZeroSay(f.group.term) ; spokenIdx['t' + f.group.term] = true; part += Lessons.divPartSay(q, f.group.term); }
      say(part + (f.first ? f.group.say + '。' : '') + Abacus.stepSay(f.step, L.rods));
    }
  }

  // 撥到一半（一步要動好幾顆、只點到一部分）時，還沒撥的珠子；不是撥到一半就回傳 []
  function partialGlow(rods) {
    var at = Abacus.progressIn(p, lastGood);
    if (at < 0 || at >= flat.length || !Abacus.partialStep(lastGood, flat[at].step, rods)) return [];
    return Abacus.beadsToMove(rods, Abacus.applyStep(lastGood, flat[at].step));
  }

  function onTap(rods) {
    if (busy || usePhys()) return;
    if (!guiding) return;   // 自己做：按「好了」才檢查
    if (L.type === 'set') {
      if (Abacus.same(rods, Abacus.fromValue(q, L.rods))) return success();
      return refreshGlow(false);
    }
    var idx = Abacus.progressIn(p, rods);
    if (idx === flat.length) return success();
    if (idx < 0) {
      // 一步要動好幾顆，只點到一部分：不算錯，繼續亮還沒撥的珠子
      var rest = partialGlow(rods);
      if (rest.length) { view.glow(rest); return; }
      busy = true;
      feedback('這顆撥錯了，沒關係', 'warn');
      say('這顆撥錯了，沒關係，我們回到剛剛。').then(function () {
        view.set(lastGood); busy = false; feedback('');
        refreshGlow(false);
      });
      return;
    }
    lastGood = Abacus.clone(rods);
    refreshGlow(true);
  }

  function check() {
    if (L.readBack && calcLike() && !guiding) return startRead();   // 2026-12-05 方案 A：撥完要自己說出算盤上是多少（只有第一關 w1-3，使用者：後面太麻煩）
    var v = Abacus.valueOf(view.get());
    if (v === Lessons.answerOf(q)) success(); else wrong(false);
  }

  // ---- 撥完讀出答案（2026-12-05 使用者：怕小朋友撥完就按好了，不知道算盤上是多少；真的檢定也要寫答案）----
  // 螢幕算盤「自己做」：按好了 → 算盤鎖住、出現數字鍵「算盤上是多少？」→ 用輸入的數字對答案（跟考卷一樣）
  var reading = false, readHelped = false;
  function startRead() {
    reading = true; answer = '';
    readMode(true);
    view.enable(false); view.glow([]);
    setQuestion(physText(q));
    renderKeypad();
    controlsFor();
    feedback('算盤上是多少？');
    say('算盤上是多少？按數字告訴我。', { captionText: '算盤上是多少？按數字告訴我。' });
  }
  function backToAbacus() {   // 按數字時發現撥錯了：回去重撥（真的考試也可以驗算）
    reading = false; answer = '';
    readMode(false);
    $('caption').classList.remove('fixed2');
    $('choices').innerHTML = '';
    setQuestion(qText(q));
    view.enable(true);
    controlsFor();
    feedback('');
  }
  function readMode(on) { document.querySelector('.lesson-body').classList.toggle('reading', on); }
  function checkRead() {
    if (!answer) { feedback('先按數字，再按好了', 'warn'); say('先按數字，再按好了。'); return; }
    var rods = view.get(), v = Abacus.valueOf(rods), ans = Lessons.answerOf(q);
    var verdict = Lessons.readVerdict(+answer, v, ans, examLike(L) && phase === 'practice');
    if (verdict === 'right') { reading = false; return success(); }
    if (verdict === 'teach') {
      // 算盤撥對了、數字讀錯：教她讀算盤，再按一次（不算錯，但記在「看珠說數字」）
      if (!readHelped && phase === 'practice') { Store.recordMistake(st, 'read'); persist(); }
      readHelped = true; busy = true; answer = '';
      $('ans').textContent = '?';
      view.digits(true); view.glow(activeBeads(rods));
      feedback('算盤撥對了！算盤上是 ' + v + '，再按一次', 'warn');
      say('算盤撥對了！我們一起看算盤。' + readSay(v, rods) + '。再按一次。').then(function () { busy = false; view.glow([]); });
      return;
    }
    if (v === ans) { Store.recordMistake(st, 'read'); persist(); }   // 檢定：讀錯就是錯，跟考卷寫錯一樣
    reading = false;
    wrong(false);
  }

  function kindOf() {
    if (L.type === 'set' || L.type === 'read' || isMD(L) || L.type === 'divab') return L.type;
    return p.kind;
  }

  function success() {
    busy = true;
    if (phase === 'practice' && firstTry) correct++;
    view.glow([]); view.digits(true);
    chime();
    var text = PRAISE[Math.floor(Math.random() * PRAISE.length)];
    var zeroTail = L.type === 'divab' && guiding ? divZeroSay(99) : '';   // 最後幾位商是 0：減完了也要說「商寫 0」（只念，畫面上照樣只顯示稱讚）
    feedback('⭐ ' + text, 'ok');
    if (L.type === 'read') setQuestion('<span class="big">' + Z('答對了') + '！<b>' + q + '</b></span>');
    if ((calcLike() || isMD(L)) && $('ans')) $('ans').textContent = Lessons.answerOf(q);
    var my = roundId, item = q;
    say(zeroTail + text).then(function () { return sleep(400); }).then(function () {
      if (my !== roundId || q !== item || (phase !== 'guided' && phase !== 'practice')) return;   // 中途換關或重來：舊的不要動新的題目
      qi++; nextQuestion();
    });
  }

  // 答錯或按提示：第一次才算錯；接著變成「跟著做」帶她做完這題
  function wrong(asked) {
    if (phase === 'practice' && firstTry) { Store.recordMistake(st, kindOf()); persist(); }
    if (examLike(L) && phase === 'practice') {   // 檢定：跟考試一樣不帶著做，說答案就下一題，結束後可以看錯的題目
      firstTry = false; busy = true; examWrong.push(q);
      view.glow([]); view.enable(false);
      if ($('ans')) $('ans').textContent = Lessons.answerOf(q);
      feedback('答案是 ' + Lessons.answerOf(q), 'warn');
      var myW = roundId, itemW = q;
      say('答案是 ' + Lessons.answerOf(q) + '，下一題。').then(function () {
        if (myW !== roundId || q !== itemW || phase !== 'practice') return;
        qi++; nextQuestion();
      });
      return;
    }
    firstTry = false;
    guiding = true;
    if (L.type === 'read') {
      busy = true;
      showAbacus(true);   // 心算「看 3 秒」答錯：算盤再出現一次，帶她數
      view.glow(activeBeads(view.get()));
      feedback('數一數發亮的珠子', 'warn');
      say((asked ? '' : '差一點點。') + readSay(q, view.get())).then(function () { busy = false; });
      return;
    }
    if (L.type === 'div') {   // 除法答錯（2026-12-05）：出現圖、分一分、口訣反過來想，再按一次（不算分）
      answer = ''; busy = true;
      setQuestion(mulHtml(q, 'solved'));
      controlsFor();
      feedback('看圖分一分', 'warn');
      say((asked ? '' : '差一點點。') + divSpeech(q) + divCount(q) + divKoujue(q) + '再按一次答案。').then(function () { busy = false; });
      return;
    }
    if (L.type === 'mul') {   // 九九答錯：出現圖、一隊一隊數、念口訣，再按一次（不算分）
      answer = ''; busy = true;
      setQuestion(mulHtml(q, true));
      controlsFor();
      feedback('看圖數一數：' + mulWords(q), 'warn');
      say((asked ? '' : '差一點點。') + mulWords(q) + '，一隊一隊數：' + (item0(q) ? skipCount(q) + '。' : '') + koujueSay(q) + '再按一次答案。')
        .then(function () { busy = false; });
      return;
    }
    feedback(asked ? '一起來看看' : '差一點點，一起來看看', 'warn');
    controlsFor();
    busy = true;
    var myG = roundId, itemG = q;
    say(asked ? '我們一起來看看。' : '差一點點，我們一起來看看。').then(function () {
      if (myG !== roundId || q !== itemG || (phase !== 'guided' && phase !== 'practice')) return;
      setupQuestion(false);
      view.digits(true);
      feedback(asked ? '一起來看看' : '差一點點，一起來看看', 'warn');
      refreshGlow(true);
    });
  }

  function afterGuided() {
    busy = true;
    feedback('你會了！現在換你自己做', 'ok');
    say('你會了！現在換你自己做，不會的時候可以按提示。').then(function () {
      busy = false;
      startRound('practice');
    });
  }

  function finish() {
    busy = false;
    if (L.id === 'daily') return finishDaily();
    var ms = Date.now() - startedAt;
    var res = Store.recordSession(st, L.id, correct, queue.length, ms, L.passRate);
    var jump = { lessons: 0, stars: 0 };
    if (L.exam && res.passed) jump = skipAhead(L.id, false, L.world);   // 跳級（2026-11-29）：考過檢定，前面的關卡都算過關、星星補齊（2026-12-05）
    var skipped = jump.lessons;
    persist();
    phase = 'result';
    show('scr-result');
    var idx = Lessons.LESSONS.indexOf(L), next = Lessons.LESSONS[idx + 1];
    var nextOpen = next && Store.isUnlocked(Lessons.LESSONS, st, idx + 1);
    var medal = L.subject ? '' : L.badge || L.skill, cert = examLike(L) && res.passed, certName = Lessons.levelName(L);   // 乘算、除算檢定算證書
    $('r-title').innerHTML = cert ? '🏅 ' + Z(medal ? '拿到' + medal : certName + '合格') + '！' : res.passed ? Z('過關了') + '！🎉' : Z('練習完成') + '！';
    $('r-score').innerHTML = Z('答對 ' + correct + ' / ' + queue.length + ' 題') + '<span class="rtime">⏱ ' + Z(timeText(ms)) + '</span>' +
      (cert ? '<div class="cert"><span>📜 ' + Z(medal ? '勳章' : '證書') + '</span><b>' + Z(certName) + '</b><small>' + Z(curName() + (L.badge && !L.subject ? (L.type === 'mulab' ? ' 學會用算盤算乘法了' : ' 九九乘法全部會了') : L.skill ? ' 學會' + L.skill.replace(/^心算/, '').replace('勳章', '') + '了' : L.subject ? ' ' + L.subject + '檢定合格' : (L.track === 'mental' ? ' 心算檢定合格' : ' 珠算檢定合格'))) + '</small></div>' : '');
    $('r-stars').innerHTML = res.earned ? Z('新拿到') + ' ⭐ × ' + res.earned + '<span class="rsub">' + Z('這一關') + ' ' + res.got + ' / ' + res.total + '</span>'
      : '<span class="rsub">' + Z('這一關已經拿到') + ' ' + res.got + ' / ' + res.total + '</span>';
    $('r-msg').innerHTML = Z(skipped ? '跳級成功！前面 ' + skipped + ' 關也都打開了！' + (jump.stars ? '補給你 ' + jump.stars + ' 顆星星！' : '') : res.passed ? (nextOpen ? '下一關開了！' : '這一區全部完成了！')
      : '答對 ' + Math.ceil(queue.length * (L.passRate || Store.PASS_RATE) - 1e-9) + ' 題就能過關，再練習一次吧！');
    var box = $('r-buttons');
    box.innerHTML = '';
    var add = function (label, icon, cls, fn) {
      var b = document.createElement('button');
      b.className = 'btn ' + cls; b.innerHTML = '<span class="ic">' + icon + '</span>' + Z(label);
      b.onclick = fn; box.appendChild(b);
    };
    var pend = res.passed ? pendingSaga() : { keys: [] };
    if (pend.keys.length) {
      add('勝利故事', '🎉', 'main', function () {
        playSaga(pend.pages, pend.keys, nextOpen ? function () { startLesson(next); } : goMap);
      });
    }
    if (res.passed && nextOpen) add('下一關', '▶', pend.keys.length ? '' : 'main', function () { startLesson(next); });
    if (examWrong.length) add('看錯的題目', '🔍', '', reviewWrong);
    add(examLike(L) ? '再考一次' : '再練習一次', '↺', res.passed ? '' : 'main', function () { startLesson(L, true); });
    if (isMD(L)) add('口訣表', '📋', '', showKouPop);
    add('更衣室', '✨', '', openDress);
    add('回地圖', '🏰', '', goMap);
    say((cert ? (medal ? '恭喜！拿到' + medal + '！' : '恭喜！' + certName + '合格！') : res.passed ? '過關了！' : '練習完成！') + (skipped ? '跳級成功！' + (jump.stars ? '前面沒拿到的 ' + jump.stars + ' 顆星星也補給你了！' : '') : '') + '答對 ' + correct + ' 題。' +
      (res.earned ? '新拿到 ' + res.earned + ' 顆星星！' : (res.got < res.total ? '要比上次答對更多題，才會拿到新的星星喔。' : '這一關的星星全部拿到了！')));
  }

  // 跳級共用（關卡檢定、模擬考）：前面的關卡算過關、沒拿到的星星補齊；跳過的區域不補播一連串勝利故事，只留 keepWorld 那一區
  function skipAhead(lessonId, inclusive, keepWorld) {
    var before = Lessons.WORLDS.filter(function (w) { return worldDoneFn(w.id); }).map(function (w) { return w.id; });
    var got = Store.skipTo(Lessons.LESSONS, st, lessonId, inclusive);
    Lessons.WORLDS.forEach(function (w) {
      if (w.id !== keepWorld && before.indexOf(w.id) < 0 && worldDoneFn(w.id)) st.seen[Saga.outroKey(w.id)] = true;
    });
    return got;
  }

  function timeText(ms) {
    var sec = Math.max(1, Math.round(ms / 1000)), m = Math.floor(sec / 60);
    return '花了 ' + (m ? m + ' 分 ' : '') + (sec % 60) + ' 秒';
  }

  // 檢定答錯的題目：一題一題用示範撥給她看
  function reviewWrong() {
    var lesson = Lessons.byId(L.id), list = examWrong.slice();
    startLesson(lesson);
    L = Object.assign({}, lesson, { demo: list, review: true });
    runDemo();
  }

  // 每日挑戰：每一區一張（那一區全部過關才打開）
  function dailyCards(world) {
    return playableWorlds().filter(function (w) { return w.id === world; }).map(function (w) {
      var name = w.note + '每日挑戰';
      if (!Store.worldDone(Lessons.LESSONS, st, w.id)) {
        return '<div class="daily locked">🔒 ' + Z(name) + '<small>' + Z(w.note + '的關卡全部過關就會打開') + '</small></div>';
      }
      if (!Store.dailyAvailable(st, w.id)) {
        return '<div class="daily done">✅ ' + Z(name) + ' ⭐ ' + Store.dailyRec(st, w.id).got + ' / ' + Store.DAILY_COUNT +
          '<small>' + Z('明天再來挑戰') + '</small></div>';
      }
      return '<button class="daily" data-daily="' + w.id + '">🌟 ' + Z(name) + '<small>' + Z('5 題，答對一題拿一顆星') + '</small></button>';
    }).join('');
  }
  // 📝 模擬考入口（2026-12-05）：珠算、心算各一個，照真的檢定的規格
  function mockCard() {
    var name = (mapTrack === 'mental' ? '心算' : '珠算') + '模擬考', first = Mock.LEVELS[0];
    if (!Mock.isOpen(st, mapTrack, first)) {
      return '<div class="daily locked mockcard">📝 ' + Z(name) + '<small>' + Z((mapTrack === 'mental' ? '心算' : '') + '13 級檢定過了就會打開') + '</small></div>';
    }
    return '<button class="daily mockcard" data-mock="' + mapTrack + '">📝 ' + Z(name) + '<small>' +
      Z(mapTrack === 'mental' ? '跟真的檢定一樣：10 題、3 分鐘' : '跟真的檢定一樣：10 題、7 分鐘') + '</small></button>';
  }
  function startDaily(world) {
    if (!Store.worldDone(Lessons.LESSONS, st, world) || !Store.dailyAvailable(st, world)) return;
    startLesson(Lessons.dailyLesson(world), true);
  }

  function finishDaily() {
    var res = Store.recordDaily(st, L.world, correct);
    persist();
    phase = 'result';
    show('scr-result');
    $('r-title').innerHTML = Z(L.title + '完成') + '！🌟';
    $('r-score').innerHTML = Z('答對 ' + correct + ' / ' + queue.length + ' 題');
    $('r-stars').innerHTML = Z('新拿到') + ' ⭐ × ' + res.earned;
    $('r-msg').innerHTML = Z('明天再來挑戰');
    var box = $('r-buttons');
    box.innerHTML = '';
    [['更衣室', '✨', 'main', openDress], ['回地圖', '🏰', '', goMap]].forEach(function (a) {
      var b = document.createElement('button');
      b.className = 'btn ' + a[2]; b.innerHTML = '<span class="ic">' + a[1] + '</span>' + Z(a[0]);
      b.onclick = a[3]; box.appendChild(b);
    });
    say('每日挑戰完成！答對 ' + correct + ' 題，拿到 ' + res.earned + ' 顆星星。明天再來挑戰喔！');
  }

  function goMap() {
    phase = ''; speaker.stop(); busy = false; stopDemo(); ParkUI.leave(); MockUI.leave();
    var pend = pendingSaga();
    if (pend.keys.length) return playSaga(pend.pages, pend.keys, goMap);   // 還沒看過的故事先播
    renderMap(); show('scr-map');
  }

  // ---- 更衣室（2026-11-27：四個角色，星星和買到的東西共用）----
  var slot = '';
  function openDress() { phase = ''; speaker.stop(); stopDemo(); closeBuy(); $('medals').hidden = true; renderDress(); show('scr-dress'); }
  function renderDress() {
    Heroes.setArt(!st.classicArt);
    var w = Store.curWear(st), slots = Store.slotsFor(st.char);
    if (!slots.some(function (x) { return x.id === slot; })) slot = slots[0].id;
    $('dress-princess').innerHTML = heroSvg(st, 'dress');
    $('dress-xform').hidden = st.char !== 'truck';
    $('d-stars').innerHTML = starHtml(st.stars);
    $('chars').innerHTML = Store.CHARS.map(function (c) {
      var s2 = { char: c.id, wears: st.wears, form: st.form };
      return '<button class="char' + (c.id === st.char ? ' on' : '') + '" data-char="' + c.id + '"><span class="cpic">' +
        heroSvg(s2, 'ch-' + c.id, faceCrop(c.id, st.form)) + '</span>' + Z(c.name) + '</button>';
    }).join('');
    $('slots').innerHTML = slots.map(function (s) {
      return '<button class="slot' + (s.id === slot ? ' on' : '') + '" data-slot="' + s.id + '">' + Z(s.name) + '</button>';
    }).join('');
    $('items').innerHTML = Store.CATALOG.filter(function (c) { return c.slot === slot && Store.fits(c, st.char); }).map(function (c) {
      var own = st.owned.indexOf(c.id) >= 0, on = w[c.slot] === c.id;
      var tag = on ? '<span class="tag on">' + Z(st.char === 'truck' ? '裝上了' : '穿著') + '</span>'
        : own ? '<span class="tag">' + Z(st.char === 'truck' ? '裝上' : '穿上') + '</span>'
        : '<span class="tag cost' + (st.stars >= c.cost ? '' : ' poor') + '">' + starHtml(c.cost) + '</span>';
      var look = Object.assign({}, w);
      look[c.slot] = c.id;   // 小圖：換上這一件的樣子（只看那一塊）
      var pic = c.slot === 'fx'   // 特效的小圖：特效動畫＋圖示
        ? '<span class="thumb fxthumb"><span class="fxicon">' + (c.look.pic ? '<img src="art/fx/' + c.look.pic + '.webp" alt="">' : c.look.icon) + '</span>' +
          (c.look.pic ? '' : Fx.layer(c.look.kind)) + '</span>'   // 能量核心：小圖直接放大的核心圖
        : '<span class="thumb">' + Heroes.svg(st.char, look, 'th-' + c.id, Heroes.cropFor(st.char, c.slot, st.form), Heroes.formFor(st.char, c.slot, st.form)) + '</span>';
      return '<button class="item' + (on ? ' on' : '') + '" data-item="' + c.id + '">' + pic +
        '<span>' + Z(c.name) + '</span>' + tag + '</button>';
    }).join('');
  }
  $('chars').onclick = function (e) {
    var b = e.target.closest('.char'); if (!b) return;
    Store.setChar(st, b.dataset.char); tick(); persist(); renderDress(); renderWhoChip();
    var c = Store.CHARS.filter(function (x) { return x.id === st.char; })[0];
    say('換成' + c.name + '！');
  };
  $('slots').onclick = function (e) {
    var b = e.target.closest('.slot'); if (!b) return;
    slot = b.dataset.slot; renderDress();
  };
  $('items').onclick = function (e) {
    var b = e.target.closest('.item'); if (!b) return;
    var c = Store.item(b.dataset.item);
    if (st.owned.indexOf(c.id) >= 0) {
      Store.wear(st, c.id); st.form = Heroes.formFor(st.char, c.slot, st.form) || st.form;
      tick(); persist(); renderDress(); renderWhoChip(); flash(); return;
    }
    openBuy(c);   // 還沒買的：先預覽，再決定要不要買
  };
  function flash() {   // 變身閃光
    var stg = $('dress-princess');
    stg.classList.remove('flash'); void stg.offsetWidth; stg.classList.add('flash');
  }

  // ---- 變身（2026-11-27）：工程車 ⇄ 機器人，有光芒動畫 ----
  var morphing = false;
  function transform(boxId, done) {
    if (morphing || st.char !== 'truck') return;
    morphing = true;
    var box = $(boxId), old = box.innerHTML;
    // 2026-12-05：大地圖的角色圖大小是「最高多少、寬度自動」，包進轉場的框框後會算成 0（整張不見）→ 先量好現在的大小，框框固定這個大小
    var cur = box.firstElementChild ? box.firstElementChild.getBoundingClientRect() : null;
    var size = cur && cur.width ? ' style="width:' + Math.round(cur.width) + 'px;height:' + Math.round(cur.height) + 'px"' : '';
    Store.toggleForm(st); persist();
    box.innerHTML = '<div class="xf"' + size + '><div class="xf-old">' + old + '</div><div class="xf-new">' + heroSvg(st, boxId + 'xf') +
      '</div><div class="xf-rays"></div><div class="xf-burst"></div></div>';
    void box.offsetWidth;
    box.querySelector('.xf').classList.add('go');
    [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.09, 0.25, 0.18); });
    say(st.form === 'robot' ? '變身！' : '變回工程車！');
    setTimeout(function () { morphing = false; done(); renderWhoChip(); }, 1500);
  }
  $('dress-xform').onclick = function () { transform('dress-princess', renderDress); };
  $('map-xform').onclick = function () { transform('map-princess', renderMap); };

  // ---- 買東西前的預覽 ----
  var buying = null;
  function openBuy(c) {
    buying = c;
    var look = Object.assign({}, Store.curWear(st)), enough = st.stars >= c.cost;
    look[c.slot] = c.id;
    Heroes.setArt(!st.classicArt);
    $('buy-pic').innerHTML = withFx(Heroes.svg(st.char, look, 'buyprev', null, Heroes.formFor(st.char, c.slot, st.form)), look, Heroes.formFor(st.char, c.slot, st.form));
    $('buy-name').innerHTML = Z(c.name);
    var need = c.cost - st.stars;
    $('buy-cost').innerHTML = starHtml(c.cost) + '　<span class="mhave">' + Z('你有') + ' ' + starHtml(st.stars) + '</span>' +
      (enough ? '' : '<br><span class="mneed">' + Z('還差 ' + Store.starSay(need)) + '</span>') +
      (c.cost >= 10 ? '<br><span class="mhave">💎1 ＝ ⭐10</span>' : '');
    $('buy-no').innerHTML = '<span class="ic">◀</span>' + Z(enough ? '不要' : '回去');
    $('buy-yes').innerHTML = '<span class="ic">✔</span>' + Z('買下來') + ' ' + Store.starText(c.cost);
    $('buy-yes').hidden = !enough;
    $('buy').hidden = false;
    say(enough ? '要買' + c.name + '嗎？要 ' + Store.starSay(c.cost) + '。' : '還差 ' + Store.starSay(need) + '，多練習就能拿到喔！');
  }
  function closeBuy() { $('buy').hidden = true; buying = null; }
  $('buy-no').onclick = function () { tick(); closeBuy(); };
  $('buy-yes').onclick = function () {
    if (!buying) return;
    var c = buying;
    closeBuy();
    if (Store.buy(st, c.id)) {
      st.form = Heroes.formFor(st.char, c.slot, st.form) || st.form;
      chime(); say('變身！買到' + c.name + '了！');
      persist(); renderDress(); renderWhoChip(); flash();
    }
  };

  // ---- 勳章牆（2026-12-01）：照進度自動亮，點了念出名字或怎麼拿 ----
  var MEDAL_GROUPS = [['abacus', '珠算檢定'], ['mental', '心算檢定'], ['muldiv', '乘算・除算檢定'], ['mock', '模擬考合格'], ['badge', '特別勳章'], ['world', '區域徽章']];
  var medalList = [];
  function medalFace(m) { return m.group === 'world' || m.group === 'badge' ? m.icon : m.level; }
  function medalLabel(m) { return m.group === 'mock' ? m.short : m.group === 'muldiv' ? m.name : m.level ? m.level + ' 級' : m.name; }
  function openMedals() {
    tick(); closeBuy();
    medalList = Store.medals(Lessons.LESSONS, Lessons.WORLDS, st).concat(Mock.medals(st));
    $('medal-list').innerHTML = MEDAL_GROUPS.map(function (g) {
      var ms = medalList.filter(function (m) { return m.group === g[0]; });
      if (!ms.length) return '';
      return '<div class="mgroup"><h4>' + Z(g[1]) + '</h4><div class="mrow">' + ms.map(function (m) {
        return '<button class="medal m-' + m.group + (m.got ? ' got' : '') + '" data-mid="' + m.id + '"><span class="mface">' + medalFace(m) +
          '</span><span class="mname">' + Z(medalLabel(m)) + '</span></button>';
      }).join('') + '</div></div>';
    }).join('');
    var n = medalList.filter(function (m) { return m.got; }).length;
    var msg = n ? '你已經拿到 ' + n + ' 面勳章了！' : '考過檢定就能拿到勳章喔！';
    $('medal-say').innerHTML = Z(msg);
    $('medals').hidden = false;
    say('勳章牆！' + msg, { caption: false });
  }
  function closeMedals() { $('medals').hidden = true; }
  $('medal-open').onclick = openMedals;
  $('medal-close').onclick = function () { tick(); closeMedals(); };
  $('medal-list').onclick = function (e) {
    var b = e.target.closest('.medal'); if (!b) return;
    var m = medalList.filter(function (x) { return x.id === b.dataset.mid; })[0]; if (!m) return;
    var msg = m.got ? '這是「' + m.name + '」！你好棒！' : m.hint;
    if (m.got) chime(); else tick();
    $('medal-say').innerHTML = Z(msg);
    say(msg, { caption: false });
  };

  // ---- 家長頁密碼鎖（2026-12-05 使用者要求，密碼 Parents）----
  // 只是擋小朋友自己進去（不是真的保密：網頁原始碼看得到）。大小寫都可以（iPad 會自動把第一個字變大寫）；每次進家長頁都要輸入
  var PARENT_PW = 'parents';
  function parentPwOk(text) { return String(text || '').trim().toLowerCase() === PARENT_PW; }
  function askParent() {
    speaker.stop();
    $('pw-in').value = ''; $('pw-msg').innerHTML = '';
    $('pw').hidden = false;
    setTimeout(function () { $('pw-in').focus(); }, 50);
  }
  function tryParent() {
    if (parentPwOk($('pw-in').value)) { $('pw').hidden = true; openParent(); return; }
    $('pw-in').value = '';
    $('pw-msg').innerHTML = Z('密碼不對，再試一次');
    $('pw').querySelector('.mbox').classList.remove('shake'); void $('pw').offsetWidth;
    $('pw').querySelector('.mbox').classList.add('shake');
  }
  $('pw-ok').onclick = tryParent;
  $('pw-no').onclick = function () { $('pw').hidden = true; };
  $('pw-in').onkeydown = function (e) { if (e.key === 'Enter') tryParent(); };
  window.AppTest.parentPwOk = parentPwOk;

  // ---- 家長頁 ----
  function openParent() {
    phase = ''; speaker.stop(); stopDemo();
    var rows = Lessons.LESSONS.filter(function (l) { return !l.comingSoon; }).map(function (l) {
      var r = st.lessons[l.id];
      return '<tr><td>' + escapeHtml(l.title) + '</td><td>' + (r ? r.plays : 0) + '</td><td>' +
        (r ? Math.round(r.last * 100) + '%' : '—') + '</td><td>' + (r ? Math.round(r.best * 100) + '%' : '—') +
        '</td><td>' + (r && r.passed ? (r.skipped ? '⏭ 跳級' : '✅') : '') + '</td><td>' + (r && r.lastMs ? timeText(r.lastMs).replace('花了 ', '') : '—') + '</td></tr>';
    }).join('');
    $('p-table').innerHTML = '<tr><th>關卡</th><th>練習次數</th><th>最近</th><th>最好</th><th>過關</th><th>最近時間</th></tr>' + rows;
    var ms = Object.keys(st.mistakes);
    $('p-mistakes').innerHTML = ms.length ? ms.sort(function (a, b) { return st.mistakes[b] - st.mistakes[a]; })
      .map(function (k) { return '<li>' + (KIND_NAMES[k] || k) + '：答錯 ' + st.mistakes[k] + ' 次</li>'; }).join('')
      : '<li>還沒有答錯的紀錄</li>';
    $('p-who').textContent = curName(); $('p-move-who').textContent = curName(); $('p-move-box').hidden = true;
    $('p-profiles').innerHTML = meta.list.map(function (p) {
      var s2 = p.id === curId ? st : Store.load(storage, p.id);
      return '<li><b>' + escapeHtml(p.name) + '</b>' + (p.id === curId ? '（現在）' : '') + ' ' + Store.starText(s2.stars) + '（' + s2.stars + ' 顆）' +
        ' <button class="btn mini" data-ren="' + p.id + '">改名字</button>' +
        (meta.list.length > 1 ? ' <button class="btn mini danger" data-del="' + p.id + '">刪除</button>' : '') + '</li>';
    }).join('');
    $('p-add').hidden = meta.list.length >= Store.MAX_PROFILES;
    renderVoices();
    $('p-unlock').checked = !!st.unlockAll;
    $('p-art').checked = !st.classicArt;
    show('scr-parent');
  }
  function renderVoices() {
    var list = speaker.list(), cur = speaker.current();
    var sel = $('p-voice');
    sel.innerHTML = list.map(function (v) {
      return '<option value="' + escapeHtml(v.name) + '"' + (cur && cur.name === v.name ? ' selected' : '') + '>' +
        escapeHtml(v.name) + '</option>';
    }).join('');
    sel.hidden = !list.length;
    $('p-novoice').hidden = !!list.length;
    $('p-voice-now').textContent = cur ? '目前語音：' + cur.name + '（' + cur.lang + '）' : '目前沒有台灣口音語音，只會顯示文字';
  }
  $('p-voice').onchange = function () { st.voice = this.value; persist(); speaker.refresh(); renderVoices(); };
  $('p-test').onclick = function () { speaker.refresh(); say('三加四等於七。五的好朋友，加五再減一。'); };
  $('p-unlock').onchange = function () { st.unlockAll = this.checked; persist(); };

  // ---- 搬家連結（2026-11-29）：進度壓縮後放在網址 #move= 後面，不用伺服器 ----
  // 格式：z 開頭＝壓縮過的 base64url（瀏覽器支援 CompressionStream）；不支援就 j 開頭＝沒壓縮的
  function b64url(bytes) {
    var bin = ''; for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64url(t) {
    var bin = atob(t.replace(/-/g, '+').replace(/_/g, '/')), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function streamBytes(bytes, stream) {
    var buf = await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer();
    return new Uint8Array(buf);
  }
  async function packMove(data) {
    var raw = new TextEncoder().encode(JSON.stringify(data));
    if (window.CompressionStream) {
      try { return 'z' + b64url(await streamBytes(raw, new CompressionStream('deflate'))); } catch (e) { /* 改用沒壓縮的 */ }
    }
    return 'j' + b64url(raw);
  }
  async function unpackMove(code) {
    var bytes = unb64url(code.slice(1));
    if (code[0] === 'z') bytes = await streamBytes(bytes, new DecompressionStream('deflate'));
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  $('p-move').onclick = async function () {
    var url = location.origin + location.pathname + '#move=' + await packMove(Store.exportData(st, curName()));
    $('p-move-url').value = url; $('p-move-box').hidden = false; $('p-move-msg').textContent = '';
    if (navigator.share) {   // iPad：直接跳出分享（AirDrop、LINE…）
      try { await navigator.share({ title: '珠心算小英雄：' + curName() + ' 的進度', url: url }); } catch (e) { /* 取消分享沒關係 */ }
    }
  };
  $('p-move-copy').onclick = function () {
    var t = $('p-move-url'); t.select();
    var ok = function () { $('p-move-msg').textContent = '複製好了，貼到 LINE 或訊息傳到另一台'; };
    if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(ok, function () { document.execCommand('copy'); ok(); });
    else { document.execCommand('copy'); ok(); }
  };
  // 打開搬家連結：同名字的小朋友就合併進去，沒有就新增一個
  async function importMove() {
    var m = /#move=([\w-]+)/.exec(location.hash);
    if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    var data;
    try { data = await unpackMove(m[1]); } catch (e) { window.alert('這個搬家連結壞掉了，請重新產生一次。'); return; }
    if (!data || !data.st) return;
    var name = String(data.name || '').trim() || '小英雄';
    var p = meta.list.filter(function (x) { return x.name === name; })[0];
    if (!window.confirm('要把「' + name + '」的進度搬到這台裝置嗎？' + (p ? '\n（這台已經有「' + name + '」，兩邊的進度會合在一起，取比較好的）' : ''))) return;
    if (!p) {
      p = Store.addProfile(meta, name);
      if (!p) { window.alert('這台裝置的小朋友已經滿 ' + Store.MAX_PROFILES + ' 個了，請先到家長頁刪掉一個。'); return; }
    }
    var merged = Store.mergeState(Store.load(storage, p.id), data);
    Store.save(storage, merged, p.id);
    meta.current = p.id; Store.saveProfiles(storage, meta);
    curId = p.id; st = loadState(curId);
    showStars(); renderWhoChip(); renderWhoList();
    window.alert('「' + name + '」的進度搬好了！');
  }
  // 公主畫風（2026-11-27）：新畫風（Gemini 圖）／原本的程式畫，兩種都保留
  $('p-art').onchange = function () { st.classicArt = !this.checked; persist(); renderWhoChip(); };
  $('p-profiles').onclick = function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.ren) {
      var p = meta.list.filter(function (x) { return x.id === b.dataset.ren; })[0];
      var name = window.prompt('新的名字（最多 8 個字）', p.name);
      if (name !== null && Store.renameProfile(meta, p.id, name)) { Store.saveProfiles(storage, meta); renderWhoChip(); }
    }
    if (b.dataset.del) {
      var q = meta.list.filter(function (x) { return x.id === b.dataset.del; })[0];
      if (!window.confirm('確定要刪除「' + q.name + '」和他所有的進度、星星嗎？這個動作不能復原。')) return;
      Store.removeProfile(storage, meta, q.id);
      Store.saveProfiles(storage, meta);
      if (q.id === curId) { curId = meta.current; st = loadState(curId); renderWhoChip(); }
    }
    openParent();
  };
  $('p-add').onclick = function () { if (addProfile()) openParent(); };
  $('p-reset').onclick = function () {
    if (!window.confirm('確定要清除「' + curName() + '」的所有進度、星星和衣服嗎？這個動作不能復原。')) return;
    st = Store.defaults(); persist(); openParent();
  };

  // ---- 共用按鈕 ----
  $('worlds').onclick = function (e) {
    var tr = e.target.closest('[data-track]');
    if (tr) { mapTrack = tr.dataset.track; mapWorld = 0; renderMap(); return; }
    var t = e.target.closest('[data-world]');
    if (t) { mapWorld = +t.dataset.world; renderMap(); return; }
    var d = e.target.closest('[data-daily]');
    if (d) return startDaily(+d.dataset.daily);
    var mk = e.target.closest('[data-mock]');
    if (mk) return MockUI.open(mk.dataset.mock);
    var b = e.target.closest('.room'); if (!b || b.disabled) return;
    startLesson(Lessons.byId(b.dataset.lesson));
  };
  document.querySelectorAll('[data-go]').forEach(function (b) {
    b.addEventListener('click', function () {
      var go = b.dataset.go;
      if (go === 'map') goMap();
      if (go === 'dress') openDress();
      if (go === 'parent') askParent();   // 2026-12-05 家長頁要先輸入密碼
      if (go === 'who') showWho();
      if (go === 'saga') playSaga(Saga.soFar(worldDoneFn), [], goMap);
      if (go === 'park') ParkUI.open();
    });
  });
  $('who-list').onclick = function (e) {
    var b = e.target.closest('.who-card'); if (!b) return;
    if (b.dataset.pid === '+') { var p = addProfile(); if (p) renderWhoList(); return; }
    pickProfile(b.dataset.pid);
  };
  MockUI.init({ Z: Z, st: function () { return st; }, say: say, show: show, persist: persist, chime: chime, tick: tick, goMap: goMap, showStars: showStars,
    skipAhead: function (id) { return skipAhead(id, true, id ? Lessons.byId(id).world : 0); },
    abacus: function (el, n) { return AbacusView(el, n); }, stop: function () { phase = ''; speaker.stop(); busy = false; stopDemo(); ParkUI.leave(); } });
  ParkUI.init({ Z: Z, st: function () { return st; }, lessons: Lessons.LESSONS, say: say, show: show, persist: persist,
    chime: chime, tick: tick, pop: pop, abacus: function (el, n) { return AbacusView(el, n); }, stop: function () { phase = ''; speaker.stop(); stopDemo(); } });
  // 標題、固定按鈕加注音
  document.querySelectorAll('[data-zy]').forEach(function (el) { el.innerHTML = Z(el.dataset.zy); });
  showStars();
  renderWhoChip(); renderWhoList();
  importMove();
  window.addEventListener('hashchange', importMove);
  window.addEventListener('pagehide', function () { speaker.stop(); });
})();

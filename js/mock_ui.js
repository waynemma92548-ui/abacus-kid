/* 📝 模擬考畫面（2026-12-05）：級數清單 → 整張考卷（題號列、直式題目、算盤、數字鍵、倒數計時）→ 交卷改分數。
 * 規則在 mock.js；說話、存檔、換畫面由 app.js 傳進來（MockUI.init）。
 * 跟真的考試一樣：考試中不念題目、沒有提示；可以點題號回頭改；算盤只是計算紙，答案要用數字鍵寫；時間到自動交卷。
 * 畫面上的中文都要有注音（tests/mock.test.js 會掃這個檔案的字串）。
 */
var MockUI = (function () {
  var $ = function (id) { return document.getElementById(id); };
  var api = null, Z = null;
  var E = null;          // 考試中的狀態
  var track = 'abacus', timer = null;

  function st() { return api.st(); }
  function trackName(tr) { return tr === 'mental' ? '心算' : '珠算'; }
  function mmss(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function minText(s) { s = Math.round(s); return (s >= 60 ? Math.floor(s / 60) + ' 分 ' : '') + s % 60 + ' 秒'; }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }   // 三位一撇（真的考卷 3 位以上要加，1,234）
  function useAbacus() { return track === 'abacus' && !st().physical; }
  function stopTimer() { if (timer) clearInterval(timer); timer = null; }

  // ---- 級數清單 ----
  function open(tr) {
    stopTimer(); E = null;
    if (tr) track = tr;
    api.stop();
    renderLevels();
    api.show('scr-mock');
  }
  function renderLevels() {
    var rule = track === 'mental' ? '10 題、3 分鐘、70 分及格，不能用算盤' : '10 題、7 分鐘、70 分及格';
    var html = '<div class="park-head"><button class="back" id="mk-map"><span class="ic">◀</span>' + Z('回地圖') + '</button>' +
      '<h2>📝 ' + Z(trackName(track) + '模擬考') + '</h2></div>' +
      '<p class="mk-intro">' + Z('跟真的檢定一樣：' + rule + '。寫完可以回頭檢查，交卷才知道分數。合格了，前面的關卡就一起過關，沒拿到的星星也會補給你。') + '</p>';
    if (track === 'abacus') {
      html += '<button class="btn mk-mode" id="mk-mode">' + (st().physical ? '🧮 ' + Z('用自己的算盤') : '📱 ' + Z('用螢幕上的算盤')) + '</button>';
    }
    html += '<div class="mk-levels">' + Mock.LEVELS.map(function (lv) {
      var r = Mock.rec(st(), track, lv), open = Mock.isOpen(st(), track, lv);
      if (!open) {
        var need = '前一級考到 70 分，或關卡的' + lv + ' 級檢定過了，就會打開';
        return '<div class="mk-level closed"><b>🔒 ' + Z(lv + ' 級' + Mock.SUBJECT) + '</b><small>' + Z(need) + '</small></div>';
      }
      var note = r ? (r.passed ? '✅ ' + Z('合格') + ' ' : '') + Z('最高 ' + r.best + ' 分') : Z('第一次及格送') + ' 💎1';
      return '<button class="mk-level' + (r && r.passed ? ' passed' : '') + '" data-level="' + lv + '"><b>' + Z(lv + ' 級' + Mock.SUBJECT) + '</b><small>' +
        note + '</small></button>';
    }).join('') + '</div>';
    $('mock').innerHTML = html;
    $('mk-map').onclick = function () { api.goMap(); };
    if ($('mk-mode')) $('mk-mode').onclick = function () {
      st().physical = !st().physical; api.persist(); renderLevels();
      api.say(st().physical ? '用你自己的算盤考試。' : '用螢幕上的算盤考試。');
    };
    $('mock').querySelector('.mk-levels').onclick = function (e) {
      var b = e.target.closest('[data-level]'); if (b) start(b.dataset.level);
    };
  }

  // ---- 考試 ----
  function start(level) {
    if (!Mock.isOpen(st(), track, level)) return;
    stopTimer();
    var qs = Mock.paper(track, level);
    E = { level: level, qs: qs, answers: qs.map(function () { return ''; }), boards: [], cur: 0, rods: Mock.rods(track, level),
          total: Mock.TIME[track], startAt: Date.now(), warned: false, armed: '', done: false };
    var phys = !useAbacus();
    $('mock').innerHTML = '<div class="mk-head"><button class="back" id="mk-leave"><span class="ic">◀</span>' + Z('離開') + '</button>' +
      '<h2>' + Z(Mock.title(track, level) + '模擬考') + '</h2><div class="mk-timer" id="mk-timer"></div></div>' +
      '<div class="mk-nums" id="mk-nums"></div>' +
      '<div class="mk-body' + (phys ? ' nophys' : '') + '">' +
      '<div class="mk-paper" id="mk-paper"></div>' +
      (phys ? '' : '<div class="mk-board"><div class="abacus" id="mk-abacus"></div></div>') +
      '<div class="mk-pad"><div class="keypad" id="mk-keys">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(function (k) {
        return k === '' ? '<span class="key blank"></span>' : '<button class="key' + (k === '⌫' ? ' del' : '') + '" data-k="' + k + '">' + k + '</button>';
      }).join('') + '</div>' +
      '<div class="mk-ctrl">' +
      (phys ? '' : '<button class="btn" id="mk-clear"><span class="ic">↺</span>' + Z('清空算盤') + '</button>') +
      '<button class="btn" id="mk-prev"><span class="ic">⬅</span>' + Z('上一題') + '</button>' +
      '<button class="btn" id="mk-next">' + Z('下一題') + '<span class="ic">➡</span></button>' +
      '<button class="btn main" id="mk-submit"><span class="ic">📝</span>' + Z('交卷') + '</button></div>' +
      '<div class="mk-msg" id="mk-msg"></div></div></div>';
    if (!phys) {
      E.view = api.abacus($('mk-abacus'), E.rods);
      E.view.digits(false);   // 真的算盤上沒有數字：要自己讀
      fitAbacus();
    }
    $('mk-keys').onclick = function (e) { var b = e.target.closest('[data-k]'); if (b) key(b.dataset.k); };
    $('mk-nums').onclick = function (e) { var b = e.target.closest('[data-q]'); if (b) go(+b.dataset.q); };
    $('mk-prev').onclick = function () { go(E.cur - 1); };
    $('mk-next').onclick = function () { go(E.cur + 1); };
    $('mk-submit').onclick = function () { submit(false); };
    $('mk-leave').onclick = leaveExam;
    if ($('mk-clear')) $('mk-clear').onclick = function () { E.view.set(Abacus.fromValue(0, E.rods)); api.tick(); };
    render();
    tickTimer();
    timer = setInterval(tickTimer, 250);
    api.say('開始！', { caption: false });
  }

  // 算盤大小跟著柱子數和螢幕算（6 級要 5 根柱子）：橫向 iPad 放在題目和數字鍵中間，直向和手機放下面
  function fitAbacus() {
    var el = $('mk-abacus'); if (!el || !E) return;
    var wide = innerWidth >= 900 && innerWidth > innerHeight;
    var room = wide ? innerWidth - 520 : innerWidth - 60;
    var byW = (room - 90) / (E.rods * 2.75);   // 90：算盤外框和左右留白
    var byH = (innerHeight - (wide ? 330 : innerWidth < 761 ? 570 : 640)) / 7.6;   // 手機：上面放題目和數字鍵，剩下的高度給算盤
    var bh = Math.min(byH, byW, 46);
    bh = Math.max(15, Math.floor(bh));
    el.style.setProperty('--bh', bh + 'px');
    el.style.setProperty('--bw', Math.floor(bh * 2.2) + 'px');
  }
  window.addEventListener('resize', fitAbacus);

  function left() { return E.total - (Date.now() - E.startAt) / 1000; }
  function tickTimer() {
    if (!E || E.done) return;
    var s = left(), el = $('mk-timer');
    if (!el) return stopTimer();
    el.textContent = '⏱ ' + mmss(s);
    el.classList.toggle('warn', s <= 60);
    if (s <= 60 && !E.warned) { E.warned = true; api.say('還有一分鐘。', { caption: false }); }
    if (s <= 0) submit(true);
  }

  function render() {
    var q = E.qs[E.cur];
    $('mk-nums').innerHTML = E.qs.map(function (x, i) {
      return '<button class="mk-num' + (i === E.cur ? ' cur' : '') + (E.answers[i] !== '' ? ' filled' : '') + '" data-q="' + i + '">' +
        (i + 1) + '</button>';
    }).join('');
    $('mk-paper').innerHTML = '<div class="mk-qno">' + Z('第 ' + (E.cur + 1) + ' 題') + '</div><div class="mk-col">' + q.map(function (t, k) {
      return '<span>' + (t < 0 ? '<i>－</i>' : k ? '<i class="plus">＋</i>' : '<i></i>') + fmt(Math.abs(t)) + '</span>';
    }).join('') + '<span class="mk-ans"><b>' + (E.answers[E.cur] === '' ? '?' : fmt(E.answers[E.cur])) + '</b></span></div>';
    $('mk-prev').disabled = E.cur === 0;
    $('mk-next').disabled = E.cur === E.qs.length - 1;
  }
  function msg(text, cls) { var m = $('mk-msg'); m.innerHTML = Z(text || ''); m.className = 'mk-msg ' + (cls || ''); }
  function disarm() { if (E.armed) { E.armed = ''; msg(''); $('mk-submit').innerHTML = '<span class="ic">📝</span>' + Z('交卷'); } }

  function key(k) {
    if (!E || E.done) return;
    var a = E.answers[E.cur];
    if (k === '⌫') a = a.slice(0, -1);
    else if (a.length < 6) a = (a === '0' ? '' : a) + k;
    E.answers[E.cur] = a;
    api.tick(); disarm(); render();
  }
  // 換題：螢幕算盤每一題各自記住（回頭檢查時還看得到剛剛撥的）
  function go(i) {
    if (!E || E.done || i < 0 || i >= E.qs.length || i === E.cur) return;
    if (E.view) { E.boards[E.cur] = E.view.get(); E.view.set(E.boards[i] || Abacus.fromValue(0, E.rods)); }
    E.cur = i; api.tick(); disarm(); render();
  }

  function submit(timeUp) {
    if (!E || E.done) return;
    var blanks = E.answers.filter(function (a) { return a === ''; }).length;
    if (!timeUp && blanks && E.armed !== 'submit') {   // 還有沒寫的：先問一次
      E.armed = 'submit';
      msg('還有 ' + blanks + ' 題沒寫，確定要交卷嗎？再按一次「確定交卷」', 'warn');
      $('mk-submit').innerHTML = '<span class="ic">📝</span>' + Z('確定交卷');
      api.say('還有 ' + blanks + ' 題沒寫，確定要交卷嗎？', { caption: false });
      return;
    }
    E.done = true; stopTimer();
    var secs = Math.min(E.total, Math.round((Date.now() - E.startAt) / 1000));
    var res = Mock.grade(E.qs, E.answers), got = Mock.record(st(), track, E.level, res, secs);
    // 2026-12-05 使用者：模擬考合格 → 前面的關卡和檢定都算過關、沒拿到的星星補齊（已經會的不用一關一關過）
    var jump = res.passed ? api.skipAhead(Mock.coverOf(track, E.level)) : { lessons: 0, stars: 0 };
    api.persist(); api.showStars();
    showResult(res, got, secs, timeUp, jump);
  }

  function leaveExam() {
    if (!E || E.done) return open();
    if (E.armed !== 'leave') {
      E.armed = 'leave';
      msg('離開就不算成績喔！再按一次「離開」', 'warn');
      api.say('離開就不算成績喔！', { caption: false });
      return;
    }
    open();
  }

  // ---- 改完的考卷 ----
  function showResult(res, got, secs, timeUp, jump) {
    var title = Mock.title(track, E.level) + '模擬考';
    var head = (timeUp ? '時間到！' : '') + (res.passed ? '合格了！' : '還差一點點，再加油！');
    var html = '<div class="park-head"><h2>' + Z(title) + '</h2></div>' +
      '<div class="mk-result' + (res.passed ? ' pass' : '') + '"><div class="mk-score">' + res.score + '<small>' + Z('分') + '</small></div>' +
      '<div class="mk-verdict">' + (res.passed ? '🎉 ' : '💪 ') + Z(head) + '</div>' +
      '<div class="mk-meta">' + Z('答對 ' + res.right + ' / ' + res.rows.length + ' 題，用了 ' + minText(secs)) + '</div>' +
      (got.earned ? '<div class="mk-gift">' + Z('第一次合格，送你') + ' 💎1 ' + Z('和一面勳章') + '</div>' : '') +
      (jump.lessons || jump.stars ? '<div class="mk-gift">' + Z('前面 ' + jump.lessons + ' 關一起過關') + (jump.stars ? '，' + Z('補給你') + ' ⭐' + jump.stars : '') + '</div>' : '') + '</div>' +
      '<table class="mk-rows"><tr><th>' + Z('題') + '</th><th>' + Z('題目') + '</th><th>' + Z('你寫的') + '</th><th>' + Z('答案') + '</th><th></th></tr>' +
      res.rows.map(function (r, i) {
        return '<tr class="' + (r.ok ? 'ok' : 'ng') + '"><td>' + (i + 1) + '</td><td class="mk-qtext">' + r.q.map(function (t, k) {
          return (k ? (t < 0 ? ' − ' : ' + ') : '') + fmt(Math.abs(t));
        }).join('') + '</td><td>' + (r.mine === null ? Z('沒寫') : fmt(r.mine)) + '</td><td><b>' + fmt(r.answer) + '</b></td><td>' + (r.ok ? '⭕' : '❌') + '</td></tr>';
      }).join('') + '</table>' +
      '<div class="controls"><button class="btn main" id="mk-again"><span class="ic">🔁</span>' + Z('再考一次') + '</button>' +
      '<button class="btn" id="mk-list"><span class="ic">📝</span>' + Z('回模擬考') + '</button>' +
      '<button class="btn" id="mk-home"><span class="ic">🏰</span>' + Z('回地圖') + '</button></div>';
    $('mock').innerHTML = html;
    window.scrollTo(0, 0);
    var level = E.level;
    $('mk-again').onclick = function () { start(level); };
    $('mk-list').onclick = function () { open(); };
    $('mk-home').onclick = function () { api.goMap(); };
    if (res.passed) api.chime();
    api.say(head + '考了 ' + res.score + ' 分。' + (got.earned ? '第一次合格，送你一顆鑽石和一面勳章！' : '') +
      (jump.stars ? '前面關卡沒拿到的 ' + jump.stars + ' 顆星星，也一起補給你了！' : jump.lessons ? '前面的關卡也一起過關了！' : ''), { caption: false });
  }

  function init(a) { api = a; Z = a.Z; }
  function leave() { stopTimer(); E = null; }
  // 測試用：看現在的考卷、直接填答案、把時間快轉
  function _exam() { return E; }
  return { init: init, open: open, leave: leave, _exam: _exam };
})();

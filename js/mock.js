/* 📝 模擬考（2026-12-05）：照台灣省商業會「珠算心算聯合測試辦法」出題（準 12 級～6 級，只考加減直式 10 題，縱橫列先不考）。
 * 這個檔案只有規則：各級規格、出題、改卷、開放條件、成績記錄、勳章。畫面在 mock_ui.js。
 * 規格來源：abacus.org.tw 測試辦法 PDF（細節記在 memory reference_abacus_exam_spec）。
 */
var Mock = (function () {
  var node = typeof module !== 'undefined' && typeof require === 'function';
  var A = node ? require('./abacus.js') : Abacus;

  var COUNT = 10, PASS = 70, REWARD = 10;
  var TIME = { abacus: 7 * 60, mental: 3 * 60 };   // 珠算：主流 20 題 10 分鐘，我們只考 10 題直式 → 7 分鐘（使用者同意）；心算照辦法 3 分鐘
  var LEVELS = ['準12', '12', '11', '10', '9', '8', '7', '6'];
  // 每一級對應關卡裡的哪個檢定（2026-12-05 級數對齊：關卡 15 級＝準 12 級、12～6 級同名；14、13 是技巧勳章）
  // 用途：關卡那一級過了，模擬考那一級就開；模擬考合格 → 這個檢定（含）之前的關卡全部過關、星星補齊
  var APP_EXAM = {
    abacus: { '準12': 'w1-g15', '12': 'w2-g12', '11': 'w2-g11', '10': 'w2-g10', '9': 'w3-g9', '8': 'w3-g8', '7': 'w3-g7', '6': 'w4-g6' },
    mental: { '準12': 'm1-g15', '12': 'm2-g12', '11': 'm2-g11', '10': 'm2-g10', '9': 'm3-g9', '8': 'm3-g8', '7': 'm3-g7', '6': 'm4-g6' }   // 2026-12-05 心算第四區補上 6 級
  };
  function appExam(track, level) { return APP_EXAM[track] && APP_EXAM[track][level] || null; }
  // 模擬考合格 → 補到哪一關（2026-12-05 使用者發現：心算模擬考 9 級只考一位數，不能把兩位數的心算關卡也跳過）
  // 原則：模擬考「有考到的內容」才補。珠算和關卡同名同內容，照 APP_EXAM；心算關卡的招式教得比較早、口數比較少，照內容另外對：
  //   準12（只有加、直接撥）、12（加、十的好朋友）→ 心算準 12 級；11（五和十的好朋友）→ 十的好朋友檢定
  //   10、9（一位數加減）→ 心算 10 級；8 以上有兩位數 → 同級的兩位數關卡
  var COVER = {
    abacus: APP_EXAM.abacus,
    mental: { '準12': 'm1-g15', '12': 'm1-g15', '11': 'm1-g13', '10': 'm2-g10', '9': 'm2-g10', '8': 'm3-g8', '7': 'm3-g7', '6': 'm4-g6' }
  };
  function coverOf(track, level) { return COVER[track] && COVER[track][level] || null; }

  // 每一級：shapes＝每題每一口的位數（陣列裡一個代表一種題型，10 題平均分配）、ops、rule（口訣限制）
  function rep(d, n) { var a = []; for (var i = 0; i < n; i++) a.push(d); return a; }
  var SPEC = {
    abacus: {
      '準12': { shapes: [rep(1, 4)], ops: '+-', rule: 'direct' },   // （無口訣）
      '12': { shapes: [rep(1, 5)], ops: '+-' },
      '11': { shapes: [rep(1, 7)], ops: '+-' },
      '10': { shapes: [rep(1, 10)], ops: '+-' },
      '9': { shapes: [rep(2, 5).concat(rep(1, 5))], ops: '+-' },           // 1～2 位 10 口，總字數 15
      '8': { shapes: [rep(2, 10)], ops: '+-' },                            // 2 位 10 口，總字數 20
      '7': { shapes: [rep(3, 5).concat(rep(2, 5))], ops: '+-' },           // 2～3 位 10 口，總字數 25
      '6': { shapes: [rep(4, 4).concat(rep(3, 2), rep(2, 4))], ops: '+-' } // 2～4 位 10 口，總字數 30
    },
    mental: {
      '準12': { shapes: [rep(1, 3)], ops: '+', rule: 'direct' },           // 加心算 3 口（無口訣）
      '12': { shapes: [rep(1, 3)], ops: '+', rule: 'ten69' },              // 第 1、2 口無口訣，第 3 口加 6～9 用十的好朋友（不含混合型）
      '11': { shapes: [rep(1, 3)], ops: '+', rule: 'friends' },            // 五的好朋友、十的好朋友（不含混合型）
      '10': { shapes: [rep(1, 4)], ops: '+-' },
      '9': { shapes: [rep(1, 5)], ops: '+-' },
      '8': { shapes: [rep(1, 6), [2, 2, 1, 1]], ops: '+-' },               // 5 題 1 位 6 口；5 題 2 位 2 口＋1 位 2 口
      '7': { shapes: [rep(1, 7), [2, 2, 1, 1, 1]], ops: '+-' },
      '6': { shapes: [rep(1, 8), [2, 2, 2, 1, 1]], ops: '+-' }
    }
  };
  function spec(track, level) { return SPEC[track] && SPEC[track][level] || null; }
  function terms(track, level) { return spec(track, level).shapes[0].length; }

  // 算盤要幾根柱子：最大可能的和（每口都是最大的數加起來）的位數
  function rods(track, level) {
    var max = 0;
    spec(track, level).shapes.forEach(function (s) {
      var sum = s.reduce(function (t, d) { return t + Math.pow(10, d) - 1; }, 0);
      max = Math.max(max, sum);
    });
    return String(max).length;
  }

  function rint(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }
  function shuffle(a, rng) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  // 這一口在算盤上用到哪些方法（direct／five／ten）；mixed＝同一口同時用到五和十的好朋友（混合型）
  function kindsOf(total, t, n) {
    var k = A.plan(total, t < 0 ? '-' : '+', Math.abs(t), n).kinds;
    return { direct: k.indexOf('direct') >= 0, five: k.indexOf('five') >= 0, ten: k.indexOf('ten') >= 0 };
  }
  function okRule(rule, idx, total, t, n) {
    if (!rule) return true;
    var k = kindsOf(total, t, n);
    if (rule === 'direct') return !k.five && !k.ten;
    if (rule === 'friends') return !(k.five && k.ten);
    if (rule === 'ten69') {
      if (idx === 0) return true;
      if (idx === 1) return !k.five && !k.ten;
      return t >= 6 && k.ten && !k.five;
    }
    return true;
  }

  // 出一題：shape＝每一口的位數；第一口一定是加，過程中不會變負數
  function makeQuestion(track, level, shape, rng) {
    var sp = spec(track, level), n = rods(track, level), minus = sp.ops.indexOf('-') >= 0;
    for (var tries = 0; tries < 400; tries++) {
      var ds = shuffle(shape.slice(), rng), total = 0, out = [], bad = false;
      if (shape.some(function (d) { return d > 1; })) {   // 多位數的題目：第一口放最大的位數，比較像考卷
        var big = Math.max.apply(null, ds), at = ds.indexOf(big);
        ds.splice(at, 1); ds.unshift(big);
      }
      for (var i = 0; i < ds.length && !bad; i++) {
        var lo = Math.pow(10, ds[i] - 1), hi = Math.pow(10, ds[i]) - 1, got = null;
        for (var k = 0; k < 60 && got === null; k++) {
          var v = rint(rng, lo, hi), neg = minus && i > 0 && rng() < 0.35 && total >= v;
          var t = neg ? -v : v;
          if (okRule(sp.rule, i, total, t, n)) got = t;
        }
        if (got === null) bad = true;
        else { out.push(got); total += got; }
      }
      if (bad) continue;
      if (minus && out.length >= 5 && !out.some(function (t) { return t < 0; })) continue;   // 加減算：口數多的題目至少要有一口減
      if (sp.rule === 'friends' && !out.some(function (t, idx) {
        var before = out.slice(0, idx).reduce(function (a, b) { return a + b; }, 0), k2 = kindsOf(before, t, n);
        return k2.five || k2.ten;
      })) continue;   // 11 級：每題至少用到一次好朋友
      return out;
    }
    throw new Error('出不了題：' + track + ' ' + level);
  }

  function sum(q) { return q.reduce(function (a, b) { return a + b; }, 0); }

  // 一張考卷：10 題，題型平均分配（8～6 級心算：前 5 題 1 位數、後 5 題混 2 位數），同一張不重複
  function paper(track, level, rng) {
    rng = rng || Math.random;
    var shapes = spec(track, level).shapes, out = [], seen = {};
    for (var i = 0; out.length < COUNT && i < COUNT * 50; i++) {
      var shape = shapes[Math.floor(out.length * shapes.length / COUNT)];
      var q = makeQuestion(track, level, shape, rng), key = q.join(',');
      if (seen[key]) continue;
      seen[key] = true; out.push(q);
    }
    return out;
  }

  // 改卷：answers[i] 是小朋友寫的（字串或數字，空白＝沒寫）；每題 10 分、70 分及格
  function grade(qs, answers) {
    var rows = qs.map(function (q, i) {
      var a = answers[i], has = a !== undefined && a !== null && a !== '';
      return { q: q, answer: sum(q), mine: has ? +a : null, ok: has && +a === sum(q) };
    });
    var right = rows.filter(function (r) { return r.ok; }).length, score = right * 100 / COUNT;
    return { rows: rows, right: right, score: score, passed: score >= PASS };
  }

  // ---- 成績、開放條件 ----
  function recs(st, track) { st.mock = st.mock || {}; st.mock[track] = st.mock[track] || {}; return st.mock[track]; }
  function rec(st, track, level) { return (st.mock && st.mock[track] && st.mock[track][level]) || null; }
  function passed(st, track, level) { var r = rec(st, track, level); return !!(r && r.passed); }
  function isOpen(st, track, level) {
    var i = LEVELS.indexOf(level);
    if (i < 0) return false;
    // 2026-12-05 使用者：已經會的可以直接考模擬考跳級 → 準 12 級一開始就開；之後考過前一級，或關卡裡同一級的檢定過了，就開
    if (st.unlockAll || i === 0) return true;
    var app = appExam(track, level);
    return passed(st, track, LEVELS[i - 1]) || !!(app && st.lessons[app] && st.lessons[app].passed);
  }
  // 交卷後記錄：第一次及格送 10 顆星星（1 顆鑽石），之後只記最高分（不能刷星星）
  function record(st, track, level, result, secs) {
    var all = recs(st, track), r = all[level] || { tries: 0, best: 0, passed: false };
    var first = result.passed && !r.passed;
    r.tries = (r.tries || 0) + 1;
    r.best = Math.max(r.best || 0, result.score);
    r.last = result.score;
    if (result.passed) {
      r.passed = true;
      if (!r.bestSecs || secs < r.bestSecs) r.bestSecs = secs;
    }
    all[level] = r;
    var earned = first ? REWARD : 0;
    st.stars += earned;
    return { first: first, earned: earned };
  }
  // 科目（2026-12-05 使用者：標題加「加減」，之後會有乘法、除法的模擬考）
  var SUBJECT = '加減';
  function title(track, level) { return (track === 'mental' ? '心算' : '珠算') + ' ' + level + ' 級' + SUBJECT; }
  function medals(st) {
    var out = [];
    ['abacus', 'mental'].forEach(function (tr) {
      LEVELS.forEach(function (lv) {
        out.push({ id: 'mock-' + tr + '-' + lv, group: 'mock', level: lv, short: (tr === 'mental' ? '心算 ' : '珠算 ') + lv + ' 級' + SUBJECT, name: '模擬考 ' + title(tr, lv) + '合格',
                   got: passed(st, tr, lv), hint: title(tr, lv) + '模擬考考到 70 分就能拿到' });
      });
    });
    return out;
  }

  return { COUNT: COUNT, PASS: PASS, REWARD: REWARD, TIME: TIME, LEVELS: LEVELS, SPEC: SPEC, spec: spec, terms: terms, rods: rods,
           kindsOf: kindsOf, makeQuestion: makeQuestion, paper: paper, sum: sum, grade: grade, rec: rec, passed: passed,
           isOpen: isOpen, record: record, title: title, SUBJECT: SUBJECT, appExam: appExam, APP_EXAM: APP_EXAM, coverOf: coverOf, medals: medals };
})();
if (typeof module !== 'undefined') module.exports = Mock;

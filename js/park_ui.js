/* 精靈遊樂園畫面（2026-12-04）：攤位清單、🫧 泡泡湊十、🏪 精靈雜貨店、🍎 接接樂、✨ 閃光抓精靈、⚖️ 精靈蹺蹺板、🍬 擺盤子。
 * 規則在 park.js；說話、存檔、換畫面這些共用功能由 app.js 傳進來（ParkUI.init）。
 * 畫面上的中文都要有注音（tests 會掃這個檔案的字串）。
 */
var ParkUI = (function () {
  var $ = function (id) { return document.getElementById(id); };
  var api = null, Z = null;
  var token = 0;   // 離開遊戲畫面後，還在等的動畫和語音就不要再動畫面
  var COLORS = ['#ffb3d1', '#b9d8ff', '#c9b8ff', '#ffe08a', '#b8f0d0', '#ffc8a8'];

  function st() { return api.st(); }
  function lessons() { return api.lessons; }
  function alive(my) { return my === token && !$('scr-game').hidden; }
  function later(my, ms, fn) { setTimeout(function () { if (alive(my)) fn(); }, ms); }
  function shuffle(a, rng) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  // ---- 攤位清單 ----
  function open() {
    token++;
    api.stop();
    Park.markSeen(st(), lessons());
    api.persist();
    renderStalls();
    api.show('scr-park');
  }
  function stallNote(g) {
    var r = Park.rec(st(), g.id), best = r && r.best ? '<small>' + Z('最高紀錄 ' + r.best) + '</small>' : '';
    var reward = Park.rewardAvailable(st(), g.id)
      ? '<small class="gift">' + Z('今天玩完送') + ' ⭐' + Park.REWARD + '</small>'
      : '<small class="got">✅ ' + Z('今天的星星拿過了') + '</small>';
    return reward + best;
  }
  function renderStalls() {
    $('stalls').innerHTML = Park.GAMES.map(function (g) {
      if (g.soon) {
        return '<div class="stall soon"><span class="sic">' + g.icon + '</span><span class="sname">' + Z(g.name) + '</span>' +
          '<small>' + Z('即將推出') + '</small></div>';
      }
      if (!Park.isOpen(st(), lessons(), g)) {
        return '<div class="stall closed"><span class="sic">🔒</span><span class="sname">' + Z(g.name) + '</span>' +
          '<small>' + Z(g.needText) + '</small></div>';
      }
      return '<button class="stall" data-game="' + g.id + '"><span class="sic">' + g.icon + '</span><span class="sname">' +
        Z(g.name) + '</span>' + stallNote(g) + '</button>';
    }).join('');
  }

  function startGame(id) {
    var g = Park.game(id);
    if (!Park.isOpen(st(), lessons(), g)) return;
    token++;
    api.stop();
    $('g-title').innerHTML = g.icon + ' ' + Z(g.name);
    api.show('scr-game');
    if (id === 'bubble') bubbleStart();
    if (id === 'shop') shopStart();
    if (id === 'catch') catchStart();
    if (id === 'flash') flashStart();
    if (id === 'seesaw') seesawStart();
    if (id === 'plate') plateStart();
  }

  // 玩完：記錄、送星星、結果畫面
  function finish(id, score, scoreText, again) {
    var res = Park.recordPlay(st(), id, score);
    api.persist();
    var html = '<div class="gdone"><div class="big">🎉</div><h3>' + Z(scoreText) + (res.newBest ? ' 🏆' : '') + '</h3>';
    html += res.earned
      ? '<p class="earned">' + Z('新拿到') + ' ⭐ × ' + res.earned + '</p>'
      : '<p>' + Z('今天的星星拿過了，明天再來喔') + '</p>';
    if (res.newBest) html += '<p>' + Z('新紀錄！') + '</p>';
    html += '<div class="controls"><button class="btn main" id="g-again"><span class="ic">🔁</span>' + Z('再玩一次') + '</button>' +
      '<button class="btn" id="g-park"><span class="ic">🎡</span>' + Z('回遊樂園') + '</button></div></div>';
    $('game').innerHTML = html;
    $('g-again').onclick = again;
    $('g-park').onclick = open;
    api.chime();
    var words = scoreText + (res.newBest ? '，新紀錄！' : '。');
    api.say(words + (res.earned ? '拿到 ' + res.earned + ' 顆星星！' : '今天的星星拿過了，明天再來喔！'));
  }

  // ---- 🫧 泡泡湊十 ----
  var B = null;
  function bubbleStart() {
    var my = token;
    B = { list: Park.newBubbles(Park.BUBBLE_COUNT), colors: [], sel: null, popped: 0, combo: 0, bestCombo: 0, busy: false };
    for (var i = 0; i < Park.BUBBLE_COUNT; i++) B.colors.push(COLORS[i % COLORS.length]);
    shuffle(B.colors, Math.random);
    $('game').innerHTML = '<div class="bub-top"><p class="gsay" id="bub-say"></p>' +
      '<div class="bub-prog"><span id="bub-n"></span><span class="combo" id="bub-combo"></span></div></div>' +
      '<div class="bubbles" id="bubbles"></div>' +
      '<div class="controls"><button class="btn" id="bub-hint"><span class="ic">💡</span>' + Z('提示') + '</button></div>';
    bubbleRender();
    bubbleProg();
    $('bubbles').onclick = function (e) {
      var b = e.target.closest('.bubble');
      if (b) bubbleTap(+b.dataset.i, my);
    };
    $('bub-hint').onclick = function () { bubbleHint(my); };
    bubbleSay('亂亂怪吹了好多泡泡！找兩顆加起來是 10 的泡泡，一起戳破！');
  }
  function bubbleSay(text) { $('bub-say').innerHTML = Z(text); api.say(text, { caption: false }); }
  function bubbleHtml(i, extra) {
    return '<button class="bubble' + (extra || '') + '" data-i="' + i + '" style="--c:' + B.colors[i] + ';--d:' + (i % 5) * 0.37 + 's">' +
      '<span class="bb"><span>' + B.list[i] + '</span></span></button>';
  }
  function bubbleRender() {
    var h = '';
    for (var i = 0; i < B.list.length; i++) h += bubbleHtml(i);
    $('bubbles').innerHTML = h;
  }
  function bubbleEl(i) { return $('bubbles').children[i]; }
  function bubbleProg() {
    $('bub-n').innerHTML = '💥 ' + B.popped + ' / ' + Park.BUBBLE_GOAL;
    $('bub-combo').innerHTML = B.combo >= 2 ? Z('連續 ' + B.combo + ' 次') + '！' : '';
  }
  function bubbleTap(i, my) {
    if (B.busy || B.list[i] === null) return;
    if (B.sel === null) { B.sel = i; bubbleEl(i).classList.add('on'); api.tick(); return; }
    if (B.sel === i) { B.sel = null; bubbleEl(i).classList.remove('on'); return; }
    var j = B.sel, a = B.list[j], b = B.list[i];
    B.sel = null;
    bubbleEl(j).classList.remove('on');
    if (a + b === 10) {
      // 破掉的位置先空著（不能再點），其他泡泡馬上可以繼續點，不鎖畫面（2026-12-04 使用者：有卡頓感）
      B.popped++; B.combo++; B.bestCombo = Math.max(B.bestCombo, B.combo);
      B.list[i] = null; B.list[j] = null;
      bubblePop(j, 0, my); bubblePop(i, 70, my);   // 一顆接一顆「啵、啵」
      bubbleProg();
      bubbleSay(a + ' 和 ' + b + '，好朋友！');
      var done = B.popped >= Park.BUBBLE_GOAL;
      if (done) B.busy = true;
      later(my, 520, function () {
        if (done) return finish('bubble', B.bestCombo, '全部戳破了！最多連續 ' + B.bestCombo + ' 次', bubbleStart);
        Park.refill(B.list, [i, j]);
        [i, j].forEach(function (k) { bubbleEl(k).outerHTML = bubbleHtml(k, ' new'); });
      });
      return;
    }
    // 不是好朋友：不扣分，告訴她加起來是多少、還差多少
    B.combo = 0;
    bubbleProg();
    [i, j].forEach(function (k) { var el = bubbleEl(k); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); });
    var s = a + b;
    bubbleSay(a + ' 加 ' + b + ' 是 ' + s + (s < 10 ? '，還差 ' + (10 - s) + ' 喔' : '，多了 ' + (s - 10) + ' 喔'));
  }
  // 泡泡破掉：本體很快放大消失，原地噴出一圈光和 8 顆水滴，加「啵」的聲音
  function bubblePop(k, delay, my) {
    later(my, delay, function () {
      var el = bubbleEl(k);
      el.classList.remove('on', 'hint', 'shake');
      el.classList.add('pop');
      var r = el.offsetWidth, drops = '';
      for (var n = 0; n < 8; n++) drops += '<b style="--a:' + (n * 45 + 20) + 'deg"></b>';
      var burst = document.createElement('span');
      burst.className = 'burst';
      burst.style.cssText = 'left:' + (el.offsetLeft + r / 2) + 'px;top:' + (el.offsetTop + r / 2) + 'px;--c:' + B.colors[k] + ';--r:' + r + 'px';
      burst.innerHTML = '<i class="ring"></i>' + drops;
      $('bubbles').appendChild(burst);
      setTimeout(function () { if (burst.parentNode) burst.parentNode.removeChild(burst); }, 700);
      api.pop();
    });
  }
  function bubbleHint(my) {
    if (B.busy) return;
    var p = Park.pairIn(B.list);
    if (!p) return;
    B.combo = 0;   // 用了提示，連續次數重新算
    bubbleProg();
    p.forEach(function (k) { bubbleEl(k).classList.add('hint'); });
    bubbleSay('看看這兩顆，' + B.list[p[0]] + ' 的好朋友是幾？');
    later(my, 2500, function () { p.forEach(function (k) { var el = bubbleEl(k); if (el) el.classList.remove('hint'); }); });
  }

  // ---- 🛍️ 精靈商店街（2026-12-05，原本的精靈雜貨店）----
  // 先選店（跟著過關進度一家一家開），再當小老闆找錢；錢箱的錢都寫著是算盤的哪一顆珠，盤子下面的小算盤跟著錢變
  var S = null;
  // 上一回出過的題目（2026-12-19 題目不重複：下一回盡量避開）；只記在這次打開網頁的期間
  var lastKeys = {};
  function remember(game, keys) { lastKeys[game] = keys.slice(); return keys; }
  function coinHtml(c, attr) {
    return '<button class="coin c' + c + (Park.isBill(c) ? ' bill' : '') + '"' + (attr || '') + '><b>' + c + '</b><small>' + Z('元') + '</small></button>';
  }
  function shopStart() {
    var my = token;
    $('game').innerHTML = '<p class="gsay" id="st-say"></p><div class="stalls street" id="st-shops">' + Park.SHOPS.map(function (sh) {
      if (!Park.shopOpen(st(), lessons(), sh)) {
        return '<div class="stall closed"><span class="sic">🔒</span><span class="sname">' + Z(sh.name) + '</span><small>' + Z(sh.needText) + '</small></div>';
      }
      var coins = sh.money.slice(-3).map(function (c) { return '<span class="mini c' + c + (Park.isBill(c) ? ' bill' : '') + '">' + c + '</span>'; }).join('');
      return '<button class="stall" data-shop="' + sh.id + '"><span class="sic">' + sh.icon + '</span><span class="sname">' + Z(sh.name) + '</span>' +
        '<small class="minis">' + coins + '</small></button>';
    }).join('') + '</div>';
    $('st-shops').onclick = function (e) { var b = e.target.closest('[data-shop]'); if (b) shopOpenOne(b.dataset.shop, my); };
    var line = '歡迎來到精靈商店街！要去哪一家店當小老闆呢？';
    $('st-say').innerHTML = Z(line);
    api.say(line, { caption: false });
  }
  function shopOpenOne(id, my) {
    var sh = Park.shopById(id);
    S = { shop: sh, orders: Park.makeOrders(sh, Math.random, Park.candyTables(st()), lastKeys['shop:' + id]), k: 0, good: 0 };
    remember('shop:' + id, S.orders.map(Park.orderKey));
    $('game').innerHTML = '<div class="shop' + (sh.mul ? ' mul' : '') + '">' +
      '<div class="counter"><div class="sh-name">' + sh.icon + ' ' + Z(sh.name) + '</div><div class="who-c" id="sh-who"></div><p class="gsay" id="sh-say"></p>' +
      '<div class="buy-row" id="sh-buy"></div><div class="paid" id="sh-paidrow"></div>' +
      '<div class="sh-ab"><p class="tl">' + Z('可以撥算盤，也可以點錢') + '</p><div class="abacus" id="sh-abacus" style="--rods:' + sh.rods + '"></div></div></div>' +
      '<div class="till"><div class="sh-prog" id="sh-prog"></div>' +
      '<p class="tl">' + Z(sh.mul ? '收錢' : '找錢') + '</p><div class="tray" id="sh-tray"></div><div class="countup" id="sh-count"></div>' +
      '<div class="drawer' + (sh.money.length > 4 ? ' many' : '') + '" id="sh-drawer">' + sh.money.map(function (c) {
        return '<span class="money' + (sh.isNew.indexOf(c) >= 0 && sh.id !== 'grocery' ? ' new' : '') + '">' + coinHtml(c, ' data-c="' + c + '"') +
          '<small class="bead-of">' + Z(Park.beadOf(c).text) + '</small></span>';
      }).join('') + '</div>' +
      '<div class="controls"><button class="btn" id="sh-street"><span class="ic">🛍️</span>' + Z('換一家店') + '</button>' +
      '<button class="btn" id="sh-hint"><span class="ic">💡</span>' + Z('提示') + '</button>' +
      '<button class="btn main" id="sh-ok"><span class="ic">👛</span>' + Z(sh.mul ? '收好了' : '找好了') + '</button></div></div></div>';
    S.view = api.abacus($('sh-abacus'), sh.rods);
    // 2026-12-05 使用者：手機上錢箱在下面，小朋友會想撥算盤 → 算盤也可以撥：撥一顆珠＝放一枚錢（錢就是算盤珠）
    S.view.onTap(function (rods) {
      if (S.busy) { shopTray(); return; }
      var before = S.tray.length;
      S.tray = Park.fewestCoins(Abacus.valueOf(rods), S.shop.money);
      shopTray(null, true);
      var t = Park.traySay(S.shop, S.tray);   // 找錢的店撥算盤不念總數（不幫忙加）
      if (t) api.say(t, { caption: false, rate: 1.1 });
      if (S.tray.length !== before) $('sh-tray').classList.add('bump');
    });
    $('sh-drawer').onclick = function (e) { var b = e.target.closest('[data-c]'); if (b) shopAdd(+b.dataset.c); };
    $('sh-tray').onclick = function (e) { var b = e.target.closest('.stack[data-c]'); if (b) shopRemove(S.tray.lastIndexOf(+b.dataset.c)); };   // 點一疊拿走一枚
    $('sh-ok').onclick = function () { shopCheck(my); };
    $('sh-hint').onclick = shopHint;
    $('sh-street').onclick = shopStart;
    st().seen = st().seen || {};
    var first = !st().seen['street:' + id];
    if (first) { st().seen['street:' + id] = true; api.persist(); }
    shopNext(first ? sh.story : '');
  }
  function order() { return S.orders[S.k]; }
  function shopNext(intro) {
    var o = order(), sh = S.shop;
    S.tray = []; S.tries = 0; S.busy = false; S.tipped = false;
    $('sh-who').className = 'who-c in';
    $('sh-who').textContent = o.who;
    var line;
    if (sh.mul) {
      $('sh-buy').innerHTML = '<span class="goods">' + Array(o.count + 1).join(o.goods.icon) + '</span>' +
        '<span class="ptag">' + Z('一顆 ' + o.each + ' 元') + '</span>';
      $('sh-paidrow').innerHTML = Z('買 ' + o.count + ' 顆，總共多少錢？');
      line = '我要買 ' + o.count + ' 顆糖果，一顆 ' + o.each + ' 元，總共要付多少錢？';
    } else {
      $('sh-buy').innerHTML = '<span class="goods">' + o.goods.icon + ' ' + Z(o.goods.name) + '</span><span class="ptag">' + o.price + ' ' + Z('元') + '</span>';
      $('sh-paidrow').innerHTML = '<span>' + Z('客人給你') + '</span>' + coinHtml(o.paid, ' disabled');
      line = '我要買' + o.goods.name + '，' + o.price + ' 元。給你 ' + o.paid + ' 元！';
    }
    $('sh-prog').innerHTML = Z('第 ' + (S.k + 1) + ' 位客人') + ' / ' + S.orders.length;
    shopTray();
    $('sh-say').innerHTML = Z(line);
    api.say((intro ? intro + '　' : '') + line, { caption: false });
  }
  // 盤子裡的錢＋小算盤（盤子裡的錢就是算盤上的數字）；找錢的店不顯示往上數的算式（2026-12-18 拿掉，要小朋友自己算）
  // fromAbacus：是小朋友撥算盤改的，算盤不用再設一次
  function shopTray(last, fromAbacus) {
    var sh = S.shop, total = Park.sum(S.tray);
    // 2026-12-05 使用者：手機上錢多時狂按會跳動 → 盤子固定一排：同一種錢疊成一疊「×幾個」，每一種錢固定一格（換錢時只是數字變）
    $('sh-tray').innerHTML = sh.money.slice().reverse().map(function (c) {
      var n = S.tray.filter(function (x) { return x === c; }).length;
      return '<span class="stack' + (n ? '' : ' none') + '"' + (n ? ' data-c="' + c + '"' : '') + '>' + coinHtml(c, ' tabindex="-1"') +
        '<b class="times">' + (n ? '×' + n : '') + '</b></span>';
    }).join('');
    var cnt = Park.trayCount(sh, S.tray);
    $('sh-count').innerHTML = cnt === null ? '' : Z('盤子裡') + ' <b>' + cnt + '</b> ' + Z('元');
    if (!fromAbacus) S.view.set(Abacus.fromValue(Math.min(total, Math.pow(10, sh.rods) - 1), sh.rods));
    if (last) {   // 剛放進去的那種錢，在算盤上是哪一顆珠：亮一下
      var bd = Park.beadOf(last), r = S.view.get()[bd.rod];
      if (r) S.view.glow(bd.part === 'u' || !r.l ? (r.u ? [{ rod: bd.rod, part: 'u' }] : []) : [{ rod: bd.rod, part: 'l', k: r.l - 1 }]);
    } else S.view.glow([]);
  }
  // 放一枚錢；盤子永遠和算盤一樣：5 個 1 元自動換成 1 個 5 元、2 個 5 元換成 1 個 10 元…（不會擠到換行，也在練五和十的好朋友）
  function shopAdd(c) {
    if (S.busy) return;
    var next = S.tray.concat([c]), tip = Park.exchangeTip(next), merged = Park.fewestCoins(Park.sum(next), S.shop.money);
    S.tray = tip && merged.length < next.length ? merged : next;
    api.tick();
    shopTray(c);
    if (tip && merged.length < next.length) {
      $('sh-tray').classList.remove('bump'); void $('sh-tray').offsetWidth; $('sh-tray').classList.add('bump');
      var line = tip.n + ' 個 ' + tip.from + ' 元換成 1 個 ' + tip.to + ' 元！' + (S.tipped ? '' : '就像算盤上 ' + (tip.n === 5 ? '5 顆下珠換成 1 顆上珠。' : '2 顆上珠換成上一位的 1 顆下珠。'));
      S.tipped = true;
      $('sh-say').innerHTML = Z(line);
      api.say(line, { caption: false });
      return;
    }
    api.say(Park.traySay(S.shop, S.tray, c), { caption: false, rate: 1.1 });
  }
  function shopRemove(k) {
    if (S.busy || k < 0) return;
    S.tray.splice(k, 1);
    shopTray();
  }
  function shopHint() {
    if (S.busy) return;
    var o = order(), sh = S.shop;
    var best = Park.fewestCoins(o.change, sh.money);
    var line = sh.mul ? o.count + ' 個 ' + o.each + ' 元，用九九算算看：' + o.each + ' × ' + o.count + '。'
      : '從 ' + o.price + ' 元開始，一邊放錢一邊數，數到 ' + o.paid + ' 元就對了。';
    if (S.tries >= 1) line += '答案是 ' + o.change + ' 元，可以放 ' + best.join('、') + ' 元。';
    api.say(line, { caption: false });
    $('sh-say').innerHTML = Z(line);
  }
  function shopCheck(my) {
    if (S.busy) return;
    var o = order(), sh = S.shop, got = Park.sum(S.tray);
    if (got === o.change) {
      S.busy = true;
      if (S.tries === 0) S.good++;
      api.chime();
      $('sh-who').className = 'who-c out';
      var thanks = '謝謝小老闆！';
      $('sh-say').innerHTML = Z(thanks) + ' 💖';
      api.say(thanks, { caption: false }).then(function () {
        if (!alive(my)) return;
        S.k++;
        if (S.k >= S.orders.length) return finish('shop', S.good, sh.name + '打烊了！第一次就答對 ' + S.good + ' 位客人', function () { shopOpenOne(sh.id, token); });
        shopNext();
      });
      return;
    }
    // 不對：客人提醒，盤子裡的錢留著讓她調整
    S.tries++;
    var line = sh.mul ? (got < o.change ? '咦，好像不夠耶～' : '咦，好像收太多了～') + '一顆 ' + o.each + ' 元，我買 ' + o.count + ' 顆喔。'
      : (got < o.change ? '咦，好像不夠耶～' : '咦，好像找太多了～') + '我買 ' + o.price + ' 元的東西，給你 ' + o.paid + ' 元喔。';
    if (S.tries >= 2) line += sh.mul ? o.each + ' × ' + o.count + ' 是多少呢？' : '從 ' + o.price + ' 數到 ' + o.paid + ' 看看！';
    $('sh-say').innerHTML = Z(line);
    $('sh-who').className = 'who-c huh';
    api.say(line, { caption: false });
  }

  // ---- 🍎 接接樂（2026-12-04 改版：接正確答案）----
  // 上面一題，3 條路各掉一顆果實（一顆是答案），點／拖畫面把籃子移到那條路；果實掉到籃子的高度時，接到哪顆就是選哪個答案
  var C = null, LANES = 3, FRUITS = ['🍎', '🍊', '🍇', '🍓', '🍑', '🍐'];
  // 水果籃自己畫（🧺 emoji 在 iPad 是裝藍色毛巾的洗衣籃，2026-12-04 使用者覺得怪）
  var BASKET = '<svg class="bk" viewBox="0 0 120 96" aria-hidden="true">' +
    '<path d="M24 44 C24 2 96 2 96 44" fill="none" stroke="#8a5a3b" stroke-width="7" stroke-linecap="round"/>' +
    '<path d="M10 44 H110 L98 90 Q97 93 94 93 H26 Q23 93 22 90 Z" fill="#d9a066" stroke="#8a5a3b" stroke-width="4" stroke-linejoin="round"/>' +
    '<g stroke="#b07a45" stroke-width="3" stroke-linecap="round"><path d="M16 60 H104 M19 76 H101"/>' +
    '<path d="M34 48 L37 90 M52 48 L53 90 M68 48 L67 90 M86 48 L83 90"/></g>' +
    '<rect x="6" y="36" width="108" height="13" rx="6.5" fill="#e8b57c" stroke="#8a5a3b" stroke-width="4"/></svg>';
  function catchStart() {
    var my = token;
    C = { skills: Park.catchSkills(st(), lessons()), k: 0, good: 0, streak: 0, best: 0, lane: 1, ms: Park.CATCH_MS[0], wave: null, last: 0,
      pick: Park.freshPicker(Park.catchKey, lastKeys.catch) };
    lastKeys.catch = C.pick.keys;   // 同一個陣列：一邊出題一邊記
    $('game').innerHTML = '<div class="bub-top"><p class="gsay" id="ct-say"></p>' +
      '<div class="bub-prog"><span id="ct-n"></span><span class="combo" id="ct-combo"></span></div></div>' +
      '<div class="ct-q" id="ct-q"></div>' +
      '<div class="field" id="ct-field"><div class="basket" id="ct-basket">' + BASKET + '</div></div>' +
      '<div class="controls ct-ctrl"><button class="btn" id="ct-left"><span class="ic">◀</span></button>' +
      '<button class="btn" id="ct-right"><span class="ic">▶</span></button></div>';
    var field = $('ct-field'), down = false;
    var toLane = function (e) {
      var r = field.getBoundingClientRect();
      catchMove(Math.floor((e.clientX - r.left) / (r.width / LANES)));
    };
    field.onpointerdown = function (e) { down = true; e.preventDefault(); toLane(e); };
    field.onpointermove = function (e) { if (down) toLane(e); };
    window.addEventListener('pointerup', function () { down = false; });
    $('ct-left').onclick = function () { catchMove(C.lane - 1); };
    $('ct-right').onclick = function () { catchMove(C.lane + 1); };
    catchMove(1);
    catchSay('果實上有答案！移動籃子，接住正確答案的那一顆。');
    later(my, 2600, function () { catchNext(my); });
    requestAnimationFrame(function (t) { C.last = t; catchLoop(t, my); });
  }
  function catchMove(lane) {
    C.lane = Math.max(0, Math.min(LANES - 1, lane));
    $('ct-basket').style.left = (C.lane + 0.5) * (100 / LANES) + '%';
  }
  function catchSay(text) { $('ct-say').innerHTML = Z(text.replace(/ - /g, ' − ')); api.say(text, { caption: false }); }   // 畫面用 −，語音照原本的 - 念「減」
  function catchProg() {
    $('ct-n').innerHTML = Z('第 ' + (C.k + 1) + ' 題') + ' / ' + Park.CATCH_COUNT;
    $('ct-combo').innerHTML = C.streak >= 2 ? Z('連續 ' + C.streak + ' 題') + '！' : '';
  }
  // 新的一題：3 顆果實一起從上面掉下來
  function catchNext(my) {
    var qq = C.pick(function () { return Park.catchQuestion(C.skills); }), ch = Park.catchChoices(qq);
    catchProg();
    $('ct-q').textContent = qq.text.replace(/ - /g, ' − ');
    $('ct-say').innerHTML = '';
    api.say(qq.say, { caption: false });
    var els = ch.map(function (v, lane) {
      var el = document.createElement('span');
      el.className = 'fruit';
      el.style.left = (lane + 0.5) * (100 / LANES) + '%';
      el.innerHTML = '<em>' + FRUITS[(C.k + lane) % FRUITS.length] + '</em><b>' + v + '</b>';
      $('ct-field').appendChild(el);
      return el;
    });
    // 接到的高度：果實下緣碰到籃子口（依實際畫面算，螢幕高矮都對）
    var f = $('ct-field'), bk = $('ct-basket'), fh = els[0].offsetHeight;
    var catchY = (bk.offsetTop + bk.offsetHeight * 0.35 - fh * 0.8) / f.clientHeight;
    C.wave = { q: qq, ch: ch, els: els, y: -0.12, at: catchY };
  }
  // 每一格畫面：果實往下掉；掉到籃子的高度就看籃子在哪條路
  function catchLoop(t, my) {
    if (!alive(my) || !C) return;
    var dt = Math.min(0.05, (t - C.last) / 1000);
    C.last = t;
    var w = C.wave;
    if (w) {
      w.y += dt * (w.at + 0.12) / (C.ms / 1000);   // 從 -0.12 掉到籃子口剛好 C.ms 毫秒
      w.els.forEach(function (el) { el.style.top = (w.y * 100) + '%'; });
      if (w.y >= w.at) { C.wave = null; catchGot(w, my); }
    }
    requestAnimationFrame(function (t2) { catchLoop(t2, my); });
  }
  function catchGot(w, my) {
    var v = w.ch[C.lane], ok = v === w.q.ans, bk = $('ct-basket'), ansLane = w.ch.indexOf(w.q.ans);
    w.els.forEach(function (el, lane) {
      el.classList.add(lane === C.lane ? (ok ? 'caught' : 'miss') : lane === ansLane ? 'right' : 'gone');
    });
    var said = w.q.text.replace(' = ?', '').replace(' ? ', ' ' + w.q.ans + ' ');
    if (ok) {
      C.good++; C.streak++; C.best = Math.max(C.best, C.streak);
      api.chime();
      bk.classList.remove('bounce'); void bk.offsetWidth; bk.classList.add('bounce');
      catchSay('答對了！' + (w.q.skill === 'ten' ? w.q.text.replace('?', w.q.ans) : said + ' = ' + w.q.ans));
    } else {
      C.streak = 0;
      bk.classList.remove('nope'); void bk.offsetWidth; bk.classList.add('nope');
      catchSay((w.q.skill === 'ten' ? w.q.text.replace('?', w.q.ans) : said + ' = ' + w.q.ans) + ' 喔，答案是閃亮的那一顆。');
    }
    C.ms = Park.nextCatchMs(C.ms, ok);
    catchProg();
    later(my, ok ? 1500 : 2800, function () {
      w.els.forEach(function (el) { el.remove(); });
      C.k++;
      if (C.k >= Park.CATCH_COUNT) return finish('catch', C.good, '接對 ' + C.good + ' 題！最多連續 ' + C.best + ' 題', catchStart);
      catchNext(my);
    });
  }

  // ---- ✨ 閃光抓精靈（2026-12-04 第二批）----
  // 算盤閃一下就被布幕蓋住，用數字鍵說出剛剛是多少；答對閃光變快，答錯變慢
  var F = null;
  function flashStart() {
    var my = token;
    var level = Park.flashLevel(st(), lessons()), rods = Park.flashRods(level);
    F = { level: level, list: remember('flash', Park.flashNumbers(level, Park.FLASH_COUNT, null, lastKeys.flash)), k: 0, good: 0, ms: Park.flashStart(level), fastest: 0, input: '', open: false };
    $('game').innerHTML = '<div class="bub-top"><p class="gsay" id="fl-say"></p>' +
      '<div class="bub-prog"><span id="fl-n"></span><span class="fl-ms" id="fl-ms"></span></div></div>' +
      '<div class="fl-main"><div class="fl-board"><div class="abacus" id="fl-abacus" style="--rods:' + rods + '"></div>' +
      '<div class="fl-cur" id="fl-cur"><span>🌙</span></div></div>' +
      '<div class="fl-pad"><div class="fl-ans" id="fl-ans"></div><div class="keypad" id="fl-keys"></div></div></div>';
    F.view = api.abacus($('fl-abacus'), rods);
    F.view.enable(false);
    F.view.digits(false);
    var keys = level === 1 ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 'del', 0, 'ok'];
    $('fl-keys').innerHTML = keys.map(function (k) {
      return '<button class="key' + (k === 'del' ? ' del' : k === 'ok' ? ' okk' : '') + '" data-k="' + k + '">' +
        (k === 'del' ? '⌫' : k === 'ok' ? '✔' : k) + '</button>';
    }).join('');
    $('fl-keys').onclick = function (e) { var b = e.target.closest('[data-k]'); if (b) flashKey(b.dataset.k, my); };
    flashSay('精靈們很害羞，只出來一下下就躲起來！看清楚有多少，再按數字。');
    later(my, 2600, function () { flashNext(my); });
  }
  function flashSay(text) { $('fl-say').innerHTML = Z(text); api.say(text, { caption: false }); }
  function flashProg() {
    $('fl-n').innerHTML = Z('第 ' + (F.k + 1) + ' 題') + ' / ' + Park.FLASH_COUNT;
    $('fl-ms').innerHTML = '⚡ ' + (F.ms / 1000).toFixed(1) + ' ' + Z('秒');
  }
  function flashNext(my) {
    var v = F.list[F.k];
    F.input = ''; F.open = false;
    flashAns();
    flashProg();
    F.view.digits(false);
    $('fl-cur').className = 'fl-cur';
    $('fl-say').innerHTML = Z('準備，看清楚！');
    later(my, 700, function () {
      F.view.set(Abacus.fromValue(v, Park.flashRods(F.level)));
      $('fl-cur').className = 'fl-cur up';   // 布幕拉開
      later(my, F.ms, function () {
        $('fl-cur').className = 'fl-cur';
        F.open = true;
        flashSay('躲起來了！剛剛是多少？');
      });
    });
  }
  function flashAns() { $('fl-ans').textContent = F.input || '?'; }
  function flashKey(k, my) {
    if (!F.open) return;
    if (k === 'del') { F.input = F.input.slice(0, -1); flashAns(); return; }
    if (k === 'ok') { if (F.input) flashCheck(my); return; }
    if (F.input.length >= 3) return;
    F.input += k;
    api.tick();
    flashAns();
    if (F.level === 1) flashCheck(my);   // 一位數按了就算
  }
  function flashCheck(my) {
    var v = F.list[F.k], ok = +F.input === v;
    F.open = false;
    $('fl-cur').className = 'fl-cur up';   // 再打開給她看答案
    F.view.digits(true);
    if (ok) {
      F.good++;
      if (!F.fastest || F.ms < F.fastest) F.fastest = F.ms;
      api.chime();
      flashSay('答對了！是 ' + v + '！');
    } else {
      flashSay('是 ' + v + ' 喔，再看清楚一點。');
    }
    F.ms = Park.nextFlashMs(F.ms, ok, F.level);
    later(my, ok ? 1500 : 2600, function () {
      F.k++;
      if (F.k >= Park.FLASH_COUNT) {
        var fast = F.fastest ? '，最快 ' + (F.fastest / 1000).toFixed(1) + ' 秒' : '';
        return finish('flash', F.good, '抓到 ' + F.good + ' 次精靈' + fast, flashStart);
      }
      flashNext(my);
    });
  }

  // 0～9 數字鍵（⌫、✔），閃光抓精靈以外的遊戲共用
  function keypadHtml() {
    return [1, 2, 3, 4, 5, 6, 7, 8, 9, 'del', 0, 'ok'].map(function (k) {
      return '<button class="key' + (k === 'del' ? ' del' : k === 'ok' ? ' okk' : '') + '" data-k="' + k + '">' +
        (k === 'del' ? '⌫' : k === 'ok' ? '✔' : k) + '</button>';
    }).join('');
  }

  // ---- ⚖️ 精靈蹺蹺板（2026-12-04 第三批）----
  // 左邊的砝碼放好了，小朋友在右邊放砝碼，按「放開」看蹺蹺板會不會平平的；一次就平衡算一分
  var W = null;
  function wtHtml(v, attr, cls) { return '<span class="wt ' + (cls || '') + '"' + (attr || '') + '><b>' + v + '</b></span>'; }
  function seesawStart() {
    var my = token, level = Park.seesawLevel(st(), lessons());
    W = { level: level, k: 0, good: 0, pick: Park.freshPicker(Park.seesawKey, lastKeys.seesaw) };
    lastKeys.seesaw = W.pick.keys;
    $('game').innerHTML = '<div class="bub-top"><p class="gsay" id="ss-say"></p><div class="bub-prog"><span id="ss-n"></span></div></div>' +
      '<div class="ss-eq" id="ss-eq"></div>' +
      '<div class="ss-stage"><div class="ss-beam" id="ss-beam"><div class="ss-pan l" id="ss-l"></div><div class="ss-pan r" id="ss-r"></div></div>' +
      '<div class="ss-pivot"></div></div>' +
      '<div class="ss-shelf" id="ss-shelf">' + Park.seesawWeights(level).map(function (v) {
        return '<button class="wt add" data-v="' + v + '"><b>' + v + '</b></button>';
      }).join('') + '</div>' +
      '<div class="ct-ctrl"><button class="btn main" id="ss-go"><span class="ic">🙌</span>' + Z('放開') + '</button></div>';
    $('ss-shelf').onclick = function (e) { var b = e.target.closest('[data-v]'); if (b) seesawAdd(+b.dataset.v); };
    $('ss-r').onclick = function (e) { var b = e.target.closest('[data-i]'); if (b) seesawRemove(+b.dataset.i); };
    $('ss-go').onclick = function () { seesawGo(my); };
    seesawNext();
    seesawSay('精靈們在玩蹺蹺板！在右邊放砝碼，讓兩邊一樣重，再按放開。');
  }
  function seesawSay(text) { $('ss-say').innerHTML = Z(text); api.say(text, { caption: false }); }
  function seesawNext() {
    W.round = W.pick(function () { return Park.seesawRound(W.level); });
    W.mine = []; W.tries = 0; W.busy = false;
    $('ss-n').innerHTML = Z('第 ' + (W.k + 1) + ' 回') + ' / ' + Park.SEESAW_COUNT;
    seesawTilt(0, true);
    seesawDraw(false);
  }
  function seesawRight() { return W.round.right.concat(W.mine); }
  function seesawDraw(even) {
    var r = W.round;
    $('ss-l').innerHTML = r.left.map(function (v) { return wtHtml(v, '', 'fix'); }).join('');
    $('ss-r').innerHTML = r.right.map(function (v) { return wtHtml(v, '', 'fix'); }).join('') +
      W.mine.map(function (v, i) { return wtHtml(v, ' data-i="' + i + '"', 'mine'); }).join('');
    var rt = seesawRight();
    $('ss-eq').innerHTML = '<span>' + r.left.join(' + ') + '</span><i class="' + (even ? 'ok' : '') + '">' + (even ? '=' : '⚖️') + '</i><span>' +
      (rt.length ? rt.join(' + ') : '?') + '</span>';
  }
  // 蹺蹺板傾斜；held：精靈扶著，平平的
  function seesawTilt(deg, held) {
    $('ss-beam').style.transform = 'rotate(' + deg + 'deg)';
    $('ss-beam').classList.toggle('held', !!held);
    ['ss-l', 'ss-r'].forEach(function (id) { $(id).style.transform = 'rotate(' + (-deg) + 'deg)'; });   // 盤子保持正正的
  }
  function seesawAdd(v) {
    if (W.busy) return;
    if (W.mine.length >= Park.SEESAW_MAX) { seesawSay('右邊放不下了，點砝碼可以拿掉。'); return; }
    W.mine.push(v);
    api.tick();
    seesawTilt(0, true);
    seesawDraw(false);
  }
  function seesawRemove(i) {
    if (W.busy) return;
    W.mine.splice(i, 1);
    api.tick();
    seesawTilt(0, true);
    seesawDraw(false);
  }
  function seesawGo(my) {
    if (W.busy) return;
    if (!W.mine.length) { seesawSay('先在右邊放砝碼喔！'); return; }
    W.busy = true; W.tries++;
    var r = W.round, L = Park.sum(r.left), R = Park.sum(seesawRight()), deg = Park.seesawAngle(L, R);
    seesawTilt(deg, false);
    if (!deg) {
      if (W.tries === 1) W.good++;
      seesawDraw(true);
      api.chime();
      seesawSay('平衡了！兩邊一樣重：' + r.left.join(' + ') + ' = ' + seesawRight().join(' + '));
      return later(my, 3000, function () {
        W.k++;
        if (W.k >= Park.SEESAW_COUNT) return finish('seesaw', W.good, '一次就平衡 ' + W.good + ' 回', seesawStart);
        seesawNext();
        seesawSay('下一回！讓兩邊一樣重。');
      });
    }
    var heavy = R > L ? '右邊太重了，拿掉一些砝碼。' : '左邊比較重，右邊再放一點。';
    if (W.tries >= 3) heavy += R > L ? '右邊多了 ' + (R - L) + '。' : '右邊還差 ' + (L - R) + '。';
    seesawSay('咚！' + heavy);
    later(my, 1800, function () { W.busy = false; seesawTilt(0, true); });
  }

  // ---- 🍬 擺盤子（2026-12-04 第三批）----
  // 第一盤自己放，放好了精靈把其他盤子擺一樣多，再算總共有幾顆；一次就答對算一分
  var P = null;
  function plateStart() {
    var my = token;
    P = { orders: Park.plateOrders(Park.plateTables(st()), Park.PLATE_COUNT, null, lastKeys.plate), k: 0, good: 0, sign: Park.plateSign(st()) };
    remember('plate', P.orders.map(Park.plateKey));
    $('game').innerHTML = '<div class="bub-top"><p class="gsay" id="pl-say"></p><div class="bub-prog"><span id="pl-n"></span></div></div>' +
      '<div class="pl-card" id="pl-card"></div>' +
      '<div class="pl-main"><div class="pl-row" id="pl-row"></div>' +
      '<div class="fl-pad"><div class="fl-ans" id="pl-ans"></div><div class="keypad" id="pl-keys">' + keypadHtml() + '</div></div></div>';
    $('pl-row').onclick = function (e) { var b = e.target.closest('[data-p]'); if (b) plateTap(+b.dataset.p, my); };
    $('pl-keys').onclick = function (e) { var b = e.target.closest('[data-k]'); if (b) plateKey(b.dataset.k, my); };
    plateNext();
  }
  function plateSay(text) { $('pl-say').innerHTML = Z(text); api.say(text, { caption: false }); }
  function plateNext() {
    var o = P.orders[P.k];
    P.n = [];
    for (var i = 0; i < o.plates; i++) P.n.push(0);
    P.phase = 'fill'; P.input = ''; P.tries = 0;
    $('pl-n').innerHTML = Z('第 ' + (P.k + 1) + ' 桌') + ' / ' + Park.PLATE_COUNT;
    $('pl-card').innerHTML = Z('每盤放 ' + o.per + ' 個') + ' ' + o.food + '<span class="sep"></span>' + Z('擺 ' + o.plates + ' 盤');
    $('pl-row').innerHTML = P.n.map(function (x, i) {
      return '<button class="plate' + (i === 0 ? ' go' : '') + '" data-p="' + i + '"><span class="pc"></span><b class="psum"></b></button>';
    }).join('');
    plateAns();
    $('pl-keys').classList.add('off');
    plateSay('每盤放 ' + o.per + ' 個，要擺 ' + o.plates + ' 盤。先點第一個盤子放 ' + o.per + ' 個！');
  }
  function plateEl(i) { return $('pl-row').children[i]; }
  function plateDrop(i) {
    var o = P.orders[P.k], el = plateEl(i);
    P.n[i]++;
    var f = document.createElement('span');
    f.className = 'food';
    f.textContent = o.food;
    el.querySelector('.pc').appendChild(f);
    el.querySelector('.psum').textContent = P.n[i];
  }
  function plateTap(i, my) {
    var o = P.orders[P.k];
    if (P.phase !== 'fill' || i !== 0) return;
    plateDrop(0);
    api.tick();
    if (P.n[0] < o.per) return;
    P.phase = 'auto';
    plateEl(0).classList.remove('go');
    api.chime();
    plateSay('第一盤好了！其他盤子也放一樣多，' + o.per + ' 個。');
    for (var k = 1; k < o.plates; k++) {
      (function (k) {
        later(my, 900 + k * 450, function () {
          for (var j = 0; j < o.per; j++) plateDrop(k);
          api.pop();
          if (k === o.plates - 1) later(my, 600, function () {
            P.phase = 'ask';
            $('pl-keys').classList.remove('off');
            plateSay(o.plates + ' 盤，每盤 ' + o.per + ' 個，總共有幾個？');
          });
        });
      })(k);
    }
  }
  function plateAns() { $('pl-ans').textContent = P.input || '?'; }
  function plateKey(k, my) {
    if (P.phase !== 'ask') return;
    if (k === 'del') { P.input = P.input.slice(0, -1); plateAns(); return; }
    if (k === 'ok') { if (P.input) plateCheck(my); return; }
    if (P.input.length >= 2) return;
    P.input += k;
    api.tick();
    plateAns();
  }
  // 提示：盤子下面寫加到這一盤總共幾個；last：最後一盤也寫出來
  function plateHint(last) {
    var o = P.orders[P.k], sums = Park.skipCount(o.per, o.plates);
    sums.forEach(function (v, i) {
      var b = plateEl(i).querySelector('.psum');
      b.textContent = (i === o.plates - 1 && !last) ? '?' : v;
      b.className = 'psum run';
    });
  }
  function plateCheck(my) {
    var o = P.orders[P.k], ok = +P.input === o.total;
    P.tries++;
    if (ok) {
      P.phase = 'done';
      if (P.tries === 1) P.good++;
      api.chime();
      plateHint(true);
      plateSay('對了！' + o.plates + ' 個 ' + o.per + ' 是 ' + o.total + (P.sign ? '，' + o.per + ' × ' + o.plates + ' = ' + o.total : '') + '！');
      return later(my, 3200, function () {
        P.k++;
        if (P.k >= Park.PLATE_COUNT) return finish('plate', P.good, '一次就數對 ' + P.good + ' 桌', plateStart);
        plateNext();
      });
    }
    P.input = '';
    plateAns();
    var sums = Park.skipCount(o.per, o.plates);
    if (P.tries === 1) {
      plateHint(false);
      plateSay('一盤一盤加起來：' + sums.slice(0, -1).join('、') + '，最後一盤呢？');
    } else {
      plateHint(true);
      plateSay('總共是 ' + o.total + ' 個，按 ' + o.total + '。');
    }
  }

  function init(a) {
    api = a; Z = a.Z;
    $('stalls').onclick = function (e) { var b = e.target.closest('[data-game]'); if (b) startGame(b.dataset.game); };
    $('game-back').onclick = open;
  }
  function leave() { token++; }

  // 測試用（瀏覽器自動測試讀現在這位客人要找多少錢）
  function _order() { return S && S.orders ? S.orders[S.k] : null; }
  return { init: init, open: open, leave: leave, _order: _order };
})();

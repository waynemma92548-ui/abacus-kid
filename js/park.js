/* 精靈遊樂園（2026-12-04）：玩起來不像在寫題目的小遊戲，學到某個觀念才開對應的攤位。
 * 這裡只放規則（攤位、解鎖、每天送星星、出題），不碰畫面；畫面在 park_ui.js。
 */
var Park = (function () {
  var S = (typeof module !== 'undefined' && typeof require === 'function') ? require('./store.js') : Store;
  var REWARD = 2;          // 每個攤位每天第一次玩完送幾顆星星（之後可以一直玩，但不再送，不能刷星星）
  var BUBBLE_GOAL = 10;    // 泡泡湊十：戳破幾對算完成
  var BUBBLE_COUNT = 12;   // 畫面上同時有幾顆泡泡（4 × 3）
  var SHOP_CUSTOMERS = 5;  // 雜貨店：一次幾位客人
  var CATCH_COUNT = 10;    // 接接樂：一次幾題
  var FLASH_COUNT = 10;    // 閃光抓精靈：一次幾題
  var SEESAW_COUNT = 5;    // 蹺蹺板：一次幾回
  var PLATE_COUNT = 5;     // 擺盤子：一次幾桌

  // need：{lesson: 關卡 id} 那一關過關才開；{world: 區域} 那一區全部過關才開；soon：之後才做
  var GAMES = [
    { id: 'bubble', icon: '🫧', name: '泡泡湊十', need: { lesson: 'w1-7' }, needText: '學會十的好朋友就會打開' },
    // 2026-12-05：雜貨店擴大成商店街（id 還是 shop，原本的紀錄、星星都留著）
    { id: 'shop', icon: '🛍️', name: '精靈商店街', need: { world: 1 }, needText: '第一區全部過關就會打開' },
    { id: 'catch', icon: '🍎', name: '接接樂', need: { lesson: 'w1-3' }, needText: '學會直接加就會打開' },
    { id: 'flash', icon: '✨', name: '閃光抓精靈', need: { lesson: 'm1-1' }, needText: '學會心算的腦中的算盤就會打開' },
    { id: 'seesaw', icon: '⚖️', name: '精靈蹺蹺板', need: { world: 2 }, needText: '第二區全部過關就會打開' },
    { id: 'plate', icon: '🍬', name: '擺盤子', need: { lesson: 'w5-1' }, needText: '學會什麼是乘法就會打開' }
  ];

  function game(id) { return GAMES.filter(function (g) { return g.id === id; })[0] || null; }

  // 2026-12-04 使用者：難度要跟著過關進度。「開放全部關卡」（家長頁、預覽版）只讓攤位能玩，
  // 遊戲的難度（題型、位數、找錢多少）一律只看真正過關的關卡，不看 unlockAll
  function isOpen(st, lessons, g) {
    if (!g || g.soon) return false;
    if (st.unlockAll) return true;
    if (g.need.lesson) return !!(st.lessons[g.need.lesson] && st.lessons[g.need.lesson].passed);
    if (g.need.world) return S.worldDone(lessons, st, g.need.world);
    return false;
  }

  // 開了但小朋友還沒進去看過的攤位（地圖上的遊樂園按鈕顯示「新」）
  function newOnes(st, lessons) {
    return GAMES.filter(function (g) { return isOpen(st, lessons, g) && !(st.seen && st.seen['park:' + g.id]); });
  }
  function markSeen(st, lessons) {
    st.seen = st.seen || {};
    GAMES.forEach(function (g) { if (isOpen(st, lessons, g)) st.seen['park:' + g.id] = true; });
  }

  // ---- 每天送星星：st.park = {攤位 id: {date, plays, best}} ----
  function rec(st, id) { return (st.park || {})[id] || null; }
  function rewardAvailable(st, id, now) { var r = rec(st, id); return !r || r.date !== S.today(now); }
  // score：這一次的成績（泡泡＝最多連續幾次、雜貨店＝第一次就找對幾位客人），越大越好
  function recordPlay(st, id, score, now) {
    st.park = st.park || {};
    var r = st.park[id] || { date: '', plays: 0, best: 0 };
    var earned = r.date !== S.today(now) ? REWARD : 0;
    var newBest = score > (r.best || 0);
    if (earned) r.date = S.today(now);
    r.plays = (r.plays || 0) + 1;
    r.best = Math.max(r.best || 0, score);
    st.park[id] = r;
    st.stars += earned;
    return { earned: earned, best: r.best, newBest: newBest };
  }
  function rint(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }

  // ---- 題目不重複（2026-12-19 使用者：雖然符合現實，但這是練習，題目不要重複）----
  // 像抽牌：一回裡面不出一樣的題目，牌真的抽完了（例如 1～9 只有 9 個、要出 10 題）才洗牌重來，洗牌後也不會跟上一題一樣；
  // avoid：上一回出過的，盡量避開（避不開就算了）。gen()：隨機出一題；key(題目)：怎樣算「一樣」
  var FRESH_TRIES = 200;
  function freshOne(gen, key, used, avoid) {
    var o, i;
    for (i = 0; i < FRESH_TRIES; i++) { o = gen(); var k = key(o); if (used.indexOf(k) < 0 && !(avoid && avoid.indexOf(k) >= 0)) return o; }
    for (i = 0; i < FRESH_TRIES; i++) { o = gen(); if (used.indexOf(key(o)) < 0) return o; }
    return null;   // 這一回的牌抽完了
  }
  // 一題一題出的遊戲（接接樂、蹺蹺板）：picker(gen) 每次給一題；picker.keys＝這一回出過的（下一回當 avoid）
  function freshPicker(key, avoid) {
    var used = [];
    function pick(gen) {
      var o = freshOne(gen, key, used, avoid);
      if (!o) { used = used.slice(-1); o = freshOne(gen, key, used, null) || gen(); }   // 洗牌：只記得上一題，不連續一樣
      used.push(key(o)); pick.keys.push(key(o));
      return o;
    }
    pick.keys = [];
    return pick;
  }
  // 一次出好一整回的遊戲（商店街、閃光、擺盤子）
  function freshList(gen, key, n, avoid) {
    var pick = freshPicker(key, avoid), out = [];
    while (out.length < n) out.push(pick(gen));
    return out;
  }

  // ---- 🫧 泡泡湊十：兩顆加起來是 10 就一起戳破 ----
  // list 裡 null＝那個位置的泡泡剛被戳破
  function pairIn(list) {
    for (var i = 0; i < list.length; i++) {
      for (var j = i + 1; j < list.length; j++) {
        if (list[i] !== null && list[j] !== null && list[i] + list[j] === 10) return [i, j];
      }
    }
    return null;
  }
  // 畫面上一定至少有一對（不然小朋友會卡住）：沒有的話，把一顆新泡泡改成某一顆的好朋友
  function ensurePair(list, fresh, rng) {
    if (pairIn(list)) return list;
    var i = fresh[rint(rng, 0, fresh.length - 1)];
    var others = [];
    list.forEach(function (v, k) { if (k !== i && v !== null) others.push(k); });
    if (others.length) list[i] = 10 - list[others[rint(rng, 0, others.length - 1)]];
    else if (fresh.length > 1) list[fresh[1]] = 10 - list[fresh[0]];
    return list;
  }
  function newBubbles(n, rng) {
    rng = rng || Math.random;
    var list = [], idx = [];
    for (var i = 0; i < n; i++) { list.push(rint(rng, 1, 9)); idx.push(i); }
    return ensurePair(list, idx, rng);
  }
  // 戳破的位置補新泡泡（list 會被改掉）
  function refill(list, idxs, rng) {
    rng = rng || Math.random;
    idxs.forEach(function (i) { list[i] = rint(rng, 1, 9); });
    return ensurePair(list, idxs, rng);
  }

  // ---- 🛍️ 精靈商店街（2026-12-05，原本的精靈雜貨店）：客人買東西，小老闆找錢 ----
  // 台幣剛好對應算盤的珠子（使用者提議）：1 元＝個位下珠、5 元＝個位上珠、10 元＝十位下珠、50 元＝十位上珠、
  //   100 元＝百位下珠、500 元＝百位上珠、1000 元＝千位下珠。找錢盤子下面的小算盤會跟著錢變
  var GOODS = [
    { icon: '🍬', name: '糖果' }, { icon: '🍎', name: '蘋果' }, { icon: '🧁', name: '小蛋糕' }, { icon: '🎈', name: '氣球' },
    { icon: '🍭', name: '棒棒糖' }, { icon: '🧸', name: '小熊' }, { icon: '🌸', name: '花' }, { icon: '🍪', name: '餅乾' }
  ];
  var CUSTOMERS = ['🧚', '🐰', '🐻', '🦊', '🐱', '🐼', '🐸'];
  var MONEY = [1, 5, 10, 50, 100, 500, 1000];
  // 每一種錢是算盤的哪一顆珠：rod（0＝個位）、part（l＝下珠、u＝上珠）
  var BEAD = { 1: [0, 'l'], 5: [0, 'u'], 10: [1, 'l'], 50: [1, 'u'], 100: [2, 'l'], 500: [2, 'u'], 1000: [3, 'l'] };
  var ROD_NAME = ['個位', '十位', '百位', '千位'];
  function beadOf(c) { return { rod: BEAD[c][0], part: BEAD[c][1], text: ROD_NAME[BEAD[c][0]] + '・' + (BEAD[c][1] === 'u' ? '上珠' : '下珠') }; }
  function isBill(c) { return c >= 100; }
  // 五家店，跟著真正的過關進度一家一家開；家長頁「開放全部關卡」也會打開（跟攤位、關卡一樣）
  // 2026-12-17 使用者：開放全部關卡時商店街還鎖著是 bug。糖果屋出哪幾個九九仍只看真正過關（candyTables）
  //   pay：客人付多少、price：那樣付的時候東西多少錢；money：錢箱有哪些錢；rods：小算盤幾位；isNew：這家店新出現的錢
  var SHOPS = [
    { id: 'grocery', icon: '🏪', name: '雜貨店', need: { world: 1 }, needText: '第一區全部過關就會打開',
      pay: { 10: [1, 9] }, money: [1, 5, 10], rods: 2, isNew: [1, 5, 10],
      story: '雜貨店的錢就是算盤的珠子！1 元是個位的下珠小精靈，5 元是個位的上珠大精靈，10 元是十位的下珠。' },
    { id: 'bakery', icon: '🥐', name: '麵包店', need: { world: 2 }, needText: '第二區全部過關就會打開',
      pay: { 20: [11, 19], 50: [21, 49] }, money: [1, 5, 10, 50], rods: 2, isNew: [50],
      story: '麵包店多了 50 元硬幣！50 元是十位的上珠，就像 5 個 10 元換成 1 個 50 元。' },
    { id: 'toy', icon: '🧸', name: '玩具店', need: { world: 3 }, needText: '第三區全部過關就會打開',
      pay: { 100: [11, 99] }, money: [1, 5, 10, 50, 100], rods: 3, isNew: [100],
      story: '玩具店有 100 元鈔票！100 元是百位的下珠，10 個 10 元可以換 1 張 100 元。' },
    { id: 'jewel', icon: '💎', name: '珠寶店', need: { world: 4 }, needText: '第四區全部過關就會打開',
      pay: { 500: [101, 499], 1000: [501, 999] }, money: [1, 5, 10, 50, 100, 500, 1000], rods: 4, isNew: [500, 1000],
      story: '珠寶店的東西很貴喔！500 元是百位的上珠，1000 元是千位的下珠。' },
    { id: 'candy', icon: '🍬', name: '乘法糖果屋', need: { lesson: 'w5-4' }, needText: '學會 2 和 5 的乘法就會打開',
      mul: true, money: [1, 5, 10, 50], rods: 2, isNew: [],
      story: '乘法糖果屋的糖果一顆一樣的價錢！客人買好幾顆，你要算總共多少錢，把一樣多的錢放進盤子收錢。' }
  ];
  function shopById(id) { return SHOPS.filter(function (x) { return x.id === id; })[0] || null; }
  function shopOpen(st, lessons, shop) {
    if (st.unlockAll) return true;
    if (shop.need.lesson) return !!(st.lessons[shop.need.lesson] && st.lessons[shop.need.lesson].passed);
    return S.worldDone(lessons, st, shop.need.world);
  }
  // 一位客人。找錢的店：change＝要找的錢；糖果屋：一顆 each 元買 count 顆，change＝總共要收多少錢
  function makeOrder(shop, rng, tables) {
    rng = rng || Math.random;
    var o = { goods: GOODS[rint(rng, 0, GOODS.length - 1)], who: CUSTOMERS[rint(rng, 0, CUSTOMERS.length - 1)] };
    if (shop.mul) {
      tables = tables && tables.length ? tables : [2, 5];
      o.goods = GOODS[0];
      o.each = tables[rint(rng, 0, tables.length - 1)]; o.count = rint(rng, 2, 9);
      o.change = o.each * o.count;
      return o;
    }
    var pays = Object.keys(shop.pay).map(Number), paid = pays[rint(rng, 0, pays.length - 1)], r = shop.pay[paid];
    o.paid = paid; o.price = rint(rng, r[0], r[1]); o.change = paid - o.price;
    return o;
  }
  // 五位客人要找（收）的錢都不一樣，也盡量不跟上一回一樣（avoid：上一回的答案）
  function orderKey(o) { return o.change; }
  function makeOrders(shop, rng, tables, avoid) {
    return freshList(function () { return makeOrder(shop, rng, tables); }, orderKey, SHOP_CUSTOMERS, avoid);
  }
  function sum(coins) { return coins.reduce(function (a, b) { return a + b; }, 0); }
  // 最少幾枚（提示用）：從大的錢開始放
  function fewestCoins(n, money) {
    var out = [];
    (money || [10, 5, 1]).slice().sort(function (a, b) { return b - a; }).forEach(function (c) { while (n >= c) { out.push(c); n -= c; } });
    return out;
  }
  // 可以換錢的地方（教「五的好朋友、十的好朋友」）：5 個 1 元→1 個 5 元、2 個 5 元→1 個 10 元…；回傳第一個可以換的
  // 盤子下面顯示什麼、放一枚錢之後念什麼（2026-12-18 使用者：找錢時幫忙加好，小朋友就不用算了）
  //   找錢的店：不顯示、不念加到多少，只念放了哪一種錢 → 小朋友自己從價錢往上數（可以撥算盤）
  //   糖果屋：照舊顯示、念盤子裡總共多少（重點是乘法，數錢可以幫忙，使用者決定保留）
  function trayCount(shop, tray) { return shop.mul ? sum(tray) : null; }
  function traySay(shop, tray, coin) { return shop.mul ? sum(tray) + ' 元' : (coin ? coin + ' 元' : ''); }
  function exchangeTip(coins) {
    var cnt = {};
    coins.forEach(function (c) { cnt[c] = (cnt[c] || 0) + 1; });
    var pairs = [[1, 5, 5], [5, 2, 10], [10, 5, 50], [50, 2, 100], [100, 5, 500], [500, 2, 1000]];
    for (var i = 0; i < pairs.length; i++) {
      if ((cnt[pairs[i][0]] || 0) >= pairs[i][1]) return { from: pairs[i][0], n: pairs[i][1], to: pairs[i][2] };
    }
    return null;
  }

  function passed(st, id) { return !!(st.lessons[id] && st.lessons[id].passed); }
  // 乘法糖果屋：一顆幾元，只出背過的那幾排九九
  function candyTables(st) {
    var t = [];
    SKILLS.forEach(function (k) { if (k.tables && passed(st, k.lesson)) k.tables.forEach(function (x) { if (t.indexOf(x) < 0) t.push(x); }); });
    return t.length ? t : [2, 5];
  }

  // ---- 🍎 接接樂（2026-12-04 改版：使用者覺得「湊剛好、太大要躲」反直覺、數字大很難玩）----
  // 籃子上有一題，3 條路各掉一顆果實，只有一顆是答案，接到答案就答對。題目只出學過的，跟著進度增加
  // skill：題型；need：學會才出（關卡 id 過關，或 world 全過）
  var SKILLS = [
    { id: 'add9', lesson: 'w1-3' }, { id: 'sub9', lesson: 'w1-4' }, { id: 'ten', lesson: 'w1-7' },
    { id: 'add20', world: 2 }, { id: 'sub20', world: 2 }, { id: 'add100', world: 3 }, { id: 'sub100', world: 3 },
    { id: 'mul25', lesson: 'w5-4', tables: [2, 5] }, { id: 'mul34', lesson: 'w5-5', tables: [3, 4] },
    { id: 'mul67', lesson: 'w5-6', tables: [6, 7] }, { id: 'mul89', lesson: 'w5-7', tables: [8, 9] }
  ];
  function catchSkills(st, lessons) {
    var out = SKILLS.filter(function (k) {
      return k.lesson ? passed(st, k.lesson) : S.worldDone(lessons, st, k.world);
    });
    // 背過的乘法合成一個題型（從背過的那幾排出題），不然最新背的那一排會出太多
    var mul = out.filter(function (k) { return k.tables; });
    out = out.filter(function (k) { return !k.tables; });
    if (mul.length) out.push({ id: 'mul', tables: [].concat.apply([], mul.map(function (k) { return k.tables; })) });
    return out.length ? out : [SKILLS[0]];   // 攤位開了一定有直接加
  }
  // 一題：{text 畫面上, say 念的, ans 答案, skill}
  function catchQuestion(skills, rng) {
    rng = rng || Math.random;
    var k = rng() < 0.35 ? skills[skills.length - 1] : skills[rint(rng, 0, skills.length - 1)];   // 最新學的多出一點
    var a, b;
    if (k.id === 'add9') { a = rint(rng, 1, 8); b = rint(rng, 1, 9 - a); return q(a + ' + ' + b, a + b, k); }
    if (k.id === 'sub9') { a = rint(rng, 2, 9); b = rint(rng, 1, a - 1); return q(a + ' - ' + b, a - b, k); }
    if (k.id === 'ten') { a = rint(rng, 1, 9); return { text: a + ' + ? = 10', say: a + ' 加多少等於 10？', ans: 10 - a, skill: k.id }; }
    if (k.id === 'add20') { a = rint(rng, 2, 9); b = rint(rng, 11 - a, 9); return q(a + ' + ' + b, a + b, k); }
    if (k.id === 'sub20') { a = rint(rng, 11, 18); b = rint(rng, a - 9, 9); return q(a + ' - ' + b, a - b, k); }
    if (k.id === 'add100') { a = rint(rng, 11, 79); b = rint(rng, 11, 99 - a); return q(a + ' + ' + b, a + b, k); }
    if (k.id === 'sub100') { a = rint(rng, 30, 99); b = rint(rng, 11, a - 10); return q(a + ' - ' + b, a - b, k); }
    a = k.tables[rint(rng, 0, k.tables.length - 1)]; b = rint(rng, 2, 9);   // 乘法：台灣課本寫法 a × b＝b 個 a
    return q(a + ' × ' + b, a * b, k);
  }
  function catchKey(qq) { return qq.text; }   // 接接樂：同一個算式算一樣（答案一樣但算式不同沒關係）
  function q(text, ans, k) { return { text: text + ' = ?', say: text + ' 等於多少？', ans: ans, skill: k.id }; }
  // 3 顆果實：答案＋2 個很像的錯答案（差 1、差 2、差 10；乘法是隔壁那一句），不能用猜的
  function catchChoices(qq, rng) {
    rng = rng || Math.random;
    var d = [1, -1, 2, -2];
    if (qq.ans >= 10) d.push(10, -10);
    if (/^mul/.test(qq.skill)) { var a = +qq.text.split(' ')[0]; d = [a, -a, 1, -1]; }
    var wrong = [];
    d.forEach(function (x) { var v = qq.ans + x; if (v >= 0 && v !== qq.ans && wrong.indexOf(v) < 0) wrong.push(v); });
    var out = [qq.ans];
    while (out.length < 3) out.push(wrong.splice(rint(rng, 0, wrong.length - 1), 1)[0]);
    for (var i = 2; i > 0; i--) { var j = rint(rng, 0, i), t = out[i]; out[i] = out[j]; out[j] = t; }
    return out;
  }
  // 果實掉到籃子要幾毫秒：答對快一點、答錯慢一點（5 秒 → 最快 3 秒）
  var CATCH_MS = [5000, 3000];
  function nextCatchMs(ms, ok) { return ok ? Math.max(CATCH_MS[1], ms - 250) : Math.min(CATCH_MS[0], ms + 500); }

  // ---- ✨ 閃光抓精靈（2026-12-04 第二批）：算盤閃一下就蓋起來，說出剛剛是多少（珠心算的「珠像」）----
  // level 1：1～9；2：心算第一區全過，兩位數；3：心算第二區全過，三位數
  function flashLevel(st, lessons) {
    if (S.worldDone(lessons, st, 102)) return 3;
    return S.worldDone(lessons, st, 101) ? 2 : 1;
  }
  function flashRods(level) { return level >= 3 ? 3 : 2; }
  // 一回裡面不重複（1～9 只有 9 個、出 10 題：抽完才洗牌，也不和上一題一樣）；avoid：上一回出過的
  function flashNumbers(level, n, rng, avoid) {
    rng = rng || Math.random;
    var lo = level === 1 ? 1 : level === 2 ? 10 : 100, hi = level === 1 ? 9 : level === 2 ? 99 : 999;
    return freshList(function () { return rint(rng, lo, hi); }, function (v) { return v; }, n, avoid);
  }
  // 閃多久（毫秒）：答對就快一點、答錯就慢一點；一開始和最快各級不同
  var FLASH_MS = { 1: [2000, 600], 2: [2200, 900], 3: [2600, 1300] };
  function flashStart(level) { return FLASH_MS[level][0]; }
  function nextFlashMs(ms, ok, level) {
    var t = FLASH_MS[level];
    return ok ? Math.max(t[1], ms - 200) : Math.min(t[0], ms + 400);
  }

  // ---- ⚖️ 精靈蹺蹺板（2026-12-04 第三批）：左邊放好了，右邊放砝碼讓兩邊一樣重（等號＝兩邊一樣多）----
  // level 1：第二區全過，20 以內；level 2：第三區全過，100 以內
  function seesawLevel(st, lessons) { return S.worldDone(lessons, st, 3) ? 2 : 1; }
  function seesawWeights(level) { return level >= 2 ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20] : [1, 2, 3, 4, 5, 6, 7, 8, 9]; }
  var SEESAW_MAX = 4;   // 右邊最多放幾個砝碼
  // 一回：left 左邊兩個砝碼、right 右邊已經放好的（可能沒有）、need 右邊還差多少
  function seesawRound(level, rng) {
    rng = rng || Math.random;
    var a, b, c, need;
    if (level >= 2) {
      a = rint(rng, 11, 49); b = rint(rng, 11, 49);
      need = rint(rng, 3, Math.min(29, a + b - 5)); c = a + b - need;
    } else {
      a = rint(rng, 2, 9); b = rint(rng, 2, 9);
      if (rng() < 0.3) c = 0; else c = rint(rng, 1, a + b - 1);
      need = a + b - c;
      if (need > 9) { c = a + b - rint(rng, 1, 9); need = a + b - c; }   // 一個砝碼就放得完（也可以放好幾個）
    }
    return { left: [a, b], right: c ? [c] : [], need: need };
  }
  function seesawKey(r) { return r.left.join('+') + '|' + r.right.join('+'); }
  // 蹺蹺板往哪邊倒：角度（度），右邊重＝正（順時針）；差越多倒越多，最多 14 度
  function seesawAngle(left, right) {
    var d = right - left;
    if (!d) return 0;
    return (d > 0 ? 1 : -1) * Math.min(14, 5 + Math.abs(d) * 1.5);
  }

  // ---- 🍬 擺盤子（2026-12-04 第三批）：每盤放一樣多，總共有幾顆（乘法＝一樣多的東西有幾份）----
  // 每盤幾顆：還沒背九九就用「幾個幾」學過的 2～5；背過哪一排就加進來
  function plateTables(st) {
    var t = [2, 3, 4, 5];
    SKILLS.forEach(function (k) {
      if (k.tables && passed(st, k.lesson)) k.tables.forEach(function (x) { if (t.indexOf(x) < 0) t.push(x); });
    });
    return t;
  }
  // 學過乘號才在答對時說「3 × 4 = 12」
  function plateSign(st) { return passed(st, 'w5-3'); }
  var PLATE_FOOD = ['🍬', '🍓', '🍪', '🧁', '🍡', '🍒'];
  // 一桌：每盤 per 顆、plates 盤（2～5 盤，畫面放得下）；一回裡面每桌都不一樣，盡量不跟上一回一樣（avoid）
  function plateKey(o) { return o.per + 'x' + o.plates; }
  function plateOrders(tables, n, rng, avoid) {
    rng = rng || Math.random;
    return freshList(function () {
      var per = tables[rint(rng, 0, tables.length - 1)], plates = rint(rng, 2, 5);
      return { per: per, plates: plates, total: per * plates, food: PLATE_FOOD[rint(rng, 0, PLATE_FOOD.length - 1)] };
    }, plateKey, n, avoid);
  }
  // 答錯時的提示：一盤一盤加起來（3、6、9、12）
  function skipCount(per, plates) {
    var out = [];
    for (var i = 1; i <= plates; i++) out.push(per * i);
    return out;
  }

  return { candyTables: candyTables, SHOPS: SHOPS, MONEY: MONEY, shopById: shopById, shopOpen: shopOpen, beadOf: beadOf, isBill: isBill, exchangeTip: exchangeTip, trayCount: trayCount, traySay: traySay,
           REWARD: REWARD, SEESAW_COUNT: SEESAW_COUNT, SEESAW_MAX: SEESAW_MAX, PLATE_COUNT: PLATE_COUNT,
           seesawLevel: seesawLevel, seesawWeights: seesawWeights, seesawRound: seesawRound, seesawAngle: seesawAngle,
           plateTables: plateTables, plateSign: plateSign, plateOrders: plateOrders, skipCount: skipCount,
           CATCH_COUNT: CATCH_COUNT, FLASH_COUNT: FLASH_COUNT, SKILLS: SKILLS, CATCH_MS: CATCH_MS,
           catchSkills: catchSkills, catchQuestion: catchQuestion, catchChoices: catchChoices, nextCatchMs: nextCatchMs,
           flashLevel: flashLevel, flashRods: flashRods, flashNumbers: flashNumbers, flashStart: flashStart, nextFlashMs: nextFlashMs, BUBBLE_GOAL: BUBBLE_GOAL, BUBBLE_COUNT: BUBBLE_COUNT, SHOP_CUSTOMERS: SHOP_CUSTOMERS,
           GAMES: GAMES, GOODS: GOODS, game: game, isOpen: isOpen, newOnes: newOnes, markSeen: markSeen,
           rec: rec, rewardAvailable: rewardAvailable, recordPlay: recordPlay,
           pairIn: pairIn, newBubbles: newBubbles, refill: refill,
           makeOrder: makeOrder, makeOrders: makeOrders, orderKey: orderKey, plateKey: plateKey, catchKey: catchKey, seesawKey: seesawKey,
           freshPicker: freshPicker, freshList: freshList, sum: sum, fewestCoins: fewestCoins };
})();
if (typeof module !== 'undefined') module.exports = Park;

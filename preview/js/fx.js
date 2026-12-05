/* 舞台特效（2026-12-01 初版；2026-12-04 改用 Antigravity 生的素材，每個角色自己一套＋共用煙火）。
 * 素材是 art/fx/ 的透明小圖（art_src/tools/fx_split.py 切的），這裡只決定放哪裡、放幾個，動畫在 style.css「舞台特效」。
 * 全部用 CSS 動畫，只動 transform／opacity（舊 iPad 也順）。
 * 兩層（2026-12-04 Antigravity 檢查建議）：
 * - layer()：HTML，疊在角色圖前面
 * - back()：SVG 片段，app.js 插在角色圖裡「舞台和角色中間」（新畫風的 <!--fxb-->），光芒、流星、煙火、極光、閃電不會蓋到臉
 *   原本畫風沒有那個位置，就全部用 layer() 畫在前面（backed＝false）
 * 隨機（2026-12-05 使用者試玩：固定位置太刻意）：每個零件跑完一輪就換新的位置、大小（animationiteration → respawn，
 *   那時零件是透明的，看不出來跳）；有些還會隨機「這一輪不出現」，畫面的量時多時少。第一次畫用固定亂數（測試穩定）。 */
var Fx = (function () {
  var DIR = 'art/fx/', VER = '5', W = 848, H = 1264;

  function between(r, a) { return a[0] + r() * (a[1] - a[0]); }
  // ---- 位置（x、y、寬都是圖的 %）----
  var POS = {
    // 會掉下來／飄上去的：整個畫面，角色那一條（32%～68%）只留一半
    spread: function (r) {
      var x = 2 + r() * 96;
      if (x > 32 && x < 68 && r() > 0.5) x = x < 50 ? x - 30 : x + 30;
      return [x, 0];
    },
    // 星芒：上半部和下半部各一半機會；只避開臉那一小塊（x 36～64、y 8～34）
    face: function (r) {
      var top = r() < 0.5, y = top ? 3 + r() * 33 : 36 + r() * 56, x = 3 + r() * 94;
      if (y > 8 && y < 34 && x > 36 && x < 64) x = x < 50 ? x - 30 : x + 30;
      return [x, y];
    },
    // 煙火：裙襬高度以上，中心不在角色後面
    sky: function (r) {
      for (var k = 0; k < 12; k++) {
        var x = 4 + r() * 92, y = 2 + r() * 52;
        if (!(x > 32 && x < 68 && y > 6)) return [x, y];
      }
      return [15, 12];
    },
    // 流星：腰以上整片天空，從右上往左下劃
    // 流星：腰以上整片天空；往左下飛，所以起點偏右（右邊畫面外也可以），飛過去整個畫面都會經過（2026-12-05：原本起點太左，流星都擠在左半邊）
    // 2026-12-05 第二次：右下角都沒有流星 → 起點範圍再放大（右邊、下面都可以從畫面外進來）
    meteor: function (r) { return [20 + r() * 125, -15 + r() * 75]; },
    // 閃電：從天空（畫面上緣）劈下來
    bolt: function (r) { return [-5 + r() * 110, -4 + r() * 6]; },
    // 瞄準鎖定：上面的天空（角色身上不放，才不會像角色被鎖定）
    lock: function (r) {
      var x = 8 + r() * 84, y = 4 + r() * 30;
      if (x > 34 && x < 66) x = x < 50 ? x - 26 : x + 26;
      return [x, y];
    },
    // 雷達攔截：飛彈在機器人四周被打下來（四面八方都可能，畫面裡面）
    around: function (r) {
      for (var k = 0; k < 12; k++) {
        var a = r() * Math.PI * 2, d = 30 + r() * 20, x = 50 + d * Math.cos(a), y = 55 + d * Math.sin(a) * W / H;
        if (x > 6 && x < 94 && y > 6 && y < 92) return [x, y];
      }
      return [20, 20];
    },
    // 護盾被打到的地方：護盾表面靠外圈的一點（護盾比畫面大，只挑畫面裡面看得到的）
    core: function () { return [0, 0]; },   // 整個畫面一層，核心在機器人胸口（50%, 50%）
    // 劍痕：角色身體前面（胸口到腿），不到臉
    slash: function () { return [50, 0]; },   // 整個畫面一層，筆畫自己算位置
    ring: function (r) {
      for (var k = 0; k < 12; k++) {
        var a = r() * Math.PI * 2, d = 0.5 + r() * 0.45, x = 50 + 70 * d * Math.cos(a), y = 53 + 47 * d * Math.sin(a);   // 護盾上隨便一點
        if (x > 8 && x < 92 && y > 5 && y < 90) return [x, y];
      }
      return [25, 30];
    }
  };

  // 每種特效：parts 零件、n 幾個（back：在後面那層幾個）、size 寬（圖寬 %）、pos 位置（POS 的名字，或 spot 固定位置）、t 一輪幾秒
  // show：這一輪出現的機率（量時多時少）；huge：[機率, 寬]偶爾出現超大的；big：一張大的 [零件, 中心 x%, 中心 y%, 寬%]
  // back：畫在角色後面的部分；backOnly：放到後面之後前面就不畫
  var KINDS = {
    // 👸 公主
    sakura: { parts: ['princess-parts-1', 'princess-parts-2', 'princess-parts-3', 'princess-parts-4'], n: 28, size: [5, 9], pos: 'spread', t: [5, 8], show: 0.75 },
    heart: { parts: ['princess-parts-5', 'princess-parts-6', 'princess-parts-7'], n: 18, size: [7, 14], pos: 'spread', t: [5, 7] },
    bubble: { parts: ['princess-parts-11', 'princess-parts-12'], n: 16, size: [6, 26], pos: 'spread', t: [5, 7], hue: true },
    twinkle: { parts: ['princess-glow-1', 'princess-glow-2', 'princess-glow-4', 'princess-glow-5'], n: 14, size: [8, 24], pos: 'face', t: [2.1, 2.1] },
    rainbow: { parts: [], n: 0, big: ['aurora', 50, 30, 100], back: { aurora: true }, backOnly: true },
    // 🤴 王子
    badge: { parts: ['prince-badges-1', 'prince-badges-2', 'prince-badges-3'], n: 6, size: [19, 19],
      spot: [[50, 39], [50, 39], [50, 39], [50, 39], [50, 39], [50, 39]], back: { badge: true } },   // 腰的高度，6 枚
    // 程式畫的直線流星（fx_split.py make_meteor），星尾和路線一樣直；大小差很多、星尾短中長三種；22 顆
    meteor: { parts: ['meteor-short', 'meteor-mid', 'meteor-line', 'meteor-mid'], n: 22, size: [12, 72],
      pos: 'meteor', t: [3, 7.5], back: { meteor: true }, backOnly: true },   // 每顆一輪 3～7.5 秒，飛的時間占前 6 成
    rays: { parts: [], n: 0, big: ['prince-glow-1', 50, 30, 120], back: { rays: ['prince-glow-1', 50, 50, 150] }, backOnly: true },
    magic: { parts: [], n: 0, magic: true },   // 整個人前面，半透明，火水風土金五種屬性輪流
    // 華麗劍痕（2026-12-05 使用者：像蘇洛那樣的 Z 字劍痕，自己設計不同的大型劍痕）：程式畫的線，一筆畫出來再淡掉；每次隨機一種劍痕
    // 2026-12-05 第二次：改用原本的劍光圖一筆一筆組成；一次只出現一個
    // 2026-12-05 第三次（使用者提議）：不固定形狀，隨機 3～6 筆頭尾相連（上一筆的尖端接下一筆的起點），每筆角度、長度、粗細（力道）都不同
    zslash: { parts: ['prince-glow-3'], n: 1, size: [100, 100], pos: 'slash', t: [4.6, 5.6], slash: true },   // 慢一點
    // 🤖 變身戰士
    bolt: { parts: ['mecha-glow-1', 'mecha-glow-7'], n: 2, nBack: 9, size: [30, 60], pos: 'bolt', t: [1.6, 3], show: 0.85, back: { bolt: true } },   // 前面最多 2 道
    // 能量核心（2026-12-05，💎3，取代噴射火焰；圖是使用者用 Nano Banana 生的）：機器人胸口聚集能量 → 發動攻擊，每一輪隨機一個等級
    //   Lv1 藍（小、充能短）→ 連射 3 發能量彈；Lv2 紫（中）→ 紫色雷射橫掃；Lv3 金（大、充能長、閃電）→ 金色大爆炸＋閃電環＋畫面閃白光
    core: { parts: [], n: 1, size: [100, 100], pos: 'core', core: true },
    // 全息數字雨（2026-12-05，像數碼寶貝進化、駭客任務）：一排排發光數字落下，程式畫的（文字），每輪換數字
    digits: { parts: [], n: 14, size: [2.5, 4.5], pos: 'spread', t: [3, 7], digits: true },
    // 雷達攔截（2026-12-05，原本的瞄準鎖定：機器人圖幾乎沒有天空，看起來像機器人被鎖定）：角落雷達一直掃，
    // 飛彈從畫面外飛向機器人，半路被瞄準框鎖定、炸掉（飛彈、爆炸是使用者用 Nano Banana 生的）
    // 雷達攔截（2026-12-05 第四次，使用者設計）：先決定落點和時間（一輪的 50%），飛彈和攔截標都排在 50% 同時到落點 → 爆炸，
    // 同一刻機器人中心射出雷射到落點；中間平常停一個鎖定標，每顆飛彈各自飛出一個攔截標
    target: { parts: ['missiles-1', 'missiles-2', 'missiles-3'], n: 3, size: [20, 26], pos: 'around', t: [5, 7], show: 0.8, missile: 'radar' },
    // 能量護盾：連腳一起包住；飛彈從畫面外飛來，撞到護盾表面爆炸，護盾同時亮一下、晃一下
    // 能量護盾（使用者要求，測試鎖住）：護盾一定要包住機器人的頭和腳（機器人圖 y 10%～96%）
    //   護盾圖的光圈半徑是圖寬的 43%，中心 y 53%、寬 163% → 上下到 6%～100%
    // 攻擊的次數、時間隨機；飛彈在護盾上炸開，被炸的那一塊護盾清楚亮起來、其他地方漸層淡掉（.hit）
    // 2026-12-05 bug：之前這行的 big 被寫到註解後面（整個被註解掉），護盾不見了 → 測試鎖住護盾一定要畫出來
    shield: { parts: ['missiles-1', 'missiles-2', 'missiles-3'], n: 4, size: [20, 28], pos: 'ring', t: [3.5, 6.5], show: 0.65,
      big: ['mecha-glow-8', 50, 53, 163], keepBig: true, missile: 'shield' },
    // 🎇 共用
    firework: { parts: ['firework-1', 'firework-2', 'firework-3'], n: 8, size: [26, 62], huge: [0.18, [85, 115]], pos: 'sky', t: [3.1, 3.1],
      back: { firework: true }, backOnly: true }
  };
  // 畫在 SVG 裡要知道圖的高寬比（高 ÷ 寬），沒列的是正方形
  var RATIO = { 'prince-badges-1': 1.251, 'prince-badges-2': 1.263, 'prince-badges-3': 1.305, 'prince-glow-4': 0.641, 'prince-glow-5': 0.676,
    'princess-glow-3': 1.016, aurora: 0.41, 'meteor-line': 0.65, 'meteor-mid': 0.65, 'meteor-short': 0.65, 'mecha-glow-1': 1.008, 'mecha-glow-7': 0.887 };
  // 閃電素材本身斜的角度（從左上往右下，度）：轉到「從天空指向機器人身體中心」用
  var BOLT_ANGLE = { 'mecha-glow-1': 45.7, 'mecha-glow-7': 37.1 };
  // 閃電尾巴落在機器人身上的範圍（%）：高度從脖子到腳、寬度是身體加兩邊肩膀（2026-12-05 使用者：長短要有變化）
  var BOLT_AIM = { x: [30, 70], y: [30, 92] };
  // 勳章：每枚不同的傾斜角度、不同的速度（秒）
  var BADGE_TILT = [-18, 12, -6, 20, -12, 4], BADGE_SEC = [4.8, 5.8, 6.6, 5.2, 6.2, 4.4];
  // 雷達攔截：機器人中心（攔截標、雷射從這裡出發）、攔截標大小（圖寬 %；外框用 padding 做成正方形，位移單位才準）
  var LOCK_HOME = [50, 55], LOCK_W = 14;
  // 變身機器人胸口那顆燈的位置（%）：程式找每台機器人圖上最大的亮青色區塊，再畫上去確認過（2026-12-05）
  // 能量核心只在機器人型態出現（車子的駕駛艙每台位置都不一樣，使用者同意限定機器人）；雷達攔截的雷射在機器人型態也從這裡射出
  var CHEST = { excavator: [42.2, 28.3], driller: [48.6, 30.2], bulldozer: [39.1, 29.1], mixer: [49.6, 28.9], crane: [48, 28.3] };
  // ctx：{ form: 'robot'／'vehicle', type: 'excavator'…, art: 新畫風 }；回傳胸口位置，沒有就 null
  function chestOf(ctx) {
    if (!ctx || ctx.form !== 'robot' || !ctx.art) return null;
    return CHEST[ctx.type] || [48, 29];
  }
  // 飛彈旁邊跟著的東西（第 n 顆飛彈的鎖定標、護盾被打亮的那一塊）的位置
  // o：攔截標、雷射出發的地方（機器人胸口或畫面中間）
  // 2026-12-05 bug：飛彈「這一輪不來」（--v＝0）時，鎖定標和雷射還是照樣飛出去 → 跟著的東西也要一起藏起來（visibility，不會讓動畫重來）
  function companion(K, p, n, o) {
    var vis = p.v ? 'visible' : 'hidden';
    o = o || LOCK_HOME;
    if (K.missile === 'radar') {   // 攔截標從出發點飛到落點（位移用攔截標自己的大小當單位）；雷射從出發點到落點的長度（圖寬 %）和角度
      var dx = p.x - o[0], dy = (p.y - o[1]) * H / W;   // 都換成「圖寬的 %」
      var ll = Math.sqrt(dx * dx + dy * dy);
      return { visibility: vis, '--ox': o[0] + '%', '--oy': o[1] + '%', '--mw': (LOCK_W / Math.max(ll, 0.5) * 100).toFixed(1) + '%', '--tx': (dx / LOCK_W * 100).toFixed(1) + '%', '--ty': (dy / LOCK_W * 100).toFixed(1) + '%',
        '--ll': Math.sqrt(dx * dx + dy * dy).toFixed(1) + '%', '--la': (Math.atan2(dy, dx) * 180 / Math.PI).toFixed(1) + 'deg' };
    }
    var B = K.big, size = B[3];   // 護盾：被炸的地方在護盾圖上的位置（%）
    return { visibility: vis, '--mx': ((p.x - (B[1] - size / 2)) / size * 100).toFixed(1) + '%', '--my': (((p.y - B[2]) * H / W + size / 2) / size * 100).toFixed(1) + '%' };
  }
  function css(o) { var out = ''; for (var k in o) out += k + ':' + o[k] + ';'; return out; }

  // 魔法陣的五種屬性：火、水、風、土、金（顏色用濾鏡換，動法在 style.css）
  var ELEMENTS = ['fire', 'water', 'wind', 'earth', 'metal'];
  // 劍光圖（prince-glow-3）：從右上散開的那頭斬到左下尖尖的那頭；圖本身的方向 135.8 度、光的長度是圖寬的 1.3 倍
  var SLASH_DIR = 135.8, SLASH_LEN = 1.3, SLASH_MAX = 6;
  // 一次連斬：3～6 筆頭尾相連；在身體前面（x 8～92%、y 32～92%，不到臉）
  function slashPath(r) {
    var n = 3 + Math.floor(r() * 4), px = 20 + r() * 60, py = 40 + r() * 36, ang = r() * 360, out = [];
    var inside = function (x, y) { return x > 4 && x < 96 && y > 30 && y < 95; };
    for (var k = 0; k < n; k++) {
      ang += 180 + (r() < 0.5 ? -1 : 1) * (25 + r() * 70);         // 回頭斬，偏一個角度（Z 字、閃電形）
      var len = 37.5 + r() * 52.5, nx, ny, rad, tries = 0;          // 長度：圖寬的 37.5～90%（2026-12-05 第五次：再長 25%）
      do {                                                          // 快碰到畫面邊緣：轉個方向（每次多轉 40 度），還不行就縮短
        rad = ang * Math.PI / 180; nx = px + len * Math.cos(rad); ny = py + len * Math.sin(rad) * W / H;
        if (inside(nx, ny)) break;
        ang += 40; tries++;
        if (tries % 9 === 0) len *= 0.7;
      } while (tries < 36);
      nx = Math.max(4, Math.min(96, nx)); ny = Math.max(30, Math.min(95, ny));
      var dx = nx - px, dy = (ny - py) * H / W, L = Math.sqrt(dx * dx + dy * dy), w = L / SLASH_LEN;
      out.push({ cx: (px + nx) / 2, cy: (py + ny) / 2, w: w, seg: Math.atan2(dy, dx) * 180 / Math.PI, th: 0.6 + r() * 0.9 });
      px = nx; py = ny;
    }
    return out;
  }
  // 第 k 筆的樣子（沒有這一筆就藏起來）；一直用同樣 6 張圖、只改樣子，動畫才不會和外層對不上（換新的圖動畫會從頭開始）
  function strokeStyle(path, k) {
    var g = path[k];
    if (!g) return { visibility: 'hidden' };
    return { visibility: 'visible', left: (g.cx - g.w / 2).toFixed(1) + '%', top: (g.cy - g.w * W / H / 2).toFixed(1) + '%', width: g.w.toFixed(1) + '%',
      '--seg': g.seg.toFixed(1) + 'deg', '--th': g.th.toFixed(2) };
  }
  function slashHtml(path) {
    var out = '';
    for (var k = 0; k < SLASH_MAX; k++) {
      var st = strokeStyle(path, k), css = '';
      for (var n in st) css += n + ':' + st[n] + ';';
      out += '<img class="st" src="' + href('prince-glow-3') + '" alt="" style="' + css + '--sd:' + (k * 0.2).toFixed(2) + 's">';
    }
    return out;
  }
  // 駭客攻擊的字：數字、英文、符號，偶爾空一格（像電影裡的程式碼）
  var CODE_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ+-=<>#@$%&*/?!{}[]';
  var CODE_COLORS = ['#5ff2ff', '#7dff8a', '#ff5cf0', '#ffd45c', '#ff8a3d', '#b48cff', '#5ff2ff', '#7dff8a'];   // 青、綠、桃紅、金、橘、紫
  function digitsHtml(r) {
    var out = '';
    for (var k = 0; k < 12; k++) out += '<span>' + (r() < 0.15 ? '&nbsp;' : CODE_CHARS.charAt(Math.floor(r() * CODE_CHARS.length))) + '</span>';
    return out;
  }

  function rand(seed) {
    var x = seed;
    return function () { x = (x * 9301 + 49297) % 233280; return x / 233280; };
  }
  function seedOf(kind) {
    var s = 7;
    for (var i = 0; i < kind.length; i++) s = (s * 31 + kind.charCodeAt(i)) % 233280;
    return s;
  }
  function href(part) { return DIR + part + '.webp?v=' + VER; }
  function img(part, cls) { return '<img' + (cls ? ' class="' + cls + '"' : '') + ' src="' + href(part) + '" alt="" draggable="false">'; }
  function n1(v) { return Math.round(v); }

  // 一個零件這一輪的樣子：{x, y, w（%）, dx 往旁邊飄（畫面高的倍數）, v 這一輪出不出現, rot 閃電轉幾度, h／o 泡泡顏色和透明度}
  function place(K, i, r, part) {
    var sp = K.spot && K.spot[i], p = { w: between(r, K.size) };
    var xy = sp || (POS[K.pos] || function (rr) { return [4 + rr() * 92, 6 + rr() * 86]; })(r);
    p.x = xy[0]; p.y = xy[1];
    p.dx = (r() - 0.5) * 0.2;
    p.v = K.show && r() > K.show ? 0 : 1;
    if (K.huge && r() < K.huge[0]) p.w = between(r, K.huge[1]);
    if (K.hue) { p.h = Math.round(r() * 360); p.o = (0.65 + r() * 0.25).toFixed(2); }
    if (K.slash) { p.path = slashPath(r); p.h = Math.round(r() * 360); }   // 每一組換一個顏色
    if (K.core) {   // 這一輪的等級（Lv1 多、Lv3 少）、3 發能量彈的方向、雷射的方向
      var u = r();
      p.lv = u < 0.45 ? 1 : u < 0.8 ? 2 : 3;
      p.b = [0, 1, 2].map(function () { return Math.round(r() * 360); });
      p.ba = r() < 0.5 ? Math.round(-25 + r() * 50) : Math.round(155 + r() * 50);   // 雷射往左或往右（斜一點）
    }
    if (K.digits) { p.fs = Math.round(12 + r() * 40); p.c = CODE_COLORS[Math.floor(r() * CODE_COLORS.length)]; }   // 字的大小差很多；每排一種顏色
    if (K.missile) {   // 飛彈：從畫面外朝機器人身體中心飛（撞到的地方是 x、y），方向往左飛的要上下翻，不然會倒過來
      var mx = (BOLT_AIM.x[0] + BOLT_AIM.x[1]) / 2, my = (BOLT_AIM.y[0] + BOLT_AIM.y[1]) / 2;
      p.a = Math.atan2((my - p.y) / 100 * H, (mx - p.x) / 100 * W) * 180 / Math.PI;
      p.sy = Math.abs(p.a) > 90 ? -1 : 1;
    }
    if (K.pos === 'bolt') {   // 閃電：尾巴落在機器人身上隨機一點（脖子到腳、身體加肩膀），長度剛好到那裡
      var ax = between(r, BOLT_AIM.x), ay = between(r, BOLT_AIM.y);
      var dx = (ax - p.x) / 100 * W, dy = (ay - p.y) / 100 * H, dist = Math.sqrt(dx * dx + dy * dy);
      var ratio = RATIO[part] || 1;
      p.rot = Math.atan2(dy, dx) * 180 / Math.PI - (BOLT_ANGLE[part] || 45);
      p.w = dist / Math.sqrt(1 + ratio * ratio) / W * 100;
    }
    if (K.pos === 'meteor') {   // 流星：方向 33 度左右各差 10 度（圖跟著轉，星尾和路線一致）、飛的距離 450～1250（有的橫跨整張圖）
      p.ang = 33 + (r() - 0.5) * 20;
      p.len = 450 + r() * 800;
    }
    return p;
  }
  function vars(p) {
    return '--x:' + p.x.toFixed(1) + '%;--y:' + p.y.toFixed(1) + '%;--w:' + p.w.toFixed(1) + '%;--dx:' + p.dx.toFixed(3) + ';--v:' + p.v +
      (p.b ? ';--b1:' + p.b[0] + 'deg;--b2:' + p.b[1] + 'deg;--b3:' + p.b[2] + 'deg;--ba:' + p.ba + 'deg' : '') + (p.c ? ';--c:' + p.c : '') + (p.rot !== undefined ? ';--rot:' + p.rot.toFixed(1) + 'deg' : '') + (p.a !== undefined ? ';--a:' + p.a.toFixed(1) + 'deg;--sy:' + p.sy : '') + (p.fs ? ';--fs:' + p.fs + 'px' : '') + (p.h !== undefined ? ';--h:' + p.h + 'deg' : '') + (p.o !== undefined ? ';--o:' + p.o : '');
  }

  // 一個零件：--d 延遲（負的＝一開始就在半路，不會一起出現）、--t 一輪幾秒、--r 轉的方向
  function piece(kind, i, r, o) {
    var K = KINDS[kind], sp = K.spot && K.spot[i], part = K.parts[i % K.parts.length], p = place(K, i, r, part);
    var t = K.t ? between(r, K.t) : 4 + r() * 3;
    var d = sp ? i * 1.6 : r() * t, extra = '';
    var inner = K.missile ? '<s class="mv"><b class="mi"><u class="fl"></u>' + img(part) + '</b></s>' +
        img('explosions-1', 'ex')   // 飛彈（＋尾巴的火）→ 爆炸（護盾和雷達都用橘色爆炸，2026-12-05 使用者）
      : K.slash ? slashHtml(p.path) : K.digits ? '<b>' + digitsHtml(r) + '</b>' : img(part);
    if (kind === 'badge') {   // 傾斜的軌道（i 轉角度）→ 左右（s）→ 上下波浪（u）→ 前後（圖片：大小、透明度）
      t = BADGE_SEC[i];
      d = i / K.n * 2 * t;
      extra = ';--tilt:' + BADGE_TILT[i] + 'deg;--bd:' + t + 's';
      inner = '<s><u>' + img(part, 'bd') + '</u></s>';
    }
    if (K.core) {   // 能量核心：3 個等級的核心、被吸進去的光點、3 種攻擊都先放好，等級用 class 決定顯示哪些
      var pull = '';   // 被吸進核心的能量球：Lv1 一圈、Lv2 兩圈、Lv3 三圈（小朋友看得出等級不同）；每圈 8 顆，裡外圈反方向轉
      for (var ring = 1; ring <= 3; ring++) {
        for (var k = 0; k < 8; k++) {
          pull += '<img class="cg ring' + ring + '" src="' + href('energy-cores-1') + '" alt="" style="--a:' + (k * 45 + ring * 22) + 'deg;--rd:' + (180 + ring * 130) +
            '%;--sg:' + (ring % 2 ? 1 : -1) + '">';
        }
      }
      inner = img('energy-cores-1', 'cr c1') + img('energy-cores-2', 'cr c2') + img('energy-cores-3', 'cr c3') + pull +
        '<b class="blw" style="--bd:var(--b1)">' + img('energy-attacks-1', 'bl b1') + '</b><b class="blw" style="--bd:var(--b2)">' + img('energy-attacks-1', 'bl b2') +
        '</b><b class="blw" style="--bd:var(--b3)">' + img('energy-attacks-1', 'bl b3') + '</b><b class="bmw">' + img('energy-attacks-2', 'bm') + '</b>' +
        img('energy-attacks-3', 'bx') + img('energy-attacks-4', 'br');
      return '<i data-k="core" class="lv' + p.lv + '" style="' + vars(p) + '">' + inner + '</i>';
    }
    var tag = '<i data-k="' + kind + '"' + (K.missile ? ' data-n="' + i + '"' : '') + ' style="' + vars(p) + extra + ';--d:-' + d.toFixed(2) + 's;--t:' + t.toFixed(2) +
      's;--r:' + (r() < 0.5 ? -1 : 1) + '">' + inner + '</i>';
    if (K.missile === 'radar') {   // 這顆飛彈的攔截標（藍 → 快到時變紅）和雷射
      var cv = css(companion(K, p, i, o)) + '--d:-' + d.toFixed(2) + 's;--t:' + t.toFixed(2) + 's';
      // 攔截標：外層 b 定在出發點、轉到落點的方向（固定的 transform）；裡面的 s 只做「往前移 0%→100%」（關鍵影格裡沒有變數）
      tag += '<b class="rk" data-n="' + i + '" style="' + cv + '"><s><u>' + img('mecha-glow-11', 'blue') + img('mecha-glow-11', 'red') + '</u></s></b>' +
        '<b class="lz" data-n="' + i + '" style="' + cv + '"><u></u></b>';
    }
    if (K.missile === 'shield') {   // 護盾被炸到的那一塊亮起來（同一張護盾圖，用遮罩只露出炸到的地方）
      tag += '<em class="hit" data-n="' + i + '" style="--x:' + K.big[1] + '%;--y:' + K.big[2] + '%;--w:' + K.big[3] + '%;' + css(companion(K, p, i, o)) +
        '--d:-' + d.toFixed(2) + 's;--t:' + t.toFixed(2) + 's"><b>' + img('shield-red') + '</b></em>';   // 紅色版的護盾紋路
    }
    return tag;
  }

  // 魔法陣：每種屬性自己的魔法陣圖（使用者用 Nano Banana 生）＋那個屬性的粒子（2026-12-05 第六次：變化做多一點）
  //   火＝錐形噴射：隨機方向、隨機張開角度，一次噴一種火焰圖，下一次換方向、換圖（3 道同時、各自節奏）
  //   水＝水滴往隨機方向噴、有近有遠（可以超出魔法陣）＋漣漪一圈圈擴散＋水花像波浪一樣左右流過
  //   風＝螺旋（順時針、逆時針、大圈小圈）＋葉子被風吹過去
  //   土＝碎石炸開掉落（遠近、大小不同）＋石頭從下面冒上來再掉下去
  //   金＝更大範圍、大小差很多的金光閃爍＋兩顆大星芒慢慢轉
  function pimg(j, k, style) {
    return '<img class="pt" src="' + href('element-particles-' + (j * 4 + k % 4 + 1)) + '" alt="" style="' + style + '">';
  }
  function jetVars(r) {   // 火焰噴射這一次的方向、張開角度、用哪張圖
    return { ja: Math.round(r() * 360), sp: Math.round(10 + r() * 30), pic: 1 + Math.floor(r() * 4), dist: Math.round(220 + r() * 260) };
  }
  function magicHtml() {
    var r = rand(77), out = '<em class="mc">';
    ELEMENTS.forEach(function (e, j) {
      var pts = '', k, t;
      if (e === 'fire') {
        for (var q = 0; q < 3; q++) {
          var jv = jetVars(r), jt = 1.3 + r() * 0.9;
          pts += '<s class="jet" data-k="mjet" style="--ja:' + jv.ja + 'deg;--sp:' + jv.sp + 'deg;--jt:' + jt.toFixed(2) + 's;--jd:-' + (q * jt / 3).toFixed(2) + 's">';
          for (k = 0; k < 6; k++) {
            pts += '<img class="pt" src="' + href('element-particles-' + jv.pic) + '" alt="" style="--o:' + ((r() - 0.5) * 2).toFixed(2) + ';--s:' +
              (0.5 + r() * 0.9).toFixed(2) + ';--dist:' + Math.round(jv.dist * (0.6 + r() * 0.5)) + '%;--k:' + k + ';--hu:' + Math.round((r() - 0.5) * 30) + 'deg">';
          }
          pts += '</s>';
        }
      } else if (e === 'water') {
        for (k = 0; k < 9; k++) {
          t = 1.4 + r() * 1.4;
          pts += pimg(j, k, '--a:' + Math.round(r() * 360) + 'deg;--dist:' + Math.round(80 + r() * 380) + '%;--s:' + (0.5 + r() * 0.9).toFixed(2) + ';--hu:' +
            Math.round((r() - 0.5) * 36) + 'deg;--pt:' + t.toFixed(2) + 's;--pd:-' + (r() * t).toFixed(2) + 's');
        }
        for (k = 0; k < 3; k++) pts += '<u class="rp" style="--pd:-' + (k * 0.8).toFixed(1) + 's"></u>';
        for (k = 0; k < 2; k++) {
          pts += pimg(j, k + 1, 'animation-name:fx-wave;--dir:' + (k ? -1 : 1) + ';--s:' + (0.9 + r() * 0.5).toFixed(2) + ';--hu:0deg;--pt:' +
            (2.6 + r()).toFixed(2) + 's;--pd:-' + (k * 1.3).toFixed(1) + 's;--py:' + Math.round((r() - 0.5) * 200) + '%');
        }
      } else if (e === 'wind') {
        for (k = 0; k < 8; k++) {
          t = 1.2 + r() * 1.2;
          pts += pimg(j, k, '--a:' + Math.round(r() * 360) + 'deg;--dir:' + (r() < 0.5 ? -1 : 1) + ';--dist:' + Math.round(180 + r() * 260) + '%;--s:' +
            (0.5 + r() * 0.9).toFixed(2) + ';--hu:' + Math.round((r() - 0.5) * 36) + 'deg;--pt:' + t.toFixed(2) + 's;--pd:-' + (r() * t).toFixed(2) + 's');
        }
        for (k = 0; k < 3; k++) {
          pts += pimg(j, k, 'animation-name:fx-gust;--dir:' + (k % 2 ? -1 : 1) + ';--py:' + Math.round((r() - 0.5) * 300) + '%;--s:' + (0.7 + r() * 0.6).toFixed(2) +
            ';--hu:0deg;--pt:' + (1.8 + r()).toFixed(2) + 's;--pd:-' + (k * 0.7).toFixed(1) + 's');
        }
      } else if (e === 'earth') {
        for (k = 0; k < 9; k++) {
          t = 1.5 + r() * 1.1;
          pts += pimg(j, k, '--a:' + Math.round(r() * 360) + 'deg;--dist:' + Math.round(120 + r() * 260) + '%;--s:' + (0.45 + r() * 1.05).toFixed(2) + ';--hu:' +
            Math.round((r() - 0.5) * 30) + 'deg;--pt:' + t.toFixed(2) + 's;--pd:-' + (r() * t).toFixed(2) + 's');
        }
        for (k = 0; k < 2; k++) {
          pts += pimg(j, k, 'animation-name:fx-uprock;--px:' + Math.round((r() - 0.5) * 260) + '%;--s:' + (1 + r() * 0.6).toFixed(2) + ';--hu:0deg;--pt:' +
            (2 + r()).toFixed(2) + 's;--pd:-' + (k * 1.1).toFixed(1) + 's');
        }
      } else {
        for (k = 0; k < 12; k++) {
          t = 1 + r() * 1.4;
          pts += pimg(j, k, '--a:' + Math.round(r() * 360) + 'deg;--rr:' + Math.round(60 + r() * 420) + '%;--s:' + (0.5 + r() * 1.3).toFixed(2) + ';--hu:' +
            Math.round((r() - 0.5) * 24) + 'deg;--pt:' + t.toFixed(2) + 's;--pd:-' + (r() * t).toFixed(2) + 's');
        }
        for (k = 0; k < 2; k++) pts += '<img class="bigstar" src="' + href('princess-glow-1') + '" alt="" style="--pd:-' + (k * 1.5) + 's;--a:' + (k * 180 + 40) + 'deg">';
      }
      out += '<b class="el-' + e + '" style="--j:' + j + '">' + img('magic-sigils-' + (j + 1), 'sg') + pts + '</b>';
    });
    return out + '</em>';
  }

  // kind：catalog 裡 fx 商品的 look.kind；不認得就不畫。backed：後面那層已經用 back() 畫了；ctx：角色的型態（見 chestOf）
  function layer(kind, backed, ctx) {
    var K = KINDS[kind];
    if (!K) return '';
    backed = !!(backed && K.back);
    if (backed && K.backOnly) return '';
    var chest = chestOf(ctx);
    // 能量核心：機器人在胸口的燈；車子（駕駛艙每台位置都不一樣）放畫面中間（2026-12-05 使用者：完全沒特效太奇怪）
    var o = K.core ? (chest || [50, 50]) : (K.missile === 'radar' && chest ? chest : LOCK_HOME);
    var r = rand(seedOf(kind)), out = '';
    if (K.magic) out += magicHtml();
    if (K.missile === 'radar') out += '<em class="radar"><b></b></em><b class="rc" style="--ox:' + o[0] + '%;--oy:' + o[1] + '%">' + img('mecha-glow-11') + '</b>';   // 整個畫面的雷達＋出發點的鎖定標
    if (K.big && (!backed || K.keepBig)) {   // 一張大的（極光、光芒、護盾）：--x/--y 中心、--w 寬
      out += '<em style="--x:' + K.big[1] + '%;--y:' + K.big[2] + '%;--w:' + K.big[3] + '%"><b>' + img(K.big[0]) + '</b></em>';
    }
    var n = K.n + (!backed && K.nBack ? K.nBack : 0);   // 原本畫風沒有後面那層，全部畫前面
    for (var i = 0; i < n; i++) out += piece(kind, i, r, o);
    return '<span class="fx fx-' + kind + (backed ? ' split' : '') + '" data-ox="' + o[0] + '" data-oy="' + o[1] + '" style="--cx:' + o[0] + '%;--cy:' + o[1] +
      '%" aria-hidden="true">' + out + '</span>';
  }

  function hasBack(kind) { return !!(KINDS[kind] && KINDS[kind].back); }

  // SVG 的 <image>：中心 (cx, cy)、寬 w（848×1264 畫布的座標）
  function simg(part, cx, cy, w, extra) {
    var h = w * (RATIO[part] || 1);
    return '<image href="' + href(part) + '" x="' + n1(cx - w / 2) + '" y="' + n1(cy - h / 2) + '" width="' + n1(w) + '" height="' + n1(h) + '"' +
      (extra || '') + '/>';
  }
  function at(spec) { return [spec[1] / 100 * W, spec[2] / 100 * H, spec[3] / 100 * W]; }
  // 閃電的 <image>：左上角在 (x, y)，繞左上角轉
  function boltImg(part, p) {
    var x = p.x / 100 * W, y = p.y / 100 * H, w = p.w / 100 * W;
    return '<image href="' + href(part) + '" x="' + n1(x) + '" y="' + n1(y) + '" width="' + n1(w) + '" height="' + n1(w * (RATIO[part] || 1)) +
      '" transform="rotate(' + p.rot.toFixed(1) + ' ' + n1(x) + ' ' + n1(y) + ')" opacity="' + p.v + '"/>';
  }

  // 流星：圖轉到這一顆的方向（繞中心）；外層 <g> 的 --mx／--my 是飛多遠（CSS 動畫用）
  function meteorG(kind, part, p, t, d) {
    var cx = p.x / 100 * W, cy = p.y / 100 * H, rad = p.ang * Math.PI / 180;
    return '<g class="fxb-meteor" data-k="' + kind + '" style="--mx:' + n1(-p.len * Math.cos(rad)) + 'px;--my:' + n1(p.len * Math.sin(rad)) +
      'px;animation-duration:' + t.toFixed(2) + 's;animation-delay:-' + d.toFixed(2) + 's">' +
      simg(part, cx, cy, p.w / 100 * W, ' transform="rotate(' + (p.ang - 33).toFixed(1) + ' ' + n1(cx) + ' ' + n1(cy) + ')"') + '</g>';
  }

  // 角色後面那一層（SVG 片段）
  function back(kind) {
    var K = KINDS[kind];
    if (!K || !K.back) return '';
    var B = K.back, out = '', c, r = rand(seedOf(kind) + 1), i, p, part, t;
    if (B.rays) { c = at(B.rays); out += simg(B.rays[0], c[0], c[1], c[2], ' class="fxb-rays"'); }
    if (B.aurora) {   // 彩虹極光：兩層各兩張接在一起往旁邊流（一層往左、一層往右），接縫重疊 4 點才不會有細線；拉高 1.6 倍範圍大一點
      var aw = 2 * W, ah = aw * RATIO.aurora * 1.6;
      [[-0.04 * H, 'fxb-aurora'], [0.2 * H, 'fxb-aurora fxb-aurora2']].forEach(function (L) {
        out += '<g class="' + L[1] + '">' + [0, aw - 4].map(function (x0) {
          return '<image href="' + href('aurora') + '" x="' + n1(x0) + '" y="' + n1(L[0]) + '" width="' + n1(aw) + '" height="' + n1(ah) +
            '" preserveAspectRatio="none"/>';
        }).join('') + '</g>';
      });
    }
    if (B.meteor) {   // 每顆速度、方向、距離都不同，起點時間平均分開（不會一起出現一起消失）
      for (i = 0; i < K.n; i++) {
        part = K.parts[i % K.parts.length]; p = place(K, i, r, part); t = between(r, K.t);
        out += meteorG(kind, part, p, t, (i / K.n + r() * 0.08) * t);
      }
    }
    if (B.firework) {   // 每跑完一輪換位置（respawn）；一開始前三朵馬上炸開
      for (i = 0; i < K.n; i++) {
        part = K.parts[i % K.parts.length]; p = place(K, i, r, part); t = between(r, K.t);
        var d = i < 3 ? 0.35 + i * 0.12 : i * 0.42;
        out += '<g class="fxb-boom" data-k="' + kind + '" style="animation-duration:' + t.toFixed(2) +
          's;animation-delay:-' + d.toFixed(2) + 's">' + simg(part, p.x / 100 * W, p.y / 100 * H, p.w / 100 * W) + '</g>';
      }
    }
    if (B.bolt) {   // 閃電：大部分在機器人後面（前面那層最多 2 道，不會擋到臉）
      for (i = 0; i < K.nBack; i++) {
        part = K.parts[i % K.parts.length]; p = place(K, i, r, part); t = between(r, K.t);
        out += '<g class="fxb-bolt" data-k="' + kind + '" style="animation-duration:' + t.toFixed(2) + 's;animation-delay:-' + (r() * t).toFixed(2) + 's">' +
          boltImg(part, p) + '</g>';
      }
    }
    if (B.badge) {   // 勳章轉到後面那一半：和前面那層同一套動畫（傾斜、左右、上下、前後），只是透明度相反
      K.spot.forEach(function (sp, j) {
        part = K.parts[j % K.parts.length];
        var bw = K.size[0] / 100 * W, cx = sp[0] / 100 * W, cy = sp[1] / 100 * H + bw * (RATIO[part] || 1) / 2, s = BADGE_SEC[j], dd = j / K.n * 2 * s;
        out += '<g transform="translate(' + n1(cx) + ' ' + n1(cy) + ') rotate(' + BADGE_TILT[j] + ')">' +
          '<g class="fxb-orbx" style="animation-duration:' + s + 's;animation-delay:-' + dd.toFixed(2) + 's">' +
          '<g class="fxb-bob" style="animation-duration:' + (s / 1.5).toFixed(2) + 's;animation-delay:-' + dd.toFixed(2) + 's">' +
          simg(part, 0, 0, bw, ' class="fxb-orby" style="--tilt:' + BADGE_TILT[j] + 'deg;animation-duration:' + s + 's;animation-delay:-' +
            (dd + s / 2).toFixed(2) + 's"') + '</g></g></g>';
      });
    }
    // 外層用 fxbk-（不能用 fxb-<kind>：會和流星 .fxb-meteor、閃電 .fxb-bolt 的動畫同名，整群一起出現一起消失）
    return '<g class="fxb fxbk-' + kind + '" aria-hidden="true">' + out + '</g>';
  }

  // 跑完一輪：換新的位置、大小（這時候零件是透明的，看不出來跳）
  function respawn(el) {
    var kind = el.getAttribute('data-k'), K = KINDS[kind];
    if (kind === 'mjet') {   // 火焰噴射：換方向、張開角度、換一張火焰圖
      var jv = jetVars(Math.random);
      el.style.setProperty('--ja', jv.ja + 'deg'); el.style.setProperty('--sp', jv.sp + 'deg');
      [].forEach.call(el.querySelectorAll('img'), function (im) { im.setAttribute('src', href('element-particles-' + jv.pic)); });
      return;
    }
    if (!K || K.spot) return;
    if (el.tagName.toLowerCase() === 'g') {   // 後面那層（SVG）的煙火、流星、閃電
      var im = el.querySelector('image'), part = im.getAttribute('href').split('/').pop().split('.')[0], p = place(K, 0, Math.random, part);
      if (K.pos === 'meteor') {
        var mw = p.w / 100 * W, mh = mw * (RATIO[part] || 1), mx = p.x / 100 * W, my = p.y / 100 * H, rad = p.ang * Math.PI / 180;
        im.setAttribute('x', n1(mx - mw / 2)); im.setAttribute('y', n1(my - mh / 2)); im.setAttribute('width', n1(mw)); im.setAttribute('height', n1(mh));
        im.setAttribute('transform', 'rotate(' + (p.ang - 33).toFixed(1) + ' ' + n1(mx) + ' ' + n1(my) + ')');
        el.style.setProperty('--mx', n1(-p.len * Math.cos(rad)) + 'px'); el.style.setProperty('--my', n1(p.len * Math.sin(rad)) + 'px');
        return;
      }
      if (K.pos === 'bolt') {
        var bx = n1(p.x / 100 * W), by = n1(p.y / 100 * H), bw = p.w / 100 * W;
        im.setAttribute('x', bx); im.setAttribute('y', by); im.setAttribute('width', n1(bw)); im.setAttribute('height', n1(bw * (RATIO[part] || 1)));
        im.setAttribute('transform', 'rotate(' + p.rot.toFixed(1) + ' ' + bx + ' ' + by + ')'); im.setAttribute('opacity', p.v);
        return;
      }
      var w = p.w / 100 * W, h = w * (RATIO[part] || 1);
      im.setAttribute('x', n1(p.x / 100 * W - w / 2)); im.setAttribute('y', n1(p.y / 100 * H - h / 2));
      im.setAttribute('width', n1(w)); im.setAttribute('height', n1(h));
      return;
    }
    var src = el.querySelector('img'), prt = src ? src.getAttribute('src').split('/').pop().split('.')[0] : '', np = place(K, 0, Math.random, prt);
    vars(np).split(';').forEach(function (kv) { var a = kv.split(':'); el.style.setProperty(a[0], a[1]); });
    if (K.missile) {   // 跟著這顆飛彈的鎖定標／護盾亮的地方也一起換
      var root = el.parentNode, o = root && root.getAttribute && root.getAttribute('data-ox') !== null ? [+root.getAttribute('data-ox'), +root.getAttribute('data-oy')] : null;
      var n = +el.getAttribute('data-n'), c = companion(K, np, n, o);
      [].forEach.call(el.parentNode ? el.parentNode.querySelectorAll('[data-n="' + n + '"]:not(i)') : [], function (mate) {
        for (var key in c) mate.style.setProperty(key, c[key]);
      });
    }
    if (K.core) el.setAttribute('class', 'lv' + np.lv);   // 換等級：動畫名字換了會從頭開始（剛好在一輪結束時）
    if (K.slash) [].forEach.call(el.querySelectorAll('.st'), function (im, k) {
      var st = strokeStyle(np.path, k);
      for (var n in st) im.style.setProperty(n, st[n]);
    });
    if (K.digits) el.querySelector('b').innerHTML = digitsHtml(Math.random);
  }
  // 只看每種特效「主要」的那個動畫，一輪只換一次
  var MAIN = { 'fx-fall': 1, 'fx-rise': 1, 'fx-bubble': 1, 'fx-twinkle': 1, 'fx-boom': 1, 'fx-meteor-b': 1, 'fx-strike': 1, 'fx-strike-b': 1,
    'fx-missile': 1, 'fx-missile-slow': 1, 'fx-slashfade': 1, 'fx-rain': 1, 'fx-jetcycle': 1, 'fx-cc1': 1, 'fx-cc2': 1, 'fx-cc3': 1 };
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('animationiteration', function (e) {
      if (!MAIN[e.animationName]) return;
      var el = e.target;
      if (el && el.getAttribute && !el.getAttribute('data-k')) el = el.parentNode;   // 瞄準鎖定的動畫在裡面的 <img>
      if (el && el.getAttribute && el.getAttribute('data-k')) respawn(el);
    }, true);
  }

  return { KINDS: KINDS, ELEMENTS: ELEMENTS, SLASH_MAX: SLASH_MAX, CHEST: CHEST, _test: { place: place, companion: companion }, layer: layer, back: back, hasBack: hasBack, respawn: respawn };
})();
if (typeof module !== 'undefined') module.exports = Fx;

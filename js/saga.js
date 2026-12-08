/* 主線故事「算盤王國保衛戰」（2026-11-27）：序章、每一區的勝利故事、亂亂怪的圖。
 * 故事頁格式同 lessons.js 的 story；{hero} 會換成孩子選的角色（公主／王子／變身戰士）；
 * who: 'hero' 旁邊放主角的頭像、who: 'boss1' 等放壞蛋（MONSTERS 的 key）。 */
var Saga = (function () {
  var HERO_NAME = { princess: '公主', prince: '王子', truck: '變身戰士' };

  var PROLOGUE = [
    { text: '很久很久以前，有一個「算盤王國」。數字精靈們住在算盤上，每天幫大家算數學。', abacus: 7, glow: 'active' },
    { text: '有一天，搗蛋的亂亂怪跑來了！牠把數字全部弄亂，還把精靈們都關起來。', who: 'king' },
    { text: '國王好著急：「誰能救救我們的精靈？」' },
    { text: '這時候，{hero}站了出來：「交給我吧！」', who: 'hero' },
    { text: '要打敗亂亂怪，就要學會算盤的魔法。每學會一招，就能救出更多精靈！', who: 'hero' },
    { text: '第一站是「精靈村」。小英雄，出發吧！', who: 'hero' }
  ];

  // 每一區全部過關後播一次（地圖上「故事」按鈕可以再看）
  var OUTROS = {
    1: [
      { text: '小亂怪被打敗，逃走了！精靈村的精靈全部救出來了！', who: 'boss1' },
      { text: '精靈們一起歡呼：「謝謝{hero}！」', who: 'hero' },
      { text: '可是亂亂怪逃到了「彩虹森林」，還把更多的精靈關在那裡。', who: 'king' },
      { text: '彩虹森林的數字比較大，要請十位的隊長幫忙。{hero}，我們繼續前進！', who: 'hero' }
    ],
    2: [
      { text: '大亂怪被打敗了！彩虹森林的精靈全部救出來了！', who: 'boss2' },
      { text: '森林變回漂亮的彩虹顏色，精靈們一起說：「謝謝{hero}！」', who: 'hero' },
      { text: '亂亂怪又逃走了，這次牠躲進了「星星城堡」。下一站，星星城堡見！', who: 'king' }
    ],
    3: [
      { text: '亂亂將軍被打敗了！{hero}打開最高的塔，救出了精靈國王！', who: 'hero' },
      { text: '精靈國王說：「謝謝你，小英雄！請跟我回星光王宮吧！」' },
      { text: '可是亂亂怪偷偷溜進王宮，把寶庫的數字全部弄亂了。', who: 'king' },
      { text: '寶庫的數字好大，要用到三位數。下一站，星光王宮！', who: 'hero' }
    ],
    4: [
      { text: '亂亂騎士被打敗了！王宮的寶物全部救回來了！', who: 'boss4' },
      { text: '精靈國王頒給{hero}一枚星光勳章：「你已經是 6 級的小英雄了！」', who: 'hero' },
      { text: '亂亂怪又逃走了，這次牠躲進了「乘法王國」。下一個冒險，敬請期待！', who: 'king' }
    ],
    // 2026-12-02 第五區加了 5b（用算盤算乘法）：整區全過才播，看過舊版（九九怪）的也再播一次新的（OUTRO_KEY）
    5: [
      { text: '乘乘怪被打敗了！乘法王國的精靈全部救出來了！', who: 'boss9' },
      { text: '精靈國王頒給{hero}一枚算盤乘法勳章：「九九和算盤乘法，你都會了！」', who: 'hero' },
      { text: '亂亂怪又逃走了，這次牠躲進了「魔王塔」。下一個冒險，敬請期待！', who: 'king' }
    ],
    // 第六區魔王塔（2026-12-05）：三層（九九除法、算盤除法、大數乘法）全過才播
    6: [
      { text: '除除怪、減減怪、大乘怪都被打敗了！魔王塔三層的精靈全部救出來了！', who: 'boss13' },
      { text: '精靈國王說：「{hero}，大數的乘法和除法你都會了，可以去考真的乘算、除算檢定了！」', who: 'hero' },
      { text: '亂亂怪從塔頂飛走了，這次牠躲進了「魔王城」。下一站，魔王城！', who: 'king' }
    ],
    // 第七區魔王城（2026-12-06）：除法、乘法兩邊全過才播
    7: [
      { text: '大除怪和巨乘怪都被打敗了！魔王城的城門打開了！', who: 'boss15' },
      { text: '精靈國王說：「{hero}，商三位數的除法、三位數乘兩位數，你都會了！」', who: 'hero' },
      { text: '亂亂怪又逃走了。下一個冒險，敬請期待！', who: 'king' }
    ],
    // 心算第一區（2026-11-28）
    101: [
      { text: '夢魔被打敗了！大家都想起腦中的算盤了！', who: 'boss5' },
      { text: '精靈長老說：「{hero}，你已經練出腦中的算盤，是心算 13 級的小英雄了！」', who: 'hero' },
      { text: '可是亂亂怪還藏著更難的心算題目。下一站，雲上花園！', who: 'king' }
    ],
    102: [
      { text: '雲霧巨人被打敗了！雲散開，雲上花園的花全部開了！', who: 'boss6' },
      { text: '精靈長老說：「{hero}，你已經是心算 10 級的小英雄了！」', who: 'hero' },
      { text: '亂亂怪又逃走了，這次牠躲到「彩虹天空」。下一站，彩虹天空！', who: 'king' }
    ],
    103: [
      { text: '雷電怪被打敗了！雷停了，彩虹天空又出現漂亮的彩虹！', who: 'boss8' },
      { text: '精靈長老說：「{hero}，你已經會兩位數的心算，是心算 7 級的小英雄了！」', who: 'hero' },
      { text: '亂亂怪又逃走了，這次牠躲到「流星銀河」。下一站，流星銀河！', who: 'king' }
    ],
    // 心算第四區（2026-12-05）
    104: [
      { text: '流星怪被打敗了！流星停下來，變成滿天亮晶晶的星星！', who: 'boss10' },
      { text: '精靈長老說：「{hero}，8 口的心算你都會了，是心算 6 級的小英雄了！」', who: 'hero' },
      { text: '亂亂怪又逃走了。下一個冒險，敬請期待！', who: 'king' }
    ]
  };

  // 💎 大星星（2026-12-01）：第一次有 10 顆星星時播一次。gems: n 畫 n 顆星星換算的圖，trade: true 畫「10 顆換 1 顆」
  var GEM_STORY = [
    { text: '哇！{hero}已經有 10 顆星星了！星星越來越多，一顆一顆數好辛苦喔。', who: 'hero' },
    { text: '還記得算盤嗎？個位的小精靈滿 10 個，就換成十位的 1 個隊長。', abacus: 10, glow: 'active' },
    { text: '星星也一樣！10 顆小星星，可以換成 1 顆鑽石。', gems: 10, trade: true },
    { text: '47 顆星星，就是 4 顆鑽石和 7 顆小星星。', gems: 47 },
    { text: '星星越存越多，就可以去更衣室換漂亮的東西喔！', who: 'hero' }
  ];

  // 亂亂怪一家（原創）：圓滾滾的小怪物，顏色和角不一樣。king＝亂亂怪本人（戴歪掉的皇冠）
  var MONSTERS = {
    king: { body: '#8e44c9', dark: '#5e2a8c', belly: '#c79bea', horns: 2, crown: true },
    boss1: { body: '#4aa0e0', dark: '#2a6a9e', belly: '#a9d6f5', horns: 1 },
    boss2: { body: '#46b26b', dark: '#2a7a45', belly: '#a6e2b9', horns: 2, big: true },
    boss3: { body: '#e0663a', dark: '#9a3a1a', belly: '#f6c09a', horns: 0, big: true, helmet: true },  // 亂亂將軍
    boss4: { body: '#5b6fd6', dark: '#2f3c8f', belly: '#b9c4f5', horns: 2, big: true, helmet: true },  // 亂亂騎士
    boss5: { body: '#b77de0', dark: '#6b3a96', belly: '#e8cff7', horns: 1, big: true },   // 夢魔（心算第一區）
    boss6: { body: '#8fa6c4', dark: '#4f6683', belly: '#e4ecf6', horns: 0, big: true },   // 雲霧巨人（心算第二區）
    boss7: { body: '#f0a830', dark: '#a8680c', belly: '#fde2a8', horns: 2, big: true, helmet: true },  // 九九怪（乘法王國）
    boss8: { body: '#f6d33c', dark: '#a8860c', belly: '#fff6c2', horns: 1, big: true },  // 雷電怪（心算第三區）
    boss9: { body: '#3fbfae', dark: '#1f7a6e', belly: '#bff0e8', horns: 2, big: true, helmet: true },   // 乘乘怪（5b 用算盤算乘法）
    boss10: { body: '#3b3f9e', dark: '#1d1f5e', belly: '#d6ccff', horns: 1, big: true, helmet: true },   // 流星怪（心算第四區，2026-12-05）
    boss11: { body: '#d64a7a', dark: '#8c2348', belly: '#ffd0e0', horns: 2, big: true },   // 除除怪（魔王塔第一層，2026-12-05）
    boss12: { body: '#7a8c2e', dark: '#4a561a', belly: '#e2ecb8', horns: 1, big: true, helmet: true },   // 減減怪（魔王塔第二層 算盤除法）
    boss13: { body: '#c0392b', dark: '#7a1f16', belly: '#f6c4bd', horns: 2, big: true, helmet: true, crown: true },   // 大乘怪（魔王塔頂 乘算 7 級）
    boss14: { body: '#2c7a7b', dark: '#174a4b', belly: '#b8ecec', horns: 2, big: true, helmet: true },   // 大除怪（魔王城 除算 7 級，2026-12-06）
    boss15: { body: '#6b2fa3', dark: '#3e1866', belly: '#e0c8f7', horns: 2, big: true, helmet: true, crown: true }   // 巨乘怪（魔王城 乘算 6 級）
  };

  function monster(key, id) {
    var m = MONSTERS[key] || MONSTERS.king;
    id = String(id || key).replace(/[^\w-]/g, '');
    var horn = function (x, dir) {
      return '<path d="M' + x + ' 52 Q' + (x + dir * 10) + ' 22 ' + (x + dir * 20) + ' 18 Q' + (x + dir * 12) + ' 34 ' + (x + dir * 14) + ' 56Z" fill="#f2d16b" stroke="#b8962e" stroke-width="2"/>';
    };
    var out = '<svg viewBox="0 0 120 120" class="monster" role="img" aria-label="亂亂怪"><defs>' +
      '<radialGradient id="' + id + 'mb" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#ffffff" stop-opacity=".35"/>' +
      '<stop offset=".5" stop-color="' + m.body + '" stop-opacity="0"/></radialGradient></defs>';
    if (m.horns === 2) out += horn(34, -1) + horn(86, 1);
    else if (m.horns === 1) out += horn(52, 1);
    out += '<path d="M60 30 C' + (m.big ? '104 30 110 62 106 88' : '98 30 104 62 100 88') + ' Q98 108 60 108 Q22 108 ' + (m.big ? '14 88 C10 62 16 30' : '20 88 C16 62 22 30') + ' 60 30Z" fill="' + m.body + '" stroke="' + m.dark + '" stroke-width="3"/>' +
      '<path d="M60 30 C98 30 104 62 100 88 Q98 108 60 108 Q22 108 20 88 C16 62 22 30 60 30Z" fill="url(#' + id + 'mb)"/>' +
      '<ellipse cx="60" cy="84" rx="24" ry="18" fill="' + m.belly + '"/>' +
      // 眼睛（一大一小，看起來調皮）
      '<ellipse cx="46" cy="58" rx="11" ry="12" fill="#fff" stroke="' + m.dark + '" stroke-width="2"/><ellipse cx="76" cy="60" rx="8" ry="9" fill="#fff" stroke="' + m.dark + '" stroke-width="2"/>' +
      '<circle cx="48" cy="60" r="5" fill="#2a1a3a"/><circle cx="77" cy="61" r="4" fill="#2a1a3a"/><circle cx="50" cy="57" r="1.8" fill="#fff"/><circle cx="78" cy="59" r="1.4" fill="#fff"/>' +
      '<path d="M34 44 L54 50 M70 52 L86 46" stroke="' + m.dark + '" stroke-width="3" stroke-linecap="round"/>' +
      // 壞壞的笑＋小尖牙
      '<path d="M44 76 Q60 90 78 74" stroke="#2a1a3a" stroke-width="3" fill="#7a2240" stroke-linejoin="round"/>' +
      '<path d="M50 79 L53 85 L56 81Z M66 81 L69 85 L71 78Z" fill="#fff"/>' +
      // 小手
      '<path d="M20 78 Q8 72 10 62 M100 78 Q112 72 110 62" stroke="' + m.dark + '" stroke-width="6" fill="none" stroke-linecap="round"/>';
    if (m.helmet) out += '<path d="M24 50 Q26 18 60 16 Q94 18 96 50 Q78 40 60 40 Q42 40 24 50Z" fill="#8a96a8" stroke="#4a5262" stroke-width="2.5"/>' +
      '<path d="M60 16 L60 40" stroke="#4a5262" stroke-width="3"/><path d="M52 18 Q60 -4 68 18Z" fill="#d6334b" stroke="#8a1a2a" stroke-width="2"/>';
    if (m.crown) out += '<path d="M44 34 L46 14 L54 26 L62 10 L68 26 L78 16 L76 36Z" fill="#ffd45c" stroke="#b8962e" stroke-width="2" transform="rotate(-12 60 26)"/>';
    return out + '</svg>';
  }

  function heroName(ch) { return HERO_NAME[ch] || '小英雄'; }
  function fill(text, ch) { return String(text || '').replace(/\{hero\}/g, heroName(ch)); }

  // 還沒看過的故事：序章、已經完成的區的勝利故事（done(world) 回傳那一區是否全部過關）
  // stars：現在的星星數，滿 10 顆還沒看過大星星故事就加進去
  var OUTRO_KEY = { 5: 'w5b' };   // 勝利故事改版過的區：用新的 key，看過舊版的也會播新版
  function outroKey(w) { return OUTRO_KEY[w] || 'w' + w; }
  function pending(seen, done, stars) {
    seen = seen || {};
    var out = [], keys = [];
    if (!seen.prologue) { out = out.concat(PROLOGUE); keys.push('prologue'); }
    Object.keys(OUTROS).forEach(function (w) {
      if (!seen[outroKey(w)] && done(Number(w))) { out = out.concat(OUTROS[w]); keys.push(outroKey(w)); }
    });
    if (!seen.gem && stars >= 10) { out = out.concat(GEM_STORY); keys.push('gem'); }
    return { pages: out, keys: keys };
  }

  // 地圖上「故事」按鈕：從頭看到目前進度
  function soFar(done) {
    var out = PROLOGUE.slice();
    Object.keys(OUTROS).forEach(function (w) { if (done(Number(w))) out = out.concat(OUTROS[w]); });
    return out;
  }

  return { PROLOGUE: PROLOGUE, OUTROS: OUTROS, GEM_STORY: GEM_STORY, MONSTERS: MONSTERS, monster: monster, heroName: heroName, fill: fill,
           pending: pending, outroKey: outroKey, soFar: soFar };
})();
if (typeof module !== 'undefined') module.exports = Saga;

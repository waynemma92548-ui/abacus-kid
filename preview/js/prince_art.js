/* 新畫風王子（2026-12-04）：Antigravity 生的圖，切成圖層（art_src/tools/prince_split.py、build_prince.py），用 SVG <image> 疊起來。
 * 圖層順序：舞台 → 披風後面 → 後面頭髮 → 身體 → 衣服 → 靴子 → 披風扣環 → 前面頭髮 → 頭飾 → 手上的東西
 * 靴子疊在衣服上面（褲管塞進靴子裡）；髮色只有咖啡色的圖，其他顏色用 SVG 濾鏡換；拿東西時素體張開的手用遮罩擦掉。
 * 介面和 prince.js 一樣（svg、cropFor），heroes.js 依設定選用哪一種。舞台和公主共用 art/princess/stage-*。 */
var PrinceArt = (function () {
  var node = typeof module !== 'undefined' && typeof require === 'function';
  var ST = node ? require('./store.js') : Store;
  var ART = node ? require('./prince_art_data.js') : PRINCE_ART;
  var STAGE = node ? require('./princess_art_data.js') : PRINCESS_ART;
  var DIR = 'art/prince/', VER = '1', W = 848, H = 1264;
  var BROWN = 0.455;   // 咖啡色頭髮的平均亮度（換色時當基準）

  // 小圖的取景範圍（848×1264 畫布）
  var CROPS = {
    full: [0, 0, W, H], upper: [150, 40, 600, 640], head: [270, 10, 400, 400], face: [320, 130, 270, 270],
    hand: [480, 40, 400, 400], shoes: [250, 900, 380, 380]
  };

  function img(dir, r, key, extra) {
    if (!r) return '';
    return '<image href="' + dir + key + '.webp?v=' + VER + '" x="' + r[0] + '" y="' + r[1] + '" width="' + r[2] + '" height="' + r[3] + '"' +
      (extra || '') + '/>';
  }
  function layer(key, extra) { return img(DIR, ART[key], key, extra); }

  // 咖啡色 → 目標髮色：先算亮度，再乘上「目標色 ÷ 咖啡色亮度」，明暗層次保留
  function tintFilter(id, hex) {
    var c = [1, 3, 5].map(function (i) { return parseInt(hex.substr(i, 2), 16) / 255 / BROWN; });
    var row = function (k) { return [0.3 * k, 0.59 * k, 0.11 * k, 0, 0].map(function (v) { return v.toFixed(3); }).join(' '); };
    return '<filter id="' + id + 'tint" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="' +
      row(c[0]) + ' ' + row(c[1]) + ' ' + row(c[2]) + ' 0 0 0 1 0"/></filter>';
  }

  function svg(wear, id, crop) {
    id = String(id || 'pa').replace(/[^\w-]/g, '');
    var def = ST.defaultWear('prince');
    var pick = function (slot) {
      var v = wear && slot in wear ? wear[slot] : def[slot];
      return v ? ST.item(v) : null;
    };
    var style = (pick('style') || ST.item(def.style)).id, hair = pick('hair') || ST.item(def.hair);
    var stage = pick('stage'), hand = pick('hand'), cape = pick('cape');
    var defs = '', tint = '';
    if (hair.id !== 'pr-hair-brown') { defs += tintFilter(id, hair.look.c); tint = ' filter="url(#' + id + 'tint)"'; }
    var erase = hand ? 'erase-' + hand.id.replace('pr-hand-', '') : null, mask = '';
    if (erase && ART[erase]) {
      defs += '<mask id="' + id + 'hand" maskUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '">' +
        '<rect width="' + W + '" height="' + H + '" fill="#fff"/>' + layer(erase) + '</mask>';
      mask = ' mask="url(#' + id + 'hand)"';
    }
    var p = [];
    if (stage && STAGE[stage.id]) p.push(img('art/princess/', STAGE[stage.id], stage.id, ' preserveAspectRatio="xMidYMid slice"'));
    else p.push('<rect width="' + W + '" height="' + H + '" fill="#e6efff"/>');
    p.push('<!--fxb-->');   // 舞台特效「角色後面」那一層插在這裡（app.js withFx，2026-12-04）
    if (cape) p.push(layer(cape.id + '-back'));
    p.push(layer(style + '-back', tint));
    p.push(layer('base', mask));
    ['outfit', 'shoes'].forEach(function (s) { var it = pick(s); if (it) p.push(layer(it.id)); });
    if (cape) p.push(layer(cape.id + '-front'));
    p.push(layer(style + '-front', tint));
    var head = pick('head');
    if (head) p.push(layer(head.id));
    if (hand) p.push(layer(hand.id));
    var box = CROPS[crop] || CROPS.full;
    return '<svg viewBox="' + box.join(' ') + '"' + (crop && crop !== 'full' ? ' preserveAspectRatio="xMidYMin slice"' : '') +
      ' class="princess art" role="img" aria-label="王子">' + (defs ? '<defs>' + defs + '</defs>' : '') + p.join('') + '</svg>';
  }

  function cropFor(slot) {
    return { head: 'head', style: 'upper', hair: 'face', hand: 'hand', shoes: 'shoes', cape: 'full' }[slot] || 'full';
  }

  // 每一個王子商品都要有圖（測試用）
  function hasArt(itemId) { return !!(ART[itemId] || ART[itemId + '-back'] || ART[itemId + '-front']); }

  return { svg: svg, cropFor: cropFor, hasArt: hasArt, CROPS: CROPS };
})();
if (typeof module !== 'undefined') module.exports = PrinceArt;

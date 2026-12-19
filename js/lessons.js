/* 課程設定（資料）＋出題。以後加 20 以內、乘除，只要在 LESSONS 加新的一筆；
 * 新題型（type）才需要在 app.js 加對應的畫面。
 *
 * type：set＝聽數字撥珠、read＝看珠子選數字、calc＝加減計算
 * calc 的出題條件：ops 運算、max 答案和數字上限、require 一定要用到的方法、allow 只能用到的方法
 *   方法：direct 直接撥、five 五的好朋友、ten 十的好朋友（require 可以給陣列＝每一題都要同時用到）
 *   minA：第一個數字最小是多少、minB／maxB：第二個數字最小／最大、minAns：答案最小是多少、mult：兩個數字都是它的倍數（整十）
 */
var Lessons = (function () {
  var AB = (typeof module !== 'undefined' && typeof require === 'function') ? require('./abacus.js') : Abacus;

  // emblem：勳章牆的區域徽章圖案（2026-12-01）
  var WORLDS = [
    { id: 1, title: '十以內', note: '第一區', place: '精靈村', emblem: '🧚' },
    { id: 2, title: '二十以內', note: '第二區', place: '彩虹森林', emblem: '🌳' },
    { id: 3, title: '一百以內', note: '第三區', place: '星星城堡', emblem: '🏰' },
    { id: 4, title: '一千以內', note: '第四區', place: '星光王宮', emblem: '👑' },   // 2026-11-28 珠算 6 級加減
    { id: 5, title: '乘法', note: '第五區', place: '乘法王國', emblem: '✖️' },
    { id: 6, title: '乘除', note: '第六區', place: '魔王塔', emblem: '🗼' },   // 2026-12-05 一層九九除法、二層算盤除法、三層大數乘法
    { id: 7, title: '乘除進階', note: '第七區', place: '魔王城', emblem: '🏯' },   // 2026-12-06 除算 7 級（商三位數）、乘算 6 級（共 5 位）
    // 2026-11-28 心算模式：自己的區域和級數（track: 'mental'），地圖上用「珠算／心算」切換
    { id: 101, title: '心算15～13級', note: '心算第一區', place: '夢境森林', track: 'mental', emblem: '🌙' },
    { id: 102, title: '心算12～10級', note: '心算第二區', place: '雲上花園', track: 'mental', emblem: '☁️' },
    { id: 103, title: '心算9～7級', note: '心算第三區', place: '彩虹天空', track: 'mental', emblem: '🌈' },
    { id: 104, title: '心算6級', note: '心算第四區', place: '流星銀河', track: 'mental', emblem: '🌠' }   // 2026-12-05 補上心算 6 級（模擬考已經到 6 級）
  ];

  // ---- 故事頁（2026-11-26：使用者覺得「五的好朋友」太突然，用小一聽得懂的故事說明「為什麼要這樣撥」）----
  // 一頁 = { text：畫面上的字＋語音念的內容，
  //          dots: [a, b] 手指圖（a 根彎下、b 根站著）、pairs: true 好朋友表、rule: 'add'|'sub' 口訣表、
  //          quiz: n 問「n 的好朋友是誰？」、
  //          abacus: 算盤顯示的數字、glow: 'active'|'upper'|'lower'|'free' 要亮的珠子、
  //          play: [步驟…] 從 abacus 開始一步一步撥（步驟格式同 abacus.js） }
  // 大精靈＝五珠（一個就是 5）、小精靈＝一珠（一個是 1）
  var STORY_FIVE_ADD = [
    { text: '我們先來認識「五的好朋友」。張開一隻手，有 5 根手指頭。', dots: [0, 5] },
    { text: '彎下 1 根手指，還有 4 根站著。1 和 4 合起來是 5，所以 1 和 4 是五的好朋友！', dots: [1, 4] },
    { text: '彎下 2 根手指，還有 3 根站著。2 和 3 合起來也是 5，2 和 3 也是五的好朋友！', dots: [2, 3] },
    { quiz: 4 },
    { quiz: 2 },
    { text: '算盤上，下面的一珠就像小精靈，一個代表 1。上面的五珠就像大精靈，一個大精靈就等於 5 個小精靈！', abacus: 5, glow: 'upper' },
    { text: '現在來算 3 加 4。算盤上已經住了 3 個小精靈。', abacus: 3, glow: 'active' },
    { text: '還要再來 4 個小精靈，可是下面只剩 1 個空位，住不下！怎麼辦呢？', abacus: 3, glow: 'free' },
    { text: '我們請大精靈下來幫忙！大精靈一個就是 5，可是我們只要 4 個，這樣多了 1 個。', abacus: 3, play: [{ rod: 0, u: 1, l: 0 }] },
    { text: '多了 1 個，就請 1 個小精靈回家。你看，1 就是 4 的好朋友喔！', abacus: 8, play: [{ rod: 0, u: 0, l: -1 }] },
    { text: '數數看：大精靈是 5，再加 2 個小精靈，就是 7。所以 3 加 4 等於 7！', abacus: 7, glow: 'active' },
    { text: '記住這句口訣：小精靈住不下的時候，就「加 5，再減掉它的好朋友」。', rule: 'add' }
  ];
  var STORY_FIVE_SUB = [
    { text: '還記得五的好朋友嗎？1 和 4 是好朋友，2 和 3 也是好朋友。', pairs: true },
    { quiz: 3 },
    { quiz: 1 },
    { text: '現在來算 6 減 3。算盤上是 6：1 個大精靈，再加 1 個小精靈。', abacus: 6, glow: 'active' },
    { text: '要走掉 3 個小精靈，可是只有 1 個小精靈，不夠走！', abacus: 6, glow: 'lower' },
    { text: '那就請大精靈回家吧！可是大精靈一個就是 5，比 3 多了 2 個。', abacus: 6, glow: 'upper' },
    { text: '所以大精靈回家之前，先請 2 個小精靈進來接班。2 就是 3 的好朋友喔！', abacus: 6, play: [{ rod: 0, u: 0, l: 2 }] },
    { text: '現在大精靈可以放心回家了。', abacus: 8, play: [{ rod: 0, u: -1, l: 0 }] },
    { text: '數數看，剩下 3 個小精靈，所以 6 減 3 等於 3！', abacus: 3, glow: 'active' },
    { text: '記住這句口訣：小精靈不夠走的時候，就「加上它的好朋友，再減 5」。', rule: 'sub' }
  ];

  // 十的好朋友：十位的一顆珠子＝精靈王國護衛隊隊長（簡稱隊長），一位隊長等於 10 個小精靈
  // （2026-11-27 使用者把「精靈公主」改名，避免和主角公主撞名）
  // dots/quiz 加上 total: 10 就是兩隻手 10 根手指；glow 'tens' 亮十位的珠子
  var STORY_TEN_ADD = [
    { text: '這一關要認識「十的好朋友」。張開兩隻手，總共有 10 根手指頭。', dots: [0, 10], total: 10 },
    { text: '彎下 3 根手指，還有 7 根站著。3 和 7 合起來是 10，所以 3 和 7 是十的好朋友！', dots: [3, 7], total: 10 },
    { text: '十的好朋友有：1 和 9、2 和 8、3 和 7、4 和 6，還有 5 和 5。', pairs: true, total: 10 },
    { quiz: 3, total: 10 },
    { quiz: 6, total: 10 },
    { text: '算盤左邊是十位。十位住的是「精靈王國護衛隊隊長」，我們叫他隊長。一位隊長就等於 10 個小精靈！', abacus: 10, glow: 'tens' },
    { text: '現在來算 7 加 3。個位已經有 7：1 個大精靈，加上 2 個小精靈。', abacus: 7, glow: 'active' },
    { text: '還要再來 3 個，可是個位最多只能放到 9，放不下！', abacus: 7, glow: 'free' },
    { text: '那就請十位的隊長來幫忙！隊長一個就是 10，可是我們只要加 3，所以要先請 3 的好朋友，7 個精靈回家。', abacus: 7, glow: 'active' },
    { text: '先請大精靈回家，大精靈是 5 個。', abacus: 7, play: [{ rod: 0, u: -1, l: 0 }] },
    { text: '再請 2 個小精靈回家，這樣 7 個都回家了。', abacus: 2, play: [{ rod: 0, u: 0, l: -2 }] },
    { text: '最後請十位的隊長來，隊長就是 10！', abacus: 0, play: [{ rod: 1, u: 0, l: 1 }] },
    { text: '數數看：十位有 1 位隊長，是 10；個位沒有精靈，是 0。所以 7 加 3 等於 10！', abacus: 10, glow: 'active' },
    { text: '記住這句口訣：個位放不下的時候，就「減掉它的好朋友，十位加 1」。', rule: 'tenAdd' }
  ];
  var STORY_TEN_SUB = [
    { text: '還記得十的好朋友嗎？1 和 9、2 和 8、3 和 7、4 和 6、5 和 5。', pairs: true, total: 10 },
    { quiz: 4, total: 10 },
    { quiz: 8, total: 10 },
    { text: '現在來算 10 減 4。算盤上是 10：十位有 1 位隊長，個位一個精靈都沒有。', abacus: 10, glow: 'active' },
    { text: '要走掉 4 個精靈，可是個位一個都沒有，不夠走！', abacus: 10 },
    { text: '那就請隊長回家吧！隊長一個就是 10，可是我們只要走 4 個，這樣多走了 6 個。', abacus: 10, glow: 'tens' },
    { text: '隊長先回家。', abacus: 10, play: [{ rod: 1, u: 0, l: -1 }] },
    { text: '多走了 6 個，就請 6 個精靈回到個位。先請大精靈來，大精靈是 5 個。', abacus: 0, play: [{ rod: 0, u: 1, l: 0 }] },
    { text: '再請 1 個小精靈來，5 加 1 就是 6。你看，6 就是 4 的好朋友喔！', abacus: 5, play: [{ rod: 0, u: 0, l: 1 }] },
    { text: '數數看，個位有 6 個，所以 10 減 4 等於 6！', abacus: 6, glow: 'active' },
    { text: '記住這句口訣：個位不夠走的時候，就「十位減 1，再加上它的好朋友」。', rule: 'tenSub' }
  ];

  // ---- 主線故事（2026-11-27）：每一關開頭接上「算盤王國保衛戰」，{hero}＝孩子選的角色 ----
  var STORY_W1_1 = [
    { text: '{hero}來到精靈村。村子裡的算盤，就是精靈們的家。', who: 'hero' },
    { text: '橫樑下面住著小精靈，一個小精靈代表 1。', abacus: 0, glow: 'free' },
    { text: '橫樑上面住著大精靈，一個大精靈就代表 5。', abacus: 0, glow: 'upper' },
    { text: '精靈要靠到中間的橫樑，才算出來幫忙。你看，這是 3。', abacus: 3, glow: 'active' },
    { text: '亂亂怪把數字藏起來了！仔細聽數字，把精靈撥到橫樑上，就能救出他們。', who: 'king' }
  ];
  var STORY_W1_2 = [
    { text: '亂亂怪把精靈排好隊，問{hero}：「你知道這是多少嗎？答不出來就不放人！」', who: 'king', abacus: 6 },
    { text: '別怕！先看大精靈有沒有靠到橫樑，有就是 5。', abacus: 6, glow: 'upper' },
    { text: '再數一數靠樑的小精靈，有 1 個。5 加 1，就是 6！', abacus: 6, glow: 'active' },
    { text: '答對了，精靈就會被放出來。{hero}，加油！', who: 'hero' }
  ];
  var STORY_W1_3 = [
    { text: '救出來的精靈要回家了！算盤上有 1 個小精靈，又來了 3 個。', abacus: 1, glow: 'active' },
    { text: '空位夠的時候，直接把 3 個小精靈撥上去就好。', abacus: 1, play: [{ rod: 0, u: 0, l: 3 }] },
    { text: '數數看，1 加 3 等於 4！', abacus: 4, glow: 'active' },
    { text: '{hero}說：「精靈越來越多了，太好了！」', who: 'hero' }
  ];
  var STORY_W1_4 = [
    { text: '亂亂怪又來搗蛋，想把精靈抓走！算盤上有 4 個小精靈，被抓走 3 個。', who: 'king', abacus: 4, glow: 'active' },
    { text: '要走的精靈都在橫樑上，直接撥下來。', abacus: 4, play: [{ rod: 0, u: 0, l: -3 }] },
    { text: '剩下 1 個，所以 4 減 3 等於 1。', abacus: 1, glow: 'active' },
    { text: '別擔心，{hero}一定會把他們救回來！', who: 'hero' }
  ];
  var STORY_W1_8 = [
    { text: '亂亂怪派出手下「小亂怪」，守住精靈村的大門！', who: 'boss1' },
    { text: '小亂怪會出各種題目。想一想，要直接撥、用五的好朋友，還是十的好朋友。' },
    { text: '答對越多題，小亂怪就越快逃走。{hero}，加油！', who: 'hero' }
  ];

  // 第二區「彩虹森林」：二十以內（2026-11-27）
  var STORY_W2_1 = [
    { text: '{hero}來到彩虹森林。這裡的精靈好多，超過 10 個了！', who: 'hero' },
    { text: '還記得隊長嗎？十位的一顆珠子就是一位隊長，代表 10。', abacus: 10, glow: 'tens' },
    { text: '13 就是：十位 1 位隊長是 10，個位 3 個小精靈是 3。', abacus: 13, glow: 'active' },
    { text: '十幾的數字，十位都是 1 位隊長，再看個位是幾就好。這是 17。', abacus: 17, glow: 'active' }
  ];
  var STORY_W2_2 = [
    { text: '亂亂怪的手下又來考{hero}了：「這是多少？」', who: 'boss2', abacus: 16 },
    { text: '先看十位：1 位隊長是 10。再看個位：大精靈 5，加 1 個小精靈，是 6。', abacus: 16, glow: 'active' },
    { text: '10 和 6 合起來，就是 16！', abacus: 16 },
    { text: '如果十位有 2 位隊長，個位都沒有，那就是 20！', abacus: 20, glow: 'active' }
  ];
  var STORY_W2_3 = [
    { text: '森林裡的精靈在搬家。來算 12 加 5，十位不用動，只要看個位。', abacus: 12, glow: 'active' },
    { text: '個位 2 加 5，直接請大精靈下來。', abacus: 12, play: [{ rod: 0, u: 1, l: 0 }] },
    { text: '十位還是 1 位隊長，個位是 7，所以 12 加 5 等於 17！', abacus: 17, glow: 'active' },
    { text: '個位住不下或不夠走的時候，就用五的好朋友，跟以前學的一樣！', who: 'hero' }
  ];
  var STORY_W2_4 = [
    { text: '{hero}遇到一題：9 加 5。算盤上已經有 9 了。', who: 'hero', abacus: 9, glow: 'active' },
    { text: '要再加 5，個位放不下！請出十的好朋友：5 的好朋友是 5，先請 5 個精靈回家。', abacus: 9, glow: 'upper' },
    { text: '大精靈就是 5 個，請大精靈回家。', abacus: 9, play: [{ rod: 0, u: -1, l: 0 }] },
    { text: '再請十位的隊長來，加 1。', abacus: 4, play: [{ rod: 1, u: 0, l: 1 }] },
    { text: '十位 1 位隊長是 10，個位是 4，所以 9 加 5 等於 14！', abacus: 14, glow: 'active' },
    { text: '口訣一樣：個位放不下的時候，就「減掉它的好朋友，十位加 1」。', rule: 'tenAdd' }
  ];
  var STORY_W2_5 = [
    { text: '亂亂怪想抓走精靈！算盤上是 13，要被抓走 5 個。', who: 'king', abacus: 13, glow: 'active' },
    { text: '個位只有 3 個，不夠走！先請十位的隊長回家，減 1。', abacus: 13, play: [{ rod: 1, u: 0, l: -1 }] },
    { text: '隊長是 10，可是只要走 5 個，多走了 5 個。5 的好朋友是 5，請大精靈回來。', abacus: 3, play: [{ rod: 0, u: 1, l: 0 }] },
    { text: '個位是 8，所以 13 減 5 等於 8！', abacus: 8, glow: 'active' },
    { text: '口訣一樣：個位不夠走的時候，就「十位減 1，再加上它的好朋友」。', rule: 'tenSub' }
  ];
  var STORY_W2_6 = [
    { text: '彩虹森林深處，亂亂怪設了最難的機關：6 加 7！', who: 'king', abacus: 6, glow: 'active' },
    { text: '個位放不下，要用十的好朋友。7 的好朋友是 3，所以要先減 3。', abacus: 6, glow: 'active' },
    { text: '可是個位只有 1 個小精靈，不夠減 3！這時候換五的好朋友幫忙：3 的好朋友是 2，先請 2 個小精靈來。', abacus: 6, play: [{ rod: 0, u: 0, l: 2 }] },
    { text: '再請大精靈回家，減 5。這樣就減掉 3 了。', abacus: 8, play: [{ rod: 0, u: -1, l: 0 }] },
    { text: '最後請十位的隊長來，加 1。', abacus: 3, play: [{ rod: 1, u: 0, l: 1 }] },
    { text: '十位 10，個位 3，所以 6 加 7 等於 13！隊長和大精靈一起幫忙，好厲害！', abacus: 13, glow: 'active' },
    { text: '記住：十的好朋友減不下去的時候，就再請五的好朋友幫忙。', who: 'hero' }
  ];
  var STORY_W2_7 = [
    { text: '亂亂怪又想抓走 7 個精靈：12 減 7！', who: 'king', abacus: 12, glow: 'active' },
    { text: '個位只有 2 個，不夠走。先請十位的隊長回家，減 1。', abacus: 12, play: [{ rod: 1, u: 0, l: -1 }] },
    { text: '7 的好朋友是 3，要請 3 個小精靈回來。可是下面只剩 2 個空位，住不下！', abacus: 2, glow: 'free' },
    { text: '換五的好朋友幫忙：請大精靈下來，加 5。', abacus: 2, play: [{ rod: 0, u: 1, l: 0 }] },
    { text: '多了 2 個，請 2 個小精靈回家。你看，2 就是 3 的好朋友！', abacus: 7, play: [{ rod: 0, u: 0, l: -2 }] },
    { text: '個位剩 5，所以 12 減 7 等於 5！', abacus: 5, glow: 'active' },
    { text: '記住：十的好朋友加不上去的時候，就再請五的好朋友幫忙。', who: 'hero' }
  ];
  var STORY_W2_8 = [
    { text: '亂亂怪派出更厲害的手下「大亂怪」，守住彩虹森林！', who: 'boss2' },
    { text: '大亂怪會出好長的連加減題目。先想一想每一口要用哪一招，再撥珠子。' },
    { text: '把大亂怪打敗，就能救出森林裡全部的精靈。{hero}，加油！', who: 'hero' }
  ];

  // 第三區「星星城堡」：一百以內，算盤 3 根（2026-11-27）
  // 十位：隊長＝10、大隊長（十位的五珠）＝50；百位：精靈國王＝100；日式算盤先撥十位、再撥個位
  var STORY_W3_1 = [
    { text: '{hero}來到星星城堡。聽說精靈國王被關在城堡最高的塔上！', who: 'hero' },
    { text: '城堡的算盤有 3 根柱子：右邊是個位，中間是十位，左邊是百位。', abacus: 0 },
    { text: '十位下面的珠子是隊長，一位就是 10。十位上面的珠子是「大隊長」，一位大隊長就是 50！', abacus: 50, glow: 'tensUp' },
    { text: '這是 73：十位有大隊長 50，再加 2 位隊長 20，是 70；個位是 3。', abacus: 73, glow: 'active' },
    { text: '你發現了嗎？每往左邊一根，就大 10 倍：個位的珠子是 1，十位是 10，百位是 100！', abacus: 111, glow: 'active' },
    { text: '百位住的是精靈國王，一位國王就是 100。我們要湊到 100，才能救出國王！', abacus: 100, glow: 'king' }
  ];
  var STORY_W3_2 = [
    { text: '亂亂將軍守在城門口：「這是多少？答對才能進城堡！」', who: 'boss3', abacus: 68 },
    { text: '先看十位：大隊長 50，加 1 位隊長 10，是 60。', abacus: 68, glow: 'rod1' },
    { text: '再看個位：大精靈 5，加 3 個小精靈，是 8。60 和 8 合起來，就是 68！', abacus: 68, glow: 'rod0' },
    { text: '如果百位有 1 位國王，十位和個位都沒有，那就是 100！', abacus: 100, glow: 'king' }
  ];
  var STORY_W3_3 = [
    { text: '城堡的大門要用整十的數字打開。來算 30 加 40。', abacus: 30, glow: 'active' },
    { text: '整十的數字只要撥十位，就像個位一樣算！30 是 3 位隊長，再來 4 位，住不下！', abacus: 30, glow: 'rod1' },
    { text: '用五的好朋友：請大隊長下來，加 50。', abacus: 30, play: [{ rod: 1, u: 1, l: 0 }] },
    { text: '多了 10，請 1 位隊長回家。', abacus: 80, play: [{ rod: 1, u: 0, l: -1 }] },
    { text: '大隊長 50，加 2 位隊長 20，所以 30 加 40 等於 70！', abacus: 70, glow: 'active' }
  ];
  var STORY_W3_4 = [
    { text: '日式算盤有一個重要的規則：先撥十位，再撥個位，從左邊撥到右邊！', who: 'hero' },
    { text: '來算 23 加 45。45 是 4 個十和 5 個一。', abacus: 23, glow: 'active' },
    { text: '先撥十位：加 4，隊長住不下，請大隊長下來。', abacus: 23, play: [{ rod: 1, u: 1, l: 0 }] },
    { text: '多了 1 位，請 1 位隊長回家。', abacus: 73, play: [{ rod: 1, u: 0, l: -1 }] },
    { text: '再撥個位：加 5，請大精靈下來。', abacus: 63, play: [{ rod: 0, u: 1, l: 0 }] },
    { text: '十位 6，個位 8，所以 23 加 45 等於 68！', abacus: 68, glow: 'active' }
  ];
  var STORY_W3_5 = [
    { text: '星星城堡的精靈越來越多。來算 27 加 8。', abacus: 27, glow: 'active' },
    { text: '個位加 8，放不下！8 的好朋友是 2，先請 2 個小精靈回家。', abacus: 27, play: [{ rod: 0, u: 0, l: -2 }] },
    { text: '再請十位的隊長來，加 1。', abacus: 25, play: [{ rod: 1, u: 0, l: 1 }] },
    { text: '十位 3 位隊長是 30，個位 5，所以 27 加 8 等於 35！', abacus: 35, glow: 'active' }
  ];
  var STORY_W3_6 = [
    { text: '亂亂將軍想抓走 5 個精靈：32 減 5！', who: 'boss3', abacus: 32, glow: 'active' },
    { text: '個位只有 2 個，不夠走。先請十位的隊長回家，減 1。', abacus: 32, play: [{ rod: 1, u: 0, l: -1 }] },
    { text: '5 的好朋友是 5，請大精靈回來。', abacus: 22, play: [{ rod: 0, u: 1, l: 0 }] },
    { text: '十位 2 位隊長，個位 7，所以 32 減 5 等於 27！', abacus: 27, glow: 'active' }
  ];
  var STORY_W3_7 = [
    { text: '來挑戰 38 加 45！記得：先撥十位，再撥個位。', abacus: 38, glow: 'active' },
    { text: '十位加 4：隊長住不下，請大隊長下來，再請 1 位隊長回家。', abacus: 38, play: [{ rod: 1, u: 1, l: 0 }, { rod: 1, u: 0, l: -1 }] },
    { text: '個位加 5：放不下！5 的好朋友是 5，請大精靈回家。', abacus: 78, play: [{ rod: 0, u: -1, l: 0 }] },
    { text: '再請十位的隊長來，加 1。', abacus: 73, play: [{ rod: 1, u: 0, l: 1 }] },
    { text: '十位 8，個位 3，所以 38 加 45 等於 83！', abacus: 83, glow: 'active' }
  ];
  var STORY_W3_8 = [
    { text: '亂亂將軍出了一題難的：72 減 38。先撥十位！', who: 'boss3', abacus: 72, glow: 'active' },
    { text: '十位減 3：隊長不夠走，先請 2 位隊長來接班。', abacus: 72, play: [{ rod: 1, u: 0, l: 2 }] },
    { text: '再請大隊長回家，減 50。', abacus: 92, play: [{ rod: 1, u: -1, l: 0 }] },
    { text: '個位減 8：只有 2 個，不夠走！請十位的隊長回家，減 1。', abacus: 42, play: [{ rod: 1, u: 0, l: -1 }] },
    { text: '8 的好朋友是 2，請 2 個小精靈回來。', abacus: 32, play: [{ rod: 0, u: 0, l: 2 }] },
    { text: '十位 3，個位 4，所以 72 減 38 等於 34！', abacus: 34, glow: 'active' }
  ];
  var STORY_W3_9 = [
    { text: '終於到了最高的塔！要湊到 100，才能打開國王的門。來算 65 加 35。', who: 'hero', abacus: 65, glow: 'active' },
    { text: '先撥十位：加 3，直接撥上 3 位隊長。', abacus: 65, play: [{ rod: 1, u: 0, l: 3 }] },
    { text: '再撥個位：加 5，放不下！先請大精靈回家。', abacus: 95, play: [{ rod: 0, u: -1, l: 0 }] },
    { text: '要請十位的隊長來加 1，可是十位已經滿了，是 9！', abacus: 90, glow: 'rod1' },
    { text: '十位也用十的好朋友：1 的好朋友是 9，請 9 位隊長回家。', abacus: 90, play: [{ rod: 1, u: -1, l: 0 }, { rod: 1, u: 0, l: -4 }] },
    { text: '再請百位的精靈國王來，加 1！', abacus: 0, play: [{ rod: 2, u: 0, l: 1 }] },
    { text: '百位 1 位國王，就是 100！65 加 35 等於 100，國王的門打開了！', abacus: 100, glow: 'active' }
  ];
  // 第四區「星光王宮」（2026-11-28）：國王回到王宮，寶物數字被弄亂了，要用三位數才數得完
  var STORY_W4_1 = [
    { text: '{hero}救出精靈國王，國王帶大家回到星光王宮。可是亂亂怪把王宮寶庫的數字全部弄亂了！', who: 'hero' },
    { text: '寶物好多，要用到百位。百位的一顆珠子是一位國王，代表 100。', abacus: 100, glow: 'king' },
    { text: '這是 365：百位 3 位國王是 300，十位大隊長加 1 位隊長是 60，個位大精靈是 5。', abacus: 365, glow: 'active' },
    { text: '還記得規則嗎？每往左邊一根，就大 10 倍。百位再左邊是千位，一顆就是 1000！', abacus: 1000, glow: 'active' }
  ];
  var STORY_W4_2 = [
    { text: '寶庫的門上寫著一個數字，要唸對才能打開。', abacus: 472, glow: 'active' },
    { text: '從左邊看：百位是 400，十位大隊長加 2 位隊長是 70，個位是 2。', abacus: 472, glow: 'active' },
    { text: '400 和 70 和 2 合起來，就是 472！', abacus: 472 },
    { text: '如果某一位一顆都沒有，就唸「零」。這是 906：九百零六。', abacus: 906, glow: 'active' }
  ];
  var STORY_W4_3 = [
    { text: '寶物要搬進寶庫。231 加 152，跟以前一樣從左邊開始撥。', abacus: 231, glow: 'active' },
    { text: '先撥百位：加 1 位國王。再撥十位：加 5，請大隊長下來。最後撥個位：加 2 個小精靈。', abacus: 231, glow: 'active' },
    { text: '百位 3、十位 8、個位 3，所以 231 加 152 等於 383！', abacus: 383, glow: 'active' }
  ];
  var STORY_W4_4 = [
    { text: '寶物越來越多，十位滿了怎麼辦？來算 178 加 45。', abacus: 178, glow: 'active' },
    { text: '十位 7 加 4 放不下：十的好朋友！十位減 6，再請百位的國王加 1。', abacus: 178, glow: 'rod1' },
    { text: '個位 8 加 5 也放不下：個位減 5，再請十位加 1。', abacus: 218, glow: 'rod0' },
    { text: '百位 2、十位 2、個位 3，所以 178 加 45 等於 223！不管是哪一位，招式都一樣。', abacus: 223, glow: 'active' }
  ];
  var STORY_W4_5 = [
    { text: '亂亂怪派出「亂亂騎士」守住寶庫的最後一道門！', who: 'boss4' },
    { text: '亂亂騎士會出二位數、三位數的連加減。記得從左邊撥，一口一口來。' },
    { text: '打敗亂亂騎士，就能把王宮的寶物全部救回來。{hero}，加油！', who: 'hero' }
  ];

  var STORY_W3_10 = [
    { text: '亂亂將軍生氣了，親自出來擋路！', who: 'boss3' },
    { text: '亂亂將軍會出一百以內的各種題目。記得先撥十位，再撥個位。' },
    { text: '打敗亂亂將軍，就能把精靈國王救出來。{hero}，加油！', who: 'hero' }
  ];

  // 級檢定的題目由少到多：第 1～3 題 4 口、第 4～7 題 5 口、第 8～10 題 6 口（使用者覺得一次 6 口太難）
  var RAMP6 = [4, 4, 4, 5, 5, 5, 5, 6, 6, 6];
  var RAMP5 = [3, 3, 3, 4, 4, 4, 4, 5, 5, 5];   // 9 級最多 5 口
  var RAMP7 = [5, 5, 5, 6, 6, 6, 6, 7, 7, 7];   // 7 級最多 7 口
  var RAMP_M5 = [3, 3, 3, 4, 4, 4, 4, 5, 5, 5];   // 心算 15、14 級最多 5 口（比珠算少，要在腦中記住算盤）
  var RAMP_M3 = [2, 2, 2, 3, 3, 3, 3, 3, 3, 3];   // 心算 13 級 3 口
  var RAMP_M4 = [3, 3, 3, 3, 4, 4, 4, 4, 4, 4];   // 心算 12、11 級 3 口→4 口（9 級也用）
  var RAMP_M45 = [4, 4, 4, 4, 5, 5, 5, 5, 5, 5];  // 心算 7 級 4 口→5 口（8 級用 RAMP_M5）
  var RAMP_M57 = [5, 5, 5, 6, 6, 6, 6, 7, 7, 7];  // 心算 6 級 5 口→7 口（主流 8 口留給模擬考）

  // ---- 心算模式（2026-11-28）：亂亂怪把算盤偷走了，精靈長老教小英雄練「腦中的算盤」----
  // mental：0＝看得到（照常撥）、1＝變淡（不能撥，在腦中撥，數字鍵作答）、2＝消失（閉眼想像，數字鍵作答）
  var STORY_M1_1 = [
    { text: '糟糕！亂亂怪把全王國的算盤都偷走了，精靈們沒辦法算數學了！', who: 'king' },
    { text: '精靈長老說：「別擔心，真正厲害的小英雄，腦中都有一把算盤。」', who: 'hero' },
    { text: '先看清楚算盤上的珠子，記住它的樣子。這是 7：一個大精靈，兩個小精靈。', abacus: 7, glow: 'active' },
    { text: '現在閉上眼睛，想像這把算盤還在你面前。你還看得到那個大精靈和兩個小精靈嗎？' },
    { text: '這一關，算盤只會出現 3 秒，就會消失。記住珠子的樣子，再選出它是多少！', who: 'hero' }
  ];
  var STORY_M1_2 = [
    { text: '腦中的算盤，跟真的算盤一模一樣。先用看得到的算盤練習，撥的時候記住珠子怎麼動。', abacus: 0 },
    { text: '下一關算盤會變淡、不能撥，你要在腦中撥；再下一關，算盤就完全消失了！', who: 'hero' }
  ];
  var STORY_M1_8 = [
    { text: '亂亂怪派出「夢魔」，想讓大家忘記腦中的算盤！', who: 'boss5' },
    { text: '夢魔會出十的好朋友的連加，算盤看不到，只能靠腦中的算盤。' },
    { text: '閉上眼睛想一想，你一定可以的。{hero}，加油！', who: 'hero' }
  ];
  // 心算第二區「雲上花園」（2026-11-29）：夢魔逃到天上，用雲霧把數字藏起來
  var STORY_M2_1 = [
    { text: '夢魔逃到天上的雲上花園，用雲霧把花園的數字藏起來了！', who: 'boss5' },
    { text: '雲裡的題目是 13 減 5。個位只有 3 個，不夠走！先請十位的隊長回家，減 1。', abacus: 13, play: [{ rod: 1, u: 0, l: -1 }] },
    { text: '隊長是 10，可是只要走 5 個，多走了 5 個。5 的好朋友是 5，請大精靈回來。', abacus: 3, play: [{ rod: 0, u: 1, l: 0 }] },
    { text: '個位是 8，所以 13 減 5 等於 8！', abacus: 8, glow: 'active' },
    { text: '口訣：個位不夠走的時候，就「十位減 1，再加上它的好朋友」。', rule: 'tenSub' },
    { text: '先看著算盤練，等一下算盤會變淡，要在腦中撥。{hero}，加油！', who: 'hero' }
  ];
  var STORY_M2_4 = [
    { text: '花園深處的雲最厚，題目是 6 加 7！', who: 'boss5', abacus: 6, glow: 'active' },
    { text: '個位放不下，要用十的好朋友：7 的好朋友是 3，要減 3。可是只有 1 個小精靈，不夠減！', abacus: 6, glow: 'active' },
    { text: '請五的好朋友幫忙：先請 2 個小精靈來，再請大精靈回家，這樣就減掉 3 了。', abacus: 6, play: [{ rod: 0, u: 0, l: 2 }, { rod: 0, u: -1, l: 0 }] },
    { text: '最後請十位的隊長來，加 1。6 加 7 等於 13！', abacus: 3, play: [{ rod: 1, u: 0, l: 1 }] },
    { text: '隊長和大精靈一起幫忙。先看著算盤記住珠子怎麼動，再到腦中撥！', who: 'hero', abacus: 13, glow: 'active' }
  ];
  var STORY_M2_8 = [
    { text: '夢魔叫來了「雲霧巨人」，把整座花園都蓋上了雲！', who: 'boss6' },
    { text: '雲霧巨人會出一位數的連加減，什麼招式都有，算盤一點都看不到。' },
    { text: '一口一口在腦中撥，你一定可以的。{hero}，加油！', who: 'hero' }
  ];

  // ---- 心算第三區「彩虹天空」（心算 9～7 級，2026-12-01）：照珠算第三區，兩位數、進位退位、超過 100；算盤 3 根 ----
  var STORY_M3_1 = [
    { text: '雲霧巨人逃到了彩虹天空，把彩虹的數字藏起來了！', who: 'boss6' },
    { text: '彩虹天空的數字比較大，是兩位數。腦中的算盤要用到十位：右邊是個位，中間是十位。', abacus: 23, glow: 'active' },
    { text: '來算 23 加 45。記得：先撥十位，再撥個位。十位加 4：請大隊長下來，再請 1 位隊長回家。', abacus: 23,
      play: [{ rod: 1, u: 1, l: 0 }, { rod: 1, u: 0, l: -1 }] },
    { text: '個位加 5：請大精靈下來。', abacus: 63, play: [{ rod: 0, u: 1, l: 0 }] },
    { text: '23 加 45 等於 68！先看著算盤練，等一下算盤會變淡，要在腦中撥。', who: 'hero', abacus: 68, glow: 'active' }
  ];
  var STORY_M3_4 = [
    { text: '彩虹上的精靈在玩加減。來算 27 加 8。', abacus: 27, glow: 'active' },
    { text: '個位放不下！8 的好朋友是 2，先請 2 個小精靈回家，再請十位的隊長來。', abacus: 27,
      play: [{ rod: 0, u: 0, l: -2 }, { rod: 1, u: 0, l: 1 }] },
    { text: '27 加 8 等於 35。在腦中算的時候，也要記得請隊長來幫忙！', abacus: 35, glow: 'active' },
    { text: '減法也一樣：32 減 5，個位不夠走，就先請隊長回家，再請大精靈回來，等於 27。', abacus: 27, glow: 'active' },
    { text: '先看著算盤練，再到腦中撥！', who: 'hero' }
  ];
  var STORY_M3_11 = [
    { text: '彩虹的最高點，要湊到 100 才過得去！來算 65 加 35。先撥十位：加 3 位隊長。', abacus: 65, play: [{ rod: 1, u: 0, l: 3 }] },
    { text: '再撥個位：加 5，放不下！先請大精靈回家，再請十位的隊長來。', abacus: 95, play: [{ rod: 0, u: -1, l: 0 }] },
    { text: '可是十位已經滿了，是 9！十位也用十的好朋友：請 9 位隊長回家，再請百位的精靈國王來。', abacus: 90,
      play: [{ rod: 1, u: -1, l: 0 }, { rod: 1, u: 0, l: -4 }, { rod: 2, u: 0, l: 1 }] },
    { text: '65 加 35 等於 100！答案超過 100 的時候，腦中的算盤還要多想一根百位。', who: 'hero', abacus: 100, glow: 'active' }
  ];
  // ---- 心算第四區「流星銀河」（2026-12-05）：心算 6 級。主流 6 級＝1 位數 8 口、或 2 位數 3 口＋1 位數 2 口 ----
  var STORY_M4_1 = [
    { text: '{hero}來到流星銀河，天上的流星一顆接一顆飛過去。', who: 'hero' },
    { text: '這裡的題目好長：6 口、7 口，最後要 8 口！數字一個接一個，就像流星一樣。' },
    { text: '不要急！一口一口在腦中撥，撥完一口再看下一口，答案就會出來。', who: 'king' }
  ];
  var STORY_M4_G = [
    { text: '亂亂怪叫來了「流星怪」，牠一揮手，流星就像下雨一樣落下來！', who: 'boss10' },
    { text: '流星怪會出很長的心算連加減，有一位數，也有兩位數，算盤一點都看不到。' },
    { text: '深呼吸，一口一口在腦中撥。{hero}，你練了這麼多，一定可以！', who: 'hero' }
  ];
  var STORY_M3_13 = [
    { text: '亂亂怪叫來了「雷電怪」，牠一跳，彩虹天空就打雷！', who: 'boss8' },
    { text: '雷電怪會出兩位數的連加減，答案還可能超過 100，算盤一點都看不到。' },
    { text: '一口一口在腦中撥，先撥十位，再撥個位。{hero}，加油！', who: 'hero' }
  ];

  // ---- 第五區「乘法王國」5a（2026-11-29）：認識乘法＋九九。假設小朋友完全沒學過乘法 ----
  // 台灣課本的寫法：「3 個 4」＝ 4＋4＋4 ＝ 4 × 3（被乘數在前）；口訣照乘法算式念：4 × 3 念「四三十二」
  var STORY_W5_1 = [
    { text: '亂亂怪躲進了乘法王國，把精靈們分成一隊一隊關起來！', who: 'king' },
    { text: '你看，這裡有 3 隊精靈，每一隊都是 4 個。我們說這是「3 個 4」。', groups: [3, 4] },
    { text: '3 個 4 一共有幾個精靈？可以一隊一隊加起來：4 加 4 再加 4。', groups: [3, 4] },
    { text: '用算盤算算看：先撥 4，再加 4，是 8。', abacus: 8, glow: 'active' },
    { text: '再加 4，十的好朋友幫忙，變成 12。所以 3 個 4 是 12！', abacus: 8, play: [{ rod: 0, u: -1, l: 0 }, { rod: 0, u: 0, l: -1 }, { rod: 1, u: 0, l: 1 }] },
    { text: '「幾個幾」就是同樣的數字加好幾次。這一關，用算盤把每一隊加起來！', who: 'hero', abacus: 12, glow: 'active' }
  ];
  var STORY_W5_2 = [
    { text: '亂亂怪又關了好多隊精靈。看圖數一數：有幾隊？每一隊有幾個？', who: 'king', groups: [2, 5] },
    { text: '2 隊，每隊 5 個，就是「2 個 5」。5 加 5，是 10。', groups: [2, 5] },
    { text: '這一關先看圖，想一想是「幾個幾」，再按出一共有幾個。', who: 'hero' }
  ];
  var STORY_W5_3 = [
    { text: '一直說「3 個 4」好麻煩，數學家發明了一個符號：乘號「×」。', groups: [3, 4] },
    { text: '3 個 4 寫成 4 × 3，讀成「4 乘以 3」。前面是每一隊有幾個，後面是有幾隊。', groups: [3, 4] },
    { text: '4 × 3 等於 12。乘法就是很快的加法！', who: 'hero' }
  ];
  var STORY_W5_4 = [
    { text: '乘法王國有一首魔法口訣，叫做「九九乘法」。背起來，就不用一個一個加了！', who: 'hero' },
    { text: '先學最簡單的 2。2 × 3 就是 3 個 2：2、4、6。口訣是「二三得六」。', groups: [3, 2] },
    { text: '這是 2 的口訣，跟著唸一次。', table: 2 },
    { text: '2 的答案有規律：2、4、6、8、10……每次多 2。2 × 6 就是 6 加 6，「加倍」就對了！', who: 'hero' },
    { text: '5 也很簡單，就像數手指：5、10、15、20……5 × 4 是「五四二十」。', groups: [4, 5] },
    { text: '這是 5 的口訣，跟著唸一次。', table: 5 },
    { text: '5 的答案也有規律：最後一個數字不是 5 就是 0，就像時鐘上的 5、10、15、20。', who: 'hero' },
    { text: '答不出來的時候，可以看圖一隊一隊數，或是在腦中唸口訣！', who: 'hero' }
  ];
  var STORY_W5_5 = [
    { text: '接下來是 3 和 4。3 × 4 就是 4 個 3：3、6、9、12，口訣是「三四十二」。', groups: [4, 3] },
    { text: '這是 3 的口訣，跟著唸一次。', table: 3 },
    { text: '4 × 3 是 3 個 4：4、8、12，口訣是「四三十二」。答案一樣是 12！', groups: [3, 4] },
    { text: '這是 4 的口訣，跟著唸一次。', table: 4 },
    { text: '發現了嗎？3 × 4 和 4 × 3 答案都是 12。乘法前後交換，答案一樣，要背的口訣就少一半！', who: 'hero' }
  ];
  var STORY_W5_6 = [
    { text: '6 和 7 比較大，口訣要多唸幾次。6 × 2 是 2 個 6：6、12，「六二十二」。', groups: [2, 6] },
    { text: '這是 6 的口訣，跟著唸一次。', table: 6 },
    { text: '這是 7 的口訣，跟著唸一次。', table: 7 },
    { text: '忘記的時候，從前一個加上去就好：7 × 3 是 21，7 × 4 就是 21 再加 7，等於 28！', who: 'hero' }
  ];
  var STORY_W5_7 = [
    { text: '最後是最大的 8 和 9！', who: 'king' },
    { text: '這是 8 的口訣，跟著唸一次。', table: 8 },
    { text: '這是 9 的口訣，跟著唸一次。', table: 9 },
    { text: '9 有一個秘密：9 × 2 是 18，1 加 8 是 9；9 × 3 是 27，2 加 7 也是 9！', who: 'hero' },
    { text: '還有：9 × 4 的答案是 36，十位的 3 比 4 少 1。9 的口訣都是這樣，忘記了可以這樣想！', who: 'hero' }
  ];
  // 2026-12-02 補強 0：先講 0 是什麼、加上「× 0＝0 隊」、和「加 0」比一比再小測驗（ask：選對才能下一頁）
  var STORY_W5_8 = [
    { text: '1 最簡單：1 × 5 就是 5 個 1，還是 5。口訣是「一五得五」。', groups: [5, 1] },
    { text: '0 是什麼呢？0 就是「什麼都沒有」。算盤上一顆珠子都沒撥，就是 0。', who: 'hero' },
    { text: '0 × 3 就是 3 隊，每隊 0 個精靈，一個都沒有，所以是 0！', groups: [3, 0] },
    { text: '那 3 × 0 呢？是 0 個 3，一隊都沒有，所以也是 0！', groups: [0, 3] },
    { text: '比一比：3 加 0，是 3 再加上「什麼都沒有」，還是 3。3 × 0，是 0 隊，什麼都沒有，是 0！', compare: 3 },
    { text: '3 加 0 等於多少？', ask: { q: '3 + 0', ans: 3, choices: [0, 3, 30], why: '答對了！加 0 等於沒加東西，還是 3。' } },
    { text: '3 × 0 等於多少？', ask: { q: '3 × 0', ans: 0, choices: [0, 3, 30], why: '答對了！0 個 3，一隊都沒有，是 0。' } },
    { text: '記住：乘以 1 還是自己，有 0 就是 0。可是加 0 還是自己喔！', who: 'hero' }
  ];
  var STORY_W5_9 = [
    { text: '恭喜你學完 1 到 9 的乘法！這是完整的九九乘法表。', table: 'all' },
    { text: '找找看：表上是不是有很多答案一樣？像 3 × 4 和 4 × 3。前後交換，答案一樣！', table: 'all' }
  ];
  // ---- 5b 用算盤算乘法（2026-12-02）：兩位數 × 一位數，拆成十位和個位分開乘，再在算盤上加起來 ----
  // 23 × 4 → 20 × 4 ＝ 80（撥 80）＋ 3 × 4 ＝ 12（加 12）＝ 92；和學校直式乘法一樣的想法
  var STORY_W5_B1 = [
    { text: '九九學會了，可是亂亂怪說：「用算盤算大數字的乘法，你還不會吧！」', who: 'king' },
    { text: '來算 20 × 4。20 就是 2 個十，所以 20 × 4，就是 4 個「2 個十」。', who: 'hero' },
    { text: '2 × 4 是 8，口訣「二四得八」，所以是 8 個十，就是 80！' },
    { text: '算盤上，十位撥 8：請大隊長下來，再請 3 位隊長。', abacus: 0, play: [{ rod: 1, u: 1, l: 0 }, { rod: 1, u: 0, l: 3 }] },
    { text: '十位 8，就是 80。20 × 4 等於 80！整十的乘法：先用口訣算，再撥在十位。', abacus: 80, glow: 'active' }
  ];
  var STORY_W5_B2 = [
    { text: '來算 23 × 3。23 有十位和個位，一次乘太難了，把它拆開：20 和 3。', who: 'hero' },
    { text: '先算十位：20 × 3，口訣「二三得六」，是 6 個十，十位撥 6。', abacus: 0, play: [{ rod: 1, u: 1, l: 0 }, { rod: 1, u: 0, l: 1 }] },
    { text: '再算個位：3 × 3，口訣「三三得九」，個位加 9。', abacus: 60, play: [{ rod: 0, u: 1, l: 0 }, { rod: 0, u: 0, l: 4 }] },
    { text: '十位 6，個位 9，23 × 3 等於 69！口訣：拆開乘，再加起來。', abacus: 69, glow: 'active' }
  ];
  var STORY_W5_B4 = [
    { text: '來算 43 × 3。先算十位：40 × 3，口訣「四三十二」，是 12 個十，就是 120！', who: 'hero' },
    { text: '12 個十，十位放不下，要請百位的國王：百位撥 1，十位撥 2。', abacus: 0, play: [{ rod: 2, u: 0, l: 1 }, { rod: 1, u: 0, l: 2 }] },
    { text: '再算個位：3 × 3，口訣「三三得九」，個位加 9。', abacus: 120, play: [{ rod: 0, u: 1, l: 0 }, { rod: 0, u: 0, l: 4 }] },
    { text: '43 × 3 等於 129！乘出來超過 100，就請百位的國王來。', abacus: 129, glow: 'active' }
  ];
  var STORY_W5_BG = [
    { text: '亂亂怪派出「乘乘怪」，牠會出兩位數乘一位數的題目！', who: 'boss9' },
    { text: '拆開乘，再加起來。10 題答對 8 題，就能拿到算盤乘法勳章！' },
    { text: '先算十位，再算個位，一步一步撥。{hero}，加油！', who: 'hero' }
  ];
  var STORY_W5_G = [
    { text: '亂亂怪派出「九九怪」守住乘法王國的大門！', who: 'boss7' },
    { text: '九九怪會出 1 到 9 的乘法，10 題答對 8 題，就能打開大門，拿到九九勳章！' },
    { text: '在腦中唸口訣，你一定可以的。{hero}，加油！', who: 'hero' }
  ];

  // ---- 第六區「魔王塔」6a 除法入門（2026-12-05）：假設小朋友完全沒學過除法 ----
  // 一題是 [a, '÷', b]＝a ÷ b；share＝平分（a 個分給 b 隊，每隊幾個）、group＝分組（a 個每 b 個一組，有幾組）
  var STORY_W6_1 = [
    { text: '亂亂怪逃進了魔王塔！塔裡的精靈肚子好餓，{hero}帶了 12 顆糖要分給他們。', who: 'king' },
    { text: '有 3 個小精靈，要「平分」：每個人拿到一樣多，不能有人多、有人少。', groups: [1, 12] },
    { text: '一人一顆輪流發：第一輪每人 1 顆，第二輪每人 2 顆……發完了，每人 4 顆！', groups: [3, 4] },
    { text: '12 顆平分給 3 個人，每人 4 顆。這一關，看圖幫精靈平分！', who: 'hero', groups: [3, 4] }
  ];
  var STORY_W6_2 = [
    { text: '還有另一種分法：12 顆糖，每 3 顆裝一袋，可以裝幾袋？', who: 'hero' },
    { text: '3 顆一袋、3 顆一袋……數一數：3、6、9、12，裝了 4 袋！', groups: [4, 3] },
    { text: '「平分」是先知道有幾隊，算每隊幾個；「分組」是先知道每組幾個，算有幾組。', groups: [4, 3] }
  ];
  var STORY_W6_3 = [
    { text: '一直說「12 顆分成每 3 顆一組」好麻煩，數學家發明了除號「÷」。', groups: [4, 3] },
    { text: '寫成 12 ÷ 3，讀成「十二除以三」。答案是 4。', groups: [4, 3] },
    { text: '還記得 3 × 4 ＝ 12 嗎？除法就是乘法反過來！想「3 乘以幾等於 12」，就找到答案了。', who: 'hero' }
  ];
  var STORY_W6_4 = [
    { text: '九九乘法的口訣，反過來也可以做除法！', who: 'hero' },
    { text: '10 ÷ 2：想 2 的口訣，「二五一十」，所以 10 ÷ 2 ＝ 5。', groups: [5, 2] },
    { text: '35 ÷ 5：想 5 的口訣，「五七三十五」，所以 35 ÷ 5 ＝ 7。', table: 5 },
    { text: '不會的時候按「口訣表」，找找看是哪一句。', who: 'hero' }
  ];
  var STORY_W6_8 = [
    { text: '6 ÷ 1：6 顆糖平分給 1 個人，他全部拿走，還是 6。', groups: [1, 6] },
    { text: '0 ÷ 3：沒有糖，分給 3 個人，每個人都拿到 0 顆。' },
    { text: '可是不能「除以 0」：分給 0 個人，根本沒辦法分！所以這裡不會出 ÷ 0。', who: 'hero' }
  ];
  // 第二層 算盤除法（2026-12-05）
  var STORY_W6B_1 = [
    { text: '魔王塔第二層！這裡的除法數字比較大，口訣一下子想不出來。', who: 'hero' },
    { text: '用算盤幫忙：先在算盤撥好 72。', abacus: 72 },
    { text: '從最高位看：7 裡面有幾個 3？「三二得六」，商寫 2，算盤減掉 60，剩 12。', abacus: 12 },
    { text: '再看 12：12 裡面有幾個 3？「三四十二」，商寫 4，減掉 12，算盤變成 0！', abacus: 0 },
    { text: '算盤減到 0，就除完了。商是 24，所以 72 ÷ 3 ＝ 24！', who: 'king' }
  ];
  var STORY_W6B_G = [
    { text: '亂亂怪派出「減減怪」守著第二層的樓梯！', who: 'boss12' },
    { text: '減減怪會出兩位數、三位數的除法，跟真的除算 8 級一樣，10 題答對 7 題就合格！' },
    { text: '口訣找商、算盤減掉，一位一位來。{hero}，加油！', who: 'hero' }
  ];
  // 第三層 大數乘法（2026-12-05）
  var STORY_W6C_1 = [
    { text: '魔王塔第三層！這裡的乘法有三位數，還有兩位數乘兩位數。', who: 'hero' },
    { text: '跟算盤乘法一樣，拆開來乘：234 × 3，就是 200 × 3、30 × 3、4 × 3。' },
    { text: '每一口都用九九算，再一口一口加到算盤上：600、90、12，加起來是 702！', abacus: 702 }
  ];
  var STORY_W6C_5 = [
    { text: '兩位數乘兩位數也一樣拆開：23 × 45。', who: 'hero' },
    { text: '先拿 40 去乘：20 × 40 ＝ 800、3 × 40 ＝ 120；再拿 5 去乘：20 × 5 ＝ 100、3 × 5 ＝ 15。' },
    { text: '四口加起來：800 加 120 加 100 加 15，是 1035！', abacus: 1035 }
  ];
  var STORY_W6C_G = [
    { text: '塔頂到了！亂亂怪叫出最後的「大乘怪」！', who: 'boss13' },
    { text: '大乘怪會出兩位數乘兩位數，跟真的乘算 7 級一樣，10 題答對 7 題就合格！' },
    { text: '拆開乘、再加起來。{hero}，打敗牠！', who: 'hero' }
  ];
  // ---- 第七區「魔王城」（2026-12-06）：除算 7 級、乘算 6 級 ----
  var STORY_W7_1 = [
    { text: '亂亂怪從魔王塔頂飛走，躲進了「魔王城」！城門上的除法，商有三位數。', who: 'king' },
    { text: '369 ÷ 3：先看 3，商寫 1；再看 6，商寫 2；最後看 9，商寫 3。商是 123！' },
    { text: '跟算盤除法一樣：口訣找商、算盤減掉，一位一位來，減到 0 就除完了。', who: 'hero' }
  ];
  var STORY_W7_ZERO = [
    { text: '208 ÷ 2：先看 2，商寫 1，算盤減掉 200，剩 8。', abacus: 8 },
    { text: '再看十位：0 裡面沒有 2，十位的商要寫 0！不能跳過，不然答案會變成 14。', who: 'king' },
    { text: '最後看 8：「二四得八」，商寫 4。商是 104！', who: 'hero' }
  ];
  var STORY_W7_DG = [
    { text: '魔王城的城門，亂亂怪派出「大除怪」守著！', who: 'boss14' },
    { text: '大除怪會出商有三位數的除法，跟真的除算 7 級一樣，10 題答對 7 題就合格！' },
    { text: '商裡有 0 也不要忘了寫。{hero}，加油！', who: 'hero' }
  ];
  var STORY_W7_C1 = [
    { text: '魔王城的另一邊，乘法更大了：四位數乘一位數。', who: 'hero' },
    { text: '2345 × 3：拆成 2000 × 3、300 × 3、40 × 3、5 × 3，四口加起來。' },
    { text: '6000、900、120、15，加起來是 7035！', abacus: 7035 }
  ];
  var STORY_W7_C3 = [
    { text: '三位數乘兩位數：234 × 56。', who: 'hero' },
    { text: '先拿 50 去乘 200、30、4，再拿 6 去乘 200、30、4，一共 6 口。' },
    { text: '每一口都是九九再補 0，一口一口加到算盤上，慢慢來就不會錯！', who: 'king' }
  ];
  var STORY_W7_CG = [
    { text: '亂亂怪叫出「巨乘怪」，牠的乘法又長又大！', who: 'boss15' },
    { text: '巨乘怪會出四位數乘一位數、三位數乘兩位數，跟真的乘算 6 級一樣，10 題答對 7 題就合格！' },
    { text: '拆開乘、再加起來。{hero}，打敗牠！', who: 'hero' }
  ];
  var STORY_W6_G = [
    { text: '魔王塔的第一層，亂亂怪派出「除除怪」守著樓梯！', who: 'boss11' },
    { text: '除除怪會出 1 到 9 的除法，10 題答對 8 題，就能打開樓梯，拿到九九除法勳章！' },
    { text: '在腦中把口訣反過來想。{hero}，加油！', who: 'hero' }
  ];

  var LESSONS = [
    { id: 'w1-1', world: 1, title: '認識算盤', type: 'set', min: 1, max: 9, rods: 2, count: 8, demo: [3, 7],
      intro: '算盤上面一顆是五珠，一顆代表 5。下面四顆是一珠，一顆代表 1。珠子靠到中間的橫樑才算數。',
      story: STORY_W1_1 },
    { id: 'w1-2', world: 1, title: '看珠說數字', type: 'read', min: 0, max: 9, rods: 2, count: 8, demo: [6, 9],
      intro: '先看五珠有沒有靠樑，有就是 5，再加上靠樑的一珠。', story: STORY_W1_2 },
    { id: 'w1-3', world: 1, title: '直接加', type: 'calc', readBack: true,   // 撥完要輸入算盤上的數字（2026-12-05 使用者：只有第一關要，會認珠子就好）
    ops: ['+'], max: 9, rods: 2, count: 8,
      allow: ['direct'], demo: [[1, '+', 3], [5, '+', 2]], intro: '珠子夠的時候，直接撥上去就好。',
      story: STORY_W1_3, storyQ: [1, '+', 3] },
    { id: 'w1-4', world: 1, title: '直接減', type: 'calc', ops: ['-'], max: 9, rods: 2, count: 8,
      allow: ['direct'], demo: [[4, '-', 3], [8, '-', 5]], intro: '要減的珠子都在橫樑上，直接撥下來。',
      story: STORY_W1_4, storyQ: [4, '-', 3] },
    // 2026-11-27 照珠心算檢定分級：每一招先教 2 口 → 連加減 3～4 口 → 級檢定（4 口慢慢加到 6 口）
    { id: 'w1-c1', world: 1, title: '直接連加減', type: 'chain', ops: ['+', '-'], digits: [1, 1], terms: [3, 4], max: 9, rods: 2, count: 8,
      allow: ['direct'], demo: [[2, 5, 1, -3]],
      intro: '考試的題目有好幾個數字，叫做「連加減」。從上面一口一口往下撥，最後算盤上就是答案。' },
    { id: 'w1-g15', world: 1, title: '準12級檢定', type: 'chain', exam: 15, grade: '準12', ops: ['+', '-'], digits: [1, 1], ramp: RAMP6, passRate: 0.7, max: 9, rods: 2, count: 10,
      allow: ['direct'], demo: [[1, 5, 2, -3]],
      intro: '15級檢定：只用直接撥的連加減，10 題答對 7 題就過關，拿到 15 級證書！' },
    { id: 'w1-5', world: 1, title: '五的好朋友：加', type: 'calc', ops: ['+'], max: 9, rods: 2, count: 8,
      require: 'five', allow: ['direct', 'five'], demo: [[3, '+', 4], [2, '+', 3]],
      intro: '這一關要學「五的好朋友」。先聽一個小精靈的故事，就知道為什麼要這樣撥喔！',
      story: STORY_FIVE_ADD, storyQ: [3, '+', 4] },
    { id: 'w1-6', world: 1, title: '五的好朋友：減', type: 'calc', ops: ['-'], max: 9, rods: 2, count: 8,
      require: 'five', allow: ['direct', 'five'], demo: [[6, '-', 3], [5, '-', 2]],
      intro: '五的好朋友也可以幫忙算減法！先聽故事，看看大精靈怎麼回家。',
      story: STORY_FIVE_SUB, storyQ: [6, '-', 3] },
    // 2026-11-26 加故事時拆成加、減兩關（和五的好朋友一樣），每個故事才不會太長
    { id: 'w1-c2', world: 1, title: '五的好朋友連加減', type: 'chain', ops: ['+', '-'], digits: [1, 1], terms: [3, 4], max: 9, rods: 2, count: 8,
      require: 'five', allow: ['direct', 'five'], demo: [[3, 4, -2]],
      intro: '連加減裡面，小精靈住不下或不夠走的時候，就用五的好朋友。' },
    { id: 'w1-g14', world: 1, title: '五的好朋友檢定', type: 'chain', exam: 14, skill: '五的好朋友勳章', skillIcon: '🖐️', ops: ['+', '-'], digits: [1, 1], ramp: RAMP6, passRate: 0.7, max: 9, rods: 2, count: 10,
      require: 'five', requireN: 2, allow: ['direct', 'five'], demo: [[4, 3, -4, 2]],
      intro: '14級檢定：會用到五的好朋友的連加減，10 題答對 7 題就過關！' },
    { id: 'w1-7', world: 1, title: '十的好朋友：加', type: 'calc', ops: ['+'], max: 10, rods: 2, count: 8,
      require: 'ten', demo: [[7, '+', 3], [4, '+', 6]],
      intro: '這一關要學「十的好朋友」。先聽隊長的故事，就知道個位放不下的時候怎麼辦！',
      story: STORY_TEN_ADD, storyQ: [7, '+', 3] },
    { id: 'w1-c3', world: 1, title: '十的好朋友連加', type: 'chain', ops: ['+'], digits: [1, 1], terms: [3, 4], max: 99, rods: 2, count: 8,
      require: 'ten', noMix: true, demo: [[7, 3, 4]],
      intro: '一口一口加，個位放不下的時候，就請十位的隊長來幫忙。' },
    { id: 'w1-g13', world: 1, title: '十的好朋友檢定', type: 'chain', exam: 13, skill: '十的好朋友勳章', skillIcon: '🔟', ops: ['+'], digits: [1, 1], ramp: RAMP6, passRate: 0.7, max: 99, rods: 2, count: 10,
      require: 'ten', requireN: 2, noMix: true, demo: [[6, 4, 8, 5]], boss: 'boss1', story: STORY_W1_8,
      intro: '打敗小亂怪！13級檢定：會用到十的好朋友的連加，10 題答對 7 題就過關。' },
    // 第二區（2026-11-27）
    { id: 'w1-7b', world: 2, title: '十的好朋友：減', type: 'calc', ops: ['-'], max: 10, rods: 2, count: 8,
      require: 'ten', demo: [[10, '-', 4], [10, '-', 7]],
      intro: '十的好朋友也可以幫忙算減法！先聽故事，看看隊長怎麼幫忙。',
      story: STORY_TEN_SUB, storyQ: [10, '-', 4] },
    { id: 'w2-1', world: 2, title: '認識十幾', type: 'set', min: 10, max: 19, rods: 2, count: 8, demo: [13, 17],
      intro: '十位的一顆珠子是隊長，代表 10。先撥十位的隊長，再撥個位。', story: STORY_W2_1 },
    { id: 'w2-2', world: 2, title: '看珠說十幾', type: 'read', min: 10, max: 20, rods: 2, count: 8, demo: [16, 20],
      intro: '先看十位有幾位隊長，再看個位是幾。', story: STORY_W2_2 },
    { id: 'w2-3', world: 2, title: '十幾的加減', type: 'calc', ops: ['+', '-'], max: 19, minA: 10, rods: 2, maxB: 9, count: 8,
      allow: ['direct', 'five'], demo: [[12, '+', 5], [16, '-', 3]],
      intro: '十位不用動，只要算個位。個位不夠的時候，用五的好朋友。', story: STORY_W2_3, storyQ: [12, '+', 5] },
    { id: 'w2-4', world: 2, title: '進位加', type: 'calc', ops: ['+'], max: 20, minAns: 11, rods: 2, maxB: 9, count: 8,
      require: 'ten', allow: ['direct', 'ten'], demo: [[9, '+', 5], [9, '+', 7]],
      intro: '個位放不下的時候，請十位的隊長來幫忙！', story: STORY_W2_4, storyQ: [9, '+', 5] },
    { id: 'w2-5', world: 2, title: '退位減', type: 'calc', ops: ['-'], max: 20, minA: 11, rods: 2, maxB: 9, count: 8,
      require: 'ten', allow: ['direct', 'ten'], demo: [[13, '-', 5], [12, '-', 9]],
      intro: '個位不夠走的時候，請十位的隊長回家幫忙！', story: STORY_W2_5, storyQ: [13, '-', 5] },
    // 2026-11-27 照檢定分級：12級＝十的好朋友連加減、11級＝隊長和大精靈（五和十一起用）、10級＝一位數連加減
    { id: 'w2-c1', world: 2, title: '十的好朋友連加減', type: 'chain', ops: ['+', '-'], digits: [1, 1], terms: [3, 4], max: 30, rods: 2, count: 8,
      require: 'ten', noMix: true, demo: [[7, 5, -8]],
      intro: '連加減裡面，個位放不下或不夠走的時候，就請十位的隊長幫忙。' },
    { id: 'w2-g12', world: 2, title: '12級檢定', type: 'chain', exam: 12, ops: ['+', '-'], digits: [1, 1], ramp: RAMP6, passRate: 0.7, max: 30, rods: 2, count: 10,
      require: 'ten', requireN: 2, noMix: true, demo: [[8, 6, -9, 7]],
      intro: '12級檢定：會用到十的好朋友（加和減）的連加減，10 題答對 7 題就過關！' },
    { id: 'w2-6', world: 2, title: '隊長和大精靈：加', type: 'calc', ops: ['+'], max: 20, rods: 2, maxB: 9, count: 8,
      require: ['ten', 'five'], demo: [[6, '+', 7], [5, '+', 8]],
      intro: '這是第二區最難的一招：十的好朋友和五的好朋友一起用！', story: STORY_W2_6, storyQ: [6, '+', 7] },
    { id: 'w2-7', world: 2, title: '隊長和大精靈：減', type: 'calc', ops: ['-'], max: 20, rods: 2, maxB: 9, count: 8,
      require: ['ten', 'five'], demo: [[12, '-', 7], [13, '-', 6]],
      intro: '減法也可以讓隊長和大精靈一起幫忙！', story: STORY_W2_7, storyQ: [12, '-', 7] },
    { id: 'w2-c2', world: 2, title: '隊長和大精靈連加減', type: 'chain', ops: ['+', '-'], digits: [1, 1], terms: [3, 4], max: 40, rods: 2, count: 8,
      require: ['ten', 'five'], demo: [[6, 7, -5]],
      intro: '連加減裡面，十的好朋友減不下去、加不上去的時候，就再請五的好朋友幫忙。' },
    { id: 'w2-g11', world: 2, title: '11級檢定', type: 'chain', exam: 11, ops: ['+', '-'], digits: [1, 1], ramp: RAMP6, passRate: 0.7, max: 40, rods: 2, count: 10,
      require: ['ten', 'five'], requireN: 2, demo: [[6, 7, 4, -7]],
      intro: '11級檢定：隊長和大精靈一起幫忙的連加減，10 題答對 7 題就過關！' },
    { id: 'w2-c3', world: 2, title: '一位數連加減總複習', type: 'chain', ops: ['+', '-'], digits: [1, 1], terms: [4, 5], max: 50, rods: 2, count: 8,
      demo: [[9, 8, -6, 7]], intro: '各種招式都會用到，一口一口慢慢撥。' },
    { id: 'w2-g10', world: 2, title: '10級檢定', type: 'chain', exam: 10, ops: ['+', '-'], digits: [1, 1], ramp: RAMP6, passRate: 0.7, max: 50, rods: 2, count: 10,
      demo: [[8, 7, -6, 9]], boss: 'boss2', story: STORY_W2_8,
      intro: '打敗大亂怪！10級檢定：一位數的連加減，10 題答對 7 題就過關。' },
    // 第三區（2026-11-27）：3 根柱子；mult＝兩個數字都是整十、minB＝第二個數字最小
    { id: 'w3-1', world: 3, title: '認識一百以內', type: 'set', min: 20, max: 99, rods: 3, count: 8, demo: [73, 46],
      intro: '十位上面的珠子是大隊長，代表 50；下面的隊長，一位代表 10。', story: STORY_W3_1 },
    { id: 'w3-2', world: 3, title: '看珠說數字', type: 'read', min: 20, max: 100, rods: 3, count: 8, demo: [68, 100],
      intro: '先看十位是幾，再看個位是幾。', story: STORY_W3_2 },
    { id: 'w3-3', world: 3, title: '整十加減', type: 'calc', ops: ['+', '-'], max: 90, mult: 10, rods: 3, count: 8,
      allow: ['direct', 'five'], demo: [[30, '+', 40], [70, '-', 20]],
      intro: '整十的數字只要撥十位，就像個位一樣算。', story: STORY_W3_3, storyQ: [30, '+', 40] },
    { id: 'w3-4', world: 3, title: '兩位數加減', type: 'calc', ops: ['+', '-'], max: 99, minA: 11, minB: 11, rods: 3, count: 8,
      allow: ['direct', 'five'], demo: [[23, '+', 45], [68, '-', 25]],
      intro: '先撥十位，再撥個位。這一關都不用進位、退位。', story: STORY_W3_4, storyQ: [23, '+', 45] },
    // 2026-11-27 照檢定分級：9級＝一、二位數連加減（最多 5 口）、8級（6 口）、7級（7 口）
    { id: 'w3-c1', world: 3, title: '兩位數連加減', type: 'chain', ops: ['+', '-'], digits: [1, 2], terms: [3, 3], max: 99, rods: 3, count: 8,
      allow: ['direct', 'five'], demo: [[23, 45, -31]],
      intro: '兩位數的連加減：每一口都先撥十位，再撥個位。這一關都不用進位、退位。' },
    { id: 'w3-5', world: 3, title: '加一位數進位', type: 'calc', ops: ['+'], max: 99, minA: 20, maxB: 9, rods: 3, count: 8,
      require: 'ten', demo: [[27, '+', 8], [46, '+', 7]],
      intro: '個位放不下，就請十位的隊長來幫忙。', story: STORY_W3_5, storyQ: [27, '+', 8] },
    { id: 'w3-6', world: 3, title: '減一位數退位', type: 'calc', ops: ['-'], max: 99, minA: 20, maxB: 9, rods: 3, count: 8,
      require: 'ten', demo: [[32, '-', 5], [51, '-', 7]],
      intro: '個位不夠走，就請十位的隊長回家幫忙。', story: STORY_W3_6, storyQ: [32, '-', 5] },
    { id: 'w3-g9', world: 3, title: '9級檢定', type: 'chain', exam: 9, ops: ['+', '-'], digits: [1, 2], ramp: RAMP5, passRate: 0.7, max: 99, rods: 3, count: 10,
      require: 'ten', demo: [[27, 8, -15, 6]],
      intro: '9級檢定：一位數和兩位數的連加減，最多 5 口，10 題答對 7 題就過關！' },
    { id: 'w3-7', world: 3, title: '加兩位數進位', type: 'calc', ops: ['+'], max: 99, minA: 11, minB: 11, rods: 3, count: 8,
      require: 'ten', demo: [[38, '+', 45], [27, '+', 36]],
      intro: '先撥十位，再撥個位；個位放不下就進位。', story: STORY_W3_7, storyQ: [38, '+', 45] },
    { id: 'w3-8', world: 3, title: '減兩位數退位', type: 'calc', ops: ['-'], max: 99, minA: 20, minB: 11, rods: 3, count: 8,
      require: 'ten', demo: [[72, '-', 38], [53, '-', 26]],
      intro: '先撥十位，再撥個位；個位不夠走就退位。', story: STORY_W3_8, storyQ: [72, '-', 38] },
    { id: 'w3-g8', world: 3, title: '8級檢定', type: 'chain', exam: 8, ops: ['+', '-'], digits: [1, 2], ramp: RAMP6, passRate: 0.7, max: 99, rods: 3, count: 10,
      require: 'ten', requireN: 2, demo: [[38, 45, -27, 9]],
      intro: '8級檢定：一位數和兩位數的連加減，最多 6 口，10 題答對 7 題就過關！' },
    { id: 'w3-9', world: 3, title: '湊到一百救國王', type: 'calc', ops: ['+'], max: 100, minAns: 100, minA: 50, rods: 3, count: 8,
      demo: [[65, '+', 35], [98, '+', 2]],
      intro: '十位滿了還要進位，就請百位的精靈國王來！', story: STORY_W3_9, storyQ: [65, '+', 35] },
    { id: 'w3-g7', world: 3, title: '7級檢定', type: 'chain', exam: 7, ops: ['+', '-'], digits: [1, 2], ramp: RAMP7, passRate: 0.7, max: 199, rods: 3, count: 10,
      require: 'ten', requireN: 2, demo: [[65, 35, 48, -27]], boss: 'boss3', story: STORY_W3_10,
      intro: '打敗亂亂將軍！7級檢定：最多 7 口的連加減，答案可能超過 100，10 題答對 7 題就過關。' },
    // 第四區「星光王宮」（2026-11-28）：珠算 6 級的加減＝二～三位數連加減；算盤 4 根（答案可能超過 1000）
    { id: 'w4-1', world: 4, title: '認識三位數', type: 'set', min: 100, max: 999, rods: 4, count: 8, demo: [365, 208],
      intro: '百位的珠子是精靈國王，一位代表 100。先撥百位，再撥十位，最後撥個位。', story: STORY_W4_1 },
    { id: 'w4-2', world: 4, title: '看珠說三位數', type: 'read', min: 100, max: 999, rods: 4, count: 8, demo: [472, 906],
      intro: '從左邊看過來：百位幾、十位幾、個位幾。', story: STORY_W4_2 },
    { id: 'w4-3', world: 4, title: '三位數加減', type: 'chain', ops: ['+', '-'], digits: [3, 3], terms: [2, 2], max: 999, rods: 4,
      count: 8, allow: ['direct', 'five'], demo: [[231, 152], [586, -243]],
      intro: '三位數也是從左邊撥：先百位、再十位、最後個位。這一關都不用進位、退位。', story: STORY_W4_3 },
    { id: 'w4-4', world: 4, title: '三位數進位退位', type: 'chain', ops: ['+', '-'], digits: [2, 3], terms: [2, 2], max: 999, rods: 4,
      count: 8, require: 'ten', demo: [[178, 45], [302, -67]],
      intro: '哪一位放不下，就請左邊那一位加 1；不夠走，就請左邊那一位減 1。', story: STORY_W4_4 },
    { id: 'w4-c1', world: 4, title: '二三位數連加減', type: 'chain', ops: ['+', '-'], digits: [2, 3], terms: [3, 4], max: 1999, rods: 4,
      count: 8, demo: [[245, 318, -126]], intro: '好幾個二位數、三位數連在一起，一口一口撥。' },
    { id: 'w4-c2', world: 4, title: '二三位數連加減五口', type: 'chain', ops: ['+', '-'], digits: [2, 3], terms: [5, 5], max: 2999, rods: 4,
      count: 8, demo: [[452, 87, -213, 365, 94]], intro: '五口的連加減，慢慢撥、不要急。' },
    { id: 'w4-g6', world: 4, title: '6級加減檢定', type: 'chain', exam: 6, ops: ['+', '-'], digits: [2, 3], ramp: RAMP6, passRate: 0.7,
      max: 2999, rods: 4, count: 10, demo: [[365, 248, -127, 92]], boss: 'boss4', story: STORY_W4_5,
      intro: '打敗亂亂騎士！6 級的珠算加減：二～三位數的連加減，10 題答對 7 題就合格。' },
    // 心算第一區「夢境森林」（心算 15～13 級）
    { id: 'm1-1', world: 101, track: 'mental', title: '腦中的算盤', type: 'read', min: 1, max: 9, rods: 2, count: 8, flash: 3000,
      demo: [7, 3], intro: '算盤只出現 3 秒，記住珠子的樣子，再選出它是多少。', story: STORY_M1_1 },
    { id: 'm1-2', world: 101, track: 'mental', title: '直接加減・看得到', type: 'chain', mental: 0, ops: ['+', '-'], digits: [1, 1],
      terms: [2, 3], max: 9, rods: 2, count: 8, allow: ['direct'], demo: [[2, 5, 1]],
      intro: '先用看得到的算盤，撥的時候記住珠子怎麼動。', story: STORY_M1_2 },
    { id: 'm1-3', world: 101, track: 'mental', title: '直接加減・變淡', type: 'chain', mental: 1, ops: ['+', '-'], digits: [1, 1],
      terms: [2, 3], max: 9, rods: 2, count: 8, allow: ['direct'], demo: [[1, 5, 3]],
      intro: '算盤變淡了，不能撥。看著淡淡的算盤，在腦中撥珠子，再按答案。' },
    { id: 'm1-4', world: 101, track: 'mental', title: '直接加減・消失', type: 'chain', mental: 2, ops: ['+', '-'], digits: [1, 1],
      terms: [2, 3], max: 9, rods: 2, count: 8, allow: ['direct'], demo: [[3, 5, -2]],
      intro: '算盤消失了！閉上眼睛，想像算盤，一口一口撥，再按答案。' },
    { id: 'm1-g15', world: 101, track: 'mental', title: '心算準12級', type: 'chain', mental: 2, exam: 15, grade: '準12', ops: ['+', '-'], digits: [1, 1],
      ramp: RAMP_M5, passRate: 0.7, max: 9, rods: 2, count: 10, allow: ['direct'], demo: [[2, 5, 1, -3]],
      intro: '心算 15 級檢定：只用直接撥的心算，3 口慢慢到 5 口，10 題答對 7 題就合格。' },
    { id: 'm1-5', world: 101, track: 'mental', title: '五的好朋友・看得到', type: 'chain', mental: 0, ops: ['+', '-'], digits: [1, 1],
      terms: [2, 3], max: 9, rods: 2, count: 8, require: 'five', allow: ['direct', 'five'], demo: [[3, 4, -2]],
      intro: '五的好朋友也能在腦中撥。先看著算盤，記住大精靈怎麼下來、小精靈怎麼回家。' },
    { id: 'm1-6', world: 101, track: 'mental', title: '五的好朋友・變淡', type: 'chain', mental: 1, ops: ['+', '-'], digits: [1, 1],
      terms: [2, 3], max: 9, rods: 2, count: 8, require: 'five', allow: ['direct', 'five'], demo: [[4, 3]],
      intro: '算盤變淡了，在腦中請大精靈幫忙。' },
    { id: 'm1-7', world: 101, track: 'mental', title: '五的好朋友・消失', type: 'chain', mental: 2, ops: ['+', '-'], digits: [1, 1],
      terms: [2, 3], max: 9, rods: 2, count: 8, require: 'five', allow: ['direct', 'five'], demo: [[2, 4, -3]],
      intro: '閉上眼睛，想像大精靈和小精靈，一口一口撥。' },
    { id: 'm1-g14', world: 101, track: 'mental', title: '心算五的好朋友檢定', type: 'chain', mental: 2, exam: 14, skill: '心算五的好朋友勳章', skillIcon: '🖐️', ops: ['+', '-'], digits: [1, 1],
      ramp: RAMP_M5, passRate: 0.7, max: 9, rods: 2, count: 10, require: 'five', allow: ['direct', 'five'], demo: [[4, 3, -4, 2]],
      intro: '心算 14 級檢定：會用到五的好朋友的心算，10 題答對 7 題就合格。' },
    { id: 'm1-8', world: 101, track: 'mental', title: '十的好朋友・變淡', type: 'chain', mental: 1, ops: ['+'], digits: [1, 1],
      terms: [2, 3], max: 99, rods: 2, count: 8, require: 'ten', noMix: true, demo: [[7, 3, 4]],
      intro: '十的好朋友：個位放不下，就請十位的隊長來。在淡淡的算盤上想一想。' },
    { id: 'm1-9', world: 101, track: 'mental', title: '十的好朋友・消失', type: 'chain', mental: 2, ops: ['+'], digits: [1, 1],
      terms: [2, 3], max: 99, rods: 2, count: 8, require: 'ten', noMix: true, demo: [[8, 5]],
      intro: '閉上眼睛，個位放不下的時候，記得請十位的隊長來幫忙。' },
    { id: 'm1-g13', world: 101, track: 'mental', title: '心算十的好朋友檢定', type: 'chain', mental: 2, exam: 13, skill: '心算十的好朋友勳章', skillIcon: '🔟', ops: ['+'], digits: [1, 1],
      ramp: RAMP_M3, passRate: 0.7, max: 99, rods: 2, count: 10, require: 'ten', noMix: true, demo: [[6, 4, 8]],
      boss: 'boss5', story: STORY_M1_8,
      intro: '打敗夢魔！心算 13 級檢定：十的好朋友的心算連加，10 題答對 7 題就合格。' },
    // 心算第二區「雲上花園」（心算 12～10 級，2026-11-29）：內容照珠算第二區，口數少一點
    { id: 'm2-1', world: 102, track: 'mental', title: '十的好朋友・減・看得到', type: 'calc', mental: 0, ops: ['-'], max: 20, minA: 11, rods: 2, maxB: 9,
      count: 8, require: 'ten', allow: ['direct', 'ten'], demo: [[13, '-', 5], [12, '-', 9]],
      intro: '個位不夠走，請十位的隊長回家。先看著算盤，記住珠子怎麼動。', story: STORY_M2_1, storyQ: [13, '-', 5] },
    { id: 'm2-2', world: 102, track: 'mental', title: '十的好朋友・減・變淡', type: 'calc', mental: 1, ops: ['-'], max: 20, minA: 11, rods: 2, maxB: 9,
      count: 8, require: 'ten', allow: ['direct', 'ten'], demo: [[15, '-', 7]],
      intro: '算盤變淡了，在腦中請隊長回家，再加上好朋友。' },
    { id: 'm2-3', world: 102, track: 'mental', title: '十的好朋友連加減・消失', type: 'chain', mental: 2, ops: ['+', '-'], digits: [1, 1],
      terms: [3, 3], max: 30, rods: 2, count: 8, require: 'ten', noMix: true, demo: [[7, 5, -8]],
      intro: '算盤消失了！個位放不下或不夠走，就在腦中請十位的隊長幫忙。' },
    { id: 'm2-g12', world: 102, track: 'mental', title: '心算12級', type: 'chain', mental: 2, exam: 12, ops: ['+', '-'], digits: [1, 1],
      ramp: RAMP_M4, passRate: 0.7, max: 30, rods: 2, count: 10, require: 'ten', noMix: true, demo: [[8, 6, -9]],
      intro: '心算 12 級檢定：十的好朋友加和減的心算，3 口到 4 口，10 題答對 7 題就合格。' },
    { id: 'm2-4', world: 102, track: 'mental', title: '隊長和大精靈・看得到', type: 'calc', mental: 0, ops: ['+', '-'], max: 20, rods: 2, maxB: 9,
      count: 8, require: ['ten', 'five'], demo: [[6, '+', 7], [12, '-', 7]],
      intro: '十的好朋友和五的好朋友一起用！先看著算盤記住珠子怎麼動。', story: STORY_M2_4, storyQ: [6, '+', 7] },
    { id: 'm2-5', world: 102, track: 'mental', title: '隊長和大精靈・變淡', type: 'calc', mental: 1, ops: ['+', '-'], max: 20, rods: 2, maxB: 9,
      count: 8, require: ['ten', 'five'], demo: [[5, '+', 8]],
      intro: '算盤變淡了，在腦中請隊長和大精靈一起幫忙。' },
    { id: 'm2-6', world: 102, track: 'mental', title: '隊長和大精靈・消失', type: 'chain', mental: 2, ops: ['+', '-'], digits: [1, 1],
      terms: [2, 3], max: 40, rods: 2, count: 8, require: ['ten', 'five'], demo: [[6, 7, -5]],
      intro: '閉上眼睛，想像隊長和大精靈，一口一口撥。' },
    { id: 'm2-g11', world: 102, track: 'mental', title: '心算11級', type: 'chain', mental: 2, exam: 11, ops: ['+', '-'], digits: [1, 1],
      ramp: RAMP_M4, passRate: 0.7, max: 40, rods: 2, count: 10, require: ['ten', 'five'], demo: [[6, 7, 4]],
      intro: '心算 11 級檢定：隊長和大精靈一起幫忙的心算，3 口到 4 口，10 題答對 7 題就合格。' },
    { id: 'm2-7', world: 102, track: 'mental', title: '一位數總複習・消失', type: 'chain', mental: 2, ops: ['+', '-'], digits: [1, 1],
      terms: [4, 4], max: 50, rods: 2, count: 8, demo: [[9, 8, -6, 7]],
      intro: '各種招式都會用到，在腦中一口一口慢慢撥。' },
    { id: 'm2-g10', world: 102, track: 'mental', title: '心算10級', type: 'chain', mental: 2, exam: 10, ops: ['+', '-'], digits: [1, 1],
      ramp: RAMP_M5, passRate: 0.7, max: 50, rods: 2, count: 10, demo: [[8, 7, -6]], boss: 'boss6', story: STORY_M2_8,
      intro: '打敗雲霧巨人！心算 10 級檢定：一位數的心算連加減，3 口到 5 口，10 題答對 7 題就合格。' },
    // 心算第三區「彩虹天空」（心算 9～7 級，2026-12-01）：照珠算第三區，口數比珠算少（9 級 3→4、8 級 3→5、7 級 4→5）
    { id: 'm3-1', world: 103, track: 'mental', title: '兩位數加減・看得到', type: 'calc', mental: 0, ops: ['+', '-'], max: 99, minA: 11, minB: 11,
      rods: 3, count: 8, allow: ['direct', 'five'], demo: [[23, '+', 45], [68, '-', 25]],
      intro: '兩位數：先撥十位，再撥個位。先看著算盤，記住珠子怎麼動。', story: STORY_M3_1, storyQ: [23, '+', 45] },
    { id: 'm3-2', world: 103, track: 'mental', title: '兩位數加減・變淡', type: 'calc', mental: 1, ops: ['+', '-'], max: 99, minA: 11, minB: 11,
      rods: 3, count: 8, allow: ['direct', 'five'], demo: [[34, '+', 52]],
      intro: '算盤變淡了，在腦中先撥十位，再撥個位。' },
    { id: 'm3-3', world: 103, track: 'mental', title: '兩位數連加減・消失', type: 'chain', mental: 2, ops: ['+', '-'], digits: [1, 2], bigTerms: 1,
      terms: [3, 3], max: 99, rods: 3, count: 8, allow: ['direct', 'five'], demo: [[23, 45, -31]],
      intro: '算盤消失了！每一口都在腦中先撥十位，再撥個位。這一關都不用進位、退位。' },
    { id: 'm3-4', world: 103, track: 'mental', title: '進位退位・看得到', type: 'calc', mental: 0, ops: ['+', '-'], max: 99, minA: 20, maxB: 9,
      rods: 3, count: 8, require: 'ten', demo: [[27, '+', 8], [32, '-', 5]],
      intro: '個位放不下或不夠走，就請十位的隊長幫忙。先看著算盤練。', story: STORY_M3_4, storyQ: [27, '+', 8] },
    { id: 'm3-5', world: 103, track: 'mental', title: '進位退位・變淡', type: 'calc', mental: 1, ops: ['+', '-'], max: 99, minA: 20, maxB: 9,
      rods: 3, count: 8, require: 'ten', demo: [[46, '+', 7], [51, '-', 7]],
      intro: '算盤變淡了，在腦中請十位的隊長來幫忙。' },
    { id: 'm3-g9', world: 103, track: 'mental', title: '心算9級', type: 'chain', mental: 2, exam: 9, ops: ['+', '-'], digits: [1, 2], bigTerms: 1,
      ramp: RAMP_M4, passRate: 0.7, max: 99, rods: 3, count: 10, require: 'ten', demo: [[27, 8, -15]],
      intro: '心算 9 級檢定：一位數和兩位數的心算連加減，3 口到 4 口，10 題答對 7 題就合格。' },
    { id: 'm3-6', world: 103, track: 'mental', title: '兩位數進位退位・看得到', type: 'calc', mental: 0, ops: ['+', '-'], max: 99, minA: 20, minB: 11,
      rods: 3, count: 8, require: 'ten', demo: [[38, '+', 45], [72, '-', 38]],
      intro: '先撥十位，再撥個位；個位放不下就進位，不夠走就退位。先看著算盤練。' },
    { id: 'm3-7', world: 103, track: 'mental', title: '兩位數進位退位・變淡', type: 'calc', mental: 1, ops: ['+', '-'], max: 99, minA: 20, minB: 11,
      rods: 3, count: 8, require: 'ten', demo: [[27, '+', 36], [53, '-', 26]],
      intro: '算盤變淡了，在腦中先撥十位，再撥個位，記得進位、退位。' },
    { id: 'm3-8', world: 103, track: 'mental', title: '兩位數連加減・4口', type: 'chain', mental: 2, ops: ['+', '-'], digits: [1, 2], bigTerms: 2,
      terms: [4, 4], max: 99, rods: 3, count: 8, require: 'ten', demo: [[38, 45, -27, 9]],
      intro: '算盤消失了！4 口的連加減，一口一口在腦中撥。' },
    { id: 'm3-g8', world: 103, track: 'mental', title: '心算8級', type: 'chain', mental: 2, exam: 8, ops: ['+', '-'], digits: [1, 2], bigTerms: 2,
      ramp: RAMP_M5, passRate: 0.7, max: 99, rods: 3, count: 10, require: 'ten', requireN: 2, demo: [[38, 45, -27]],
      intro: '心算 8 級檢定：一位數和兩位數的心算連加減，3 口到 5 口，10 題答對 7 題就合格。' },
    { id: 'm3-9', world: 103, track: 'mental', title: '超過一百・變淡', type: 'calc', mental: 1, ops: ['+'], max: 199, minAns: 100, minA: 50, maxB: 99, rods: 3, count: 8,   // maxB 2026-12-05：原本會出 61＋138（三位數），心算第三區只教兩位數
      demo: [[65, '+', 35], [98, '+', 7]],
      intro: '十位滿了還要進位，就請百位的精靈國王來！', story: STORY_M3_11, storyQ: [65, '+', 35] },
    { id: 'm3-10', world: 103, track: 'mental', title: '兩位數總複習・消失', type: 'chain', mental: 2, ops: ['+', '-'], digits: [1, 2], bigTerms: 2,
      terms: [5, 5], max: 199, rods: 3, count: 8, require: 'ten', requireN: 2, demo: [[65, 35, 48, -27, 9]],
      intro: '各種招式都會用到，答案可能超過 100。在腦中一口一口慢慢撥。' },
    { id: 'm3-g7', world: 103, track: 'mental', title: '心算7級', type: 'chain', mental: 2, exam: 7, ops: ['+', '-'], digits: [1, 2], bigTerms: 2,
      ramp: RAMP_M45, passRate: 0.7, max: 199, rods: 3, count: 10, require: 'ten', requireN: 2, demo: [[65, 35, 48, -27]],
      boss: 'boss8', story: STORY_M3_13,
      intro: '打敗雷電怪！心算 7 級檢定：4 口到 5 口的心算連加減，答案可能超過 100，10 題答對 7 題就合格。' },
    // 心算第四區「流星銀河」（2026-12-05）：口數一步一步加長到主流 6 級的 8 口；bigExact＝剛好幾口是兩位數（主流：2 位數 3 口＋1 位數 2 口）
    { id: 'm4-1', world: 104, track: 'mental', title: '長長的一位數・看得到', type: 'chain', mental: 0, minMinus: 1, ops: ['+', '-'], digits: [1, 1],
      terms: [6, 6], max: 99, rods: 3, count: 8, require: 'ten', demo: [[7, 5, -3, 8, -6, 4]], story: STORY_M4_1,
      intro: '一位數 6 口的連加減。算盤看得到，一口一口撥，撥完一口再看下一口。' },
    { id: 'm4-2', world: 104, track: 'mental', title: '長長的一位數・變淡', type: 'chain', mental: 1, minMinus: 1, ops: ['+', '-'], digits: [1, 1],
      terms: [7, 7], max: 99, rods: 3, count: 8, require: 'ten', demo: [[6, 8, -4, 9, 3, -7, 5]],
      intro: '算盤變淡了！一位數 7 口，看著淡淡的算盤，在腦中撥。' },
    { id: 'm4-3', world: 104, track: 'mental', title: '一位數 8 口・消失', type: 'chain', mental: 2, minMinus: 1, ops: ['+', '-'], digits: [1, 1],
      terms: [8, 8], max: 99, rods: 3, count: 8, require: 'ten', demo: [[9, 4, -6, 8, 7, -3, 5, -2]],
      intro: '算盤消失了！一位數 8 口，跟真的心算 6 級一樣長。慢慢來，一口一口撥。' },
    { id: 'm4-4', world: 104, track: 'mental', title: '兩位數三口・看得到', type: 'chain', mental: 0, ops: ['+', '-'], digits: [2, 2],
      terms: [3, 3], max: 299, rods: 3, count: 8, require: 'ten', demo: [[47, 86, -35]],
      intro: '三個兩位數連加減，答案可能超過 100。先撥十位，再撥個位。' },
    { id: 'm4-5', world: 104, track: 'mental', title: '兩位數加一位數・變淡', type: 'chain', mental: 1, minMinus: 1, ops: ['+', '-'], digits: [1, 2],
      bigShare: 0.6, terms: [5, 5], max: 299, rods: 3, count: 8, require: 'ten', demo: [[58, 7, 64, -9, 32]],
      intro: '3 口兩位數、2 口一位數，混在一起。看著淡淡的算盤，在腦中撥。' },
    { id: 'm4-6', world: 104, track: 'mental', title: '混合 5 口・消失', type: 'chain', mental: 2, minMinus: 1, ops: ['+', '-'], digits: [1, 2],
      bigShare: 0.4, terms: [5, 5], max: 299, rods: 3, count: 8, require: 'ten', requireN: 2, demo: [[36, 8, 75, -6, 23]],
      intro: '算盤消失了！一位數和兩位數混在一起，5 口的心算連加減。' },
    { id: 'm4-7', world: 104, track: 'mental', title: '6 級總複習・消失', type: 'chain', mental: 2, minMinus: 1, ops: ['+', '-'], digits: [1, 2],
      bigShare: 0.4, altOne: true, terms: [6, 8], max: 299, rods: 3, count: 8, require: 'ten', requireN: 2, demo: [[42, 7, 65, -9, 3, 28, -5, 6]],
      intro: '6 級總複習：6 口到 8 口，有一位數也有兩位數，跟真的心算 6 級一樣長！' },
    { id: 'm4-g6', world: 104, track: 'mental', title: '心算6級', type: 'chain', mental: 2, exam: 6, minMinus: 1, ops: ['+', '-'], digits: [1, 2], bigShare: 0.6, altOne: true,
      ramp: RAMP_M57, passRate: 0.7, max: 299, rods: 3, count: 10, require: 'ten', requireN: 2, demo: [[42, 7, 65, -9, 3]],
      boss: 'boss10', story: STORY_M4_G,
      intro: '打敗流星怪！心算 6 級檢定：5 口到 7 口的心算連加減，有一位數也有兩位數，10 題答對 7 題就合格。' },
    // 之後的區域（使用者 2026-11-28 決定：先加減、再心算模式、再乘除）
    // 第五區「乘法王國」5a（2026-11-29）：type 'mul' 一題是 [a, '×', b]＝a × b＝b 個 a；tables＝哪幾個數字的乘法、mulB＝乘數範圍
    // pic：一直有「幾隊精靈」的圖；words：題目寫「b 個 a」不寫乘號；跟著做的時候一定有圖
    { id: 'w5-1', world: 5, title: '什麼是乘法', type: 'chain', groups: [2, 3], gb: [2, 5], ops: ['+'], digits: [1, 1], terms: [2, 3],
      max: 20, rods: 2, count: 8, demo: [[4, 4, 4]], intro: '「幾個幾」就是同樣的數字加好幾次，用算盤一隊一隊加起來！',
      story: STORY_W5_1, storyQ: [8, '+', 4] },
    { id: 'w5-2', world: 5, title: '幾個幾', type: 'mul', max: 81, words: true, pic: true, tables: [2, 3, 4, 5], mulB: [2, 5], count: 8,
      demo: [[5, '×', 2], [3, '×', 4]], intro: '看圖數一數：有幾隊、每隊幾個，再按出一共有幾個。', story: STORY_W5_2 },
    { id: 'w5-3', world: 5, title: '乘號 ×', type: 'mul', max: 81, pic: true, tables: [2, 3, 4, 5], mulB: [2, 5], count: 8,
      demo: [[4, '×', 3]], intro: '3 個 4 寫成 4 × 3。看圖算算看！', story: STORY_W5_3 },
    { id: 'w5-4', world: 5, chant: true, title: '2 和 5 的乘法', type: 'mul', max: 81, tables: [2, 5], mulB: [1, 9], count: 10,
      demo: [[2, '×', 3], [5, '×', 4]], intro: '跟著唸口訣，2 和 5 的乘法最簡單！', story: STORY_W5_4 },
    { id: 'w5-5', world: 5, chant: true, title: '3 和 4 的乘法', type: 'mul', max: 81, tables: [3, 4], mulB: [1, 9], count: 10,
      demo: [[3, '×', 4], [4, '×', 6]], intro: '3 和 4 的口訣，唸熟就會了！', story: STORY_W5_5 },
    { id: 'w5-6', world: 5, chant: true, title: '6 和 7 的乘法', type: 'mul', max: 81, tables: [6, 7], mulB: [1, 9], count: 10,
      demo: [[6, '×', 2], [7, '×', 4]], intro: '6 和 7 比較大，忘記的時候從前一個加上去。', story: STORY_W5_6 },
    { id: 'w5-7', world: 5, chant: true, title: '8 和 9 的乘法', type: 'mul', max: 81, tables: [8, 9], mulB: [1, 9], count: 10,
      demo: [[8, '×', 3], [9, '×', 3]], intro: '最大的 8 和 9，加油！', story: STORY_W5_7 },
    { id: 'w5-8', world: 5, chant: true, title: '1 和 0 的乘法', type: 'mul', max: 81, tables: [1, 0], mulB: [0, 9], zeroB: true, count: 8,   // mulB 從 0＋zeroB：也出 7 × 0 這種「0 隊」
      demo: [[1, '×', 5], [0, '×', 3]], intro: '乘以 1 還是自己，有 0 就是 0。', story: STORY_W5_8 },
    { id: 'w5-9', world: 5, title: '九九總複習', type: 'mul', max: 81, tables: [2, 3, 4, 5, 6, 7, 8, 9], mulB: [1, 9], count: 10,
      demo: [[7, '×', 8]], intro: '各種乘法都會出現，在腦中唸口訣！', story: STORY_W5_9 },
    { id: 'w5-g', world: 5, title: '九九勳章', type: 'mul', max: 81, badge: '九九勳章', tables: [1, 2, 3, 4, 5, 6, 7, 8, 9], mulB: [1, 9],
      count: 10, passRate: 0.8, demo: [[6, '×', 7]], boss: 'boss7', story: STORY_W5_G, badgeIcon: '9×9',
      intro: '打敗九九怪！1 到 9 的乘法，10 題答對 8 題，就能拿到九九勳章。' },
    // 5b 用算盤算乘法（2026-12-02）：type 'mulab'，一題 [a, '×', b]（a 兩位數、b 2～9），算盤上撥「十位積」再加「個位積」（Lessons.mulTerms）
    // aTens：只出整十；onesSmall／onesBig：個位乘完是一位數／兩位數；minAns：答案至少多少；max：答案最多多少
    { id: 'w5-b1', world: 5, title: '整十乘一位數', type: 'mulab', aTens: true, minA: 10, maxA: 90, mulB: [2, 9], max: 90, rods: 3, count: 8,
      demo: [[20, '×', 4], [30, '×', 3]], intro: '整十的乘法：先用口訣算出幾個十，再撥在十位。', story: STORY_W5_B1, storyQ: [20, '×', 4] },
    { id: 'w5-b2', world: 5, title: '拆開乘再加', type: 'mulab', onesSmall: true, minA: 11, maxA: 49, mulB: [2, 9], max: 99, rods: 3, count: 8,
      demo: [[23, '×', 3], [12, '×', 4]], intro: '把兩位數拆成十位和個位：先乘十位撥上去，再乘個位加上去。', story: STORY_W5_B2, storyQ: [23, '×', 3] },
    { id: 'w5-b3', world: 5, title: '個位乘出兩位數', type: 'mulab', onesBig: true, minA: 11, maxA: 49, mulB: [2, 9], max: 99, rods: 3, count: 8,
      demo: [[24, '×', 4], [13, '×', 5]], intro: '個位乘出來是兩位數，例如 4 × 4 ＝ 16，就加 16：十位加 1，個位加 6。' },
    { id: 'w5-b4', world: 5, title: '乘出超過一百', type: 'mulab', minA: 11, maxA: 99, mulB: [2, 9], minAns: 100, max: 891, rods: 3, count: 8,
      demo: [[43, '×', 3], [56, '×', 4]], intro: '十位乘出來超過 10 個十，就請百位的國王來。', story: STORY_W5_B4, storyQ: [43, '×', 3] },
    { id: 'w5-b5', world: 5, title: '算盤乘法總複習', type: 'mulab', minA: 11, maxA: 99, mulB: [2, 9], max: 891, rods: 3, count: 10,
      demo: [[67, '×', 8]], intro: '各種兩位數乘一位數，拆開乘，再加起來。' },
    { id: 'w5-bg', world: 5, title: '算盤乘法勳章', type: 'mulab', badge: '算盤乘法勳章', badgeIcon: '🧮', minA: 11, maxA: 99, mulB: [2, 9], max: 891, rods: 3,
      count: 10, passRate: 0.8, demo: [[46, '×', 7]], boss: 'boss9', story: STORY_W5_BG,
      intro: '打敗乘乘怪！兩位數乘一位數，10 題答對 8 題，就能拿到算盤乘法勳章。' },
    // 第六區「魔王塔」6a（2026-12-05）：type 'div' 一題是 [a, '÷', b]；tables＝除數、divQ＝商的範圍；
    // words：'share' 平分（圖：b 隊每隊 c 個）、'group' 分組（圖：c 組每組 b 個）；沒寫就是分組的圖。openAfter：九九勳章過了就開，不用先過算盤乘法
    { id: 'w6-1', world: 6, title: '分一分（平分）', type: 'div', words: 'share', pic: true, tables: [2, 3, 4, 5], divQ: [2, 5], max: 81, count: 8,
      openAfter: 'w5-g', demo: [[12, '÷', 3], [10, '÷', 2]], story: STORY_W6_1,
      intro: '一人一顆輪流發，每個人拿到一樣多，就是「平分」。看圖數一數，每隊分到幾個？' },
    { id: 'w6-2', world: 6, title: '裝一裝（分組）', type: 'div', words: 'group', pic: true, tables: [2, 3, 4, 5], divQ: [2, 5], max: 81, count: 8,
      demo: [[12, '÷', 3], [15, '÷', 5]], story: STORY_W6_2,
      intro: '每幾個裝一袋，可以裝幾袋？看圖一袋一袋數。' },
    { id: 'w6-3', world: 6, title: '除號 ÷', type: 'div', pic: true, tables: [2, 3, 4, 5], divQ: [2, 5], max: 81, count: 8,
      demo: [[12, '÷', 3], [20, '÷', 4]], story: STORY_W6_3,
      intro: '12 ÷ 3 讀成「十二除以三」。想「3 乘以幾等於 12」，就是答案。' },
    { id: 'w6-4', world: 6, title: '用 2 和 5 的口訣除', type: 'div', tables: [2, 5], divQ: [1, 9], max: 81, count: 10,
      demo: [[10, '÷', 2], [35, '÷', 5]], story: STORY_W6_4,
      intro: '÷ 2 就想 2 的口訣，÷ 5 就想 5 的口訣。不會的時候按「口訣表」。' },
    { id: 'w6-5', world: 6, title: '用 3 和 4 的口訣除', type: 'div', tables: [3, 4], divQ: [1, 9], max: 81, count: 10,
      demo: [[21, '÷', 3], [32, '÷', 4]], intro: '÷ 3 就想 3 的口訣，÷ 4 就想 4 的口訣。' },
    { id: 'w6-6', world: 6, title: '用 6 和 7 的口訣除', type: 'div', tables: [6, 7], divQ: [1, 9], max: 81, count: 10,
      demo: [[42, '÷', 6], [56, '÷', 7]], intro: '÷ 6 就想 6 的口訣，÷ 7 就想 7 的口訣。' },
    { id: 'w6-7', world: 6, title: '用 8 和 9 的口訣除', type: 'div', tables: [8, 9], divQ: [1, 9], max: 81, count: 10,
      demo: [[72, '÷', 8], [63, '÷', 9]], intro: '÷ 8 就想 8 的口訣，÷ 9 就想 9 的口訣。' },
    { id: 'w6-8', world: 6, title: '1 和 0 的除法', type: 'div', tables: [1], divQ: [1, 9], zeroA: true, max: 81, count: 8,
      demo: [[6, '÷', 1], [0, '÷', 3]], story: STORY_W6_8,
      intro: '÷ 1 答案就是自己；0 ÷ 幾都是 0。不能除以 0 喔！' },
    { id: 'w6-9', world: 6, title: '九九除法總複習', type: 'div', tables: [2, 3, 4, 5, 6, 7, 8, 9], divQ: [1, 9], max: 81, count: 10,
      demo: [[54, '÷', 6]], intro: '2 到 9 的除法都會出。先看除以幾，再想那個數字的口訣。' },
    { id: 'w6-g', world: 6, title: '九九除法勳章', type: 'div', badge: '九九除法勳章', badgeIcon: '÷', tables: [1, 2, 3, 4, 5, 6, 7, 8, 9], divQ: [1, 9],
      max: 81, count: 10, passRate: 0.8, demo: [[56, '÷', 8]], boss: 'boss11', story: STORY_W6_G,
      intro: '打敗除除怪！1 到 9 的除法，10 題答對 8 題就拿到九九除法勳章。' },
    // 魔王塔第二層 算盤除法（2026-12-05）：type 'divab' 一題 [a, '÷', b]；算盤先撥好 a，口訣找商、減掉「商 × 除數」，減到 0；
    // 商是兩位數（主流 8 級除算：法、商共 3 位）。divRule：tens 商是整十、exact 兩位數每一位剛好、carry 兩位數往下帶、three 三位數
    { id: 'w6-b1', world: 6, title: '整十除以一位數', type: 'divab', divRule: 'tens', divB: [2, 9], max: 99, rods: 3, count: 8,
      demo: [[80, '÷', 4], [150, '÷', 5]], story: STORY_W6B_1,
      intro: '算盤上先撥好被除數。看最高位：裡面有幾個除數？商寫上去，算盤減掉，減到 0 就除完了。' },
    { id: 'w6-b2', world: 6, title: '兩位數除以一位數・剛好', type: 'divab', divRule: 'exact', divB: [2, 9], max: 99, rods: 3, count: 8,
      demo: [[84, '÷', 4], [69, '÷', 3]], intro: '十位、個位都剛好除得完：先除十位，再除個位。' },
    { id: 'w6-b3', world: 6, title: '兩位數除以一位數・往下帶', type: 'divab', divRule: 'carry', divB: [2, 9], max: 99, rods: 3, count: 8,
      demo: [[72, '÷', 3], [52, '÷', 4]], intro: '十位除不完，剩下的跟個位一起看。算盤上剩多少，就是下一次要看的數字。' },
    { id: 'w6-b4', world: 6, title: '三位數除以一位數', type: 'divab', divRule: 'three', divB: [2, 9], max: 99, rods: 3, count: 8,
      demo: [[156, '÷', 6], [128, '÷', 4]], intro: '百位比除數小，就先看前兩位。' },
    { id: 'w6-b5', world: 6, title: '算盤除法總複習', type: 'divab', divB: [2, 9], max: 99, rods: 3, count: 10,
      demo: [[96, '÷', 8]], intro: '兩位數、三位數的除法都會出，商都是兩位數。' },
    { id: 'w6-bg', world: 6, title: '除算 8 級檢定', type: 'divab', badge: '除算 8 級', badgeIcon: '÷8', subject: '除算', subjectLevel: '8',
      divB: [2, 9], max: 99, rods: 3, count: 10, passRate: 0.7, demo: [[156, '÷', 6]], boss: 'boss12', story: STORY_W6B_G,
      intro: '打敗減減怪！跟真的除算 8 級一樣：除數一位數、商兩位數，10 題答對 7 題就合格。' },
    // 魔王塔第三層 大數乘法（2026-12-05）：type 'mulab' big：a 三位數 × b 一位數（主流 8 級乘算）、a 兩位數 × b 兩位數（7 級乘算）
    // aRound：a 是整十／整百；aNotRound：a 個位不是 0；bStep／bNotRound 同理。九九的算盤乘法勳章過了就開（openAfter）
    { id: 'w6-c1', world: 6, title: '整百乘一位數', type: 'mulab', big: true, minA: 100, maxA: 900, aRound: 100, mulB: [2, 9], max: 8100, rods: 4, count: 8,
      openAfter: 'w5-bg', demo: [[300, '×', 4]], story: STORY_W6C_1,
      intro: '300 × 4：先想 3 × 4 ＝ 12，是 12 個百，就是 1200。' },
    { id: 'w6-c2', world: 6, title: '三位數乘一位數', type: 'mulab', big: true, minA: 101, maxA: 999, aNotRound: true, mulB: [2, 9], max: 999, rods: 4, count: 8,
      demo: [[234, '×', 3]], intro: '拆成百位、十位、個位，分開乘，再一口一口加起來。' },
    { id: 'w6-c3', world: 6, title: '三位數乘一位數・乘出千位', type: 'mulab', big: true, minA: 101, maxA: 999, aNotRound: true, mulB: [2, 9], minAns: 1000,
      max: 8991, rods: 4, count: 8, demo: [[467, '×', 8]], intro: '答案超過 1000，算盤要用到千位。' },
    { id: 'w6-cg8', world: 6, title: '乘算 8 級檢定', type: 'mulab', big: true, badge: '乘算 8 級', badgeIcon: '×8', subject: '乘算', subjectLevel: '8',
      minA: 100, maxA: 999, mulB: [2, 9], max: 8991, rods: 4, count: 10, passRate: 0.7, demo: [[234, '×', 3]],
      intro: '跟真的乘算 8 級一樣：三位數乘一位數，10 題答對 7 題就合格。' },
    { id: 'w6-c5', world: 6, title: '整十乘整十', type: 'mulab', big: true, minA: 10, maxA: 90, aRound: 10, mulB: [20, 90], bStep: 10, max: 8100, rods: 4, count: 8,
      demo: [[20, '×', 30]], story: STORY_W6C_5, intro: '20 × 30：先想 2 × 3 ＝ 6，兩個數字後面各有一個 0，補 2 個 0，是 600。' },
    { id: 'w6-c6', world: 6, title: '兩位數乘整十', type: 'mulab', big: true, minA: 11, maxA: 99, aNotRound: true, mulB: [20, 90], bStep: 10, max: 8910, rods: 4, count: 8,
      demo: [[23, '×', 40]], intro: '23 × 40：拆成 20 × 40 和 3 × 40，再加起來。' },
    { id: 'w6-c7', world: 6, title: '兩位數乘兩位數', type: 'mulab', big: true, minA: 11, maxA: 99, aNotRound: true, mulB: [11, 99], bNotRound: true, max: 9801, rods: 4, count: 8,
      demo: [[23, '×', 45]], intro: '先拿十位去乘，再拿個位去乘，一共四口，一口一口加起來。' },
    { id: 'w6-cg7', world: 6, title: '乘算 7 級檢定', type: 'mulab', big: true, badge: '乘算 7 級', badgeIcon: '×7', subject: '乘算', subjectLevel: '7',
      minA: 11, maxA: 99, aNotRound: true, mulB: [11, 99], bNotRound: true, max: 9801, rods: 4, count: 10, passRate: 0.7, demo: [[23, '×', 45]],
      boss: 'boss13', story: STORY_W6C_G, intro: '打敗大乘怪！跟真的乘算 7 級一樣：兩位數乘兩位數，10 題答對 7 題就合格。' },
    // 第七區「魔王城」（2026-12-06）除法這邊：除算 7 級（主流：除數一位數、商三位數）。qMin／qMax＝商的範圍、aMax＝被除數最大
    // divRule：exact3 每一位剛好、carry3 往下帶（商沒有 0）、zero 商裡有 0、four 四位數被除數
    { id: 'w7-d1', world: 7, title: '三位數的商・剛好', type: 'divab', divRule: 'exact3', divB: [2, 9], qMin: 100, qMax: 999, aMax: 9999, max: 999, rods: 4, count: 8,
      openAfter: 'w6-bg', demo: [[369, '÷', 3]], story: STORY_W7_1, intro: '每一位都剛好除得完：先除百位，再除十位，最後除個位。' },
    { id: 'w7-d2', world: 7, title: '三位數的商・往下帶', type: 'divab', divRule: 'carry3', divB: [2, 9], qMin: 100, qMax: 999, aMax: 999, max: 999, rods: 4, count: 8,
      demo: [[756, '÷', 3]], intro: '除不完的，剩下的跟下一位一起看。' },
    { id: 'w7-d3', world: 7, title: '商裡有 0', type: 'divab', divRule: 'zero', divB: [2, 9], qMin: 100, qMax: 999, aMax: 9999, max: 999, rods: 4, count: 8,
      demo: [[208, '÷', 2], [618, '÷', 3]], story: STORY_W7_ZERO, intro: '看的數字比除數小，這一位的商寫 0，不能跳過！' },
    { id: 'w7-d4', world: 7, title: '四位數除以一位數', type: 'divab', divRule: 'four', divB: [2, 9], qMin: 100, qMax: 999, aMax: 9999, max: 999, rods: 4, count: 8,
      demo: [[1248, '÷', 4]], intro: '千位比除數小，就先看前兩位。' },
    { id: 'w7-d5', world: 7, title: '算盤除法總複習・三位數的商', type: 'divab', divB: [2, 9], qMin: 100, qMax: 999, aMax: 9999, max: 999, rods: 4, count: 10,
      demo: [[756, '÷', 3]], intro: '三位數、四位數的除法都會出，商都是三位數。' },
    { id: 'w7-dg', world: 7, title: '除算 7 級檢定', type: 'divab', badge: '除算 7 級', badgeIcon: '÷7', subject: '除算', subjectLevel: '7',
      divB: [2, 9], qMin: 100, qMax: 999, aMax: 9999, max: 999, rods: 4, count: 10, passRate: 0.7, demo: [[1248, '÷', 4]], boss: 'boss14', story: STORY_W7_DG,
      intro: '打敗大除怪！跟真的除算 7 級一樣：除數一位數、商三位數，10 題答對 7 題就合格。' },
    // 乘法這邊：乘算 6 級（主流：被乘數＋乘數共 5 位）。aNoZero：被乘數每一位都不是 0（三位數 × 兩位數剛好拆 6 口）
    { id: 'w7-c1', world: 7, title: '四位數乘一位數', type: 'mulab', big: true, minA: 1001, maxA: 9999, aNotRound: true, mulB: [2, 9], max: 89991, rods: 5, count: 8,
      openAfter: 'w6-cg7', demo: [[2345, '×', 3]], story: STORY_W7_C1, intro: '拆成千位、百位、十位、個位，分開乘，再一口一口加起來。' },
    { id: 'w7-c2', world: 7, title: '三位數乘整十', type: 'mulab', big: true, minA: 101, maxA: 999, aNotRound: true, mulB: [20, 90], bStep: 10, max: 89910, rods: 5, count: 8,
      demo: [[234, '×', 30]], intro: '234 × 30：拆成 200 × 30、30 × 30、4 × 30，每一口都是九九再補 0。' },
    { id: 'w7-c3', world: 7, title: '三位數乘兩位數', type: 'mulab', big: true, minA: 111, maxA: 999, aNoZero: true, mulB: [11, 99], bNotRound: true, max: 98901, rods: 5, count: 8,
      demo: [[234, '×', 56]], story: STORY_W7_C3, intro: '先拿十位去乘，再拿個位去乘，一共 6 口，一口一口加起來。' },
    { id: 'w7-cg', world: 7, title: '乘算 6 級檢定', type: 'mulab', big: true, badge: '乘算 6 級', badgeIcon: '×6', subject: '乘算', subjectLevel: '6',
      poolFrom: ['w7-c1', 'w7-c3'], max: 98901, rods: 5, count: 10, passRate: 0.7, demo: [[234, '×', 56]], boss: 'boss15', story: STORY_W7_CG,
      intro: '打敗巨乘怪！跟真的乘算 6 級一樣：四位數乘一位數、三位數乘兩位數，10 題答對 7 題就合格。' }
  ];

  function byId(id) {
    for (var i = 0; i < LESSONS.length; i++) if (LESSONS[i].id === id) return LESSONS[i];
    return null;
  }

  function fits(lesson, kinds) {
    var need = lesson.require ? [].concat(lesson.require) : [];   // require 可以是一個或好幾個方法
    if (need.some(function (k) { return kinds.indexOf(k) < 0; })) return false;
    if (lesson.allow && kinds.some(function (k) { return lesson.allow.indexOf(k) < 0; })) return false;
    return true;
  }

  function union(lessons) {
    var pool = [], seen = {};
    lessons.forEach(function (l) {
      candidates(l).forEach(function (q) { var k = q.join(''); if (!seen[k]) { seen[k] = 1; pool.push(q); } });
    });
    return pool;
  }

  // 符合這一關條件的所有題目（a、b 都不為 0；答案 0～max）
  function candidates(lesson) {
    if (lesson.pool) return lesson.pool.slice();   // 每日挑戰：直接給題目清單
    if (lesson.poolFrom) return union(lesson.poolFrom.map(byId));   // 大挑戰：前面幾關的題目合起來
    if (lesson.type === 'set' || lesson.type === 'read') {
      var nums = [];
      for (var n = lesson.min; n <= lesson.max; n++) nums.push(n);
      return nums;
    }
    var out = [];
    if (lesson.type === 'mulab' && lesson.big) {   // 魔王塔第三層（2026-12-05）：三位數 × 一位數、兩位數 × 兩位數
      for (var a3 = lesson.minA; a3 <= lesson.maxA; a3++) {
        if (lesson.aRound && a3 % lesson.aRound) continue;
        if (lesson.aNotRound && a3 % 10 === 0) continue;
        if (lesson.aNoZero && String(a3).indexOf('0') >= 0) continue;
        for (var b3 = lesson.mulB[0]; b3 <= lesson.mulB[1]; b3 += lesson.bStep || 1) {
          if (lesson.bNotRound && b3 % 10 === 0) continue;
          var ans3 = a3 * b3;
          if (ans3 > lesson.max || ans3 < (lesson.minAns || 0)) continue;
          out.push([a3, '×', b3]);
        }
      }
      return out;
    }
    if (lesson.type === 'divab') {   // 魔王塔第二層 算盤除法（2026-12-05）：商兩位數、整除、被除數最多三位數
      for (var db = lesson.divB[0]; db <= lesson.divB[1]; db++) {
        for (var dc = lesson.qMin || 10; dc <= (lesson.qMax || 99); dc++) {
          var da = db * dc, r = lesson.divRule, qs = String(dc), as = String(da);
          if (da > (lesson.aMax || 999)) continue;
          // 第七區（2026-12-06）：商三位數
          if (r === 'exact3' && !(da < 1000 && qs.indexOf('0') < 0 && as.split('').every(function (d) { return +d % db === 0; }))) continue;
          if (r === 'carry3' && !(da < 1000 && qs.indexOf('0') < 0 && !as.split('').every(function (d) { return +d % db === 0; }))) continue;
          if (r === 'zero' && qs.indexOf('0') < 0) continue;
          if (r === 'four' && da < 1000) continue;
          if (r === 'tens' && dc % 10) continue;
          if (r === 'exact' && !(da < 100 && dc % 10 && Math.floor(da / 10) % db === 0 && (da % 10) % db === 0)) continue;
          if (r === 'carry' && !(da < 100 && Math.floor(da / 10) % db)) continue;
          if (r === 'three' && da < 100) continue;
          out.push([da, '÷', db]);
        }
      }
      return out;
    }
    if (lesson.type === 'mulab') {   // 5b 用算盤算乘法：a 兩位數 × b
      for (var a2 = lesson.minA; a2 <= lesson.maxA; a2++) {
        if (lesson.aTens ? a2 % 10 : false) continue;
        for (var b2 = lesson.mulB[0]; b2 <= lesson.mulB[1]; b2++) {
          var ans2 = a2 * b2, ones = (a2 % 10) * b2;
          if (ans2 > lesson.max || ans2 < (lesson.minAns || 0)) continue;
          if (lesson.onesSmall && (a2 % 10 === 0 || ones >= 10)) continue;
          if (lesson.onesBig && ones < 10) continue;
          var tm = mulTerms([a2, '×', b2]);
          if (!distinctStates(tm, lesson.rods)) continue;
          out.push([a2, '×', b2]);
        }
      }
      return out;
    }
    if (lesson.type === 'div') {   // 九九除法（2026-12-05）：除數 b × 商 c ＝ 被除數，答案一定是整數、不會 ÷ 0
      lesson.tables.forEach(function (b) {
        for (var c = lesson.divQ[0]; c <= lesson.divQ[1]; c++) out.push([b * c, '÷', b]);
      });
      if (lesson.zeroA) for (var z = 2; z <= 9; z++) out.push([0, '÷', z]);   // 0 ÷ 幾＝0（只有 1 和 0 的除法那一關）
      return out;
    }
    if (lesson.type === 'mul') {   // 九九：tables 裡每個數字 × mulB 範圍
      lesson.tables.forEach(function (a) {
        for (var b = lesson.mulB[0]; b <= lesson.mulB[1]; b++) out.push([a, '×', b]);
      });
      if (lesson.zeroB) for (var z = 2; z <= 9; z++) out.push([z, '×', 0]);   // 2026-12-02：任何數 × 0（0 隊）
      return out;
    }
    var m = lesson.mult || 1;
    lesson.ops.forEach(function (op) {
      for (var a = Math.max(lesson.minA || 1, m); a <= lesson.max; a += (a % m ? m - a % m : m)) {
        for (var b = Math.max(lesson.minB || 1, m); b <= (lesson.maxB || lesson.max); b += m) {
          var r = op === '+' ? a + b : a - b;
          if (r < (lesson.minAns || 0) || r > lesson.max) continue;
          var p = AB.plan(a, op, b, lesson.rods);
          if (fits(lesson, p.kinds)) out.push([a, op, b]);
        }
      }
    });
    return out;
  }

  // ---- 連加減（type: 'chain'）：一題是一串數字，例如 [3, 4, -2, 5] ----
  // digits [最少, 最多] 位數、terms [最少, 最多] 口數（或 ramp：第 i 題幾口）、max 中間和答案的上限、
  // allow／require 同 calc（每一口分開看）、requireN 至少幾口要用到 require、noMix 同一口不能同時用五和十的好朋友
  function chainOk(lesson, kinds) {
    if (lesson.allow && kinds.some(function (k) { return lesson.allow.indexOf(k) < 0; })) return false;
    if (lesson.noMix && kinds.indexOf('five') >= 0 && kinds.indexOf('ten') >= 0) return false;
    return true;
  }
  function chainTerms(lesson, n, rng, qi) {
    if (lesson.groups) {   // 乘法王國「幾個幾」：n 個 b＝同一個數字加 n 次（n 照 groups，b 照 gb）
      for (var g = 0; g < 50; g++) {
        var cnt = lesson.groups[0] + Math.floor(rng() * (lesson.groups[1] - lesson.groups[0] + 1));
        var b = lesson.gb[0] + Math.floor(rng() * (lesson.gb[1] - lesson.gb[0] + 1)), list = [];
        for (var c = 0; c < cnt; c++) list.push(b);
        if (b * cnt <= lesson.max && distinctStates(list, lesson.rods)) return list;
      }
      return null;
    }
    // bigTerms：至少幾口要是最大位數（2026-12-01 心算第三區：不然會出一整題都是一位數）
    var lo = Math.pow(10, lesson.digits[0] - 1), hi = Math.pow(10, lesson.digits[1]) - 1;
    var need = lesson.require ? [].concat(lesson.require) : [];
    // bigShare（2026-12-05 心算第四區）：每題剛好幾成的口是最大位數，其他是小一位（主流 6 級：2 位數 3 口＋1 位數 2 口）；
    // altOne：雙數題（第 1、3、5…題）全部一位數，像主流考卷前 5 題 1 位數、後 5 題混 2 位數
    var bigN = null;
    if (lesson.bigShare) bigN = lesson.altOne && (qi || 0) % 2 === 0 ? 0 : Math.round(n * lesson.bigShare);
    var range = function (k, plan) {   // 第 k 口可以用的範圍
      if (!plan) return [lo, hi];
      return plan[k] ? [Math.pow(10, lesson.digits[1] - 1), hi] : [lo, Math.pow(10, lesson.digits[1] - 1) - 1];
    };
    for (var tries = 0; tries < 400; tries++) {
      var plan = null;
      if (bigN !== null) {
        plan = [];
        for (var pk = 0; pk < n; pk++) plan.push(pk < bigN);
        for (var sh = n - 1; sh > 0; sh--) { var sj = Math.floor(rng() * (sh + 1)), tmp = plan[sh]; plan[sh] = plan[sj]; plan[sj] = tmp; }
      }
      var r0 = range(0, plan);
      var total = r0[0] + Math.floor(rng() * (Math.min(r0[1], lesson.max) - r0[0] + 1)), terms = [total], hits = 0, ok = true;
      for (var k = 1; k < n && ok; k++) {
        var cands = [], rk = range(k, plan), klo = rk[0], khi = rk[1];
        // 三位數有 900 種可能，每一口都全部試太慢（iPad 上會卡）：範圍大的時候隨機抽 120 個來挑
        var pool = [];
        if (khi - klo + 1 > 150) for (var t = 0; t < 120; t++) pool.push(klo + Math.floor(rng() * (khi - klo + 1)));
        else for (var v = klo; v <= khi; v++) pool.push(v);
        lesson.ops.forEach(function (op) {
          pool.forEach(function (d) {
            var r = op === '+' ? total + d : total - d;
            if (r < 0 || r > lesson.max) return;
            var kinds = AB.plan(total, op, d, lesson.rods).kinds;
            if (!chainOk(lesson, kinds)) return;
            var hit = need.length && need.every(function (x) { return kinds.indexOf(x) >= 0; });
            for (var w = hit ? 3 : 1; w > 0; w--) cands.push([op === '+' ? d : -d, hit]);   // 多抽到要練的方法
          });
        });
        if (!cands.length) { ok = false; break; }
        var c = cands[Math.floor(rng() * cands.length)];
        terms.push(c[0]); total += c[0]; if (c[1]) hits++;
      }
      if (!ok || (need.length && hits < (lesson.requireN || 1))) continue;
      if (!distinctStates(terms, lesson.rods)) continue;
      if (lesson.bigTerms && terms.filter(function (t) { return Math.abs(t) >= hi / 10; }).length < lesson.bigTerms) continue;   // 至少幾口是最大位數（兩位數）
      if (lesson.minMinus && terms.filter(function (t) { return t < 0; }).length < lesson.minMinus) continue;   // 長題目至少幾口是減（2026-12-05，不然常常整題都是加）
      return terms;
    }
    return null;
  }
  // 撥的過程中算盤不會回到同一個樣子（不然「撥到第幾步」會判斷錯）
  function distinctStates(terms, rods) {
    var p = AB.planChain(terms, rods), seen = {}, st = p.start, key = JSON.stringify(st);
    seen[key] = 1;
    for (var i = 0; i < p.groups.length; i++) {
      for (var j = 0; j < p.groups[i].steps.length; j++) {
        st = AB.applyStep(st, p.groups[i].steps[j]); key = JSON.stringify(st);
        if (seen[key]) return false;
        seen[key] = 1;
      }
    }
    return true;
  }
  function termsFor(lesson, i, rng) {
    if (lesson.ramp) return lesson.ramp[Math.min(i, lesson.ramp.length - 1)];
    return lesson.terms[0] + Math.floor(rng() * (lesson.terms[1] - lesson.terms[0] + 1));
  }

  // 抽 count 題，盡量不重複、不連續出一樣的；rng 可以換成固定的亂數方便測試
  function generate(lesson, rng) {
    rng = rng || Math.random;
    if (lesson.type === 'chain') {
      var qs = [];
      for (var i = 0; qs.length < lesson.count && i < lesson.count * 8; i++) {
        var t = chainTerms(lesson, termsFor(lesson, qs.length, rng), rng, qs.length);
        if (t && (!qs.length || JSON.stringify(t) !== JSON.stringify(qs[qs.length - 1]))) qs.push(t);   // 不連續出一樣的
      }
      return qs;
    }

    var pool = candidates(lesson), out = [];
    if (!pool.length) return out;
    while (out.length < lesson.count) {
      var bag = pool.slice();
      for (var i = bag.length - 1; i > 0; i--) {
        var j = Math.floor(rng() * (i + 1)), t = bag[i];
        bag[i] = bag[j]; bag[j] = t;
      }
      bag.forEach(function (q) {
        var last = out[out.length - 1];
        if (out.length < lesson.count && JSON.stringify(q) !== JSON.stringify(last)) out.push(q);
      });
    }
    return out;
  }

  // 5b：a × b 拆成「十位積、個位積」兩口，算盤上依序加（23 × 4 → [80, 12]；20 × 4 → [80]）
  // 2026-12-05 魔王塔第三層：a 可以是三位數、b 可以是兩位數。每一口＝a 的一位 × b 的一位（九九再補 0），
  // 順序：b 從高位到低位，每一位再乘 a 從高位到低位（23 × 45 → 20×40、3×40、20×5、3×5）
  function mulParts(q) {
    var a = q[0], b = q[2], out = [];
    var digs = function (n) { var d = [], s = String(n); for (var i = 0; i < s.length; i++) d.push([+s[i], s.length - 1 - i]); return d; };
    digs(b).forEach(function (bd) {
      if (!bd[0]) return;
      digs(a).forEach(function (ad) {
        if (!ad[0]) return;
        var av = ad[0] * Math.pow(10, ad[1]), bv = bd[0] * Math.pow(10, bd[1]);
        out.push({ ad: ad[0], ai: ad[1], bd: bd[0], bj: bd[1], a: av, b: bv, v: av * bv });
      });
    });
    return out;
  }
  function mulTerms(q) { return mulParts(q).map(function (p) { return p.v; }); }
  // 拆開乘那一步怎麼說（k＝第幾口）
  var PLACE = ['個位', '十位', '百位', '千位'], UNIT = ['', '十', '百', '千'];
  function mulPartSay(q, k) {
    var parts = mulParts(q), pr = parts[k];
    if (!pr) return '';
    var b = q[2], kj = koujue(pr.ad, pr.bd);
    if (b < 10) {   // 一位數乘數：跟 5b 一樣的說法（先算十位：20 × 4，口訣「二四得八」，是 8 個十，就是 80。）
      var prefix = pr.ai ? (k === 0 ? '先算' : '再算') + PLACE[pr.ai] + '：' : (parts.length > 1 ? '再算個位：' : '');
      return prefix + pr.a + ' × ' + b + '，口訣「' + kj + '」，' +
        (pr.ai ? '是 ' + pr.ad * b + ' 個' + UNIT[pr.ai] + '，就是 ' + pr.v : '是 ' + pr.v) + '。';
    }
    var zeros = pr.ai + pr.bj;   // 兩位數乘數：每一口都是九九再補 0
    return (k === 0 ? '先算 ' : '再算 ') + pr.a + ' × ' + pr.b + '，口訣「' + kj + '」' +
      (zeros ? '，後面補 ' + zeros + ' 個 0' : '') + '，是 ' + pr.v + '。';
  }

  // ---- 魔王塔第二層 算盤除法（2026-12-05）：算盤先撥好被除數，從最高位開始用口訣找商，減掉「商 × 除數」，減到 0 ----
  // 回傳每一位商：look＝這次看的數字、qd＝商的這一位、sub＝算盤要減掉多少、place＝商在第幾位（商開始以後的 0 也列出來，sub＝0）
  function divSteps(q) {
    var a = q[0], b = q[2], s = String(a), cur = 0, rows = [], started = false;
    for (var i = 0; i < s.length; i++) {
      var place = s.length - 1 - i;
      cur = cur * 10 + (+s[i]);
      var qd = Math.floor(cur / b);
      if (!qd && !started) continue;
      started = true;
      rows.push({ look: cur, qd: qd, sub: qd * b * Math.pow(10, place), place: place });
      cur -= qd * b;
    }
    return rows;
  }
  // 撥法：從被除數開始，一口一口減（group.term＝第幾位商）
  function divPlan(q, rods) {
    var total = q[0], start = AB.fromValue(total, rods), groups = [];
    divSteps(q).forEach(function (r, k) {
      if (!r.sub) return;
      var pk = AB.plan(total, '-', r.sub, rods);
      pk.groups.forEach(function (g) { g.term = k; groups.push(g); });
      total = pk.result;
    });
    return { start: start, groups: groups, end: AB.fromValue(total, rods), result: total, kinds: [], kind: 'divab' };
  }
  function divPartSay(q, k) {
    var r = divSteps(q)[k], b = q[2];
    if (!r) return '';
    // 商是 0 的那一位（2026-12-06 改說法：算盤上還有別的位數，不能說「剩下 0」）：十位看 0：0 裡面沒有 2，十位的商寫 0
    if (!r.qd) return PLACE[r.place] + '看 ' + r.look + '：' + (r.look ? r.look + ' 不到 ' + b : '0 裡面沒有 ' + b) + '，' + PLACE[r.place] + '的商寫 0。';
    return (k ? '接下來看 ' : '先看 ') + r.look + '：' + r.look + ' 裡面有幾個 ' + b + '？口訣「' + koujue(b, r.qd) + '」，商寫 ' + r.qd + '，算盤減掉 ' + r.sub + '。';
  }

  function answerOf(q) {
    if (typeof q === 'number') return q;
    if (typeof q[1] === 'number') return q.reduce(function (a, b) { return a + b; }, 0);   // 連加減
    if (q[1] === '×') return q[0] * q[2];
    if (q[1] === '÷') return q[0] / q[2];
    return q[1] === '+' ? q[0] + q[2] : q[0] - q[2];
  }

  // 看珠說數字的選項：正確答案＋2 個相近的數字，順序打亂
  function choices(answer, lesson, rng) {
    rng = rng || Math.random;
    var near = [answer - 1, answer + 1, answer - 5, answer + 5, answer - 2, answer + 2].filter(function (n) {
      return n >= lesson.min && n <= lesson.max;
    });
    var picked = [answer];
    while (picked.length < 3 && near.length) {
      var n = near.splice(Math.floor(rng() * near.length), 1)[0];
      if (picked.indexOf(n) < 0) picked.push(n);
    }
    return picked.sort(function (a, b) { return a - b; });
  }

  function opWord(op) { return op === '+' ? '加' : op === '×' ? '乘以' : '減'; }

  // 九九口訣（台灣念法）：照算式 a × b 念；積小於 10 加「得」（二三得六）、等於 10 念「一十」（二五一十）
  var CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  function cnNum(n) {
    if (n < 10) return CN[n];
    var t = Math.floor(n / 10), o = n % 10;
    return (t === 1 ? '' : CN[t]) + '十' + (o ? CN[o] : '');
  }
  function koujue(a, b) {
    var p = a * b;
    if (!a || !b) return null;   // 0 沒有口訣
    return CN[a] + CN[b] + (p < 10 ? '得' + CN[p] : p === 10 ? '一十' : cnNum(p));
  }

  // 每日挑戰（2026-11-27）：某一區的每日挑戰
  // 2026-12-04 使用者：每日挑戰要瞄準那一區最難的程度（原本第一區出單步驟加減，比 13 級檢定還簡單，不合理）
  // → 用那一區最後一個檢定／勳章關的出題方式（每日挑戰要整區過關才開，所以一定考過了）；口數取最難的 5 題；
  //   拿掉檢定的身分（不算級數、不跳級、照常有提示）
  function dailyLesson(world) {
    var w = WORLDS.filter(function (x) { return x.id === world; })[0];
    var title = (w ? w.note : '') + '每日挑戰';
    var tops = LESSONS.filter(function (l) { return l.world === world && !l.comingSoon && (l.exam || l.badge); });
    var top = tops[tops.length - 1];
    if (top) {
      var d = Object.assign({}, top, { id: 'daily', title: title, count: 5, story: null, demo: null, intro: null });
      ['exam', 'badge', 'badgeIcon', 'grade', 'skill', 'skillIcon', 'subject', 'subjectLevel', 'boss', 'passRate'].forEach(function (k) { delete d[k]; });
      if (d.ramp) d.ramp = d.ramp.slice(-5);
      return d;
    }
    var muls = LESSONS.filter(function (l) { return l.world === world && !l.comingSoon && l.type === 'mul' && !l.badge; });
    if (muls.length) {   // 乘法王國：用總複習的出題，5 題
      return Object.assign({}, muls[muls.length - 1], { id: 'daily', title: title, count: 5, story: null, demo: null });
    }
    // 心算區（2026-12-01 修正：第二區原本用了看得到算盤的兩數計算）一律用這一區最後一個連加減練習關（算盤消失）
    var mental = w && w.track === 'mental';
    var pool = mental ? [] : union(LESSONS.filter(function (l) { return l.world === world && !l.comingSoon && l.type === 'calc'; }));
    if (!pool.length) {   // 2026-11-28 第四區起只有連加減：每日挑戰用這一區最後一個連加減練習關的出題方式，5 題
      var chains = LESSONS.filter(function (l) { return l.world === world && !l.comingSoon && l.type === 'chain' && !l.exam; });
      var last = chains[chains.length - 1];
      if (last) return Object.assign({}, last, { id: 'daily', title: title, count: 5, story: null, demo: null });
    }
    return { id: 'daily', world: world, title: title, type: 'calc', rods: world >= 3 ? 3 : 2, count: 5, max: 100, pool: pool };
  }

  // 目前級數：track＝'abacus'（珠算，預設）或 'mental'（心算），兩種分開算
  // 級數對齊主流檢定（2026-12-05 使用者同意）：exam 數字只拿來排順序；15＝準 12 級（grade），14、13 改成技巧勳章（skill，不算級數）
  // 回傳級數名稱（'準12'、'12'…），還沒有就 null
  function gradeOf(st, track) {
    var g = null, want = track || 'abacus';
    LESSONS.forEach(function (l) {
      if ((l.track || 'abacus') !== want || !l.exam || l.skill) return;
      if (st.lessons[l.id] && st.lessons[l.id].passed && (g === null || l.exam < g.exam)) g = l;
    });
    return g ? String(g.grade || g.exam) : null;
  }
  // 檢定的名字：'準12級'、'12級'、'五的好朋友勳章'、'九九勳章'
  function levelName(l) { return l.skill || l.badge || (l.grade || l.exam) + '級'; }

  // 撥完讀出答案（2026-12-05 方案 A）：typed＝小朋友按的數字、bead＝算盤上的數字、ans＝正確答案、exam＝檢定中
  // 'right' 答對；'teach' 算盤撥對但讀錯（練習時教她讀、再按一次）；'wrong' 算錯（檢定讀錯也算錯，跟考卷寫錯一樣）
  function readVerdict(typed, bead, ans, exam) {
    if (typed === ans) return 'right';
    return bead === ans && !exam ? 'teach' : 'wrong';
  }

  return { readVerdict: readVerdict, mulTerms: mulTerms, mulParts: mulParts, mulPartSay: mulPartSay, divSteps: divSteps, divPlan: divPlan, divPartSay: divPartSay, WORLDS: WORLDS, LESSONS: LESSONS, gradeOf: gradeOf, levelName: levelName, chainTerms: chainTerms, distinctStates: distinctStates, byId: byId, candidates: candidates, generate: generate,
           answerOf: answerOf, choices: choices, opWord: opWord, koujue: koujue, cnNum: cnNum, dailyLesson: dailyLesson };
})();
if (typeof module !== 'undefined') module.exports = Lessons;

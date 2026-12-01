(function (root) {
  "use strict";

  // 定義だけ（保存しない）。設計書_なかまとコレクション 7.1
  // 絵を足すときは：なかま＝nakama の anchors を道具（tools/anchor_tuner.html）の数字にして ready: true／
  //                 アクセサリー＝accessories の pivot・scale を必要なら直して ready: true。プログラムは変えない

  const outfits = [
    { id: "base", name: "いつもの まほうしょうじょ", image: "magic-guide-ruffles.webp", at: 0, set: "base" },
    { id: "detective", name: "めいたんてい", image: "outfit-detective.webp", at: 10, set: "detective" },
    { id: "marine", name: "うみの マリン", image: "outfit-marine.webp", at: 30, set: "marine" },
    { id: "starry", name: "ほしぞらの ドレス", image: "outfit-starry.webp", at: 60, set: "starry" },
    { id: "flower", name: "おはなの プリンセス", image: "outfit-flower.webp", at: 80, set: "flower" },
    { id: "rainbow", name: "にじいろの ドレス", image: "outfit-rainbow.webp", at: 100, set: "rainbow" },
  ];

  const nakamaEvery = 10;
  const nakamaIntervals = [10, 20, 30];
  const frame = { side: 0.10, top: 0.19 };                 // なかまの わく：キャラの絵の幅を1として 左右0.10・上0.19 の よゆう

  const series = [
    { id: "friends", name: "ともだち", emoji: "🌟" },
    { id: "partners", name: "あいぼう", emoji: "🐾" },
    { id: "start", name: "はじまり", emoji: "🌱" },
    { id: "special", name: "とくべつな なかま", emoji: "✨" },
  ];

  // 絵がまだの どうぶつに入れておく仮の取り付け位置（絵を入れたら道具の数字に置きかえる）
  const draftAnchors = () => ({
    head: { x: 0.500, y: 0.200, w: 0.46, r: 0 },
    back: { x: 0.50, y: 0.62, w: 1.05 },
    hand: { x: 0.87, y: 0.73, w: 0.22 },
  });

  function friend(fields) {
    return {
      kind: "creature", size: [512, 512], slots: ["head", "back", "hand"], always: false, ready: false,
      ...fields, name: fields.species,
    };
  }

  function girl(fields) {
    return {
      kind: "girl", size: [628, 900], slots: ["head", "back", "hand"], ready: false,
      series: "friends", species: "まほうしょうじょ", emoji: "🧚",
      image: `nakama-${fields.id}.webp`,
      // 絵を入れたら、その子の定義で anchors を上書きして ready: true にする。
      anchors: { head: { x: 0.50, y: 0.09, w: 0.36, r: 0 }, back: { x: 0.50, y: 0.42, w: 1.05 },
        hand: { x: 0.22, y: 0.58, w: 0.20 } },
      ...fields,
    };
  }

  const nakama = [
    // はじまりの なかま（最初からいる・絵はある）
    friend({ id: "kitten", series: "start", species: "みずいろの こねこ", emoji: "🐱",
      image: "buddy-kitten.webp", always: true, ready: true,
      anchors: { head: { x: 0.445, y: 0.250, w: 0.56, r: -16 }, back: { x: 0.50, y: 0.60, w: 1.05 }, hand: { x: 0.86, y: 0.74, w: 0.22 } },
      hello: "きょうも いっしょだよ！", like: "ひなたぼっこ", secret: "ほんとは すこし こわがり。でも いっしょなら へいき",
      names: ["そら", "ミント", "るる"] }),
    friend({ id: "rabbit", series: "start", species: "うさぎ", emoji: "🐰",
      image: "buddy-rabbit.webp", ready: true,
      anchors: { head: { x: 0.520, y: 0.150, w: 0.44, r: 3 }, back: { x: 0.50, y: 0.62, w: 1.05 }, hand: { x: 0.87, y: 0.72, w: 0.22 } },
      hello: "にんじん、はんぶんこ しよう！", like: "にんじんと おひるね", secret: "みみが ながいから、ないしょばなしも きこえちゃう",
      names: ["ふわり", "ミルク", "ぽぽ"] }),
    friend({ id: "puppy", series: "start", species: "いぬ", emoji: "🐶",
      image: "buddy-puppy.webp", ready: true,
      anchors: { head: { x: 0.500, y: 0.175, w: 0.46, r: 6 }, back: { x: 0.50, y: 0.66, w: 1.05 }, hand: { x: 0.87, y: 0.74, w: 0.22 } },
      hello: "おさんぽ いこう！ わん！", like: "ボールあそび", secret: "しっぽは うそが つけないんだ",
      names: ["マロン", "ココ", "チャチャ"] }),
    friend({ id: "unicorn", series: "start", species: "ユニコーン", emoji: "🦄",
      image: "buddy-unicorn.webp", ready: true,
      anchors: { head: { x: 0.555, y: 0.205, w: 0.36, r: -12 }, back: { x: 0.47, y: 0.56, w: 1.00 }, hand: { x: 0.87, y: 0.72, w: 0.22 } },
      hello: "にじを さがしに いこう！", like: "あめあがりの そら", secret: "つのが ひかるのは、うれしい とき",
      names: ["ルミナ", "ゆめ", "シャーベット"] }),

    // あいぼう（絵を入れたら anchors を道具の数字にして ready: true）
    friend({ id: "fox", series: "partners", slot: 1, species: "きつね", emoji: "🦊",
      image: "nakama-fox.webp", ready: true,
      anchors: { head: { x: 0.610, y: 0.200, w: 0.44, r: 5 }, back: { x: 0.60, y: 0.60, w: 1.00 }, hand: { x: 0.87, y: 0.74, w: 0.22 } },
      hint: "ふさふさの しっぽ。はなが とっても いいよ",
      hello: "なぞは ぜんぶ おみとおし！", like: "におい あてクイズ", secret: "しっぽを さわられると くすぐったい",
      names: ["こはく", "あんず", "ルナール"] }),
    friend({ id: "squirrel", series: "partners", slot: 2, species: "りす", emoji: "🐿️",
      image: "nakama-squirrel.webp", ready: true,
      anchors: { head: { x: 0.600, y: 0.190, w: 0.40, r: 3 }, back: { x: 0.58, y: 0.60, w: 0.95 }, hand: { x: 0.83, y: 0.74, w: 0.22 } },
      hint: "くるんと まるい しっぽ。どんぐりが だいすき",
      hello: "みつけた！ …あれ、どこに かくしたっけ？", like: "どんぐり あつめ", secret: "たからものの ばしょは、ちずに かいて あるよ",
      names: ["くるみ", "チップ", "ポロン"] }),
    friend({ id: "owl", series: "partners", slot: 3, species: "ふくろう", emoji: "🦉",
      image: "nakama-owl.webp", ready: true,
      anchors: { head: { x: 0.500, y: 0.150, w: 0.50, r: 0 }, back: { x: 0.50, y: 0.58, w: 1.05 }, hand: { x: 0.87, y: 0.74, w: 0.22 } },
      hint: "まんまるの おめめ。よるに つよいよ",
      hello: "ほう ほう。それは いい しつもんだね", like: "ほしを かぞえること", secret: "ねむい ときは、かたほうの めだけ とじるの",
      names: ["ホーリー", "つきみ", "ノエル"] }),
    friend({ id: "chameleon", series: "partners", slot: 4, species: "カメレオン", emoji: "🦎",
      image: "nakama-chameleon.webp", ready: true,
      anchors: { head: { x: 0.630, y: 0.160, w: 0.44, r: 4 }, back: { x: 0.60, y: 0.62, w: 1.00 }, hand: { x: 0.89, y: 0.76, w: 0.22 } },
      hint: "いろが かわる？ かくれんぼの めいじん",
      hello: "へんそうなら まかせて！", like: "きせかえ", secret: "びっくり すると ピンクに なっちゃう",
      names: ["パレット", "くるり", "ピスタ"] }),
    friend({ id: "pianomouse", series: "partners", slot: 5, species: "こねずみ", emoji: "🐭",
      image: "nakama-pianomouse.webp", ready: true,
      anchors: { head: { x: 0.530, y: 0.290, w: 0.40, r: 0 }, back: { x: 0.52, y: 0.66, w: 0.95 }, hand: { x: 0.85, y: 0.76, w: 0.22 } },
      hello: "いい おと、みつけたよ！", like: "ピアノの おと", secret: "ちいさな おとでも ききわけられるよ",
      names: ["ねいろ", "ピッコロ", "ちゅちゅ"] }),
    friend({ id: "flamingo", series: "partners", slot: 6, species: "フラミンゴ", emoji: "🦩",
      image: "nakama-flamingo.webp", ready: true,
      anchors: { head: { x: 0.460, y: 0.120, w: 0.28, r: -5 }, back: { x: 0.50, y: 0.52, w: 0.85 }, hand: { x: 0.78, y: 0.70, w: 0.22 } },
      hello: "かたあしで ユラユラ！", like: "おどること", secret: "ねる ときも かたあしで たてるよ",
      names: ["フララ", "もも", "ピンク"] }),
    friend({ id: "hamster", series: "partners", slot: 7, species: "ハムスター", emoji: "🐹",
      image: "nakama-hamster.webp", ready: true,
      anchors: { head: { x: 0.500, y: 0.150, w: 0.50, r: 0 }, back: { x: 0.50, y: 0.60, w: 1.05 }, hand: { x: 0.86, y: 0.76, w: 0.22 } },
      hello: "ひまわりの たね、かぞえよう！", like: "ひまわりの たね", secret: "ほっぺに たからものを いれてるよ",
      names: ["ひま", "まる", "ナッツ"] }),
    friend({ id: "seal", series: "partners", slot: 8, species: "あざらし", emoji: "🦭",
      image: "nakama-seal.webp", ready: true,
      anchors: { head: { x: 0.600, y: 0.130, w: 0.46, r: 4 }, back: { x: 0.55, y: 0.62, w: 1.00 }, hand: { x: 0.87, y: 0.76, w: 0.22 } },
      hello: "ぷかぷか、きもちいいよ！", like: "うかんで おひるね", secret: "みずの なかで くるりと まわれるよ",
      names: ["しずく", "しろ", "ポム"] }),
    friend({ id: "hedgehog", series: "partners", slot: 9, species: "はりねずみ", emoji: "🦔",
      image: "nakama-hedgehog.webp", ready: true,
      anchors: { head: { x: 0.580, y: 0.140, w: 0.48, r: 0 }, back: { x: 0.52, y: 0.62, w: 1.00 }, hand: { x: 0.88, y: 0.76, w: 0.22 } },
      hello: "おはなの いい におい！", like: "はっぱの ベッド", secret: "まるくなると ちいさな いしに にてるよ",
      names: ["はりり", "このは", "モカ"] }),
    friend({ id: "pegasus", series: "partners", slot: 10, species: "ペガサス", emoji: "🐴",
      image: "nakama-pegasus.webp", ready: true,
      anchors: { head: { x: 0.690, y: 0.150, w: 0.32, r: 6 }, back: { x: 0.62, y: 0.58, w: 0.95 }, hand: { x: 0.90, y: 0.78, w: 0.20 } },
      hello: "くもの うえまで いこう！", like: "そらを とぶこと", secret: "はねに あさつゆが のると きらきらするよ",
      names: ["つばさ", "ペルル", "こむぎ"] }),

    girl({ ready: true, anchors: { head: { x: 0.504, y: 0.054, w: 0.31, r: 0 }, back: { x: 0.50, y: 0.42, w: 0.78 }, hand: { x: 0.80, y: 0.34, w: 0.18 } },
      id: "girl-luna", slot: 1, name: "ルナ", partner: "fox",
      personality: "落ち着いていて頭がいい。なぞときが大好き。少し得意げ。",
      hello: "なるほどね。なぞを とこう！", like: "なぞとき", secret: "むしめがねで みると、はっぱにも みちが あるよ",
      names: ["ルナ", "つづき", "コハク"] }),
    girl({ ready: true, anchors: { head: { x: 0.512, y: 0.054, w: 0.29, r: 0 }, back: { x: 0.51, y: 0.42, w: 0.78 }, hand: { x: 0.80, y: 0.34, w: 0.18 } },
      id: "girl-kurumi", slot: 2, name: "くるみ", partner: "squirrel",
      personality: "元気いっぱいで、おっちょこちょい。どんぐり集めが好き。",
      hello: "どんぐり、いっしょに さがそう！", like: "どんぐり あつめ", secret: "ポケットに どんぐりが ひとつ はいってるよ",
      names: ["くるみ", "こもれび", "メイ"] }),
    girl({ ready: true, anchors: { head: { x: 0.514, y: 0.054, w: 0.29, r: 0 }, back: { x: 0.51, y: 0.42, w: 0.78 }, hand: { x: 0.80, y: 0.34, w: 0.18 } },
      id: "girl-stella", slot: 3, name: "ステラ", partner: "owl",
      personality: "おっとりしていて、ものしり。夜空の話が好き。ゆっくり話す。",
      hello: "こんやは どんな ほしが みえるかな", like: "ほしぞらを ながめること", secret: "ほしに ひとつずつ なまえを つけてるの",
      names: ["ステラ", "つきの", "スピカ"] }),
    girl({ ready: true, anchors: { head: { x: 0.471, y: 0.054, w: 0.37, r: 0 }, back: { x: 0.47, y: 0.42, w: 0.78 }, hand: { x: 0.80, y: 0.34, w: 0.18 } },
      id: "girl-iroha", slot: 4, name: "いろは", partner: "chameleon",
      personality: "アイデアいっぱいで自由。よく笑う。",
      hello: "きょうの そら、なにいろに ぬる？", like: "えのぐを まぜること", secret: "むらさきと きいろで ゆうやけを かいたよ",
      names: ["いろは", "えま", "パレット"] }),
    girl({ ready: true, anchors: { head: { x: 0.501, y: 0.054, w: 0.31, r: 0 }, back: { x: 0.50, y: 0.42, w: 0.78 }, hand: { x: 0.80, y: 0.34, w: 0.18 } },
      id: "girl-kanade", slot: 5, name: "かなで", partner: "pianomouse",
      personality: "やさしくて、うたうのが好き。少しはずかしがり。",
      hello: "ねえ、いっしょに うたってみる？", like: "ピアノと うた", secret: "こねずみと ひみつの うたが あるの",
      names: ["かなで", "おとは", "メロディ"] }),
    girl({ ready: true, anchors: { head: { x: 0.561, y: 0.054, w: 0.26, r: 0 }, back: { x: 0.56, y: 0.42, w: 0.78 }, hand: { x: 0.80, y: 0.34, w: 0.18 } },
      id: "girl-maika", slot: 6, name: "まいか", partner: "flamingo",
      personality: "くるくる元気。おどるのが大好きで、前向き。",
      hello: "リボンと いっしょに くるり！", like: "リボンで おどること", secret: "フラミンゴに かたあしだちを おそわったよ",
      names: ["まいか", "ひらり", "リリ"] }),
    girl({ ready: true, anchors: { head: { x: 0.513, y: 0.053, w: 0.31, r: 0 }, back: { x: 0.51, y: 0.42, w: 0.78 }, hand: { x: 0.80, y: 0.34, w: 0.18 } },
      id: "girl-kokono", slot: 7, name: "ここの", partner: "hamster",
      personality: "考えるのが好き。まじめでおもしろい。はきはき話す。",
      hello: "かずの なぞ、みつけたよ！", like: "かずの なぞとき", secret: "まるい かずを ならべるのが すき",
      names: ["ここの", "かずは", "ニコ"] }),
    girl({ ready: true, anchors: { head: { x: 0.515, y: 0.054, w: 0.32, r: 0 }, back: { x: 0.52, y: 0.42, w: 0.78 }, hand: { x: 0.80, y: 0.34, w: 0.18 } },
      id: "girl-minamo", slot: 8, name: "みなも", partner: "seal",
      personality: "のんびりしていて、およぐのが好き。",
      hello: "なみの おと、きこえる？", like: "うみで およぐこと", secret: "かいがらを みみに あてると おちつくの",
      names: ["みなも", "なぎ", "マリン"] }),
    girl({ ready: true, anchors: { head: { x: 0.528, y: 0.053, w: 0.29, r: 0 }, back: { x: 0.53, y: 0.42, w: 0.78 }, hand: { x: 0.80, y: 0.34, w: 0.18 } },
      id: "girl-flora", slot: 9, name: "フローラ", partner: "hedgehog",
      personality: "おせわ好き。花と話せる。あたたかい。",
      hello: "おはなが こんにちはって いってるよ", like: "おはなの おせわ", secret: "あさの おはなは ねぼけていることが あるよ",
      names: ["フローラ", "はな", "すみれ"] }),
    girl({ ready: true, anchors: { head: { x: 0.497, y: 0.054, w: 0.35, r: 0 }, back: { x: 0.50, y: 0.42, w: 0.78 }, hand: { x: 0.80, y: 0.34, w: 0.18 } },
      id: "girl-nijika", slot: 10, name: "にじか", partner: "pegasus",
      personality: "ゆめみがち。みんなをつなぐ。ふわっと話す。",
      hello: "にじの むこうを みてみたいな", like: "にじと ふわふわの くも", secret: "くもの かたちを みて おはなしを つくるよ",
      names: ["にじか", "そよ", "アリア"] }),
    // 絵を入れたら、各定義の anchors を合わせて ready: true にする。
    friend({ id: "parakeet", series: "special", species: "うたが すきな インコ", emoji: "🦜",
      image: "nakama-parakeet.webp", ready: true,
      anchors: { head: { x: 0.540, y: 0.150, w: 0.34, r: 0 }, back: { x: 0.48, y: 0.58, w: 0.90 }, hand: { x: 0.82, y: 0.74, w: 0.20 } }, special: { key: "piano", count: 30 },
      hello: "ピアノの おとが きこえて、あいに きたよ",
      like: "うたを うたうこと", secret: "あめの おとも おんがくに きこえるよ", names: ["うた", "ぴぴ", "おと"] }),
    friend({ id: "penguin", series: "special", species: "ステップの ペンギン", emoji: "🐧",
      image: "nakama-penguin.webp", ready: true,
      anchors: { head: { x: 0.520, y: 0.120, w: 0.36, r: 0 }, back: { x: 0.52, y: 0.55, w: 0.95 }, hand: { x: 0.86, y: 0.74, w: 0.20 } }, special: { key: "dance", count: 30 },
      hello: "ダンスの ステップが きこえて、あいに きたよ",
      like: "リズムに あわせて おどること", secret: "こおりの うえでも くるりと おどれるよ", names: ["ぽん", "リズム", "ぺぺ"] }),
    friend({ id: "babydragon", series: "special", species: "かずの ベビードラゴン", emoji: "🐉",
      image: "nakama-babydragon.webp", ready: true,
      anchors: { head: { x: 0.610, y: 0.150, w: 0.38, r: 2 }, back: { x: 0.58, y: 0.62, w: 0.90 }, hand: { x: 0.90, y: 0.78, w: 0.18 } }, special: { key: "kuku", count: 30, master: true },
      hello: "ククの こえが きこえて、あいに きたよ",
      like: "ほしを かぞえること", secret: "パチパチ はじける ひのこも かぞえるよ", names: ["かず", "ルゥ", "ほむら"] }),
  ];

  // アクセサリー。ready: false のあいだは絵文字で出す。絵（acc-<id>.webp）を入れたら ready: true
  // pivot＝アイテムの絵の中の「のせる点」／scale＝頭の幅に対する大きさ（あたま用だけ）
  const accessories = [
    { id: "bow", name: "あかい おおきな リボン", slot: "head", emoji: "🎀", image: "acc-bow.webp", ready: true,
      pivot: { x: 0.5, y: 0.70 }, scale: 0.80, from: { type: "start" }, set: "base" },
    { id: "straw", name: "むぎわら ぼうし", slot: "head", emoji: "👒", image: "acc-straw.webp", ready: true,
      pivot: { x: 0.5, y: 0.80 }, scale: 0.95, from: { type: "start" } },
    { id: "deerstalker", name: "たんてい ぼうし", slot: "head", emoji: "🧢", image: "acc-deerstalker.webp", ready: true,
      pivot: { x: 0.5, y: 0.80 }, scale: 0.95, from: { type: "chest", n: 1 }, set: "detective" },
    { id: "gradcap", name: "はかせの ぼうし", slot: "head", emoji: "🎓", image: "acc-gradcap.webp", ready: true,
      pivot: { x: 0.5, y: 0.80 }, scale: 0.85, from: { type: "chest", n: 17 } },
    { id: "tophat", name: "ちいさな シルクハット", slot: "head", emoji: "🎩", image: "acc-tophat.webp", ready: true,
      pivot: { x: 0.5, y: 0.85 }, scale: 0.70, from: { type: "chest", n: 21 } },
    { id: "cape", name: "たんていだんの マント", slot: "back", emoji: "🧣", image: "acc-cape.webp", ready: true,
      pivot: { x: 0.5, y: 0.60 }, from: { type: "chest", n: 6 }, set: "detective" },
    { id: "magnifier", name: "むしめがね", slot: "hand", emoji: "🔍", image: "acc-magnifier.webp", ready: true,
      pivot: { x: 0.5, y: 0.5 }, from: { type: "chest", n: 3 }, set: "detective" },
    { id: "notebook", name: "ひみつの てちょう", slot: "hand", emoji: "📒", image: "acc-notebook.webp", ready: true,
      pivot: { x: 0.5, y: 0.5 }, from: { type: "chest", n: 24 } },
    { id: "carrotbag", name: "にんじんの ポシェット", slot: "hand", emoji: "🥕", image: "acc-carrotbag.webp", ready: true,
      pivot: { x: 0.5, y: 0.5 }, from: { type: "medal", key: "vegetable" }, chest: 31 },
    { id: "onigiri", name: "おにぎり", slot: "hand", emoji: "🍙", image: "acc-onigiri.webp", ready: true,
      pivot: { x: 0.5, y: 0.5 }, from: { type: "medal", key: "meal" }, chest: 32 },
    { id: "pencilwand", name: "えんぴつの ステッキ", slot: "hand", emoji: "✏️", image: "acc-pencilwand.webp", ready: true,
      pivot: { x: 0.5, y: 0.68 }, from: { type: "medal", key: "homework" }, chest: 33 },
    { id: "picturebook", name: "ちいさな えほん", slot: "hand", emoji: "📕", image: "acc-picturebook.webp", ready: true,
      pivot: { x: 0.5, y: 0.5 }, from: { type: "medal", key: "reading" }, chest: 34 },
    { id: "broom", name: "ちいさな ほうき", slot: "hand", emoji: "🧹", image: "acc-broom.webp", ready: true,
      pivot: { x: 0.5, y: 0.5 }, from: { type: "medal", key: "helping" } },
    { id: "notebell", name: "おんぷの ベル", slot: "hand", emoji: "🔔", image: "acc-notebell.webp", ready: true,
      pivot: { x: 0.5, y: 0.5 }, from: { type: "medal", key: "piano" } },
    { id: "ribbonstick", name: "リボンの スティック", slot: "hand", emoji: "🎗️", image: "acc-ribbonstick.webp", ready: true,
      pivot: { x: 0.5, y: 0.5 }, from: { type: "medal", key: "dance" } },
    { id: "numpendant", name: "かずの ペンダント", slot: "hand", emoji: "🔢", image: "acc-numpendant.webp", ready: true,
      pivot: { x: 0.5, y: 0.5 }, from: { type: "medal", key: "kuku" } },
    { id: "hanamaru", name: "はなまるの ステッキ", slot: "hand", emoji: "💮", image: "acc-hanamaru.webp", ready: true,
      pivot: { x: 0.5, y: 0.5 }, from: { type: "medal", key: "test100" } },
    { id: "starballoon", name: "ほしの ふうせん", slot: "hand", emoji: "🎈", image: "acc-starballoon.webp", ready: true,
      pivot: { x: 0.5, y: 0.5 }, from: { type: "medal", key: "other" } },
    // うみ・ほしぞら・おはなばたけ・にじ（2026-12-02 ChatGPT）。たからばこの順番は n
    { id: "sailorhat", name: "セーラー ぼう", slot: "head", emoji: "⚓", image: "acc-sailorhat.webp", ready: true,
      pivot: { x: 0.5, y: 0.8 }, scale: 0.90, from: { type: "chest", n: 11 }, set: "marine" },
    { id: "shelltiara", name: "かいがらの ティアラ", slot: "head", emoji: "🐚", image: "acc-shelltiara.webp", ready: true,
      pivot: { x: 0.5, y: 0.85 }, scale: 0.80, from: { type: "chest", n: 7 } },
    { id: "sandbucket", name: "かいがらの バケツ", slot: "hand", emoji: "🪣", image: "acc-sandbucket.webp", ready: true,
      pivot: { x: 0.5, y: 0.55 }, from: { type: "chest", n: 27 } },
    { id: "starfishwand", name: "ヒトデの ステッキ", slot: "hand", emoji: "⭐", image: "acc-starfishwand.webp", ready: true,
      pivot: { x: 0.5, y: 0.68 }, from: { type: "chest", n: 22 } },
    { id: "pearlpouch", name: "しんじゅの ポシェット", slot: "hand", emoji: "👛", image: "acc-pearlpouch.webp", ready: true,
      pivot: { x: 0.5, y: 0.6 }, from: { type: "chest", n: 29 } },
    { id: "bigshell", name: "おおきな かいがら", slot: "back", emoji: "🐚", image: "acc-bigshell.webp", ready: true,
      pivot: { x: 0.5, y: 0.65 }, from: { type: "chest", n: 20 } },
    { id: "startiara", name: "ほしの ティアラ", slot: "head", emoji: "🌙", image: "acc-startiara.webp", ready: true,
      pivot: { x: 0.5, y: 0.85 }, scale: 0.80, from: { type: "chest", n: 2 }, set: "starry" },
    { id: "nightcap", name: "ナイトキャップ", slot: "head", emoji: "💤", image: "acc-nightcap.webp", ready: true,
      pivot: { x: 0.45, y: 0.8 }, scale: 0.95, from: { type: "chest", n: 13 } },
    { id: "moonlantern", name: "つきの ランプ", slot: "hand", emoji: "🏮", image: "acc-moonlantern.webp", ready: true,
      pivot: { x: 0.5, y: 0.6 }, from: { type: "chest", n: 25 } },
    { id: "starwand", name: "ほしの ステッキ", slot: "hand", emoji: "🌟", image: "acc-starwand.webp", ready: true,
      pivot: { x: 0.5, y: 0.68 }, from: { type: "chest", n: 10 } },
    { id: "crescent", name: "みかづき", slot: "back", emoji: "🌙", image: "acc-crescent.webp", ready: true,
      pivot: { x: 0.62, y: 0.7 }, scale: 0.90, from: { type: "chest", n: 28 } },
    { id: "starcape", name: "ながれぼしの マント", slot: "back", emoji: "🌠", image: "acc-starcape.webp", ready: true,
      pivot: { x: 0.5, y: 0.6 }, from: { type: "chest", n: 16 } },
    { id: "flowercrown", name: "はなかんむり", slot: "head", emoji: "🌸", image: "acc-flowercrown.webp", ready: true,
      pivot: { x: 0.5, y: 0.75 }, scale: 0.90, from: { type: "chest", n: 5 }, set: "flower" },
    { id: "butterflybow", name: "ちょうちょの リボン", slot: "head", emoji: "🦋", image: "acc-butterflybow.webp", ready: true,
      pivot: { x: 0.5, y: 0.7 }, scale: 0.70, from: { type: "chest", n: 19 } },
    { id: "wateringcan", name: "じょうろ", slot: "hand", emoji: "🌱", image: "acc-wateringcan.webp", ready: true,
      pivot: { x: 0.5, y: 0.6 }, from: { type: "chest", n: 30 } },
    { id: "bouquet", name: "はなたば", slot: "hand", emoji: "💐", image: "acc-bouquet.webp", ready: true,
      pivot: { x: 0.5, y: 0.6 }, from: { type: "chest", n: 14 } },
    { id: "parasol", name: "はなの かさ", slot: "back", emoji: "☂️", image: "acc-parasol.webp", ready: true,
      pivot: { x: 0.5, y: 0.7 }, from: { type: "chest", n: 23 } },
    { id: "butterflywings", name: "ちょうちょの はね", slot: "back", emoji: "🦋", image: "acc-butterflywings.webp", ready: true,
      pivot: { x: 0.5, y: 0.6 }, from: { type: "chest", n: 8 } },
    { id: "rainbowbow", name: "にじの リボン", slot: "head", emoji: "🎀", image: "acc-rainbowbow.webp", ready: true,
      pivot: { x: 0.5, y: 0.7 }, scale: 0.80, from: { type: "chest", n: 15 }, set: "rainbow" },
    { id: "crown", name: "ちいさな おうかん", slot: "head", emoji: "👑", image: "acc-crown.webp", ready: true,
      pivot: { x: 0.5, y: 0.85 }, scale: 0.70, from: { type: "chest", n: 9 } },
    { id: "cottoncandy", name: "くもの わたあめ", slot: "hand", emoji: "🍭", image: "acc-cottoncandy.webp", ready: true,
      pivot: { x: 0.5, y: 0.6 }, from: { type: "chest", n: 18 } },
    { id: "heartballoon", name: "にじの ふうせん", slot: "hand", emoji: "🎈", image: "acc-heartballoon.webp", ready: true,
      pivot: { x: 0.5, y: 0.65 }, from: { type: "chest", n: 12 } },
    { id: "rainbowarch", name: "にじの アーチ", slot: "back", emoji: "🌈", image: "acc-rainbowarch.webp", ready: true,
      pivot: { x: 0.5, y: 0.75 }, from: { type: "chest", n: 26 } },
    { id: "angelwings", name: "てんしの はね", slot: "back", emoji: "🪽", image: "acc-angelwings.webp", ready: true,
      pivot: { x: 0.5, y: 0.6 }, from: { type: "chest", n: 4 } },
  ];
  const slotNames = { head: "あたま", back: "せなか", hand: "もちもの" };

  const bondSteps = [0, 5, 15, 30];          // なかよしの段（第2弾）
  const medalSteps = [10, 30, 60];           // がんばりメダルの段（第2弾）
  const medalKeys = [                         // シールを どのメダルに数えるか（id が先、なければ絵文字。第2弾）
    { key: "vegetable", ids: ["vegetable"], icons: ["🥕"] }, { key: "meal", ids: ["meal"], icons: ["🍚"] },
    { key: "homework", ids: ["homework"], icons: ["✏️"] }, { key: "reading", ids: ["reading"], icons: ["📚"] },
    { key: "helping", ids: ["helping"], icons: ["🧺"] }, { key: "piano", ids: ["piano"], icons: ["🎹"] },
    { key: "dance", ids: ["dance"], icons: ["💃"] }, { key: "kuku", ids: ["kuku"] },
    { key: "test100", ids: ["test100"], steps: [1] },
    { key: "other" },
  ];

  // いままでの名前（ミニゲームが使っている）：どうぶつの なかま
  const buddies = nakama.filter(({ kind }) => kind === "creature");

  const effects = [
    { id: "stars", name: "ほしの キラキラ", gems: 3, emoji: "✦" },
    { id: "hearts", name: "ハートの キラキラ", gems: 6, emoji: "♥" },
    { id: "crown", name: "おうかんの ひかり", gems: 9, emoji: "👑" },
    { id: "rainbow", name: "にじの オーラ", master: true, emoji: "🌈" },
  ];
  const gems = ["#fff", "#f3a5c4", "#ffaf73", "#ffe37d", "#a9d58e", "#8dddeb", "#82a9ef", "#c4a0e4", "linear-gradient(135deg,#f7a8af,#ffe37d,#8dddeb,#c4a0e4)"]
    .map((color, index) => ({ dan: index + 1, color }));
  const gemIds = ["white", "pink", "orange", "yellow", "green", "sky", "blue", "violet", "rainbow"];
  const gemAccessories = gems.map(({ dan, color }) => ({
    id: "kuku-gem-" + gemIds[dan - 1], name: dan + "の だんの ほうせき", emoji: "💎", color, slot: "hand",
    pivot: { x: 0.5, y: 0.5 }, from: { type: "gem", dan },
  }));

  // ふくの絵にいる こねこの あたま。ふくの絵の左上を 0 とする。
  const guideKitten = { size: [628, 900], slots: ["head"], anchors: {
    head: { x: 0.183, y: 0.142, w: 0.15, r: -16 },
  } };

  function setImage(img, item, onMissing) {
    if (img.dataset.image === item.image) return;
    img.dataset.image = item.image;
    delete img.dataset.fallback;
    img.hidden = false;
    img.onerror = () => {
      img.onerror = null;
      img.dataset.fallback = "";
      onMissing();
    };
    if (img.getAttribute("src") !== item.image) img.src = item.image;
  }

  function outfitImage(img, outfit = "base") {
    const item = outfits.find(({ id }) => id === outfit) ?? outfits[0];
    setImage(img, item, () => { img.src = outfits[0].image; });
    return item;
  }

  function showEffect(layer, effect) {
    if (layer.dataset.effect === effect) return;
    layer.dataset.effect = effect;
    const item = effects.find(({ id }) => id === effect);
    const marks = item && effect !== "rainbow" ? Array.from({ length: 4 }, () => {
      const mark = document.createElement("span");
      mark.textContent = item.emoji;
      return mark;
    }) : [];
    layer.replaceChildren(...marks);
  }

  const api = {
    outfits, series, nakama, accessories, slotNames, buddies, nakamaEvery, nakamaIntervals, frame,
    bondSteps, medalSteps, medalKeys, effects, gems, gemAccessories, guideKitten, outfitImage, showEffect,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.StampCollection = api;
})(globalThis);

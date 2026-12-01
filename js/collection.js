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

  const nakamaEvery = 10;                                  // なかま＝10こごと（第3弾で 10・20・30 を選べるようにする）
  const frame = { side: 0.10, top: 0.19 };                 // なかまの わく：キャラの絵の幅を1として 左右0.10・上0.19 の よゆう

  const series = [
    { id: "start", name: "はじまりの なかま", short: "はじまり", emoji: "🌱" },
    { id: "detective", name: "たんていだんの なかま", short: "たんていだん", emoji: "🔍", set: "detective" },
    { id: "sea", name: "うみの なかま", short: "うみ", emoji: "🌊", set: "marine" },
    { id: "star", name: "ほしぞらの なかま", short: "ほしぞら", emoji: "⭐", set: "starry" },
    { id: "flower", name: "おはなばたけの なかま", short: "おはなばたけ", emoji: "🌸", set: "flower" },
    { id: "rainbow", name: "にじの なかま", short: "にじ", emoji: "🌈", set: "rainbow" },
    { id: "special", name: "とくべつな なかま", short: "とくべつ", emoji: "✨", hidden: true },
  ];
  const seriesOrder = ["detective", "sea", "star", "flower", "rainbow"];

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

    // たんていだんの なかま（絵は ChatGPT で作る。絵を入れたら anchors を道具の数字にして ready: true）
    friend({ id: "fox", series: "detective", slot: 1, species: "きつね", emoji: "🦊",
      image: "nakama-fox.webp", ready: true,
      anchors: { head: { x: 0.610, y: 0.200, w: 0.44, r: 5 }, back: { x: 0.60, y: 0.60, w: 1.00 }, hand: { x: 0.87, y: 0.74, w: 0.22 } },
      hint: "ふさふさの しっぽ。はなが とっても いいよ",
      hello: "なぞは ぜんぶ おみとおし！", like: "におい あてクイズ", secret: "しっぽを さわられると くすぐったい",
      names: ["こはく", "あんず", "ルナール"] }),
    friend({ id: "squirrel", series: "detective", slot: 2, species: "りす", emoji: "🐿️",
      image: "nakama-squirrel.webp", ready: true,
      anchors: { head: { x: 0.600, y: 0.190, w: 0.40, r: 3 }, back: { x: 0.58, y: 0.60, w: 0.95 }, hand: { x: 0.83, y: 0.74, w: 0.22 } },
      hint: "くるんと まるい しっぽ。どんぐりが だいすき",
      hello: "みつけた！ …あれ、どこに かくしたっけ？", like: "どんぐり あつめ", secret: "たからものの ばしょは、ちずに かいて あるよ",
      names: ["くるみ", "チップ", "ポロン"] }),
    friend({ id: "owl", series: "detective", slot: 3, species: "ふくろう", emoji: "🦉",
      image: "nakama-owl.webp", ready: true,
      anchors: { head: { x: 0.500, y: 0.150, w: 0.50, r: 0 }, back: { x: 0.50, y: 0.58, w: 1.05 }, hand: { x: 0.87, y: 0.74, w: 0.22 } },
      hint: "まんまるの おめめ。よるに つよいよ",
      hello: "ほう ほう。それは いい しつもんだね", like: "ほしを かぞえること", secret: "ねむい ときは、かたほうの めだけ とじるの",
      names: ["ホーリー", "つきみ", "ノエル"] }),
    friend({ id: "chameleon", series: "detective", slot: 4, species: "カメレオン", emoji: "🦎",
      image: "nakama-chameleon.webp", ready: true,
      anchors: { head: { x: 0.630, y: 0.160, w: 0.44, r: 4 }, back: { x: 0.60, y: 0.62, w: 1.00 }, hand: { x: 0.89, y: 0.76, w: 0.22 } },
      hint: "いろが かわる？ かくれんぼの めいじん",
      hello: "へんそうなら まかせて！", like: "きせかえ", secret: "びっくり すると ピンクに なっちゃう",
      names: ["パレット", "くるり", "ピスタ"] }),
    friend({ id: "girl-detective", series: "detective", slot: 5, kind: "girl", species: "たんていだんの まほうしょうじょ", emoji: "🧚",
      image: "nakama-girl-detective.webp", size: [628, 900], slots: ["head", "hand"], ready: false,
      anchors: { head: { x: 0.500, y: 0.060, w: 0.36, r: 0 }, hand: { x: 0.22, y: 0.58, w: 0.20 } },
      hint: "あたらしい ともだちが、とうの うえで まってるよ",
      hello: "", like: "", secret: "", names: [] }),
  ];

  // アクセサリー。ready: false のあいだは絵文字で出す。絵（acc-<id>.webp）を入れたら ready: true
  // pivot＝アイテムの絵の中の「のせる点」／scale＝頭の幅に対する大きさ（あたま用だけ）
  const accessories = [
    { id: "bow", name: "あかい おおきな リボン", slot: "head", emoji: "🎀", image: "acc-bow.webp", ready: true,
      pivot: { x: 0.5, y: 0.70 }, scale: 0.80, from: { type: "start" }, set: "base" },
    { id: "straw", name: "むぎわら ぼうし", slot: "head", emoji: "👒", image: "acc-straw.webp", ready: true,
      pivot: { x: 0.5, y: 0.80 }, scale: 0.95, from: { type: "start" } },
    { id: "deerstalker", name: "たんてい ぼうし", slot: "head", emoji: "🧢", image: "acc-deerstalker.webp", ready: true,
      pivot: { x: 0.5, y: 0.80 }, scale: 0.95, from: { type: "chest", series: "detective", n: 1 }, set: "detective" },
    { id: "gradcap", name: "はかせの ぼうし", slot: "head", emoji: "🎓", image: "acc-gradcap.webp", ready: true,
      pivot: { x: 0.5, y: 0.80 }, scale: 0.85, from: { type: "chest", series: "detective", n: 3 } },
    { id: "tophat", name: "ちいさな シルクハット", slot: "head", emoji: "🎩", image: "acc-tophat.webp", ready: true,
      pivot: { x: 0.5, y: 0.85 }, scale: 0.70, from: { type: "chest", series: "detective", n: 4 } },
    { id: "cape", name: "たんていだんの マント", slot: "back", emoji: "🧣", image: "acc-cape.webp", ready: true,
      pivot: { x: 0.5, y: 0.60 }, from: { type: "series", series: "detective" }, set: "detective" },
    { id: "magnifier", name: "むしめがね", slot: "hand", emoji: "🔍", image: "acc-magnifier.webp", ready: true,
      pivot: { x: 0.5, y: 0.5 }, from: { type: "chest", series: "detective", n: 2 }, set: "detective" },
    { id: "notebook", name: "ひみつの てちょう", slot: "hand", emoji: "📒", image: "acc-notebook.webp", ready: true,
      pivot: { x: 0.5, y: 0.5 }, from: { type: "chest", series: "detective", n: 5 } },
    { id: "carrotbag", name: "にんじんの ポシェット", slot: "hand", emoji: "🥕", image: "acc-carrotbag.webp", ready: true,
      pivot: { x: 0.5, y: 0.5 }, from: { type: "medal", key: "vegetable" } },
    { id: "onigiri", name: "おにぎり", slot: "hand", emoji: "🍙", image: "acc-onigiri.webp", ready: true,
      pivot: { x: 0.5, y: 0.5 }, from: { type: "medal", key: "meal" } },
    { id: "pencilwand", name: "えんぴつの ステッキ", slot: "hand", emoji: "✏️", image: "acc-pencilwand.webp", ready: true,
      pivot: { x: 0.5, y: 0.68 }, from: { type: "medal", key: "homework" } },
    { id: "picturebook", name: "ちいさな えほん", slot: "hand", emoji: "📕", image: "acc-picturebook.webp", ready: true,
      pivot: { x: 0.5, y: 0.5 }, from: { type: "medal", key: "reading" } },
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
    outfits, series, seriesOrder, nakama, accessories, slotNames, buddies, nakamaEvery, frame,
    bondSteps, medalSteps, medalKeys, effects, gems, outfitImage, showEffect,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.StampCollection = api;
})(globalThis);

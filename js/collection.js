(function (root) {
  "use strict";

  const outfits = [
    { id: "base", name: "いつもの まほうしょうじょ", image: "magic-guide-ruffles.webp", at: 0 },
    { id: "detective", name: "めいたんてい", image: "outfit-detective.webp", at: 10 },
    { id: "marine", name: "うみの マリン", image: "outfit-marine.webp", at: 30 },
    { id: "starry", name: "ほしぞらの ドレス", image: "outfit-starry.webp", at: 60 },
    { id: "flower", name: "おはなの プリンセス", image: "outfit-flower.webp", at: 80 },
    { id: "rainbow", name: "にじいろの ドレス", image: "outfit-rainbow.webp", at: 100 },
  ];
  const buddies = [
    { id: "kitten", name: "みずいろの こねこ", image: "buddy-kitten.webp", at: 0, emoji: "🐱", always: true },
    { id: "rabbit", name: "うさぎ", image: "buddy-rabbit.webp", at: 5, emoji: "🐰", line: "にんじんが だいすき" },
    { id: "puppy", name: "いぬ", image: "buddy-puppy.webp", at: 20, emoji: "🐶", line: "おさんぽが だいすき" },
    { id: "unicorn", name: "ユニコーン", image: "buddy-unicorn.webp", at: 45, emoji: "🦄", line: "にじを さがすのが すき" },
  ];
  const effects = [
    { id: "stars", name: "ほしの キラキラ", gems: 3, emoji: "✦" },
    { id: "hearts", name: "ハートの キラキラ", gems: 6, emoji: "♥" },
    { id: "crown", name: "おうかんの ひかり", gems: 9, emoji: "👑" },
    { id: "rainbow", name: "にじの オーラ", master: true, emoji: "🌈" },
  ];
  const gems = ["#fff", "#f3a5c4", "#ffaf73", "#ffe37d", "#a9d58e", "#8dddeb", "#82a9ef", "#c4a0e4", "linear-gradient(135deg,#f7a8af,#ffe37d,#8dddeb,#c4a0e4)"]
    .map((color, index) => ({ dan: index + 1, color }));
  const deliveries = [...outfits.map((item) => ({ ...item, kind: "outfit" })),
    ...buddies.map((item) => ({ ...item, kind: "buddy" }))]
    .filter(({ at }) => at > 0).sort((a, b) => a.at - b.at);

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

  function buddyImage(tile, buddy) {
    const item = buddies.find(({ id }) => id === buddy);
    tile.hidden = !item;
    if (!item || tile.dataset.buddy === buddy) return item;
    tile.dataset.buddy = buddy;
    const img = document.createElement("img");
    img.alt = "";
    img.width = 512;
    img.height = 512;
    const emoji = document.createElement("span");
    emoji.textContent = item.emoji;
    tile.replaceChildren(emoji, img);
    img.onload = () => { emoji.hidden = true; };
    setImage(img, item, () => { img.hidden = true; });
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

  const api = { outfits, buddies, effects, gems, deliveries, outfitImage, buddyImage, showEffect };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.StampCollection = api;
})(globalThis);

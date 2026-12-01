(function (root) {
  "use strict";

  const mascotImage = { src: "magic-guide-ruffles.webp", width: 628, height: 900 };
  const stopSize = { desktop: 52, compact: 34 };
  const commonStops = [[19,83], [29,75], [39,71], [47,63], [49,51], [59,47], [69,46], [80,44], [91,38], [83,27]];

  function scene(id, name, image, extra = {}) {
    return {
      id, name, image,
      stops: commonStops.map(([x, y]) => [x, y]),
      mascot: { left: 0.5, bottom: 29, width: 19 },
      // いっしょに あるく なかまの わく（よゆう込み。中のキャラは幅9.5%のまま）
      buddy: { left: 0.8, bottom: 12, width: 11.4 },
      // ゴールで まつ なかまの かげ絵（10こめの マスの 左上）
      goal: { left: 70, top: 5, width: 7 },
      friend: { left: 13, bottom: 36, width: 13 },
      nextLabel: "つぎの マップへ",
      ...extra
    };
  }

  const maps = [
    scene("trail", "おしろへの みち", "adventure-map-start.webp", { nextLabel: "おしろに はいる" }),
    scene("hall", "おしろの おおひろま", "castle-hall.webp"),
    scene("garden", "ひみつの にわ", "castle-garden.webp"),
    scene("grove", "つきあかりの もり", "moonlit-grove.webp"),
    scene("tower", "ほしの とう", "star-tower.webp"),
  ];

  const catalog = { maps, mascotImage, stopSize };
  if (typeof module === "object" && module.exports) module.exports = catalog;
  else root.StampMaps = catalog;
})(globalThis);

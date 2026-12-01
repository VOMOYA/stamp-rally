(function (root) {
  "use strict";

  // なかま1ぴきを描く部品（設計書_なかまとコレクション 4.3）。
  // 絵は合成しない。CSS の left・top・width・transform だけで、アクセサリーを「取り付け位置」に重ねる。
  // 位置の式（placement・layout・itemBox）は tools/anchor_tuner.html と同じものを使う。
  //
  // 数字の形（js/collection.js）
  //   なかま：anchors: { head: { x, y, w, r }, back: { x, y, w }, hand: { x, y, w } }
  //           x・y＝のせる点（キャラの絵の 幅・高さ に対する割合 0〜1）／w＝幅（絵の幅に対する割合）／r＝頭のかたむき（度。時計回りが＋）
  //           fit: { <アクセサリーid>: { dx, dy, s, r } }＝その子だけの直し（なくてよい）
  //   アクセサリー：pivot: { x, y }＝アイテムの絵の中の「のせる点」（0〜1）／scale＝あたま・せなかの大きさの倍率（もちものは使わない）

  const commonJs = typeof module === "object" && module.exports;
  const collection = commonJs ? require("./collection.js") : root.StampCollection;
  const { frame } = collection;
  const HAND_TILT = 12;                       // もちものは 12度 かたむける
  const drawOrder = ["back", "head", "hand"];  // せなかは キャラの うしろ

  // わくの大きさ（キャラの絵と同じ単位）：横＝絵の幅×1.20、縦＝絵の高さ＋絵の幅×0.19。キャラの絵は わくの下・左右まん中
  function frameSize(size = [512, 512]) {
    const [width, height] = size;
    return { width: width * (1 + 2 * frame.side), height: height + width * frame.top };
  }

  // アイテム1つの置き方（キャラの絵の左上が0、絵の幅・高さが1）
  //   あたま：幅＝head.w×scale。pivot を (head.x, head.y) に合わせ、pivot を中心に head.r 度回す
  //   せなか：幅＝back.w×scale。pivot を (back.x, back.y) に。回さない。キャラの絵より うしろ
  //   もちもの：幅＝hand.w。pivot を (hand.x, hand.y) に。12度 かたむける
  function placement(friend, item, fit = friend?.fit?.[item?.id]) {
    const slot = item?.slot;
    const anchor = friend?.anchors?.[slot];
    if (!anchor || !(friend.slots ?? drawOrder).includes(slot)) return null;
    const adjust = fit ?? {};
    const width = slot === "hand" ? anchor.w : anchor.w * (item.scale ?? 1);  // せなかも scale で大きさを変えられる（2026-12-02）
    const turn = slot === "head" ? anchor.r ?? 0 : slot === "hand" ? HAND_TILT : 0;
    return {
      slot,
      x: anchor.x + (adjust.dx ?? 0),
      y: anchor.y + (adjust.dy ?? 0),
      width: width * (adjust.s ?? 1),
      rotate: turn + (adjust.r ?? 0),
      pivot: { x: item.pivot?.x ?? 0.5, y: item.pivot?.y ?? 0.5 },
      behind: slot === "back",
    };
  }

  // わくに対する割合（%）。left・top＝のせる点の場所、size＝アイテムの幅
  function layout(friend, item, fit) {
    const place = placement(friend, item, fit);
    if (!place) return null;
    const [width, height] = friend.size ?? [512, 512];
    const box = frameSize(friend.size);
    return {
      ...place,
      left: (frame.side * width + place.x * width) / box.width * 100,
      top: (frame.top * width + place.y * height) / box.height * 100,
      size: place.width * width / box.width * 100,
    };
  }

  // 回したあとの外側の四角（わくの左上が0、わくの幅・高さが1）。aspect＝アイテムの絵の 高さ÷幅
  function itemBox(friend, item, aspect = 1, fit) {
    const place = placement(friend, item, fit);
    if (!place) return null;
    const [width, height] = friend.size ?? [512, 512];
    const box = frameSize(friend.size);
    const w = place.width * width;
    const h = w * aspect;
    const px = frame.side * width + place.x * width;
    const py = frame.top * width + place.y * height;
    const angle = place.rotate * Math.PI / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const xs = [];
    const ys = [];
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const dx = (u - place.pivot.x) * w;
      const dy = (v - place.pivot.y) * h;
      xs.push(px + dx * cos - dy * sin);
      ys.push(py + dx * sin + dy * cos);
    }
    return {
      left: Math.min(...xs) / box.width, top: Math.min(...ys) / box.height,
      right: Math.max(...xs) / box.width, bottom: Math.max(...ys) / box.height,
    };
  }

  const EPSILON = 1e-9;
  const insideFrame = (box) => Boolean(box) && box.left >= -EPSILON && box.top >= -EPSILON
    && box.right <= 1 + EPSILON && box.bottom <= 1 + EPSILON;

  const api = { frameSize, placement, layout, itemBox, insideFrame, HAND_TILT, drawOrder };
  if (commonJs) {
    module.exports = api;
    return;
  }

  // ---- 画面に出す部品（ブラウザだけ） ----
  const svgNs = "http://www.w3.org/2000/svg";
  const findFriend = (id) => collection.nakama.find((friend) => friend.id === id) ?? null;
  const accessories = [...collection.accessories, ...collection.gemAccessories];
  const findItem = (id) => accessories.find((item) => item.id === id) ?? null;

  function emojiArt(symbol) {
    const svg = document.createElementNS(svgNs, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "nakama-emoji");
    const text = document.createElementNS(svgNs, "text");
    text.setAttribute("x", "50");
    text.setAttribute("y", "53");
    text.setAttribute("text-anchor", "middle");
    text.setAttribute("dominant-baseline", "central");
    text.setAttribute("font-size", "80");
    text.textContent = symbol;
    svg.append(text);
    return svg;
  }

  // 絵（なければ絵文字）。ready でないものは絵を読みに行かない
  function picture(source, symbol, ready, className) {
    const holder = document.createElement("span");
    holder.className = className;
    holder.append(emojiArt(symbol));
    if (ready && source) {
      const img = document.createElement("img");
      img.alt = "";
      img.draggable = false;
      img.addEventListener("load", () => holder.classList.add("has-picture"));
      img.addEventListener("error", () => {
        holder.classList.remove("has-picture");
        img.remove();
      });
      img.src = source;
      // 読みこみ済みの絵は、すぐに絵へ（絵文字がちらつかない）
      if (img.complete && img.naturalWidth) holder.classList.add("has-picture");
      holder.append(img);
    }
    return holder;
  }

  function itemNode(friend, item, nudge, embedded = false) {
    const fit = friend.fit?.[item.id];
    const adjusted = nudge && { ...fit, dx: (fit?.dx ?? 0) + nudge.dx,
      dy: (fit?.dy ?? 0) + nudge.dy, s: (fit?.s ?? 1) * nudge.s };
    const place = embedded ? placement(friend, item, adjusted || fit) : layout(friend, item, adjusted || fit);
    if (!place) return null;
    const node = item.color ? document.createElement("span")
      : picture(item.image, item.emoji, item.ready, `nakama-item nakama-${place.slot}`);
    if (item.color) {
      node.className = "nakama-item nakama-gem";
      node.style.setProperty("--gem-color", item.color);
    }
    node.dataset.item = item.id;
    node.style.left = `${embedded ? place.x * 100 : place.left}%`;
    node.style.top = `${embedded ? place.y * 100 : place.top}%`;
    node.style.width = `${embedded ? place.width * 100 : place.size}%`;
    node.style.transformOrigin = `${place.pivot.x * 100}% ${place.pivot.y * 100}%`;
    node.style.transform = `translate(${-place.pivot.x * 100}%, ${-place.pivot.y * 100}%) rotate(${place.rotate}deg)`;
    return node;
  }

  // mode：color（色つき・着けている物ごと）／shadow（かげ絵）／unknown（絵がまだ：？）
  function figure(id, { wear = {}, nudge = {}, mode = "color" } = {}) {
    const friend = findFriend(id);
    const size = friend?.size ?? [512, 512];
    const box = frameSize(size);
    const node = document.createElement("span");
    node.className = `nakama-figure is-${friend && mode !== "unknown" ? mode : "unknown"}`;
    node.style.aspectRatio = `${box.width} / ${box.height}`;
    node.dataset.nakama = id;
    const stage = document.createElement("span");
    stage.className = "nakama-stage";
    node.append(stage);
    if (!friend || mode === "unknown") {
      const mark = document.createElement("span");
      mark.className = "nakama-unknown";
      mark.textContent = "？";
      stage.append(mark);
      return node;
    }
    const items = mode === "color" ? drawOrder.map((slot) => findItem(wear?.[slot]))
      .filter((item) => item && friend.slots.includes(item.slot)) : [];
    const body = picture(friend.image, friend.emoji, friend.ready, "nakama-body");
    body.style.left = `${frame.side / (1 + 2 * frame.side) * 100}%`;
    body.style.width = `${100 / (1 + 2 * frame.side)}%`;
    body.style.aspectRatio = `${size[0]} / ${size[1]}`;
    const draw = (item) => itemNode(friend, item, nudge?.[item.slot]);
    stage.append(...items.filter((item) => item.slot === "back").map(draw).filter(Boolean),
      body, ...items.filter((item) => item.slot !== "back").map(draw).filter(Boolean));
    return node;
  }

  // 同じ中身なら作り直さない（絵のちらつきを防ぐ）
  function mount(host, id, options = {}) {
    const key = JSON.stringify([id, options.mode ?? "color", options.wear ?? {}, options.nudge ?? {}]);
    if (host.dataset.figure === key && host.firstElementChild) return host.firstElementChild;
    host.dataset.figure = key;
    const node = figure(id, options);
    host.replaceChildren(node);
    return node;
  }

  function mountGuideHat(host, itemId, nudge) {
    const key = JSON.stringify([itemId, nudge]);
    if (host.dataset.guideHat === key) return;
    host.dataset.guideHat = key;
    const item = findItem(itemId);
    host.replaceChildren(...(item?.slot === "head" ? [itemNode(collection.guideKitten, item, nudge, true)] : []));
  }

  // 押すと「ぷにっ」とへこむ
  function poke(node) {
    node.classList.add("is-pokeable");
    node.addEventListener("pointerdown", () => {
      node.classList.remove("is-poked");
      void node.offsetWidth;
      node.classList.add("is-poked");
    });
    node.addEventListener("animationend", () => node.classList.remove("is-poked"));
    return node;
  }

  root.StampNakamaFigure = Object.freeze({ ...api, figure, nakamaFigure: figure, mount, mountGuideHat, poke });
})(globalThis);

(function () {
  "use strict";

  // なかまタブ（#dress）：ずかん・ふく・たからもの／くわしい カード・おめかし・なまえ・とどく えんしゅつ
  // 設計書_なかまとコレクション 5.3〜5.6
  const collection = window.StampCollection;
  const logic = window.StampLogic;
  const store = window.StampStore;
  const celebrate = window.StampCelebrate;
  const audio = window.StampSound;
  const figures = window.StampNakamaFigure;
  const namePad = window.StampNamePad;
  const sections = { zukan: "ずかん", outfit: "ふく", treasure: "たからもの" };
  const BOXES_AT_ONCE = 3;
  window.StampViews ??= {};

  let selected = "zukan";
  let focusId = null;        // ずかんで大きく見ている なかま
  let wearId = null;         // おめかし中の なかま（null＝ずかん）
  let wearSlot = "head";
  let notice = "";
  let sparkle = false;
  let welcomeShown = false;
  let spinId;
  let dialog;
  let current;
  let mount;
  let busy = false;
  let visit = 0;

  const ui = () => window.StampUI;
  const total = () => current.stamps.length;
  const seen = () => current.play.seen;
  const every = () => current.settings.nakamaEvery;
  const owned = () => logic.ownedNakama(total(), seen(), every());
  const name = (id) => logic.displayName(id, current.play, current.settings);
  const wearOf = (id) => logic.equippedWear(id, total(), current.play);
  const nudgesOf = (id) => logic.equippedNudges(id, total(), current.play);
  const bondOf = (id) => logic.bondLevel(id, current.stamps, seen());
  const viewingBonds = new Set();
  const markedName = (id) => name(id) + (bondOf(id).kira ? " ★" : "");
  const walking = (kind = "buddy") => logic.equippedLook(total(), current.play, every())[kind];
  const walkKind = (friend) => friend.kind === "girl" ? "friend" : "buddy";

  function guide(outfit) {
    const img = ui().element("img", "dress-guide");
    img.alt = "";
    img.width = 628;
    img.height = 900;
    collection.outfitImage(img, outfit);
    const art = ui().element("span", "guide-art");
    const hat = ui().element("span", "guide-hat");
    figures.mountGuideHat(hat, wearOf("kitten").head, nudgesOf("kitten").head);
    art.append(img, hat);
    return art;
  }

  function friendFigure(id, mode = "color", className = "") {
    const host = ui().element("span", `nakama-host ${className}`.trim());
    host.setAttribute("aria-hidden", "true");
    figures.mount(host, id, { mode, wear: mode === "color" ? wearOf(id) : {}, nudge: mode === "color" ? nudgesOf(id) : {} });
    return host;
  }

  function accessoryArt(item) {
    const art = ui().element("span", "accessory-art", item.emoji);
    art.setAttribute("aria-hidden", "true");
    if (item.color) {
      art.textContent = "";
      const gem = ui().element("span", "nakama-gem");
      gem.style.setProperty("--gem-color", item.color);
      art.append(gem);
    }
    if (item.ready) {
      const img = ui().element("img");
      img.alt = "";
      img.addEventListener("load", () => art.classList.add("has-picture"));
      img.addEventListener("error", () => img.remove());
      img.src = item.image;
      art.append(img);
    }
    return art;
  }

  function redraw(focusKey) {
    if (!mount) return;
    render(mount, current);
    if (focusKey) {
      [...mount.querySelectorAll("[data-dress-key]")].find((control) =>
        control.dataset.dressKey === focusKey)?.focus({ preventScroll: true });
    }
  }

  async function run(task, success, focusKey, failure = "うまく いかなかったよ。もういちど ためしてね") {
    if (busy) return false;
    const session = visit;
    const before = new Set(seen().filter((id) => id.startsWith("match:")));
    const sound = current.settings.sound;
    if (sound) celebrate.unlockAudio();
    busy = true;
    try {
      if (!await task()) return false;
      if (session === visit) {
        notice = typeof success === "function" ? success() : success;
        sparkle = true;
        if (sound) celebrate.chime(false);
      }
      await ui().refresh();
      if (session === visit && seen().some((id) => id.startsWith("match:") && !before.has(id))) {
        notice = "✨ おそろいに なったよ！";
        redraw(focusKey);
      }
      else if (session === visit && focusKey) redraw(focusKey);
      return true;
    } catch {
      if (session === visit) {
        notice = failure;
        redraw(focusKey);
      }
      return false;
    } finally {
      busy = false;
    }
  }

  function equip(kind, id, label, focusKey) {
    if (["outfit", "effect"].includes(kind) && window.StampDressTime.status().resting) return Promise.resolve(false);
    const message = kind === "outfit" ? `${label}に へんしん！`
      : (kind === "buddy" || kind === "friend") && id !== "none" ? `${label}と いっしょに いくよ！` : label;
    const success = kind === "friend" && id !== "none" ? () => audio.speak(id, "walk", "いっしょに あるこう！") : message;
    return run(() => store.setLook({ [kind]: id }), success, focusKey, "きせかえが できなかったよ。もういちど ためしてね");
  }

  function openName(id) {
    const friend = logic.findNakama(id);
    const given = logic.givenName(id, current.play, current.settings);
    const art = id === "guide" ? guide(logic.equippedLook(total(), current.play).outfit)
      : figures.figure(id, { wear: wearOf(id), nudge: nudgesOf(id) });
    return namePad.open({
      who: id === "guide" ? "まほうしょうじょ" : friend?.species ?? "",
      current: logic.validName(given) ? given : friend?.kind === "girl" ? friend.name : "",
      suggestions: friend?.names ?? [],
      art,
      onSave: async (value) => {
        if (!await store.setName(id, value)) return false;
        notice = `「${value}」に きまり！`;
        await ui().refresh();
        return true;
      },
    });
  }

  // ---- ずかん ----
  function seriesView(info, members) {
    const { element, button } = ui();
    const mine = owned();
    const waiting = logic.waitingNakama(total(), seen(), every());
    const block = element("section", `zukan-series zukan-${info.id}`);
    const heading = element("h2", "", `${info.emoji} ${info.name}`);
    const cards = element("ul", "zukan-cards");
    for (const friend of members) {
      const item = element("li");
      if (mine.includes(friend)) {
        const card = button("zukan-card", undefined, () => {
          focusId = friend.id;
          if (bondOf(friend.id).level >= 3) spinId = friend.id;
          notice = audio.speak(friend.id, "tap", friend.hello);
          redraw(`card-${friend.id}`);
        });
        card.dataset.dressKey = `card-${friend.id}`;
        card.setAttribute("aria-pressed", String(focusId === friend.id));
        const bond = bondOf(friend.id);
        card.classList.toggle("is-kira", bond.kira);
        card.append(friendFigure(friend.id), element("strong", "", markedName(friend.id)), bondHearts(bond));
        if (walking(walkKind(friend)) === friend.id) card.append(element("span", "zukan-tag", "いっしょ"));
        if (friend.always) card.append(element("span", "zukan-tag", "いつも いっしょ"));
        item.append(card);
      } else {
        const card = element("div", "zukan-card is-locked");
        card.append(friendFigure(friend.id, "shadow"),
          element("span", "zukan-hint", waiting.includes(friend) ? "まっているよ" : "まだ ひみつ"));
        item.append(card);
      }
      cards.append(item);
    }
    block.append(heading, cards);
    return block;
  }

  function zukanList() {
    const list = ui().element("div", "zukan-list");
    for (const info of collection.series) {
      const members = logic.zukanMembers(info.id, seen());
      if (members.length) list.append(seriesView(info, members));
    }
    return list;
  }

  function zukanDetail(id) {
    const { element, button } = ui();
    const friend = logic.findNakama(id);
    const card = element("section", "dress-preview zukan-detail");
    const bond = bondOf(id);
    card.classList.toggle("is-kira", bond.kira);
    const marker = `bond:${id}:${bond.level}`;
    if (bond.level > 1 && !seen().includes(marker) && !viewingBonds.has(marker)) {
      viewingBonds.add(marker);
      void store.markSeen([marker]).catch(() => {}).finally(() => viewingBonds.delete(marker));
    }
    const art = friendFigure(id, "color", "zukan-big");
    figures.poke(art.firstElementChild);
    if (spinId === id) {
      art.classList.add("zukan-spin");
      spinId = null;
    }
    art.removeAttribute("aria-hidden");
    art.setAttribute("role", "img");
    art.setAttribute("aria-label", name(id));
    const nameRow = element("div", "zukan-name");
    const rename = button("map-button zukan-rename", "✏", () => openName(id));
    rename.setAttribute("aria-label", "なまえを かえる");
    rename.dataset.dressKey = "rename";
    nameRow.append(element("strong", "", markedName(id)), rename);
    card.append(art, nameRow, element("p", "zukan-species", friend.species));
    if (friend.partner) card.append(element("p", "zukan-species", `あいぼう　${name(friend.partner)}`));
    card.append(bondHearts(bond));
    if (friend.always) card.append(element("p", "zukan-detail-line", `いっしょに すごした ひ　${bond.count}にち`));
    if (bond.level >= 2 && friend.like) card.append(element("p", "zukan-detail-line", `すきなもの　${friend.like}`));
    if (bond.level >= 3 && friend.secret) card.append(element("p", "zukan-detail-line", `ひみつ　${friend.secret}`));
    const status = element("p", "dress-notice character-speech", notice);
    status.hidden = !notice;
    status.setAttribute("role", "status");
    card.append(status);
    const actions = element("div", "zukan-actions");
    if (friend.always) actions.append(element("span", "zukan-tag", "いつも いっしょ"));
    else {
      const kind = walkKind(friend);
      const together = walking(kind) === id;
      const walk = button(`map-button zukan-walk${together ? " is-on" : ""}`, "🐾 いっしょに あるく",
        () => equip(kind, together ? "none" : id, together ? "マップで また あおうね" : name(id), "walk"));
      walk.setAttribute("aria-pressed", String(together));
      walk.dataset.dressKey = "walk";
      actions.append(walk);
    }
    {
      const dress = button("map-button", "🎀 おめかし", () => {
        wearId = id;
        wearSlot = friend.slots[0] === "head" ? "head" : friend.slots[0];
        notice = "";
        redraw(`slot-${wearSlot}`);
      });
      dress.dataset.dressKey = "dress-up";
      actions.append(dress);
    }
    const label = button("map-button", "✏ なまえ", () => openName(id));
    label.dataset.dressKey = "name";
    actions.append(label);
    card.append(actions);
    return card;
  }

  function bondHearts({ level, name }) {
    const hearts = ui().element("span", "bond-hearts", "♥".repeat(level) + "♡".repeat(collection.bondSteps.length - level));
    hearts.setAttribute("aria-label", `${name}　ハート ${level}こ`);
    return hearts;
  }

  // ---- おめかし ----
  function wearView(id) {
    const { element, button } = ui();
    const friend = logic.findNakama(id);
    const worn = wearOf(id);
    const preview = element("section", "dress-preview zukan-detail");
    const art = friendFigure(id, "color", "zukan-big");
    figures.poke(art.firstElementChild);
    if (sparkle) {
      const flash = element("span", "dress-flash", "✦");
      flash.setAttribute("aria-hidden", "true");
      art.append(flash);
      sparkle = false;
    }
    const status = element("p", "dress-notice character-speech", notice);
    status.hidden = !notice;
    status.setAttribute("role", "status");
    preview.append(art, element("strong", "zukan-name", name(id)), status);
    if (logic.matchingStyle(total(), current.play)?.wearers.includes(id)) {
      preview.append(element("span", "match-ribbon", "✨ おそろい"));
    }

    const panel = element("section", "dress-panel");
    const head = element("div", "wear-head");
    const back = button("map-button", "‹ ずかんに もどる", () => {
      wearId = null;
      focusId = id;
      notice = "";
      redraw("dress-up");
    });
    back.dataset.dressKey = "back";
    head.append(back, element("h2", "", `${name(id)}の おめかし`));
    const tabs = element("div", "dress-nav wear-slots");
    tabs.setAttribute("role", "group");
    tabs.setAttribute("aria-label", "つける ばしょ");
    for (const slot of friend.always ? ["head"] : friend.slots) {
      const tab = button("map-button", collection.slotNames[slot], () => {
        wearSlot = slot;
        notice = "";
        redraw(`slot-${slot}`);
      });
      tab.dataset.dressKey = `slot-${slot}`;
      tab.setAttribute("aria-pressed", String(wearSlot === slot));
      tabs.append(tab);
    }
    const mine = new Set(logic.ownedAccessories(total(), current.play).map((item) => item.id));
    const polished = logic.polishedAccessories(current.stamps, current.play);
    const tiles = element("ul", "dress-tiles wear-tiles");
    const accessories = [...collection.accessories, ...collection.gemAccessories];
    for (const item of accessories.filter((entry) => entry.slot === wearSlot)) {
      const has = mine.has(item.id);
      // がんばりメダルの物は、持つまで出さない（予告しない）
      if (!has && item.from.type !== "chest") continue;
      const entry = element("li");
      const key = `acc-${item.id}`;
      const on = worn[wearSlot] === item.id;
      const control = button("dress-tile", undefined, () => {
        if (!has) {
          notice = "たからばこで とどくよ";
          redraw(key);
          return;
        }
        const line = `${item.name}を つけたよ！`;
        if (!on) void run(() => store.setWear(id, wearSlot, item.id),
          friend.kind === "girl" ? () => audio.speak(id, "wear", line) : line, key);
      });
      control.dataset.dressKey = key;
      const image = element("span", "dress-tile-image");
      if (has) {
        image.append(accessoryArt(item));
        if (polished.has(item.id)) image.classList.add("accessory-shine");
        control.setAttribute("aria-pressed", String(on));
        control.append(image, element("strong", "", item.name));
        if (on) control.append(element("span", "dress-detail", "✓ つけてる"));
      } else {
        control.classList.add("is-gift");
        image.textContent = "🎁";
        image.setAttribute("aria-hidden", "true");
        control.append(image, element("span", "dress-detail", "たからばこで とどくよ"));
      }
      entry.append(control);
      tiles.append(entry);
    }
    const none = button("map-button wear-none", "なにも つけない", () => {
      if (worn[wearSlot]) void run(() => store.setWear(id, wearSlot, null), "はずしたよ", "none");
    });
    none.dataset.dressKey = "none";
    none.setAttribute("aria-pressed", String(!worn[wearSlot]));
    panel.append(head, tabs, tiles, none);
    if (worn[wearSlot]) panel.append(nudgeControls(id, wearSlot));
    return [preview, panel];
  }

  function nudgeControls(id, slot) {
    const { element, button } = ui();
    const box = element("details", "wear-nudges");
    const title = element("summary", "", "ちょっと なおす");
    const controls = element("div", "dress-nav");
    if (mount.querySelector(".wear-nudges")?.open) box.open = true;
    const steps = [
      ["←", "ひだり", -0.02, 0, 0], ["→", "みぎ", 0.02, 0, 0],
      ["↑", "うえ", 0, -0.02, 0], ["↓", "した", 0, 0.02, 0],
      ["＋", "おおきく", 0, 0, 0.05], ["−", "ちいさく", 0, 0, -0.05],
      ["もとに もどす", "もとに もどす", 0, 0, 0],
    ];
    for (const [text, label, dx, dy, size] of steps) {
      const key = "nudge-" + label;
      const control = button("map-button", text, () => {
        const old = nudgesOf(id)[slot] ?? { dx: 0, dy: 0, s: 1 };
        const within = (value, min, max) => Math.max(min, Math.min(max, Number(value.toFixed(2))));
        const next = dx || dy || size ? { dx: within(old.dx + dx, -0.08, 0.08),
          dy: within(old.dy + dy, -0.08, 0.08), s: within(old.s + size, 0.8, 1.25) } : { dx: 0, dy: 0, s: 1 };
        void run(() => store.nudgeWear(id, slot, next), "", key);
      });
      control.setAttribute("aria-label", label);
      control.dataset.dressKey = key;
      controls.append(control);
    }
    box.append(title, controls);
    return box;
  }

  // ---- ふく・たからもの（いままでの きせかえ） ----
  function outfitPreview(look) {
    const { element, button } = ui();
    const preview = element("section", "dress-preview");
    const artwork = element("div", "dress-artwork");
    const figure = element("div", "dress-figure");
    const effect = element("div", "look-effect");
    effect.setAttribute("aria-hidden", "true");
    collection.showEffect(effect, look.effect);
    if (sparkle) {
      const flash = element("span", "dress-flash", "✦");
      flash.setAttribute("aria-hidden", "true");
      figure.append(flash);
      sparkle = false;
    }
    figure.append(effect, guide(look.outfit));
    artwork.append(figure);
    if (look.buddy !== "none") artwork.append(friendFigure(look.buddy, "color", "dress-buddy"));
    if (look.friend !== "none") artwork.append(friendFigure(look.friend, "color", "dress-friend"));
    const matching = logic.matchingStyle(total(), current.play);
    if (matching) artwork.classList.add("is-matching");
    const outfit = collection.outfits.find(({ id }) => id === look.outfit);
    const status = element("p", "dress-notice", notice);
    status.setAttribute("role", "status");
    const rename = button("map-button", `✏ ${logic.givenName("guide", current.play, current.settings) || "まほうしょうじょ"}の なまえ`, () => openName("guide"));
    rename.dataset.dressKey = "guide-name";
    preview.append(artwork, element("p", "dress-outfit-name", outfit.name),
      ...(matching ? [element("span", "match-ribbon", "✨ おそろい")] : []), rename, status);
    return preview;
  }

  function choices(kind, items, unlocked, active, treasure) {
    const { element, button } = ui();
    const list = element("ul", `dress-tiles dress-tiles-${kind}`);
    for (const item of items) {
      const entry = element("li");
      const open = unlocked.includes(item.id);
      const left = Math.max(0, (item.at ?? 0) - total());
      const key = `${kind}-${item.id}`;
      const control = button("dress-tile", undefined, () => {
        if (open) {
          if (item.id !== active) void equip(kind, item.id, item.name, key);
          return;
        }
        notice = kind !== "effect" ? `シールを あと ${left}こ あつめると とどくよ`
          : item.master ? "ククの ぜんぶの ランダムを クリアすると とどくよ"
            : `ほうせきを あと ${item.gems - treasure.gems.length}こ あつめると とどくよ`;
        redraw(key);
      });
      control.dataset.dressKey = key;
      if (open) control.setAttribute("aria-pressed", String(item.id === active));
      else control.classList.add("is-locked");
      const image = element("span", "dress-tile-image");
      if (kind === "outfit") image.append(guide(open ? item.id : "base"));
      else image.textContent = item.emoji ?? "○";
      image.setAttribute("aria-hidden", "true");
      let detail;
      if (!open) detail = kind !== "effect" ? `あと ${left}こ`
        : item.master ? "ククマスターで ひらく" : `ほうせき あと ${item.gems - treasure.gems.length}こ`;
      else if (item.id === active) detail = kind === "outfit" ? "✓ きてる" : "✓ えらんだよ";
      if (!open) control.setAttribute("aria-label", `${item.name} ${detail}`);
      control.append(image, element("strong", "", item.name));
      if (detail) control.append(element("span", "dress-detail", detail));
      entry.append(control);
      list.append(entry);
    }
    return list;
  }

  function treasurePanel(treasure) {
    const { element, button, kidDate } = ui();
    const panel = element("div");
    const gems = element("ul", "gem-list");
    for (const { dan, color } of collection.gems) {
      const gem = element("li", "", `${dan}`);
      gem.setAttribute("aria-label", `${dan}の だん`);
      if (treasure.gems.some((item) => item.dan === dan)) gem.style.background = color;
      gems.append(gem);
    }
    panel.append(element("h2", "", `ほうせき ${treasure.gems.length} / 9`), gems,
      element("p", "treasure-crowns", `👑 はやさの おうかん ${treasure.crowns.length}こ`));
    if (treasure.master) panel.append(element("p", "treasure-crowns", "🏅 ククマスター"));
    const letters = element("ul", "letter-list");
    for (const letter of logic.collectionLetters(current.play, current.challenges)) {
      const row = element("li");
      const read = button("map-button", `${letter.emoji ?? "✉"} ${kidDate(letter.date)}　${letter.label ?? name(letter.from)}`, () => {
        openLetter(letter, read);
      });
      read.dataset.dressKey = "letter-" + letter.id;
      row.append(read);
      letters.append(row);
    }
    panel.append(element("h2", "", "おてがみ ばこ"),
      letters.childElementCount ? letters : element("p", "", "ここに おてがみが ならぶよ"));
    const matched = collection.outfits.filter(({ set }) => seen().includes("match:" + set));
    panel.append(element("h2", "", "おそろい ずかん"));
    const matches = element("ul", "matches-list");
    for (const item of matched) matches.append(element("li", "match-ribbon", "✨ " + item.name));
    panel.append(matched.length ? matches : element("p", "", "おそろいが ここに ならぶよ"));
    return panel;
  }

  function letterContents(letter) {
    const { element } = ui();
    const page = element("div", "letter-paper");
    if (letter.from) page.append(friendFigure(letter.from, "color", "letter-sender"));
    else page.append(element("span", "delivery-emoji", letter.emoji));
    page.append(element("p", "", letter.text),
      element("strong", "", letter.from ? name(letter.from) + "より" : letter.label));
    return page;
  }

  function openLetter(letter, trigger) {
    if (document.querySelector("dialog[open]")) return;
    const { element, button } = ui();
    const popup = element("dialog", "delivery-dialog");
    popup.setAttribute("aria-label", "おてがみ");
    popup.append(letterContents(letter), button("map-button", "とじる", () => popup.close()));
    popup.addEventListener("close", () => {
      popup.remove();
      if (dialog === popup) dialog = null;
      const key = trigger.dataset.dressKey;
      if (mount) [...mount.querySelectorAll("[data-dress-key]")].find((node) => node.dataset.dressKey === key)?.focus();
    }, { once: true });
    dialog = popup;
    document.body.append(popup);
    popup.showModal();
    if (letter.from) audio.speak(letter.from, "tap");
    void store.markSeen(["letter:" + letter.id]).then(() => popup.open && ui().refresh()).catch(() => {});
  }

  // ---- はじめの案内（welcome:2） ----
  function showWelcome(friends) {
    if (welcomeShown || document.querySelector("dialog[open]")) return;
    welcomeShown = true;
    const { element, button } = ui();
    const session = visit;
    if (!friends.length) {
      void store.markSeen(["welcome:2"]).then(() => session === visit && ui().refresh()).catch(() => {});
      return;
    }
    const popup = element("dialog", "delivery-dialog welcome-dialog");
    popup.lang = "ja";
    dialog = popup;
    popup.setAttribute("aria-labelledby", "welcome-title");
    const title = element("h2", "", `${friends.map(({ species }) => species).join("・")}が あいに きたよ！`);
    title.id = "welcome-title";
    const list = element("ul", "delivery-boxes");
    const lines = [];
    for (const friend of friends) {
      const line = audio.select(friend.id, "hello", friend.hello);
      lines.push(line);
      const box = element("li", "delivery-box");
      box.append(friendFigure(friend.id, "color", "delivery-figure"), element("strong", "", friend.species),
        element("span", "zukan-hello", `「${line.text}」`));
      list.append(box);
    }
    const close = button("adult-primary welcome-close", "ずかんを みる", () => popup.close());
    popup.append(title, list, element("p", "welcome-note", "なまえを つけたり、いっしょに あるく なかまを えらべるよ"), close);
    popup.addEventListener("close", async () => {
      popup.remove();
      if (dialog === popup) dialog = null;
      try {
        await store.markSeen(["welcome:2"]);
        if (session === visit) await ui().refresh();
      } catch {
        // つぎに ひらいたときに もういちど出る
      }
      if (session === visit) document.getElementById("dress-title").focus({ preventScroll: true });
    }, { once: true });
    document.body.append(popup);
    popup.showModal();
    audio.voice(...lines);
    close.focus();
  }

  // ---- プレゼント（とどいた もの） ----
  function goDressUp(item) {
    const walker = walking("friend") !== "none" ? walking("friend") : walking();
    const target = walker !== "none" ? walker
      : owned().find((friend) => !friend.always && friend.kind === "creature")?.id;
    if (!target) return;
    selected = "zukan";
    wearId = target;
    wearSlot = logic.findAccessory(item.accessory)?.slot ?? "head";
    notice = "";
  }

  function openedBox(box, item, popup, session) {
    const { element, button } = ui();
    const controls = element("div", "delivery-actions");
    let art;
    let label;
    if (item.kind === "nakama") {
      const girl = logic.findNakama(item.nakama);
      const partner = logic.findNakama(item.partner);
      const pair = element("div", "delivery-pair");
      pair.append(friendFigure(girl.id, "color", "delivery-figure is-arriving"),
        friendFigure(partner.id, "color", "delivery-figure is-arriving"));
      label = `${name(girl.id)}と ${name(partner.id)}が ともだちに なったよ！`;
      const lines = [audio.select("hero", "friend", "あたらしい ともだちが きたよ！"),
        audio.select(girl.id, "hello", girl.hello), audio.select(partner.id, "hello", partner.hello)];
      audio.voice(...lines);
      const message = element("strong", "", label);
      const speech = element("div", "delivery-speech");
      const speakers = ["", name(girl.id), name(partner.id)];
      speech.append(...lines.map(({ text }, index) => element("p", "character-speech",
        speakers[index] ? `${speakers[index]}「${text}」` : text)));
      controls.append(button("map-button", "✏ なまえを かえる", async () => {
        const decided = await openName(girl.id);
        if (decided && session === visit) message.textContent = `${decided}と ${name(partner.id)}が ともだちに なったよ！`;
      }));
      controls.append(button("map-button", "🐾 いっしょに あるく", async () => {
        if (await run(() => store.setLook({ friend: girl.id }), "")) {
          popup.close();
          ui().walkToday(girl.id);
        }
      }));
      controls.append(button("map-button", "あとで", () => {
        controls.hidden = true;
        (popup.querySelector(".delivery-open:enabled") ?? popup.querySelector(".delivery-close")).focus();
      }));
      box.replaceChildren(pair, message, speech, controls);
      return;
    }
    let line = "";
    if (item.kind === "letter") {
      if (item.letter.from) audio.speak(item.letter.from, "tap");
      box.replaceChildren(letterContents(item.letter));
      return;
    }
    if (item.kind === "special") {
      art = friendFigure(item.nakama, "color", "delivery-figure is-arriving");
      label = `${item.name}が あいに きたよ！`;
      const tap = audio.select(item.nakama, "tap", item.hello);
      audio.voice(tap);
      line = tap.text === item.hello ? item.hello : `${item.hello}　${tap.text}`;
    } else if (item.kind === "chest" || item.kind === "medal") {
      const accessory = logic.findAccessory(item.accessory);
      art = accessory ? accessoryArt(accessory) : element("span", "delivery-emoji", item.emoji);
      label = item.kind === "chest" ? `${item.name}が でてきたよ！`
        : `${item.medal.icon} ${item.name}　${item.medal.step}かいの メダル`;
      if (item.kind === "medal" && accessory) label += `　${accessory.name}も とどいたよ！`;
      if (item.kind === "chest") line = audio.speak("hero", "present", "たからばこを あけたよ！");
      if (item.accessory) {
        controls.append(button("map-button", "🎀 おめかし する", () => {
          goDressUp(item);
          popup.close();
          if (location.hash !== "#dress") location.hash = "dress";
          else redraw(`slot-${wearSlot}`);
        }));
      }
    } else {
      art = item.kind === "outfit" ? guide(item.id) : element("span", "delivery-emoji", item.emoji);
      label = `${item.name}が とどいたよ！`;
      if (item.kind === "outfit") line = audio.speak("hero", "outfit", "あたらしい ふくが とどいたよ！");
      if (["outfit", "effect"].includes(item.kind)) {
        const kind = item.kind;
        const choose = button("map-button", kind === "outfit" ? "きる" : "つける", async () => {
          if (window.StampDressTime.status().resting) {
            wait.textContent = "また あしたね";
            return;
          }
          choose.disabled = true;
          await equip(kind, item.effect ?? item.id, item.name);
          choose.disabled = false;
        });
        const wait = element("p", "chest-choice-note");
        wait.setAttribute("role", "status");
        controls.append(choose);
        controls.append(wait);
      }
    }
    controls.append(button("map-button", "あとで", () => {
      controls.hidden = true;
      (popup.querySelector(".delivery-open:enabled") ?? popup.querySelector(".delivery-close")).focus();
    }));
    const message = element("strong", "", label);
    box.replaceChildren(art, message, ...(line ? [element("p", "character-speech", line)] : []), controls);
  }

  function chooseChest(box, item, popup, session, close) {
    const { element, button } = ui();
    const options = logic.chestOptions(item.number, total(), current.play, every());
    if (!options.length) {
      box.replaceChildren(element("p", "", "たからばこを たしかめてね"));
      return;
    }
    const optionsList = element("div", "chest-options");
    const status = element("p", "chest-choice-note");
    status.setAttribute("role", "status");
    const controls = options.map((accessory) => {
      const pick = button("chest-pick", undefined, async () => {
        for (const control of controls) control.disabled = true;
        try {
          if (!await store.pickChest(item.number, accessory.id)) {
            await ui().refresh();
            if (session === visit && popup.open) chooseChest(box, item, popup, session, close);
            return;
          }
          if (session !== visit || !popup.open) return;
          audio.playJingle("present", () => celebrate.chime(false));
          openedBox(box, { ...item, accessory: accessory.id, name: accessory.name }, popup, session);
          (box.querySelector(".delivery-actions button") ?? close).focus();
          await ui().refresh();
        } catch {
          status.textContent = "えらんだ ものを のこせなかったよ";
          for (const control of controls) control.disabled = false;
        }
      });
      pick.dataset.chestPick = accessory.id;
      pick.append(accessoryArt(accessory), element("strong", "", accessory.name), element("span", "", "これに する"));
      return pick;
    });
    optionsList.append(...controls);
    box.classList.add("is-chest-choice");
    box.replaceChildren(element("strong", "", options.length === 2 ? "どっちを さきに もらう？" : "これが はいっていたよ！"),
      optionsList, ...(options.length === 2 ? [element("p", "chest-choice-note", "もうひとつは つぎの はこで えらべるよ")] : []),
      status, button("map-button", "あとで", () => popup.close()));
    controls[0].focus();
  }

  function showBoxes(deliveries) {
    if (!deliveries.length || document.querySelector("dialog[open]")) return;
    const { element, button } = ui();
    const session = visit;
    const popup = element("dialog", "delivery-dialog");
    popup.lang = "ja";
    dialog = popup;
    popup.setAttribute("aria-labelledby", "delivery-title");
    const title = element("h2", "", "あたらしい おとどけものだよ！");
    title.id = "delivery-title";
    const close = button("map-button delivery-close", "とじる", () => popup.close());
    const header = element("div", "delivery-heading");
    header.append(title, close);
    const boxes = element("ul", "delivery-boxes");
    const more = element("div", "delivery-more");
    let shownUpTo = 0;

    function addBoxes() {
      const batch = deliveries.slice(shownUpTo, shownUpTo + BOXES_AT_ONCE);
      shownUpTo += batch.length;
      boxes.replaceChildren(...batch.map((item) => {
        const box = element("li", "delivery-box");
        box.dataset.delivery = item.id;
        const open = button("delivery-open", item.kind === "letter" ? "✉ よむ" : "🎁 あける", async () => {
          open.disabled = true;
          if (current.settings.sound) celebrate.unlockAudio();
          if (item.kind === "chest") {
            chooseChest(box, item, popup, session, close);
            return;
          }
          try {
            if (!await store.markSeen(item.seen ?? [item.id])) throw new Error("Delivery unavailable");
            if (session !== visit || !popup.open) return;
            const arrival = item.kind === "nakama" || item.kind === "special";
            if (item.kind !== "letter") audio.playJingle(arrival ? "friend" : "present", () => celebrate.chime(arrival));
            openedBox(box, item, popup, session);
            (box.querySelector(".delivery-actions button") ?? close).focus();
            await ui().refresh();
          } catch {
            if (session === visit) {
              open.textContent = "もういちど あける";
              open.disabled = false;
            }
          }
        });
        const label = item.kind === "chest" ? "たからばこ"
          : item.kind === "medal" ? "がんばり メダル"
          : item.kind === "nakama" ? "あたらしい ともだち" : item.name;
        box.append(element("span", "delivery-label", label), open);
        return box;
      }));
      more.replaceChildren();
      if (shownUpTo < deliveries.length) {
        more.append(element("span", "", "まだ あるよ！"),
          button("map-button", "つぎの はこ", () => {
            addBoxes();
            boxes.querySelector("button")?.focus();
          }));
      }
    }
    addBoxes();
    popup.append(header, boxes, more);
    popup.addEventListener("close", () => {
      popup.remove();
      if (dialog === popup) dialog = null;
      if (session === visit && location.hash === "#dress") document.getElementById("dress-title").focus({ preventScroll: true });
    }, { once: true });
    document.body.append(popup);
    popup.showModal();
    boxes.querySelector("button").focus();
  }

  function render(el, state) {
    mount = el;
    current = state;
    const { element, button } = ui();
    const available = logic.availableLook(total(), state.play, every());
    const look = logic.equippedLook(total(), state.play, every());
    const treasure = logic.kukuTreasures(state.play.kuku);
    const mine = owned();
    if (!mine.some((friend) => friend.id === focusId)) {
      focusId = look.friend !== "none" ? look.friend
        : mine.find(({ kind }) => kind === "girl")?.id ?? (look.buddy !== "none" ? look.buddy : "kitten");
    }
    if (wearId && !mine.some((friend) => friend.id === wearId)) wearId = null;
    const time = ui().trackDress();
    const focused = el.contains(document.activeElement) ? document.activeElement.dataset.dressKey : null;
    const bar = element("div", "dress-bar");
    const nav = element("div", "dress-nav");
    nav.setAttribute("role", "group");
    nav.setAttribute("aria-label", "なかまの がめんを えらぶ");
    for (const [id, label] of Object.entries(sections)) {
      const tab = button("map-button", label, () => {
        selected = id;
        wearId = null;
        notice = "";
        redraw(id);
      });
      tab.dataset.dressKey = id;
      tab.setAttribute("aria-pressed", String(selected === id));
      nav.append(tab);
    }
    const deliveries = logic.newDeliveries(total(), state.play, state.stamps, every(), state.challenges);
    const firstChest = deliveries.find(({ kind }) => kind === "chest");
    const visible = deliveries.filter((item) => item.kind !== "chest" || item === firstChest);
    bar.append(nav);
    if (deliveries.length && state.play.seen.includes("welcome:2")) {
      const presents = button("map-button", "🎁 おとどけもの", () => showBoxes(visible));
      presents.dataset.dressKey = "deliveries";
      bar.append(presents);
    }
    const plaza = element("a", "map-button", "ひろば");
    plaza.href = "#plaza";
    bar.append(plaza);
    bar.append(element("p", "view-total", `★ ぜんぶで ${total()}こ`));
    const layout = element("div", "dress-layout");
    if (timed() && time.resting) {
      const back = button("map-button", "ずかんを みる", () => {
        selected = "zukan";
        wearId = null;
        redraw("zukan");
      });
      const night = window.StampPlaza.sleepPanel();
      night.lastElementChild.replaceWith(back);
      layout.classList.add("dress-single");
      layout.append(night);
    } else if (selected === "zukan") {
      if (wearId) layout.append(...wearView(wearId));
      else {
        layout.classList.add("zukan-layout");
        layout.append(zukanDetail(focusId), zukanList());
      }
    } else {
      const panel = element("section", "dress-panel");
      if (selected === "treasure") {
        panel.append(treasurePanel(treasure));
        layout.classList.add("dress-single");
        layout.append(panel);
      }
      else {
        panel.append(element("h2", "", sections[selected]),
          choices("outfit", collection.outfits, available.outfit, look.outfit, treasure),
          element("h2", "", "まほうの エフェクト"),
          choices("effect", [{ id: "none", name: "なし" }, ...collection.effects], available.effect, look.effect, treasure));
        layout.append(outfitPreview(look), panel);
      }
    }
    const warning = element("p", "plaza-warning", "もうすぐ なかまが おやすみ するよ");
    warning.setAttribute("role", "status");
    warning.hidden = !(timed() && time.warning);
    el.replaceChildren(bar, warning, layout);
    if (focused) [...el.querySelectorAll("[data-dress-key]")].find((control) =>
      control.dataset.dressKey === focused)?.focus({ preventScroll: true });
    if (!state.play.seen.includes("welcome:2")) showWelcome(logic.welcomeNakama(state.play));
  }

  const timed = () => selected === "outfit" ? "outfit" : wearId && "wear:" + wearId;

  function leave() {
    visit += 1;
    welcomeShown = false;
    notice = "";
    sparkle = false;
    wearId = null;
    mount = null;
    if (dialog?.open) dialog.close();
  }

  window.StampViews.dress = { render, leave, timed };
})();

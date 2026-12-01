(function () {
  "use strict";

  // なかまタブ（#dress）：ずかん・ふく・たからもの／くわしい カード・おめかし・なまえ・とどく えんしゅつ
  // 設計書_なかまとコレクション 5.3〜5.6
  const collection = window.StampCollection;
  const logic = window.StampLogic;
  const store = window.StampStore;
  const celebrate = window.StampCelebrate;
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
  let boxesShown = false;
  let welcomeShown = false;
  let dialog;
  let current;
  let mount;
  let busy = false;
  let visit = 0;

  const ui = () => window.StampUI;
  const total = () => current.stamps.length;
  const seen = () => current.play.seen;
  const owned = () => logic.ownedNakama(total(), seen());
  const name = (id) => logic.displayName(id, current.play, current.settings);
  const wearOf = (id) => logic.equippedWear(id, total(), current.play);
  const walking = () => logic.equippedLook(total(), current.play).buddy;

  function guide(outfit) {
    const img = ui().element("img", "dress-guide");
    img.alt = "";
    img.width = 628;
    img.height = 900;
    collection.outfitImage(img, outfit);
    return img;
  }

  function friendFigure(id, mode = "color", className = "") {
    const host = ui().element("span", `nakama-host ${className}`.trim());
    host.setAttribute("aria-hidden", "true");
    figures.mount(host, id, { mode, wear: mode === "color" ? wearOf(id) : {} });
    return host;
  }

  function accessoryArt(item) {
    const art = ui().element("span", "accessory-art", item.emoji);
    art.setAttribute("aria-hidden", "true");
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
    const sound = current.settings.sound;
    if (sound) celebrate.unlockAudio();
    busy = true;
    try {
      if (!await task()) return false;
      if (session === visit) {
        notice = success;
        sparkle = true;
        if (sound) celebrate.chime(false);
      }
      await ui().refresh();
      if (session === visit && focusKey) redraw(focusKey);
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
    const message = kind === "outfit" ? `${label}に へんしん！`
      : kind === "buddy" && id !== "none" ? `${label}と いっしょに いくよ！` : label;
    return run(() => store.setLook({ [kind]: id }), message, focusKey, "きせかえが できなかったよ。もういちど ためしてね");
  }

  function openName(id) {
    const friend = logic.findNakama(id);
    const given = logic.givenName(id, current.play, current.settings);
    const art = id === "guide" ? guide(logic.equippedLook(total(), current.play).outfit)
      : figures.figure(id, { wear: wearOf(id) });
    return namePad.open({
      who: id === "guide" ? "まほうしょうじょ" : friend?.species ?? "",
      current: logic.validName(given) ? given : "",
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
  function seriesView(info, members, state) {
    const { element, button } = ui();
    const mine = owned();
    const next = logic.nextNakama(total(), seen());
    const waiting = logic.waitingNakama(total(), seen());
    const block = element("section", "zukan-series");
    const have = members.filter((friend) => mine.includes(friend)).length;
    const heading = element("h2", "", `${info.emoji} ${info.name}`);
    heading.append(element("span", "zukan-count", ` ${have} / ${members.length}${have === members.length ? " ✓" : ""}`));
    const cards = element("ul", "zukan-cards");
    for (const friend of members) {
      const item = element("li");
      const crown = friend.kind === "girl" ? "👑 " : "";
      if (mine.includes(friend)) {
        const card = button("zukan-card", undefined, () => {
          focusId = friend.id;
          notice = "";
          redraw(`card-${friend.id}`);
        });
        card.dataset.dressKey = `card-${friend.id}`;
        card.setAttribute("aria-pressed", String(focusId === friend.id));
        card.append(friendFigure(friend.id), element("strong", "", crown + name(friend.id)));
        if (walking() === friend.id) card.append(element("span", "zukan-tag", "いっしょ"));
        if (friend.always) card.append(element("span", "zukan-tag", "いつも いっしょ"));
        item.append(card);
      } else {
        const card = element("div", "zukan-card is-locked");
        const isNext = next?.id === friend.id;
        const isWaiting = waiting.includes(friend);
        card.append(friendFigure(friend.id, friend.ready ? "shadow" : "unknown"));
        if (isWaiting) card.append(element("span", "zukan-hint", "いま こっちに むかっているよ"));
        else if (isNext) {
          card.classList.add("is-next");
          card.append(element("span", "zukan-hint", friend.hint ?? ""), element("strong", "zukan-left", `あと ${next.remaining}こ`));
        } else if (crown) card.append(element("span", "zukan-hint", "👑"));
        item.append(card);
      }
      cards.append(item);
    }
    block.append(heading, cards);
    return block;
  }

  function zukanList(state) {
    const { element } = ui();
    const list = element("div", "zukan-list");
    const mine = owned();
    const next = logic.nextNakama(total(), seen());
    const waiting = logic.waitingNakama(total(), seen());
    const doors = [];
    for (const info of collection.series) {
      if (info.hidden) continue;   // とくべつな なかまは、来るまで 枠も出さない
      const members = collection.nakama.filter((friend) => friend.series === info.id)
        .sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0));
      const open = info.id === "start" || members.some((friend) =>
        mine.includes(friend) || friend.id === next?.id || waiting.includes(friend));
      if (open && members.length) list.append(seriesView(info, members, state));
      else doors.push(info);
    }
    if (doors.length) {
      const block = element("section", "zukan-series zukan-doors");
      block.append(element("h2", "", "🗝️ つぎの たび"));
      const row = element("ul", "zukan-cards");
      for (const info of doors) {
        const door = element("li", "zukan-door");
        door.append(element("span", "zukan-door-emoji", info.emoji), element("span", "", "まだ ひみつ"));
        row.append(door);
      }
      block.append(row);
      list.append(block);
    }
    return list;
  }

  function zukanDetail(id) {
    const { element, button } = ui();
    const friend = logic.findNakama(id);
    const info = collection.series.find((entry) => entry.id === friend.series);
    const card = element("section", "dress-preview zukan-detail");
    const art = friendFigure(id, "color", "zukan-big");
    figures.poke(art.firstElementChild);
    art.removeAttribute("aria-hidden");
    art.setAttribute("role", "img");
    art.setAttribute("aria-label", name(id));
    const nameRow = element("div", "zukan-name");
    const rename = button("map-button zukan-rename", "✏", () => openName(id));
    rename.setAttribute("aria-label", "なまえを かえる");
    rename.dataset.dressKey = "rename";
    nameRow.append(element("strong", "", name(id)), rename);
    card.append(art, nameRow, element("p", "zukan-species", `${friend.species}・${info?.short ?? ""}`));
    if (friend.hello) card.append(element("p", "zukan-hello", `「${friend.hello}」`));
    const status = element("p", "dress-notice", notice);
    status.setAttribute("role", "status");
    card.append(status);
    const actions = element("div", "zukan-actions");
    if (friend.always) actions.append(element("span", "zukan-tag", "いつも いっしょ"));
    else if (friend.kind === "creature") {
      const together = walking() === id;
      const walk = button(`map-button zukan-walk${together ? " is-on" : ""}`, together ? "✓ いっしょに いるよ" : "🐾 いっしょに いく",
        () => equip("buddy", together ? "none" : id, together ? "つれて いかないよ" : name(id), "walk"));
      walk.setAttribute("aria-pressed", String(together));
      walk.dataset.dressKey = "walk";
      actions.append(walk);
    }
    if (!friend.always) {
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
    const status = element("p", "dress-notice", notice);
    status.setAttribute("role", "status");
    preview.append(art, element("strong", "zukan-name", name(id)), status);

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
    for (const slot of friend.slots) {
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
    const tiles = element("ul", "dress-tiles wear-tiles");
    for (const item of collection.accessories.filter((entry) => entry.slot === wearSlot)) {
      const has = mine.has(item.id);
      // がんばりメダル・シリーズ完成の物は、持つまで出さない（予告しない）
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
        if (!on) void run(() => store.setWear(id, wearSlot, item.id), `${item.name}を つけたよ！`, key);
      });
      control.dataset.dressKey = key;
      const image = element("span", "dress-tile-image");
      if (has) {
        image.append(accessoryArt(item));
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
    return [preview, panel];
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
    const outfit = collection.outfits.find(({ id }) => id === look.outfit);
    const status = element("p", "dress-notice", notice);
    status.setAttribute("role", "status");
    const rename = button("map-button", `✏ ${logic.givenName("guide", current.play, current.settings) || "まほうしょうじょ"}の なまえ`, () => openName("guide"));
    rename.dataset.dressKey = "guide-name";
    preview.append(artwork, element("p", "dress-outfit-name", outfit.name), rename, status);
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

  function treasurePanel(treasure, available, look) {
    const { element } = ui();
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
    panel.append(element("h2", "", "まほうの エフェクト"),
      choices("effect", [{ id: "none", name: "なし" }, ...collection.effects], available.effect, look.effect, treasure));
    return panel;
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
    for (const friend of friends) {
      const box = element("li", "delivery-box");
      box.append(friendFigure(friend.id, "color", "delivery-figure"), element("strong", "", friend.species),
        element("span", "zukan-hello", `「${friend.hello}」`));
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
    close.focus();
  }

  // ---- プレゼント（とどいた もの） ----
  function goDressUp(item) {
    const walker = walking();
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
    let line = "";
    if (item.kind === "nakama") {
      art = friendFigure(item.nakama, "color", "delivery-figure is-arriving");
      const friend = logic.findNakama(item.nakama);
      label = `${friend.species}が なかまに なったよ！`;
      if (friend.hello) line = `${friend.species}「${friend.hello}」`;
      const message = element("strong", "", label);
      controls.append(button("map-button", "✏ なまえを つける", async () => {
        const decided = await openName(item.nakama);
        if (decided && session === visit) message.textContent = `「${decided}」に きまり！`;
      }));
      if (friend.kind === "creature") {
        controls.append(button("map-button", "🐾 いっしょに いく", async () => {
          if (await equip("buddy", item.nakama, name(item.nakama))) {
            popup.close();
            location.hash = "today";
          }
        }));
      }
      controls.append(button("map-button", "あとで", () => {
        controls.hidden = true;
        (popup.querySelector(".delivery-open:enabled") ?? popup.querySelector(".delivery-close")).focus();
      }));
      box.replaceChildren(art, message, ...(line ? [element("span", "zukan-hello", line)] : []), controls);
      return;
    }
    if (item.kind === "chest" || item.kind === "series") {
      art = accessoryArt(logic.findAccessory(item.accessory) ?? { emoji: item.emoji });
      label = item.kind === "series" ? `${item.name}が とどいたよ！ みんな そろったね` : `${item.name}が でてきたよ！`;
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
      if (item.kind !== "gem") {
        const kind = item.kind;
        const choose = button("map-button", kind === "outfit" ? "きる" : "つける", async () => {
          choose.disabled = true;
          await equip(kind, item.effect ?? item.id, item.name);
          choose.disabled = false;
        });
        controls.append(choose);
      }
    }
    controls.append(button("map-button", "あとで", () => {
      controls.hidden = true;
      (popup.querySelector(".delivery-open:enabled") ?? popup.querySelector(".delivery-close")).focus();
    }));
    const message = element("strong", "", label);
    box.replaceChildren(art, message, controls);
  }

  function showBoxes(deliveries) {
    if (boxesShown || !deliveries.length || document.querySelector("dialog[open]")) return;
    const { element, button } = ui();
    boxesShown = true;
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
        const open = button("delivery-open", "🎁 あける", async () => {
          open.disabled = true;
          if (current.settings.sound) celebrate.unlockAudio();
          try {
            if (!await store.markSeen(item.seen ?? [item.id])) throw new Error("Delivery unavailable");
            if (session !== visit) return;
            if (current.settings.sound) celebrate.chime(item.kind === "nakama");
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
        box.append(open);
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
    const available = logic.availableLook(total(), state.play);
    const look = logic.equippedLook(total(), state.play);
    const treasure = logic.kukuTreasures(state.play.kuku);
    const mine = owned();
    if (!mine.some((friend) => friend.id === focusId)) focusId = look.buddy !== "none" ? look.buddy : "kitten";
    if (wearId && !mine.some((friend) => friend.id === wearId && !friend.always)) wearId = null;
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
    bar.append(nav, element("p", "view-total", `★ ぜんぶで ${total()}こ`));
    const layout = element("div", "dress-layout");
    if (selected === "zukan") {
      if (wearId) layout.append(...wearView(wearId));
      else {
        layout.classList.add("zukan-layout");
        layout.append(zukanDetail(focusId), zukanList(state));
      }
    } else {
      const panel = element("section", "dress-panel");
      if (selected === "treasure") panel.append(treasurePanel(treasure, available, look));
      else {
        panel.append(element("h2", "", sections[selected]),
          choices("outfit", collection.outfits, available.outfit, look.outfit, treasure));
      }
      layout.append(outfitPreview(look), panel);
    }
    el.replaceChildren(bar, layout);
    if (focused) [...el.querySelectorAll("[data-dress-key]")].find((control) =>
      control.dataset.dressKey === focused)?.focus({ preventScroll: true });
    if (!state.play.seen.includes("welcome:2")) showWelcome(logic.welcomeNakama(state.play));
    else showBoxes(logic.newDeliveries(total(), state.play));
  }

  function leave() {
    visit += 1;
    boxesShown = false;
    welcomeShown = false;
    notice = "";
    sparkle = false;
    wearId = null;
    mount = null;
    if (dialog?.open) dialog.close();
  }

  window.StampViews.dress = { render, leave };
})();

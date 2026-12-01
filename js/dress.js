(function () {
  "use strict";

  const collection = window.StampCollection;
  const logic = window.StampLogic;
  const store = window.StampStore;
  const celebrate = window.StampCelebrate;
  const sections = { outfit: "ふく", buddy: "なかま", treasure: "たからもの" };
  window.StampViews ??= {};

  let selected = "outfit";
  let notice = "";
  let sparkle = false;
  let boxesShown = false;
  let dialog;
  let current;
  let mount;
  let busy = false;
  let visit = 0;

  function guide(outfit) {
    const img = window.StampUI.element("img", "dress-guide");
    img.alt = "";
    img.width = 628;
    img.height = 900;
    collection.outfitImage(img, outfit);
    return img;
  }

  function buddyTile(id) {
    const tile = window.StampUI.element("span", "buddy-tile");
    tile.setAttribute("aria-hidden", "true");
    collection.buddyImage(tile, id);
    return tile;
  }

  function redraw(focusKey) {
    if (!mount) return;
    render(mount, current);
    if (focusKey) {
      [...mount.querySelectorAll("[data-dress-key]")].find((control) =>
        control.dataset.dressKey === focusKey)?.focus({ preventScroll: true });
    }
  }

  async function equip(kind, id, name, focusKey) {
    if (busy) return;
    const session = visit;
    const sound = current.settings.sound;
    if (sound) celebrate.unlockAudio();
    busy = true;
    try {
      if (!await store.setLook({ [kind]: id })) return;
      if (session === visit) {
        notice = kind === "outfit" ? `${name}に へんしん！`
          : kind === "buddy" && id !== "none" ? `${name}と いっしょに いくよ！`
            : name;
        sparkle = true;
        if (sound) celebrate.chime(false);
      }
      await window.StampUI.refresh();
    } catch {
      if (session === visit) {
        notice = "きせかえが できなかったよ。もういちど ためしてね";
        redraw(focusKey);
      }
    } finally {
      busy = false;
    }
  }

  function outfitPreview(look) {
    const { element } = window.StampUI;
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
    artwork.append(figure, buddyTile(look.buddy));
    const outfit = collection.outfits.find(({ id }) => id === look.outfit);
    const status = element("p", "dress-notice", notice);
    status.setAttribute("role", "status");
    preview.append(artwork, element("p", "dress-outfit-name", outfit.name), status);
    return preview;
  }

  function choices(kind, items, unlocked, active, total, treasure) {
    const { element, button } = window.StampUI;
    const list = element("ul", `dress-tiles dress-tiles-${kind}`);
    for (const item of items) {
      const entry = element("li");
      const open = unlocked.includes(item.id) || item.always;
      const left = Math.max(0, item.at - total);
      const key = `${kind}-${item.id}`;
      const control = button("dress-tile", undefined, () => {
        if (open) {
          if (!item.always && item.id !== active) void equip(kind, item.id, item.name, key);
          return;
        }
        notice = kind !== "effect" ? `シールを あと ${left}こ あつめると とどくよ`
          : item.master ? "ククの ぜんぶの ランダムを クリアすると とどくよ"
            : `ほうせきを あと ${item.gems - treasure.gems.length}こ あつめると とどくよ`;
        redraw(key);
      });
      control.dataset.dressKey = key;
      if (!item.always && open) control.setAttribute("aria-pressed", String(item.id === active));
      if (item.always) control.disabled = true;
      if (!open) control.classList.add("is-locked");
      const image = element("span", "dress-tile-image");
      if (kind === "outfit") image.append(guide(open ? item.id : "base"));
      else if (kind === "buddy" && item.id !== "none") image.append(buddyTile(item.id));
      else image.textContent = item.emoji ?? "○";
      image.setAttribute("aria-hidden", "true");
      let detail;
      if (item.always) detail = "いつも いっしょ";
      else if (!open) detail = kind !== "effect" ? `あと ${left}こ`
        : item.master ? "ククマスターで ひらく" : `ほうせき あと ${item.gems - treasure.gems.length}こ`;
      else if (item.id === active) detail = kind === "outfit" ? "✓ きてる" : "✓ えらんだよ";
      if (!open) control.setAttribute("aria-label", `${item.name} ${detail}`);
      control.append(image, element("strong", "", item.name));
      if (detail) control.append(element("span", "dress-detail", detail));
      if (kind === "buddy" && open && item.at > 0) {
        control.append(element("span", "dress-detail", `${item.at}こめで なかまに なったよ`),
          element("span", "dress-detail", item.line));
      }
      entry.append(control);
      list.append(entry);
    }
    return list;
  }

  function treasurePanel(treasure, available, look) {
    const { element } = window.StampUI;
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
      choices("effect", [{ id: "none", name: "なし" }, ...collection.effects], available.effect, look.effect, 0, treasure));
    return panel;
  }

  function showBoxes(deliveries) {
    if (boxesShown || !deliveries.length || document.querySelector("dialog[open]")) return;
    const { element, button } = window.StampUI;
    boxesShown = true;
    const session = visit;
    const popup = element("dialog", "delivery-dialog");
    dialog = popup;
    popup.setAttribute("aria-labelledby", "delivery-title");
    const title = element("h2", "", "あたらしい おとどけものだよ！");
    title.id = "delivery-title";
    const close = button("map-button", "とじる", () => popup.close());
    const header = element("div", "delivery-heading");
    header.append(title, close);
    const boxes = element("ul", "delivery-boxes");
    for (const item of deliveries) {
      const box = element("li", "delivery-box");
      const open = button("delivery-open", "🎁 あける", async () => {
        open.disabled = true;
        if (current.settings.sound) celebrate.unlockAudio();
        try {
          if (!await store.markSeen([item.id])) throw new Error("Delivery unavailable");
          if (session !== visit) return;
          const label = item.kind === "buddy" ? `${item.name}が なかまに なったよ！`
            : `${item.name}が とどいたよ！`;
          const art = item.kind === "outfit" ? guide(item.id) : item.kind === "buddy" ? buddyTile(item.id)
            : element("span", "delivery-emoji", item.emoji);
          const message = element("strong", "", label);
          message.setAttribute("role", "status");
          const controls = element("div", "delivery-actions");
          const kind = item.kind;
          if (kind !== "gem") {
            const choose = button("map-button", kind === "buddy" ? "つれて いく" : kind === "outfit" ? "きる" : "つける", async () => {
              choose.disabled = true;
              await equip(kind, item.effect ?? item.id, item.name);
              choose.disabled = false;
            });
            controls.append(choose);
          }
          controls.append(button("map-button", "あとで", () => {
            controls.hidden = true;
            (boxes.querySelector(".delivery-open:enabled") ?? close).focus();
          }));
          box.replaceChildren(art, message, controls);
          (controls.firstElementChild ?? close).focus();
          await window.StampUI.refresh();
        } catch {
          if (session === visit) {
            open.textContent = "もういちど あける";
            open.disabled = false;
          }
        }
      });
      box.append(open);
      boxes.append(box);
    }
    popup.append(header, boxes);
    popup.addEventListener("close", () => {
      popup.remove();
      if (dialog === popup) dialog = null;
      if (session === visit) document.getElementById("dress-title").focus({ preventScroll: true });
    }, { once: true });
    document.body.append(popup);
    popup.showModal();
    boxes.querySelector("button").focus();
  }

  function render(el, state) {
    mount = el;
    current = state;
    const { element, button } = window.StampUI;
    const total = state.stamps.length;
    const available = logic.availableLook(total, state.play);
    const look = logic.equippedLook(total, state.play);
    const treasure = logic.kukuTreasures(state.play.kuku);
    const focused = el.contains(document.activeElement) ? document.activeElement.dataset.dressKey : null;
    const bar = element("div", "dress-bar");
    const nav = element("div", "dress-nav");
    nav.setAttribute("role", "group");
    nav.setAttribute("aria-label", "きせかえを えらぶ");
    for (const [id, name] of Object.entries(sections)) {
      const tab = button("map-button", name, () => {
        selected = id;
        notice = "";
        redraw(id);
      });
      tab.dataset.dressKey = id;
      tab.setAttribute("aria-pressed", String(selected === id));
      nav.append(tab);
    }
    bar.append(nav, element("p", "view-total", `★ ぜんぶで ${total}こ`));
    const layout = element("div", "dress-layout");
    const panel = element("section", "dress-panel");
    if (selected === "treasure") panel.append(treasurePanel(treasure, available, look));
    else {
      panel.append(element("h2", "", sections[selected]));
      const items = selected === "outfit" ? collection.outfits
        : [...collection.buddies, { id: "none", name: "つれて いかない" }];
      panel.append(choices(selected, items, available[selected], look[selected], total, treasure));
    }
    layout.append(outfitPreview(look), panel);
    el.replaceChildren(bar, layout);
    if (focused) [...el.querySelectorAll("[data-dress-key]")].find((control) =>
      control.dataset.dressKey === focused)?.focus({ preventScroll: true });
    showBoxes(logic.newDeliveries(total, state.play));
  }

  function leave() {
    visit += 1;
    boxesShown = false;
    notice = "";
    sparkle = false;
    mount = null;
    if (dialog?.open) dialog.close();
  }

  window.StampViews.dress = { render, leave };
})();

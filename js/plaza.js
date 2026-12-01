(function () {
  "use strict";

  const views = window.StampViews ??= {};
  const logic = window.StampLogic;
  const store = window.StampStore;
  const figures = window.StampNakamaFigure;
  const collection = window.StampCollection;
  const { maps } = window.StampMaps;
  const ui = () => window.StampUI;
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  let selected = "guide";
  let drag;
  let writes = 0;
  let message = "";
  let modal;
  let viewerFocus;

  function link(label, route) {
    const control = ui().element("a", "map-button", label);
    control.href = "#" + route;
    return control;
  }

  function dressedScene(state) {
    const total = state.stamps.length;
    const { bg, items } = logic.plazaScene(total, state.play, state.settings.nakamaEvery);
    const { outfit } = logic.equippedLook(total, state.play);
    return { bg, outfit, items: items.map((item) => {
      const id = item.id === "guide" ? "kitten" : item.id;
      return { ...item, name: logic.displayName(item.id, state.play, state.settings),
        wear: logic.equippedWear(id, total, state.play), nudge: logic.equippedNudges(id, total, state.play) };
    }) };
  }

  function position(node, item) {
    node.style.setProperty("--x", item.x + "%");
    node.style.setProperty("--y", item.y + "%");
    node.style.setProperty("--scale", item.s);
    node.style.zIndex = String(Math.round(item.y * 100));
  }

  function drawScene(scene, edit, names = false) {
    const { element } = ui();
    const stage = element("div", "plaza-stage" + (names ? " plaza-names" : ""));
    const background = element("img", "plaza-bg");
    background.alt = "";
    background.draggable = false;
    background.src = (maps.find(({ id }) => id === scene.bg) ?? maps[0]).image;
    stage.append(background);
    for (const [index, item] of scene.items.entries()) {
      const isGuide = item.id === "guide";
      const isGirl = logic.findNakama(item.id)?.kind === "girl";
      const actor = element(edit ? "button" : "span", "plaza-actor");
      actor.dataset.actor = item.id;
      actor.style.setProperty("--pose", Math.min(index, 12));
      actor.classList.toggle("plaza-tall", isGuide || isGirl);
      position(actor, item);
      if (isGuide) {
        const art = element("span", "plaza-guide guide-art");
        const img = element("img");
        img.alt = "";
        img.draggable = false;
        collection.outfitImage(img, scene.outfit);
        const hat = element("span", "guide-hat");
        figures.mountGuideHat(hat, item.wear?.head, item.nudge?.head);
        art.append(img, hat);
        actor.append(art);
      } else {
        const art = figures.figure(item.id, { wear: item.wear, nudge: item.nudge });
        if (edit) figures.poke(art);
        actor.append(art);
      }
      actor.append(element("span", "plaza-actor-name", item.name));
      if (edit) {
        actor.type = "button";
        actor.setAttribute("aria-pressed", String(selected === item.id));
        actor.setAttribute("aria-label", item.name);
        edit(actor, item);
      }
      stage.append(actor);
    }
    return stage;
  }

  function openShow(scene, state, trigger, live = false) {
    const { element, button } = ui();
    viewerFocus = trigger;
    const view = element("dialog", "plaza-show");
    view.setAttribute("aria-label", "みせる");
    const close = button("map-button plaza-show-close", "もどる", () => view.close());
    view.append(drawScene(scene, null, true), close);
    if (live) {
      const vegetables = logic.medals(state.stamps).filter(({ key }) => key === "vegetable")
        .reduce((sum, { count }) => sum + count, 0);
      view.append(element("p", "plaza-show-summary",
        `なかま ${scene.items.length - 1}にん　シール ${state.stamps.length}こ　やさい ${vegetables}かい`));
    }
    view.addEventListener("click", () => view.close());
    view.addEventListener("close", () => {
      view.remove();
      if (modal === view) modal = null;
      const fallback = live ? document.getElementById("plaza-title") : document.getElementById("photos-title");
      (viewerFocus?.isConnected ? viewerFocus : fallback)?.focus();
    }, { once: true });
    modal = view;
    document.body.append(view);
    view.showModal();
    close.focus({ preventScroll: true });
  }

  function render(el, state) {
    const { element, button } = ui();
    const time = window.StampDressTime.status();
    if (time.resting) {
      drag = null;
      if (modal?.open) modal.close();
      el.replaceChildren(sleepPanel());
      return;
    }
    if (drag || (writes && el.firstChild && !el.querySelector(".plaza-sleep"))) return;
    const focusKey = el.contains(document.activeElement) ? document.activeElement.dataset.plazaKey : null;
    const scene = dressedScene(state);
    if (!scene.items.some(({ id }) => id === selected)) selected = "guide";

    const bar = element("div", "plaza-bar");
    const background = element("select", "plaza-select");
    background.dataset.plazaKey = "bg";
    background.append(...logic.plazaBackgrounds(state.stamps.length).map(({ id, name }) => {
      const option = element("option", "", name);
      option.value = id;
      return option;
    }));
    background.value = scene.bg;
    const backgroundField = element("label", "plaza-field");
    backgroundField.append(element("span", "", "はいけい"), background);
    const notice = element("p", "plaza-notice", message);
    notice.setAttribute("role", "status");
    const warning = element("p", "plaza-warning", "もうすぐ なかまが おやすみ するよ");
    warning.setAttribute("role", "status");
    warning.hidden = !time.warning;
    const photos = link("きねんしゃしん", "photos");
    const take = button("map-button", "しゃしんを とる", async () => {
      take.disabled = true;
      try {
        const taken = await store.takePhoto();
        message = taken ? "きねんしゃしんを とったよ！"
          : "どれかを けしてから とってね";
        await ui().refresh();
      } catch {
        notice.textContent = "しゃしんを のこせなかったよ";
      } finally {
        take.disabled = false;
      }
    });
    take.dataset.plazaKey = "take";
    const show = button("map-button", "みせる", () => openShow(scene, state, show, true));
    bar.append(backgroundField, take, show, photos);

    const tools = element("div", "plaza-bar plaza-tools");
    const who = element("select", "plaza-select");
    who.dataset.plazaKey = "who";
    who.append(...scene.items.map(({ id, name }) => {
      const option = element("option", "", name);
      option.value = id;
      return option;
    }));
    const field = element("label", "plaza-field");
    field.append(element("span", "", "うごかす なかま"), who);
    const size = element("select", "plaza-select");
    size.dataset.plazaKey = "size";
    size.append(...["ちいさく", "ふつう", "おおきく"].map((label, index) => {
      const option = element("option", "", label);
      option.value = logic.plazaSizes[index];
      return option;
    }));
    const sizeField = element("label", "plaza-field");
    sizeField.append(element("span", "", "おおきさ"), size);
    const reset = button("map-button", "ならべなおす", () => {
      const defaults = logic.plazaScene(state.stamps.length, { ...state.play, plaza: null }, state.settings.nakamaEvery);
      for (const item of scene.items) {
        const start = defaults.items.find(({ id }) => id === item.id);
        Object.assign(item, start);
        position(actors.get(item.id), item);
      }
      select(selected);
      void save();
    });
    reset.dataset.plazaKey = "reset";
    tools.append(field, sizeField, reset);

    const actors = new Map();
    function select(id) {
      selected = id;
      who.value = id;
      size.value = scene.items.find((item) => item.id === id).s;
      for (const [actorId, actor] of actors) actor.setAttribute("aria-pressed", String(actorId === id));
    }

    async function save() {
      writes++;
      try {
        const saved = await store.savePlaza({ bg: scene.bg, items: scene.items.map((item) => ({ ...item })) });
        if (!saved && !window.StampDressTime.status().resting) throw new Error("Plaza unavailable");
      } catch {
        message = "ならびを のこせなかったよ";
        notice.textContent = message;
      } finally {
        writes--;
      }
      if (!writes && location.hash === "#plaza") {
        try { await ui().refresh(); } catch { /* 保存のあとの表示は、いまの並びを使う。 */ }
      }
    }

    function move(item, actor, point) {
      Object.assign(item, point);
      position(actor, item);
    }

    const stage = drawScene(scene, (actor, item) => {
      actors.set(item.id, actor);
      actor.dataset.plazaKey = item.id;
      actor.addEventListener("click", () => select(item.id));
      actor.addEventListener("keydown", (event) => {
        const delta = Object.hasOwn(arrows, event.key) && arrows[event.key];
        if (!delta) return;
        event.preventDefault();
        select(item.id);
        move(item, actor, logic.plazaPoint(item, delta[0] * 3, delta[1] * 3));
        void save();
      });
      actor.addEventListener("pointerdown", (event) => {
        if (!event.isPrimary || event.button !== 0 || drag) return;
        select(item.id);
        const bounds = stage.getBoundingClientRect();
        drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, from: { x: item.x, y: item.y }, bounds };
        actor.setPointerCapture(event.pointerId);
      });
      actor.addEventListener("pointermove", (event) => {
        if (drag?.pointer !== event.pointerId) return;
        move(item, actor, logic.plazaPoint(drag.from, event.clientX - drag.x, event.clientY - drag.y,
          drag.bounds.width, drag.bounds.height));
      });
      const finish = (event) => {
        if (drag?.pointer !== event.pointerId) return;
        const changed = item.x !== drag.from.x || item.y !== drag.from.y;
        drag = null;
        if (changed) void save();
      };
      for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) actor.addEventListener(event, finish);
    });
    select(selected);
    who.addEventListener("change", () => {
      select(who.value);
      actors.get(who.value).focus({ preventScroll: true });
    });
    size.addEventListener("change", () => {
      const item = scene.items.find(({ id }) => id === selected);
      item.s = Number(size.value);
      position(actors.get(selected), item);
      void save();
    });
    background.addEventListener("change", () => {
      scene.bg = background.value;
      stage.querySelector(".plaza-bg").src = maps.find(({ id }) => id === scene.bg).image;
      void save();
    });
    el.replaceChildren(bar, warning, stage, tools,
      element("p", "plaza-help", "ゆびや マウスで うごかせるよ。キーの ← ↑ ↓ → でも うごくよ。"), notice);
    if (focusKey) [...el.querySelectorAll("[data-plaza-key]")].find((node) =>
      node.dataset.plazaKey === focusKey)?.focus({ preventScroll: true });
  }

  function sleepPanel() {
    const { element } = ui();
    const night = element("section", "plaza-sleep");
    night.append(element("span", "plaza-moon", "☾"), element("h2", "", "また あしたね"), link("ずかんを みる", "dress"));
    night.setAttribute("role", "status");
    return night;
  }

  function renderPhotos(el, state) {
    const { element, button, kidDate } = ui();
    const bar = element("div", "plaza-bar");
    bar.append(link("ひろば", "plaza"), link("アルバム", "album"));
    const list = element("ul", "plaza-photos");
    const notice = element("p", "plaza-notice");
    notice.setAttribute("role", "status");
    for (const photo of state.play.photos) {
      const tile = element("li", "plaza-photo");
      const open = button("plaza-photo-open", "", () => openShow(photo, state, open));
      const date = kidDate(logic.dayString(new Date(photo.at)));
      open.append(drawScene(photo, null), element("span", "", date));
      const remove = button("map-button", "けす", async () => {
        if (!await ui().askConfirmation("この しゃしんを けす？", "けす")) return;
        try {
          if (!await store.deletePhoto(photo.at)) throw new Error("Photo unavailable");
          await ui().refresh();
          document.getElementById("photos-title").focus({ preventScroll: true });
        } catch {
          notice.textContent = "しゃしんを けせなかったよ";
        }
      });
      remove.setAttribute("aria-label", date + "の しゃしんを けす");
      tile.append(open, remove);
      list.append(tile);
    }
    el.replaceChildren(bar, list.childElementCount ? list : element("p", "plaza-help", "ひろばの しゃしんが ここに ならぶよ"), notice);
  }

  function leave() {
    if (modal?.open) modal.close();
    drag = null;
    message = "";
  }

  views.plaza = { render, leave };
  views.photos = { render: renderPhotos, leave };
  window.StampPlaza = { sleepPanel };
})();

(function () {
  "use strict";

  const store = window.StampStore;
  const logic = window.StampLogic;
  const school = window.StampSchoolDays;
  const collection = window.StampCollection;
  const figures = window.StampNakamaFigure;
  const views = window.StampViews;
  const { stopSize } = window.StampMaps;
  const celebration = window.StampCelebrate;
  const sound = window.StampSound;
  const compact = matchMedia("(max-width: 900px)");
  const weekdays = ["にち", "げつ", "か", "すい", "もく", "きん", "ど"];
  const byId = (id) => document.getElementById(id);
  const say = (id, text) => { byId(id).textContent = String(text); };
  const every = () => state.settings.nakamaEvery;

  let state;
  let day;
  let page = 0;
  let route;
  let preview = false;
  let changing = false;
  let arriving = null;
  let undo;
  let undoTimer;
  let previousProofState;
  let greetingDay;
  let todoDay;
  let todoExpanded = false;
  let todoBusy = false;
  let todoStartLine;
  let todoDoneLine;
  let todoCelebrationTimer;
  let lockedRoute;
  let routeSound;
  const todoStartText = "おかえり！ さきに やること、 いっしょに やろう";
  const todoDoneText = "やること ぜんぶ できたね！ さあ、 シールを あつめよう";
  let guideVoice = "";
  const scenes = { today: "today", gift: "today", book: "book", dress: "nakama", kuku: "kuku", plaza: "plaza", photos: "photos" };
  const volumeKeys = ["bgmVolume", "voiceVolume", "sfxVolume"];

  function showVoice(id, text) {
    say(id, text);
    byId(id).hidden = !text;
  }

  function greetToday() {
    if (greetingDay === day || document.hidden || byId("adult-menu").open) return;
    greetingDay = day;
    try {
      const key = "stamp-rally-greeting-day";
      if (localStorage.getItem(key) === day) return;
      localStorage.setItem(key, day);
    } catch {}
    guideVoice = sound.speak("hero", "greet", "きょうも いっしょだね！");
  }

  function element(tag, className = "", text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function button(className, text, action) {
    const node = element("button", className, text);
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  }

  function kidDate(date, showWeekday = false) {
    const [, month, dayOfMonth] = date.split("-");
    const weekday = weekdays[new Date(date + "T12:00:00").getDay()];
    return `${Number(month)}がつ ${Number(dayOfMonth)}にち${showWeekday ? `（${weekday}ようび）` : ""}`;
  }

  function activeChallenges() {
    return logic.challengesInOrder(state.challenges).filter(logic.activeChallenge);
  }

  function setProgress(meter, goal, total) {
    meter.max = goal;
    meter.value = Math.min(total, goal);
  }

  function rewardStatus(reward) {
    if (!reward) return "";
    return reward.remaining ? `あと ${reward.remaining}こ` : "もらえるよ！";
  }

  function renderSummary() {
    const total = state.stamps.length - Number(state.stamps.some((stamp) => stamp.id === arriving));
    const reward = logic.nextReward(state.rewards, total);
    say("total", total);
    say("reward-name", reward?.label ?? (state.rewards.length ? "ぜんぶ もらったよ！" : "ごほうびは まだないよ"));
    byId("summary-progress").hidden = !reward;
    if (!reward) return;
    say("reward-status", rewardStatus(reward));
    say("reward-count", `${Math.min(total, reward.goal)} / ${reward.goal}`);
    setProgress(byId("reward-meter"), reward.goal, total);
  }

  const welcomeWaiting = () => !state.play.seen.includes("welcome:2") && logic.welcomeNakama(state.play).length > 0;

  // ふきだしの順番：①届きもの（はじめの案内）②あと1〜3こで なかま／むかっている なかま ③いままでの順
  function renderGuide(visible, start, capacity, nextMap) {
    const total = state.stamps.length;
    const reward = logic.nextReward(state.rewards, total);
    const left = activeChallenges().reduce((sum, challenge) =>
      sum + logic.remainingForDay(challenge, state.stamps, day), 0);
    let speaker = logic.givenName("guide", state.play, state.settings);
    const { buddy, friend } = logic.equippedLook(total, state.play, every());
    const walking = friend !== "none" ? friend : buddy;
    const walker = walking !== "none" ? logic.displayName(walking, state.play, state.settings) : "";
    let line;
    const deliveries = logic.newDeliveries(total, state.play, state.stamps, every(), state.challenges);
    if (welcomeWaiting()) {
      line = "あたらしい なかまが あいに きたよ！";
    } else if (logic.waitingNakama(total, state.play.seen, every()).length) {
      speaker = walker || speaker;
      line = "あたらしい ともだちが まっているよ";
    } else if (deliveries.length) {
      line = "あたらしい おとどけものが あるよ！";
    } else if (visible === capacity && total === start + capacity) {
      line = `つぎは ${nextMap.name}だよ！`;
    } else if (reward?.remaining === 0) {
      line = "おうちの ひとに みせてね！";
    } else if (reward && reward.remaining <= 2) {
      line = `あと ${reward.remaining}こで ${reward.label}だよ！`;
    } else if (left === 0 && activeChallenges().length) {
      speaker = logic.givenName("kitten", state.play, state.settings) || speaker;
      line = "きょうは ぜんぶ できたね！ また あした";
    } else if (left) {
      line = `きょうは あと ${left}つ できるよ`;
    } else {
      line = "きょうの チャレンジは おやすみ";
    }
    showVoice("guide-voice", guideVoice);
    say("guide-line", speaker ? `${speaker}「${line}」` : line);
  }

  function renderMap() {
    const total = state.stamps.length;
    const unlockedPage = logic.pageForStamp(total + 1);
    if (!preview) page = Math.min(page, unlockedPage);
    const { map, loop, index, start } = logic.mapPage(page);
    const capacity = map.stops.length;
    const visibleStamps = state.stamps.slice(start, start + capacity);
    const picture = byId("map-picture");
    if (picture.getAttribute("src") !== map.image) picture.src = map.image;
    const world = byId("map-world");
    world.style.setProperty("--guide-left", `${map.mascot.left}%`);
    world.style.setProperty("--guide-bottom", `${map.mascot.bottom}%`);
    world.style.setProperty("--guide-width", `${map.mascot.width}%`);
    world.style.setProperty("--buddy-left", `${map.buddy.left}%`);
    world.style.setProperty("--buddy-bottom", `${map.buddy.bottom}%`);
    world.style.setProperty("--buddy-width", `${map.buddy.width}%`);
    world.style.setProperty("--friend-left", `${map.friend.left}%`);
    world.style.setProperty("--friend-bottom", `${map.friend.bottom}%`);
    world.style.setProperty("--friend-width", `${map.friend.width}%`);
    world.style.setProperty("--goal-left", `${map.goal.left}%`);
    world.style.setProperty("--goal-top", `${map.goal.top}%`);
    world.style.setProperty("--goal-width", `${map.goal.width}%`);
    world.classList.toggle("is-compact-stops", compact.matches);
    renderMapLook();
    renderGoal(start + capacity);
    const nextFriend = logic.nextNakama(total, state.play.seen, every());
    byId("map-nakama").hidden = !nextFriend;
    say("map-nakama", nextFriend ? `🐾 あと ${nextFriend.remaining}こで あたらしい ともだち` : "");
    world.style.setProperty("--stop-size", `${compact.matches ? stopSize.compact : stopSize.desktop}px`);
    say("map-location", map.name);
    say("map-count", `${visibleStamps.length - Number(visibleStamps.some((stamp) => stamp.id === arriving))} / ${capacity}`);
    say("map-page", `${index + 1}まいめ`);
    byId("map-loop").hidden = loop === 1;
    say("map-loop", `${loop}しゅうめ`);
    byId("map-stops").replaceChildren(...map.stops.map(([x, y], indexOnPage) => {
      const stamp = visibleStamps[indexOnPage];
      const number = start + indexOnPage + 1;
      const item = element("li", "map-stop");
      item.style.setProperty("--x", `${x}%`);
      item.style.setProperty("--y", `${y}%`);
      if (stamp) {
        item.classList.add("is-filled");
        item.dataset.stampId = stamp.id;
        item.classList.toggle("is-arriving", stamp.id === arriving);
        item.title = `${kidDate(stamp.date)}　${stamp.label}`;
      } else if (number === total + 1) {
        item.classList.add("is-next");
        item.title = "つぎは ここ";
      }
      // まんなかの マスに、まだ あけていない たからばこの しるしを出す。
      const gift = logic.chestAt(number, every());
      const chest = !stamp && gift && !logic.chestOpened(gift.number, state.play);
      if (chest) item.classList.add("has-chest");
      const mark = element("span", "", stamp?.icon ?? (chest ? "🎁" : number));
      mark.setAttribute("aria-hidden", "true");
      item.append(mark, element("span", "sr-only", stamp
        ? `${number}こめ ${kidDate(stamp.date)} ${stamp.label}`
        : `${number}こめ${chest ? " たからばこ" : ""}${number === total + 1 ? " つぎは ここ" : ""}`));
      return item;
    }));
    const next = byId("next-map");
    next.disabled = page >= unlockedPage;
    next.classList.toggle("is-unlocked", !next.disabled && visibleStamps.length === capacity);
    next.title = next.disabled ? `${capacity}こ あつめたら すすめるよ` : map.nextLabel;
    const nextLabel = next.disabled ? (compact.matches ? "つぎ ›" : "つぎの マップ ›") : "つぎの マップへ ›";
    say("next-map", nextLabel);
    byId("previous-map").disabled = page === 0;
    byId("previous-map").title = page === 0 ? "さいしょの マップだよ" : "";
    say("previous-map", compact.matches ? "‹ まえ" : "‹ まえの マップ");
    const hint = next.disabled
      ? (page === unlockedPage ? `${capacity}こ あつめたら すすめるよ` : "シールを あつめて ここまで こよう")
      : "";
    say("map-hint", hint);
    renderGuide(visibleStamps.length, start, capacity, logic.mapPage(page + 1).map);
  }

  function renderMapLook() {
    const look = logic.equippedLook(state.stamps.length, state.play, every());
    const outfit = collection.outfitImage(byId("map-outfit"), look.outfit);
    byId("map-outfit").parentElement.setAttribute("aria-label", outfit.name);
    say("map-outfit-name", outfit.id === "base" ? "" : outfit.name);
    collection.outfitImage(byId("speech-outfit"), look.outfit);
    const kitten = logic.equippedWear("kitten", state.stamps.length, state.play);
    const hatNudge = logic.equippedNudges("kitten", state.stamps.length, state.play).head;
    for (const place of ["map", "speech"]) figures.mountGuideHat(byId(place + "-guide-hat"), kitten.head, hatNudge);
    const match = logic.matchingStyle(state.stamps.length, state.play);
    byId("map-match").hidden = !match;
    byId("map-outfit").parentElement.classList.toggle("is-matching", Boolean(match));
    for (const kind of ["buddy", "friend"]) {
      const walker = look[kind];
      const wear = walker !== "none" ? logic.equippedWear(walker, state.stamps.length, state.play) : {};
      const nudge = walker !== "none" ? logic.equippedNudges(walker, state.stamps.length, state.play) : {};
      for (const place of ["map", "speech"]) {
        const host = byId(`${place}-${kind}`);
        host.hidden = walker === "none";
        if (host.hidden) {
          host.replaceChildren();
          delete host.dataset.figure;
        } else figures.mount(host, walker, { wear, nudge });
        host.classList.toggle("is-matching", match?.wearers.includes(walker) ?? false);
      }
    }
    collection.showEffect(byId("map-effect"), look.effect);
  }

  // ゴールで まつ なかま：まだなら かげ絵（絵がまだなら「？」）、もう出会っていたら色つきで立つ
  function renderGoal(goalNumber) {
    const host = byId("map-goal");
    const friend = logic.goalNakama(goalNumber, every());
    host.hidden = !friend;
    if (!friend) {
      host.replaceChildren();
      delete host.dataset.figure;
      host.removeAttribute("title");
      return;
    }
    const total = state.stamps.length;
    const met = logic.ownedNakama(total, state.play.seen, every()).includes(friend);
    const mode = met ? "color" : friend.ready ? "shadow" : "unknown";
    figures.mount(host, friend.id, { mode, wear: met ? logic.equippedWear(friend.id, total, state.play) : {} });
    host.classList.toggle("is-met", met);
    if (!met && total >= goalNumber) host.title = "まっているよ";
    if (met) host.title = "ここで であったよ";
    else if (total < goalNumber) host.removeAttribute("title");
  }

  function openProof(challenge) {
    if (!state || changing || logic.todoStatus(state, state.play).locked) return;
    const dialog = byId("proof-dialog");
    if (dialog.open) return;
    views.proof.render(byId("proof-content"), { ...state, proofChallenge: challenge });
    dialog.showModal();
  }

  function renderChips() {
    const kuku = logic.specialChallenge("kuku", state.settings);
    const left = logic.remainingForDay(kuku, state.stamps, day);
    say("kuku-chip", left ? `✖️ クク あと ${left}こ` : "✖️ クク ✓");
    byId("kuku-master").hidden = !state.play.kuku.master;
    const turns = logic.gameTurns(state.stamps, state.play.games, day);
    byId("play-chip").hidden = !state.settings.games;
    say("play-chip", turns ? `🎮 あそべる ${turns}かい` : "🎮 シールを はると あそべるよ");
    const proof = logic.specialChallenge("test100", state.settings);
    const waiting = state.play.pending.filter(({ challengeId, date }) => challengeId === proof.id && date === day);
    const test = byId("test-chip");
    test.hidden = !state.settings.test100;
    test.disabled = !logic.remainingForDay(proof, [...state.stamps, ...waiting], day);
    test.title = test.disabled ? "また あした" : "";
    say("test-chip", waiting.length ? "⏳ 100てん" : "💯 100てん");
  }

  function renderChallenges(locked = false) {
    say("today-date", kidDate(day, true));
    const gift = state.stamps.find(({ challengeId, date }) => challengeId === "thanks" && date === day);
    byId("today-thanks").hidden = !gift;
    const giftNote = gift && logic.validThanksNote(gift.note) ? gift.note : "";
    if (byId("today-thanks-note").textContent !== giftNote) say("today-thanks-note", giftNote);
    const list = byId("challenge-list");
    if (locked) {
      list.replaceChildren();
      return;
    }
    const focused = document.activeElement?.closest("[data-challenge]");
    const challenges = activeChallenges();
    list.classList.toggle("is-compact", challenges.length >= 6);
    list.classList.toggle("is-scrollable", challenges.length >= 9);
    const items = challenges.map((challenge) => {
      const left = logic.remainingForDay(challenge, state.stamps, day);
      const item = element("li", "challenge-item");
      item.dataset.challenge = challenge.id;
      const icon = element("span", "challenge-icon", challenge.icon);
      const camera = challenge.proof === "video" ? "🎥" : challenge.proof === "photo" ? "📷" : "";
      if (camera) icon.append(element("span", "proof-mark", camera));
      icon.setAttribute("aria-hidden", "true");
      const name = element("div", "challenge-info");
      name.append(element("p", "challenge-label", challenge.label));
      if (left && challenge.perDay > 1) name.append(element("p", "challenge-remaining", `きょうは ${left}かい できるよ`));
      item.append(icon, name);
      const pending = camera && state.play.pending.some(({ challengeId }) => challengeId === challenge.id);
      if (pending) {
        item.classList.add("is-pending");
        item.tabIndex = -1;
        item.append(element("p", "challenge-status", "⏳ おうちの ひとを まってるよ"));
      } else if (left) {
        const label = camera ? `${camera} とって おくる` : "できた！";
        const done = button("complete-button", label, () => camera ? openProof(challenge) : complete(challenge.id));
        done.setAttribute("aria-label", `${challenge.label} ${label}`);
        item.append(done);
      } else {
        item.classList.add("is-done");
        item.tabIndex = -1;
        const status = element("p", "challenge-status");
        status.append(element("span", "", "✓ はったよ！"), element("br"), element("strong", "", "また あした"));
        item.append(status);
      }
      return item;
    });
    if (!items.length) items.push(element("li", "", "きょうの チャレンジは おやすみ"));
    list.replaceChildren(...items);
    if (focused && list.contains(focused) === false) focusChallenge(focused.dataset.challenge);
  }

  function focusChallenge(id, preventScroll = true) {
    const item = [...byId("challenge-list").children].find((child) => child.dataset.challenge === id);
    (item?.querySelector("button") ?? item)?.focus({ preventScroll });
  }

  let bookLoop = 1;
  let bookOpenedMap = false;

  function renderBook() {
    const total = state.stamps.length;
    const maxLoop = logic.mapPage(logic.pageForStamp(total)).loop;
    bookLoop = Math.min(bookLoop, maxLoop);
    say("book-total", `★ ぜんぶで ${total}こ`);
    const loopControls = byId("book-loops");
    loopControls.hidden = maxLoop === 1;
    loopControls.replaceChildren(...Array.from({ length: maxLoop }, (_, index) => {
      const loop = index + 1;
      const control = button("map-button", `${loop}しゅうめ`, () => {
        bookLoop = loop;
        renderBook();
        loopControls.children[index].focus({ preventScroll: true });
      });
      control.setAttribute("aria-pressed", String(bookLoop === loop));
      return control;
    }));
    byId("book-maps").replaceChildren(...logic.bookMaps(bookLoop, total).map(({ map, page: mapIndex, count }) => {
      const capacity = map.stops.length;
      const item = element("li");
      const tile = button("book-map", undefined, () => {
        page = mapIndex;
        preview = page > logic.pageForStamp(state.stamps.length + 1);
        bookOpenedMap = true;
        location.hash = "today";
      });
      tile.classList.toggle("is-unvisited", count === 0);
      const picture = element("img");
      picture.src = map.image;
      picture.alt = "";
      picture.width = 1536;
      picture.height = 1024;
      const label = element("span", "book-map-name", map.name);
      const status = element("span", "book-map-status", count === 0 ? "まだ" : `${count} / ${capacity}${count === capacity ? " ✓" : ""}`);
      tile.append(picture, label, status);
      item.append(tile);
      return item;
    }));

    const counts = new Map();
    for (const stamp of state.stamps) {
      const count = (counts.get(stamp.challengeId)?.count ?? 0) + 1;
      counts.set(stamp.challengeId, { label: stamp.label, icon: stamp.icon, count });
    }
    const known = new Set(state.challenges.map(({ id }) => id));
    const medals = new Map(logic.medals(state.stamps, state.play.seen).map((medal) => [medal.id, medal]));
    const entries = logic.challengesInOrder(state.challenges).map(({ id, label, icon, graduatedOn }) =>
      ({ id, label, icon, graduatedOn, count: counts.get(id)?.count ?? 0 }));
    for (const [id, info] of counts) { if (!known.has(id)) entries.push({ id, ...info }); }
    const row = ({ id, label, icon, count }) => {
      const item = element("li");
      const symbol = element("span", "book-row-icon", icon);
      const dots = element("span", "book-dots", "●".repeat(Math.min(count, 8)));
      symbol.setAttribute("aria-hidden", "true");
      dots.setAttribute("aria-hidden", "true");
      item.append(symbol, element("span", "", label), dots, element("strong", "", `${count}こ`));
      const step = medals.get(id)?.step;
      if (step) {
        const medal = element("span", "book-medal", logic.medalSymbol(step));
        medal.setAttribute("aria-label", `${step}かいの メダル`);
        item.append(medal);
      }
      return item;
    };
    const graduated = entries.filter(({ graduatedOn }) => graduatedOn);
    byId("book-counts").replaceChildren(...entries.filter(({ graduatedOn }) => !graduatedOn).map(row));
    byId("book-graduations").hidden = !graduated.length;
    byId("book-graduation-counts").replaceChildren(...graduated.map(row));
  }

  function renderGift() {
    const total = state.stamps.length;
    say("gift-total", `★ ぜんぶで ${total}こ`);
    const rewards = logic.rewardsInOrder(state.rewards);
    const waiting = [];
    const given = [];
    for (const reward of rewards) {
      const received = Boolean(reward.givenAt);
      const row = element("li", received ? "gift-row is-given" : "gift-row");
      const label = element("h3", "", `${received ? "🎀" : "🎁"} ${reward.label}`);
      row.append(label, element("span", "gift-goal", `${reward.goal}こ`));
      if (received) {
        row.append(element("p", "gift-state", `${kidDate(reward.givenAt)}に もらったよ`));
        given.push(row);
      } else {
        const meter = element("progress");
        meter.setAttribute("aria-label", `${reward.label}までの シール`);
        setProgress(meter, reward.goal, total);
        const remaining = Math.max(0, reward.goal - total);
        const status = element("p", "gift-state", rewardStatus({ remaining }));
        if (!remaining) status.append(element("small", "", "おうちの ひとに みせてね"));
        row.append(meter, status);
        waiting.push(row);
      }
    }
    if (rewards.length === 0) waiting.push(element("li", "", "ごほうびは まだないよ"));
    byId("gift-history").hidden = given.length === 0;
    byId("gift-waiting").replaceChildren(...waiting);
    byId("gift-given").replaceChildren(...given);
  }

  function startTodoVoice() {
    if (todoStartLine || document.hidden || byId("adult-menu").open) return;
    todoStartLine = sound.select("hero", "todoStart", todoStartText);
    greetingDay = day;
    try {
      const key = "stamp-rally-todo-start-day";
      if (localStorage.getItem(key) === day) return;
      localStorage.setItem(key, day);
    } catch {}
    if (todoStartLine.file) sound.voice(todoStartLine);
  }

  function renderTodos({ items, done, remaining, locked }) {
    if (todoDay !== day) {
      todoDay = day;
      todoExpanded = false;
      todoStartLine = null;
      todoDoneLine = null;
      byId("todo-particles").replaceChildren();
    }
    const finished = items.length > 0 && remaining === 0;
    if (!finished) todoDoneLine = null;
    if (locked) startTodoVoice();
    byId("todo-card").hidden = items.length === 0;
    byId("todo-title").hidden = finished;
    byId("todo-summary").hidden = !finished;
    byId("todo-summary").setAttribute("aria-expanded", String(finished && todoExpanded));
    byId("todo-details").hidden = finished && !todoExpanded;
    byId("todo-help").hidden = !locked;
    showVoice("todo-voice", locked ? todoStartLine?.text ?? todoStartText : todoDoneLine?.text ?? "");

    const list = byId("todo-list");
    const focused = list.contains(document.activeElement) ? document.activeElement.dataset.todo : null;
    list.replaceChildren(...items.map(({ id, label, icon }) => {
      const checked = done.has(id);
      const row = button("challenge-item todo-item", "", () => setTodo(id, !checked));
      row.dataset.todo = id;
      row.setAttribute("aria-pressed", String(checked));
      const symbol = element("span", "challenge-icon", icon);
      const mark = element("span", "todo-mark", checked ? "✓" : "");
      symbol.setAttribute("aria-hidden", "true");
      mark.setAttribute("aria-hidden", "true");
      row.append(symbol, element("span", "challenge-label", label), mark);
      const item = element("li");
      item.append(row);
      return item;
    }));
    if (focused) focusTodo(focused);
  }

  function focusTodo(id) {
    const controls = [...byId("todo-list").querySelectorAll("button")];
    const target = byId("todo-details").hidden ? byId("todo-summary")
      : controls.find((control) => control.dataset.todo === id) ?? controls[0];
    target?.focus({ preventScroll: true });
  }

  async function setTodo(id, checked) {
    if (todoBusy || changing) return;
    todoBusy = true;
    const date = day;
    try {
      if (checked && state.settings.sound) celebration.unlockAudio();
      const result = await store.setTodoDone(id, checked);
      if (result?.completed && date === logic.dayString()) {
        todoExpanded = false;
        todoDoneLine = sound.select("hero", "todoDone", todoDoneText);
      }
      await refresh();
      if (route !== "today" || day !== date || !result) return;
      focusTodo(id);
      if (checked) celebration.tone(659.25, .12);
      if (result.completed && todoDoneLine) {
        sound.playJingle("allDone", () => celebration.chime(false));
        if (todoDoneLine.file) sound.voice(todoDoneLine);
        if (!celebration.motion.matches) celebration.scatter(byId("todo-particles"), 12);
        clearTimeout(todoCelebrationTimer);
        todoCelebrationTimer = setTimeout(() => {
          todoDoneLine = null;
          byId("todo-particles").replaceChildren();
          if (route === "today" && day === date && !logic.todoStatus(state, state.play, day).locked) showVoice("todo-voice", "");
        }, 4000);
      }
    } catch {
      say("announcement", "やることを きろく できなかったよ。もういちど ためしてね");
    } finally {
      todoBusy = false;
    }
  }

  function renderToday() {
    const status = logic.todoStatus(state, state.play, day);
    if (!status.locked) greetToday();
    renderSummary();
    renderMap();
    byId("view-today").classList.toggle("has-todo-lock", status.locked);
    renderTodos(status);
    renderChips();
    byId("today-chips").hidden = status.locked;
    byId("challenge-title").hidden = status.locked;
    byId("challenge-list").hidden = status.locked;
    if (status.locked && byId("proof-dialog").open) byId("proof-dialog").close();
    renderChallenges(status.locked);
  }

  const viewsByRoute = new Map([...document.querySelectorAll("main > section[id^='view-']")]
    .map((view) => [view.id.slice(5), view]));
  const stay = () => {};
  Object.assign(views, {
    today: { render: renderToday, leave: () => { if (byId("proof-dialog").open) byId("proof-dialog").close(); } },
    book: { render: renderBook, leave: stay },
    gift: { render: renderGift, leave: stay },
  });

  function trackDress() {
    const activity = byId("adult-menu").open || lockedRoute ? null
      : route === "plaza" ? "plaza" : route === "dress" ? views.dress.timed() : null;
    return window.StampDressTime.track(activity, state);
  }

  function updateRouteSound() {
    const key = adult.open ? "adult" : lockedRoute ? "locked" : route;
    if (routeSound === key) return;
    routeSound = key;
    sound.setScene(scenes[key] ?? null);
  }

  function render() {
    if (!state) return;
    day = logic.dayString();
    sound.setEffectsEnabled(state.settings.sound);
    byId("storage-kind").hidden = state.kind !== "local";
    say("storage-issue", {
      unavailable: "この ページを とじると きろくが きえるよ",
      invalid: "まえの きろくが よめないよ。おうちの ひとに みせてね",
    }[state.issue] ?? "");
    byId("dress-dot").hidden = !logic.newDeliveries(state.stamps.length, state.play, state.stamps,
      every(), state.challenges).length && !welcomeWaiting();
    const { locked, remaining } = logic.todoStatus(state, state.play, day);
    const blocked = locked && route !== "today";
    if (blocked && lockedRoute !== route) views[route].leave();
    lockedRoute = blocked ? route : null;
    for (const [name, view] of viewsByRoute) view.hidden = blocked || name !== route;
    byId("todo-locked-view").hidden = !blocked;
    if (blocked) say("todo-locked-count", `あと ${remaining}こ`);
    for (const link of document.querySelectorAll(".site-nav a:not([data-route='today'])")) {
      link.querySelector(".todo-tab-lock").hidden = !locked;
    }
    byId("dress-dot").hidden ||= locked;
    updateRouteSound();
    if (route !== "dress" || blocked) trackDress();
    if (!blocked) {
      const view = viewsByRoute.get(route);
      views[route].render(view.querySelector(".view-content") ?? view, state);
    }
    renderAdult();
    if (previousProofState !== state) {
      const previous = previousProofState;
      previousProofState = state;
      views.proof.onState?.(state, previous);
    }
  }

  async function refresh() {
    state = await store.load();
    render();
    return state;
  }

  function navigate() {
    const previous = route;
    const next = location.hash.slice(1);
    route = viewsByRoute.has(next) ? next : "today";
    if (next !== route) history.replaceState(null, "", "#today");
    if (route === previous) return;
    if (previous && !lockedRoute) views[previous].leave();
    lockedRoute = null;
    guideVoice = "";
    byId("todo-particles").replaceChildren();
    document.querySelectorAll("[data-route]").forEach((link) => {
      if (link.dataset.route === route) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    render();
    if (previous && state) {
      window.scrollTo(0, 0);
      const title = lockedRoute ? "todo-locked-title" : route === "today" ? "map-location" : route + "-title";
      if (route === "today" && logic.todoStatus(state, state.play, day).locked) focusTodo();
      else if (route !== "today" || bookOpenedMap) byId(title).focus({ preventScroll: true });
      bookOpenedMap = false;
    }
  }

  function cancelUndo() {
    clearTimeout(undoTimer);
    undo = null;
    byId("undo-toast").hidden = true;
  }

  function offerUndo(stamp) {
    say("undo-text", "シールを はったよ！");
    undo = stamp;
    byId("undo-toast").hidden = false;
    undoTimer = setTimeout(cancelUndo, 8000);
  }

  function findMapStamp(id) {
    return [...byId("map-stops").children].find((item) => item.dataset.stampId === id);
  }

  function bringMapIntoView() {
    const world = byId("map-world");
    const box = world.getBoundingClientRect();
    if (box.top < 0 || box.bottom > innerHeight - 60) world.scrollIntoView({ block: "center", behavior: "instant" });
  }

  function finishLanding(stamp) {
    arriving = null;
    findMapStamp(stamp.id)?.classList.remove("is-arriving");
    const { map, start } = logic.mapPage(page);
    say("map-count", `${state.stamps.slice(start, start + map.stops.length).length} / ${map.stops.length}`);
    renderSummary();
  }

  async function celebrateStamp(stamp, { previousTotal, message, voiceEvent } = {}) {
    state = await store.load();
    const total = state.stamps.length;
    if (byId("proof-dialog").open) byId("proof-dialog").close();
    const position = state.stamps.findIndex((entry) => entry.id === stamp.id) + 1;
    if (!position) return;
    const totalBefore = previousTotal ?? total - 1;
    page = logic.pageForStamp(position);
    preview = false;
    arriving = stamp.id;
    if (route !== "today") {
      location.hash = "today";
      navigate();
    } else {
      render();
    }
    const { map, start } = logic.mapPage(page);
    const openedMap = position === start + map.stops.length;
    const reward = logic.nextReward(state.rewards, total);
    const reached = reward && !reward.remaining && totalBefore < reward.goal;
    const deliveries = logic.stampDeliveries(state.stamps, stamp, state.play, totalBefore, every());
    const notices = byId("celebration-deliveries");
    notices.hidden = !deliveries.length;
    notices.replaceChildren(...deliveries.map((item) => {
      let label = item.name;
      if (item.kind === "nakama") label = `${logic.displayName(item.nakama, state.play, state.settings)}と ${logic.displayName(item.partner, state.play, state.settings)}が きたよ`;
      if (item.kind === "special") label = `${item.name}「${item.hello}」`;
      if (item.kind === "chest") label = "たからばこを みつけたよ";
      if (item.kind === "medal") label = `${item.name}　${item.medal.step}かいの メダル`;
      if (item.kind === "bond") label = `${logic.displayName(item.nakama, state.play, state.settings)}と ${item.name}`;
      return element("li", "", `${item.kind === "chest" ? "🎁" : item.emoji ?? "✦"} ${label}`);
    }));
    const first = deliveries[0];
    const arrived = logic.waitingNakama(total, state.play.seen, every())
      .some((friend) => logic.nakamaArrival(friend, every()) > totalBefore);
    const dressLink = byId("celebration-dress");
    dressLink.hidden = !first;
    say("celebration-dress", ["nakama", "special"].includes(first?.kind) ? "あいに いく"
      : first?.kind === "chest" ? "あけに いく" : "みに いく");
    say("celebration-close", first ? "あとで" : "マップを みる");
    byId("celebration-gift").hidden = !reached;
    collection.outfitImage(byId("celebration-outfit"), logic.equippedLook(total, state.play, every()).outfit);
    const line = first ? "あたらしい おとどけものだよ！"
      : arrived ? "あたらしい ともだちが まっているよ"
      : message ?? (reached ? `${reward.label}！ おうちの ひとに みせてね`
        : openedMap ? `つぎは ${logic.mapPage(page + 1).map.name}だよ！`
          : reward?.remaining ? `あと ${reward.remaining}こで ${reward.label}` : byId("guide-line").textContent);
    const walker = logic.equippedLook(total, state.play, every()).friend;
    const regular = activeChallenges();
    const allDone = regular.length && regular.some(({ id }) => id === stamp.challengeId)
      && regular.every((challenge) => !logic.remainingForDay(challenge, state.stamps, stamp.date));
    const voiceLines = voiceEvent
      ? [sound.select("hero", voiceEvent, message ?? "やったね！")]
      : walker !== "none" && Math.random() < 0.35
        ? [sound.select(walker, "cheer", "シール、はれたね！")]
        : [sound.select("hero", "sticker", "シールを はったね！")];
    if (allDone) voiceLines.push(sound.select("hero", "allDone", "きょうは ぜんぶ できたね！"));
    voiceLines.push(...deliveries.filter(({ kind }) => kind === "special")
      .map(({ nakama }) => sound.select(nakama, "tap")).filter(({ file }) => file));
    sound.voice(...voiceLines);
    showVoice("celebration-voice", voiceLines.map(({ text }) => text).join(" "));
    cancelUndo();
    await celebration.play({
      overlay: byId("celebration"),
      icon: byId("celebration-sticker"),
      particles: byId("sticker-particles"),
      mark: stamp.icon,
      total: `ぜんぶで ${total}こ！`,
      message: line,
      special: Boolean(openedMap || reached || deliveries.length),
      keepOpen: deliveries.length > 0,
      sound: state.settings.sound,
      jingle: allDone ? "allDone" : "sticker",
      target: () => {
        bringMapIntoView();
        return findMapStamp(stamp.id);
      },
      onLand: () => finishLanding(stamp),
    });
    if (location.hash === "#today") bringMapIntoView();
    offerUndo(stamp);
    say("announcement", `シールを はったよ！ ぜんぶで ${total}こ。 ${line}`);
    if (location.hash === "#today") {
      if (openedMap) byId("next-map").focus({ preventScroll: true });
      else if (compact.matches) byId("map-location").focus({ preventScroll: true });
      else focusChallenge(stamp.challengeId);
    }
  }

  async function complete(challengeId) {
    if (changing) return;
    if (state.settings.sound) celebration.unlockAudio();
    changing = true;
    const previousTotal = state.stamps.length;
    try {
      const stamp = await store.complete(challengeId);
      if (stamp) await celebrateStamp(stamp, { previousTotal });
      else await refresh();
    } catch {
      say("announcement", "シールを たしかめられなかったよ。もういちど ためしてね");
      say("storage-issue", "シールを たしかめられなかったよ");
    } finally {
      arriving = null;
      changing = false;
    }
  }

  async function undoLast() {
    if (!undo || changing) return;
    const stamp = undo;
    changing = true;
    cancelUndo();
    try {
      await store.deleteStamp(stamp.id);
      state = await store.load();
      page = logic.pageForStamp(state.stamps.length);
      render();
      say("announcement", `シールを もどしたよ。ぜんぶで ${state.stamps.length}こ`);
      if (route === "today") focusChallenge(stamp.challengeId, !compact.matches);
    } catch {
      say("storage-issue", "シールを もどせなかったよ");
      offerUndo(stamp);
    } finally {
      changing = false;
    }
  }

  function walkToday(id) {
    location.hash = "today";
    navigate();
    guideVoice = sound.speak(id, "walk", "いっしょに あるこう！");
    showVoice("guide-voice", guideVoice);
  }

  function changeMap(step) {
    if (!state) return;
    const next = page + step;
    if (next < 0 || next > logic.pageForStamp(state.stamps.length + 1)) return;
    page = next;
    if (step > 0) guideVoice = sound.speak("hero", "mapNext", "つぎの マップに きたね！");
    if (page <= logic.pageForStamp(state.stamps.length + 1)) preview = false;
    renderMap();
    const control = byId(step < 0 ? "previous-map" : "next-map");
    if (control.disabled) byId("map-location").focus({ preventScroll: true });
  }

  const adult = byId("adult-menu");
  const pinForm = byId("pin-form");
  const todoForm = byId("todo-form");
  const breakForm = byId("school-break-form");
  const adultWeekdays = ["日", "月", "火", "水", "木", "金", "土"];
  const todoWhen = { school: "学校のある日", holiday: "やすみの日", everyday: "まいにち" };
  const weekdayControls = adultWeekdays.map((label) => {
    const control = button("map-button", label, () => {
      control.setAttribute("aria-pressed", String(control.getAttribute("aria-pressed") !== "true"));
    });
    control.setAttribute("aria-label", label + "曜日");
    return control;
  });
  byId("todo-weekday-options").append(...weekdayControls);
  const challengeForm = byId("challenge-form");
  const rewardForm = byId("reward-form");
  const pastForm = byId("past-stamp-form");
  const thanksForm = byId("thanks-form");
  const preferences = byId("preferences-form");
  const gamesForm = byId("games-settings");
  const backup = byId("backup-data");
  const pinGate = logic.createPinGate();
  const adultTabs = [...adult.querySelectorAll("[data-adult-tab]")];
  let adultUnlocked = false;
  let adultBusy = false;
  let adultTab = "challenges";
  let pinTimer;
  let editingChallenge;
  let editingReward;
  let editingTodo;

  function updatePinWait() {
    const seconds = pinGate.wait();
    byId("pin-submit").disabled = seconds > 0;
    const message = byId("pin-message");
    if (seconds) {
      message.dataset.waiting = "true";
      const text = `続けて入力するには、あと ${seconds}秒お待ちください。`;
      if (message.textContent !== text) message.textContent = text;
    } else if (message.dataset.waiting) {
      delete message.dataset.waiting;
      say("pin-message", "もう一度入力できます。");
    }
  }

  function preparePin() {
    const setup = !state.settings.pin;
    adultUnlocked = false;
    pinForm.reset();
    byId("adult-tools").hidden = true;
    pinForm.hidden = false;
    byId("pin-repeat-field").hidden = !setup;
    pinForm.elements.repeatPin.required = setup;
    say("pin-instruction", setup ? "保護者の方が、最初に4桁の暗証番号を決めてください。" : "保護者の方の暗証番号を入力してください。");
    say("pin-submit", setup ? "暗証番号を設定" : "開く");
    say("pin-message", "");
    updatePinWait();
    clearInterval(pinTimer);
    pinTimer = setInterval(updatePinWait, 250);
  }

  function openAdult() {
    if (!state || changing || adultBusy || adult.open) return;
    preparePin();
    adult.showModal();
    trackDress();
    updateRouteSound();
    pinForm.elements.pin.focus();
  }

  function resetAdult() {
    adultUnlocked = false;
    clearInterval(pinTimer);
    pinForm.reset();
    preferences.reset();
    backup.value = "";
    byId("adult-tools").hidden = true;
    if (state) render();
  }

  function unlockAdult() {
    adultUnlocked = true;
    clearInterval(pinTimer);
    pinForm.reset();
    pinForm.hidden = true;
    byId("adult-tools").hidden = false;
    editChallenge();
    editReward();
    editTodo();
    breakForm.reset();
    pastForm.reset();
    thanksForm.reset();
    pastForm.elements.date.value = logic.dayString();
    backup.value = "";
    fillPreferences();
    selectAdultTab("challenges");
    adultTabs[0].focus();
  }

  async function submitPin(event) {
    event.preventDefault();
    if (adultBusy || pinGate.wait()) return;
    const entered = pinForm.elements.pin.value;
    if (!logic.validPin(entered)) return;
    if (state.settings.pin) {
      if (!pinGate.verify(entered, state.settings.pin)) {
        pinForm.elements.pin.value = "";
        pinForm.elements.pin.focus();
        say("pin-message", "暗証番号が違います。");
        updatePinWait();
        return;
      }
      unlockAdult();
      return;
    }
    if (entered !== pinForm.elements.repeatPin.value) {
      say("pin-message", "入力した2つの暗証番号が一致していません。");
      pinForm.elements.repeatPin.focus();
      return;
    }
    adultBusy = true;
    try {
      await store.saveSettings({ pin: entered });
      state = await store.load();
      render();
      if (adult.open) unlockAdult();
    } catch {
      say("pin-message", "暗証番号を保存できませんでした。もう一度お試しください。");
    } finally {
      adultBusy = false;
    }
  }

  function editChallenge(challenge) {
    editingChallenge = challenge?.id;
    challengeForm.reset();
    say("challenge-form-title", challenge ? "チャレンジを変更" : "チャレンジを追加");
    byId("reset-challenge").hidden = !challenge;
    if (challenge) {
      challengeForm.elements.label.value = challenge.label;
      challengeForm.elements.icon.value = challenge.icon;
      challengeForm.elements.perDay.value = String(challenge.perDay);
      challengeForm.elements.proof.value = challenge.proof;
      challengeForm.elements.active.checked = challenge.active;
      challengeForm.elements.label.focus();
    }
  }

  function editTodo(item) {
    editingTodo = item?.id;
    todoForm.reset();
    say("todo-form-title", item ? "やることを変更" : "やることを追加");
    byId("reset-todo").hidden = !item;
    const days = item?.days ?? [1, 2, 3, 4, 5];
    weekdayControls.forEach((control, index) => control.setAttribute("aria-pressed", String(days.includes(index))));
    if (item) {
      todoForm.elements.label.value = item.label;
      todoForm.elements.icon.value = item.icon;
      todoForm.elements.when.value = item.when;
      todoForm.elements.label.focus();
    }
  }

  function schoolDate(date) {
    const [, month, dayOfMonth] = date.split("-");
    return Number(month) + "月" + Number(dayOfMonth) + "日（" + adultWeekdays[school.weekdayOf(date)] + "）";
  }

  function renderAdultTodos() {
    const override = state.schoolDays.overrides[day] ?? "auto";
    const kind = school.dayKind(day, state.schoolDays);
    byId("school-override").value = override;
    byId("todo-gate").checked = state.settings.todoGate;
    say("school-today", "きょう " + schoolDate(day) + "は " + todoWhen[kind] + (override === "auto" ? "（自動）" : "（きょうだけ）"));
    const next = school.nextHoliday(day);
    say("school-next-holiday", "つぎの祝日：" + schoolDate(next.date) + " " + next.name);

    const items = logic.challengesInOrder(state.todos);
    byId("edit-todos").replaceChildren(...items.map((item, index) => {
      const move = (step, text) => {
        const control = button("map-button", text, async () => {
          if (await adultAction(() => store.moveTodo(item.id, step), "並び順を保存しました。")) {
            const row = [...byId("edit-todos").children].find((entry) => entry.dataset.todoId === item.id);
            (row?.querySelector("[data-step='" + step + "']:enabled") ?? row?.querySelector("button"))?.focus();
          }
        });
        control.dataset.step = step;
        control.disabled = index + step < 0 || index + step >= items.length;
        control.setAttribute("aria-label", item.label + "を" + text);
        return control;
      };
      const edit = button("map-button", "変更", () => editTodo(item));
      const active = button("map-button", item.active ? "やすむ" : "つかう", () =>
        adultAction(() => store.saveTodo({ ...item, active: !item.active }), "表示の設定を保存しました。"));
      const remove = button("map-button", "けす", async () => {
        if (await askConfirmation("「" + item.label + "」を削除しますか？", "削除")
          && await adultAction(() => store.deleteTodo(item.id), "やることを削除しました。") && editingTodo === item.id) editTodo();
      });
      const days = adultWeekdays.filter((_, i) => item.days.includes(i)).join("・") || "曜日なし";
      const detail = todoWhen[item.when] + "／" + days + (item.active ? "" : "／お休み");
      const row = adultRow(item.icon + " " + item.label, detail, [edit, move(-1, "上へ"), move(1, "下へ"), active, remove]);
      row.dataset.todoId = item.id;
      return row;
    }));
    const breaks = [...state.schoolDays.breaks].sort((a, b) => a.from.localeCompare(b.from));
    byId("school-breaks").replaceChildren(...breaks.map(({ id, label, from, to }) => {
      const remove = button("map-button", "けす", async () => {
        if (await askConfirmation("「" + label + "」を削除しますか？", "削除")) {
          await adultAction(() => store.deleteSchoolBreak(id), "休みの期間を削除しました。");
        }
      });
      return adultRow(label, from + " ～ " + to, [remove]);
    }));
    byId("todo-history").replaceChildren(...Array.from({ length: 7 }, (_, index) => {
      const date = school.daysFrom(day, -index);
      const { items, remaining } = logic.todoStatus(state, state.play, date);
      const entry = state.play.todo[date];
      const at = entry?.checkedAt ?? (entry?.done.length ? entry.at : null);
      const time = at ? new Date(at).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" }) : "—";
      return adultRow(schoolDate(date) + " " + todoWhen[school.dayKind(date, state.schoolDays)],
        "✓ " + (items.length - remaining) + "/" + items.length + "　最後の ✓ " + time, []);
    }));
  }

  async function submitTodo(event) {
    event.preventDefault();
    const { label, icon, when } = todoForm.elements;
    const days = weekdayControls.flatMap((control, index) => control.getAttribute("aria-pressed") === "true" ? [index] : []);
    const active = state.todos.find(({ id }) => id === editingTodo)?.active ?? true;
    if (await adultAction(() => store.saveTodo({
      id: editingTodo, label: label.value, icon: icon.value, when: when.value, days, active,
    }), "やることを保存しました。", "名前はひらがなで60字まで。絵文字と曜日の設定もご確認ください。")) editTodo();
  }

  function editReward(reward) {
    editingReward = reward?.id;
    rewardForm.reset();
    say("reward-form-title", reward ? "ごほうびを変更" : "ごほうびを追加");
    byId("reset-reward").hidden = !reward;
    if (reward) {
      rewardForm.elements.label.value = reward.label;
      rewardForm.elements.goal.value = reward.goal;
      rewardForm.elements.label.focus();
    }
  }

  function fillPreferences() {
    preferences.reset();
    preferences.elements.sound.checked = state.settings.sound;
    const levels = sound.preferences();
    for (const key of volumeKeys) preferences.elements[key].value = levels[key];
    preferences.elements.guideName.value = state.settings.guideName;
    preferences.elements.catName.value = state.settings.catName;
  }

  function selectAdultTab(tab) {
    adultTab = tab;
    for (const control of adultTabs) {
      const matched = control.dataset.adultTab === tab;
      control.setAttribute("aria-pressed", String(matched));
      byId("adult-" + control.dataset.adultTab).hidden = !matched;
    }
    say("adult-message", "");
    if (tab === "games") fillGamesSettings();
    if (tab === "backup") renderUndoReset();
    renderAdult();
  }

  async function renderUndoReset() {
    const undo = byId("undo-reset");
    let backup = null;
    try {
      backup = await store.resetBackup();
    } catch {
      backup = null;
    }
    undo.hidden = !backup;
    if (!backup) return;
    const at = backup.savedAt ? new Date(backup.savedAt) : null;
    const when = at && Number.isFinite(+at)
      ? `${at.getMonth() + 1}月${at.getDate()}日 ${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`
      : "";
    undo.textContent = `リセット前に戻す（${when ? when + "・" : ""}シール${backup.count}こ）`;
  }

  async function adultAction(task, success, errorMessage = "保存できませんでした。入力した内容をご確認ください。") {
    if (!adultUnlocked || adultBusy) return false;
    adultBusy = true;
    try {
      const result = await task();
      state = await store.load();
      render();
      const saved = result !== false && result !== null;
      say("adult-message", saved ? success : errorMessage);
      return saved;
    } catch {
      say("adult-message", errorMessage);
      return false;
    } finally {
      adultBusy = false;
    }
  }

  function adultRow(text, detail, controls) {
    const row = element("li", "adult-row");
    const copy = element("div", "adult-row-copy");
    copy.append(element("strong", "", text), element("p", "field-help", detail));
    const actions = element("div", "adult-actions");
    actions.append(...controls);
    row.append(copy, actions);
    return row;
  }

  function renderAdultChallenges() {
    const challenges = logic.challengesInOrder(state.challenges);
    byId("edit-challenges").replaceChildren(...challenges.map((challenge, index) => {
      const move = (step, arrow, label) => {
        const control = button("map-button", arrow, async () => {
          if (await adultAction(() => store.moveChallenge(challenge.id, step), "並び順を保存しました。")) {
            const row = [...byId("edit-challenges").children].find((item) => item.dataset.challengeId === challenge.id);
            const focus = row?.querySelector(`[data-move="${step}"]:enabled`) ?? row?.querySelector("button");
            focus?.focus({ preventScroll: true });
          }
        });
        control.dataset.move = step;
        control.disabled = index + step < 0 || index + step >= challenges.length;
        control.setAttribute("aria-label", `${challenge.label}を${label}`);
        return control;
      };
      const edit = button("map-button", "変更", () => editChallenge(challenge));
      const graduated = Boolean(challenge.graduatedOn);
      const graduation = button("map-button", graduated ? "そつぎょうを取り消す" : "🎓 そつぎょう", async () => {
        if (await adultAction(() => store.setGraduated(challenge.id, !graduated),
          graduated ? "そつぎょうを取り消しました。" : "そつぎょうにしました。")) {
          [...byId("edit-challenges").children].find((item) => item.dataset.challengeId === challenge.id)
            ?.querySelector("[data-graduation]")?.focus({ preventScroll: true });
        }
      });
      graduation.dataset.graduation = "";
      graduation.setAttribute("aria-label", `${challenge.label}：${graduation.textContent}`);
      const row = adultRow(`${challenge.icon} ${challenge.label}`,
        graduated ? `そつぎょう：${challenge.graduatedOn}` : `1日${challenge.perDay}回・${challenge.active ? "表示中" : "お休み"}`,
        [edit, graduation, move(-1, "↑", "上へ移動"), move(1, "↓", "下へ移動")]);
      row.dataset.challengeId = challenge.id;
      return row;
    }));
  }

  function askConfirmation(text, action, { photo = false } = {}) {
    const dialog = byId("confirm-action");
    say("confirm-text", text);
    say("confirm-yes", action);
    byId("confirm-photo-field").hidden = !photo;
    byId("confirm-photo").checked = false;
    dialog.returnValue = "";
    const answer = new Promise((resolve) => {
      dialog.addEventListener("close", () => resolve(dialog.returnValue === "yes"), { once: true });
    });
    dialog.showModal();
    return answer;
  }

  function renderAdultRewards() {
    const total = state.stamps.length;
    const rewards = logic.rewardsInOrder(state.rewards);
    byId("edit-rewards").replaceChildren(...rewards.map((reward) => {
      const controls = [button("map-button", "変更", () => editReward(reward))];
      if (!reward.givenAt && total >= reward.goal) {
        const given = button("adult-primary", "渡した", async () => {
          if (await adultAction(() => store.giveReward(reward.id), "渡した日を記録しました。")) byId("adult-rewards-title").focus();
        });
        given.dataset.giveReward = reward.id;
        controls.push(given);
      }
      controls.push(button("map-button", "削除", async () => {
        if (await askConfirmation(`「${reward.label}」を削除しますか？`, "削除する")) {
          if (await adultAction(() => store.deleteReward(reward.id), "ごほうびを削除しました。") && editingReward === reward.id) editReward();
        }
      }));
      const detail = reward.givenAt ? `${reward.goal}こ・${reward.givenAt}に渡した`
        : `${reward.goal}こ・${total >= reward.goal ? "達成" : `あと ${reward.goal - total}こ`}`;
      const row = adultRow(reward.label, detail, controls);
      row.dataset.rewardId = reward.id;
      return row;
    }));
  }

  function renderAdultStamps() {
    const sent = state.stamps.some(({ challengeId, date }) => challengeId === "thanks" && date === day);
    byId("thanks-sent").hidden = !sent;
    thanksForm.elements.note.disabled = sent;
    thanksForm.querySelector("button").disabled = sent;
    const challenge = pastForm.elements.challenge;
    const selection = challenge.value;
    const entries = logic.challengesInOrder(state.challenges);
    challenge.replaceChildren(...entries.map((entry) => {
      const status = entry.graduatedOn ? "（そつぎょう）" : entry.active ? "" : "（お休み）";
      const option = element("option", "", `${entry.icon} ${entry.label}${status}`);
      option.value = entry.id;
      return option;
    }));
    if (entries.some(({ id }) => id === selection)) challenge.value = selection;
    pastForm.elements.date.max = day;
    pastForm.querySelector("button").disabled = !entries.length;
    const byDate = new Map();
    for (const stamp of [...state.stamps].reverse()) {
      if (!byDate.has(stamp.date)) byDate.set(stamp.date, []);
      byDate.get(stamp.date).push(stamp);
    }
    const groups = [...byDate.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([date, stamps]) => {
      const group = element("section", "stamp-group");
      const title = element("h4", "", date);
      const list = element("ul", "adult-list");
      list.append(...stamps.map((stamp) => {
        const remove = button("map-button", "削除", async () => {
          if (await askConfirmation(`${stamp.date}の「${stamp.label}」を1こ削除しますか？`, "削除する", { photo: Boolean(stamp.proof?.asset) })) {
            const deletePhoto = Boolean(stamp.proof?.asset && byId("confirm-photo").checked);
            await adultAction(() => store.deleteStamp(stamp.id, { deletePhoto }), "シールを1こ削除しました。");
          }
        });
        const row = adultRow(`${stamp.icon} ${stamp.label}`, stamp.challengeId === "thanks" ? stamp.note ?? "" : "", [remove]);
        row.dataset.stampId = stamp.id;
        return row;
      }));
      group.append(title, list);
      return group;
    });
    if (!groups.length) groups.push(element("p", "field-help", "シールはまだありません。"));
    byId("stamp-history").replaceChildren(...groups);
  }

  // おとなメニュー「なかま」：名前の修正・絵を待っているなかま（設計書_なかまとコレクション 6.4）
  const nameForm = byId("nakama-name-form");
  const nakamaSettings = byId("nakama-settings-form");

  function nameTargets() {
    const owned = logic.ownedNakama(state.stamps.length, state.play.seen, every());
    return [{ id: "guide", label: "魔法少女" }, ...owned.map((friend) => ({ id: friend.id, label: friend.species }))];
  }

  function fillNameInput() {
    const entry = state.play.names[nameForm.elements.who.value];
    nameForm.elements.name.value = entry?.v ?? "";
  }

  function renderAdultNakama() {
    const who = nameForm.elements.who;
    const selection = who.value;
    const targets = nameTargets();
    who.replaceChildren(...targets.map(({ id, label }) => {
      const option = element("option", "", label);
      option.value = id;
      return option;
    }));
    if (targets.some(({ id }) => id === selection)) who.value = selection;
    else fillNameInput();
    byId("nakama-names").replaceChildren(...targets.map(({ id, label }) => {
      const given = logic.givenName(id, state.play, state.settings);
      const row = adultRow(`${label}：${given || "（名前なし）"}`, state.play.names[id]?.v ? "" : given ? "おとなメニューの設定の名前" : "", []);
      row.dataset.nakama = id;
      return row;
    }));
    const total = state.stamps.length;
    const waiting = logic.waitingNakama(total, state.play.seen, every()).filter(({ ready }) => !ready).map((friend) =>
      adultRow(`${friend.emoji} ${friend.species}`, `${logic.nakamaArrival(friend, every())}こで届く予定・絵の準備待ち（${friend.image}）`, []));
    if (!waiting.length) {
      const next = logic.nextNakama(total, state.play.seen, every());
      waiting.push(element("li", "field-help", next && !next.ready
        ? `いまはありません。次に絵が必要なのは ${next.species}（${next.at}こ・${next.image}）です。`
        : "いまはありません。"));
    }
    byId("nakama-waiting").replaceChildren(...waiting);
    if (!nakamaSettings.contains(document.activeElement)) {
      nakamaSettings.elements.nakamaEvery.value = every();
      nakamaSettings.elements.dressMinutes.value = state.settings.dressMinutes;
      nakamaSettings.elements.letters.checked = state.settings.letters;
    }
  }

  async function submitName(event) {
    event.preventDefault();
    const { who, name } = nameForm.elements;
    if (await adultAction(() => store.setName(who.value, name.value), "名前を保存しました。",
      "保存できませんでした。ひらがな・カタカナ・「ー」で8文字までにしてください。")) fillNameInput();
  }

  function renderAdult() {
    if (!adult.open || !adultUnlocked) return;
    if (adultTab === "challenges") renderAdultChallenges();
    if (adultTab === "todos") renderAdultTodos();
    if (adultTab === "rewards") renderAdultRewards();
    if (adultTab === "stamps") renderAdultStamps();
    if (adultTab === "games") renderAdultGames();
    if (adultTab === "proof") views.proof.renderAdult?.(byId("adult-proof-content"), state);
    if (adultTab === "nakama") renderAdultNakama();
  }

  async function submitChallenge(event) {
    event.preventDefault();
    const { label, icon, active, perDay, proof } = challengeForm.elements;
    if (await adultAction(() => store.saveChallenge({
      id: editingChallenge, label: label.value, icon: icon.value, active: active.checked, perDay: Number(perDay.value), proof: proof.value,
    }), "チャレンジを保存しました。")) editChallenge();
  }

  function fillGamesSettings() {
    gamesForm.elements.kukuPerDay.value = String(state.settings.kukuPerDay);
    gamesForm.elements.games.checked = state.settings.games;
  }

  function renderAdultGames() {
    say("adult-kuku-progress", state.play.kuku.level.map((level, index) => `${index + 1}の段 ${level}/3`).join("　"));
    say("adult-game-count", `今日あそべる回数：${logic.gameTurns(state.stamps, state.play.games, day)}回`);
  }

  async function submitGamesSettings(event) {
    event.preventDefault();
    const { kukuPerDay, games } = gamesForm.elements;
    if (await adultAction(() => store.saveSettings({
      kukuPerDay: Number(kukuPerDay.value), games: games.checked,
    }), "設定を保存しました。")) fillGamesSettings();
  }

  async function submitReward(event) {
    event.preventDefault();
    const { label, goal } = rewardForm.elements;
    if (await adultAction(() => store.saveReward({
      id: editingReward, label: label.value, goal: goal.valueAsNumber,
    }), "ごほうびを保存しました。")) editReward();
  }

  function submitPastStamp(event) {
    event.preventDefault();
    const { date, challenge } = pastForm.elements;
    return adultAction(() => store.addPastStamp(challenge.value, date.value), "シールを追加しました。",
      "追加できませんでした。日付と、チャレンジの1日の上限をご確認ください。");
  }

  async function submitPreferences(event) {
    event.preventDefault();
    const { sound: effects, guideName, catName, pin } = preferences.elements;
    const levels = Object.fromEntries(volumeKeys.map((key) => [key, preferences.elements[key].valueAsNumber]));
    if (await adultAction(() => store.saveSettings({
      sound: effects.checked, guideName: guideName.value.trim(), catName: catName.value.trim(),
      ...(pin.value ? { pin: pin.value } : {}),
    }), "設定を保存しました。")) {
      sound.configure(levels);
      fillPreferences();
    }
  }

  async function exportBackup() {
    if (!adultUnlocked) return;
    try {
      backup.value = await store.exportData();
      backup.focus();
      backup.select();
      say("adult-message", "書き出しました。コピーして保管してください。");
    } catch {
      say("adult-message", "データを書き出せませんでした。");
    }
  }

  async function copyBackup() {
    if (!adultUnlocked || !backup.value) return;
    try {
      await navigator.clipboard.writeText(backup.value);
      say("adult-message", "データをコピーしました。");
    } catch {
      backup.focus();
      backup.select();
      say("adult-message", "選択した文字をコピーしてください。");
    }
  }

  async function importBackup() {
    if (!adultUnlocked || !backup.value.trim()) return;
    const data = backup.value.trim();
    if (await askConfirmation("控えの設定を読み込み、今あるシールとまとめますか？", "読み込む")) {
      if (await adultAction(() => store.importData(data), "データを読み込みました。",
        "読み込めませんでした。控えの文字が全部入っているか確かめてください。")) {
        editChallenge();
        editReward();
        fillPreferences();
      }
    }
  }

  for (const key of ["music", "voice"]) {
    const control = byId(`toggle-${key}`);
    control.setAttribute("aria-pressed", String(sound.preferences()[key]));
    control.addEventListener("click", () => {
      const settings = sound.configure({ [key]: !sound.preferences()[key] });
      control.setAttribute("aria-pressed", String(settings[key]));
    });
  }
  byId("open-adult").addEventListener("click", openAdult);
  byId("close-adult").addEventListener("click", () => adult.close());
  adult.addEventListener("close", resetAdult);
  pinForm.addEventListener("submit", submitPin);
  for (const tab of adultTabs) tab.addEventListener("click", () => selectAdultTab(tab.dataset.adultTab));
  challengeForm.addEventListener("submit", submitChallenge);
  todoForm.addEventListener("submit", submitTodo);
  byId("reset-todo").addEventListener("click", () => editTodo());
  byId("school-override").addEventListener("change", (event) =>
    adultAction(() => store.setSchoolDay(event.target.value), "きょうだけの設定を保存しました。"));
  byId("todo-gate").addEventListener("change", (event) =>
    adultAction(() => store.saveSettings({ todoGate: event.target.checked }), "しくみの設定を保存しました。"));
  breakForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const { label, from, to } = breakForm.elements;
    if (await adultAction(() => store.addSchoolBreak({ label: label.value, from: from.value, to: to.value }),
      "休みの期間を追加しました。", "名前を入力し、終了日を開始日以降にしてください。")) breakForm.reset();
  });
  rewardForm.addEventListener("submit", submitReward);
  pastForm.addEventListener("submit", submitPastStamp);
  thanksForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (await adultAction(() => store.giveThanks(thanksForm.elements.note.value), "ありがとうシールを贈りました。",
      "1日1こまでです。ひとことはひらがな・カタカナ・数字で20字までにしてください。")) {
      thanksForm.reset();
      byId("adult-message").tabIndex = -1;
      byId("adult-message").focus({ preventScroll: true });
    }
  });
  preferences.addEventListener("submit", submitPreferences);
  gamesForm.addEventListener("submit", submitGamesSettings);
  nameForm.addEventListener("submit", submitName);
  nakamaSettings.addEventListener("submit", (event) => {
    event.preventDefault();
    void adultAction(() => store.saveSettings({
      nakamaEvery: Number(nakamaSettings.elements.nakamaEvery.value),
      dressMinutes: Number(nakamaSettings.elements.dressMinutes.value),
      letters: nakamaSettings.elements.letters.checked,
    }), "なかまの設定を保存しました。");
  });
  nameForm.elements.who.addEventListener("change", fillNameInput);
  byId("bonus-game").addEventListener("click", () =>
    adultAction(() => store.adjustGames(false), "今日の回数を1回足しました。"));
  byId("reset-games").addEventListener("click", async () => {
    if (await askConfirmation("今日あそべる回数を0にしますか？", "0にする")) {
      await adultAction(() => store.adjustGames(true), "今日の回数を0にしました。");
    }
  });
  byId("reset-kuku").addEventListener("click", async () => {
    if (await askConfirmation("ククの進み具合を消しますか？", "消す")) {
      await adultAction(store.resetKuku, "ククの進み具合を消しました。");
    }
  });
  const resetWord = byId("reset-all-word");
  const resetReady = () => resetWord.value.trim() === "リセット";
  resetWord.addEventListener("input", () => { byId("reset-all").disabled = !resetReady(); });
  byId("reset-all").addEventListener("click", async () => {
    if (!resetReady()) return;
    const question = `シール${state.stamps.length}こと、着せかえ・クク・ミニゲームの記録を全部消します。よろしいですか？`;
    if (await askConfirmation(question, "全部リセット")) {
      const done = await adultAction(store.resetAll,
        "全部リセットしました。消す前の状態は「リセット前に戻す」で戻せます。", "リセットできませんでした。もう一度お試しください。");
      if (done) {
        resetWord.value = "";
        byId("reset-all").disabled = true;
      }
      await renderUndoReset();
    }
  });
  byId("undo-reset").addEventListener("click", async () => {
    if (await askConfirmation("リセット前の状態に戻しますか？", "戻す")) {
      await adultAction(store.undoReset, "リセット前の状態に戻しました。", "戻せませんでした。もう一度お試しください。");
      await renderUndoReset();
    }
  });
  byId("reset-challenge").addEventListener("click", () => editChallenge());
  byId("reset-reward").addEventListener("click", () => editReward());
  byId("export-backup").addEventListener("click", exportBackup);
  byId("copy-backup").addEventListener("click", copyBackup);
  byId("import-backup").addEventListener("click", importBackup);

  async function initialize() {
    document.querySelectorAll("[data-text]").forEach((node) => { node.textContent = node.dataset.text; });
    navigate();
    try {
      state = await store.load();
      page = logic.pageForStamp(state.stamps.length);
      render();
      await store.subscribe((updated) => {
        if (!preview && page === logic.pageForStamp(state.stamps.length)) page = logic.pageForStamp(updated.stamps.length);
        const pinChanged = state.settings.pin !== updated.settings.pin;
        state = updated;
        if (adult.open && pinChanged) {
          preparePin();
          pinForm.elements.pin.focus();
        }
        render();
      });
    } catch {
      say("storage-issue", "きろくを よめなかったよ。ページを ひらきなおしてね");
    }
  }

  function refreshDay() {
    if (state && (day !== logic.dayString() || (route === "today" && greetingDay !== day && !document.hidden))) render();
  }

  byId("todo-summary").addEventListener("click", () => {
    todoExpanded = !todoExpanded;
    renderTodos(logic.todoStatus(state, state.play, day));
  });
  for (const link of document.querySelectorAll(".site-nav a:not([data-route='today'])")) {
    const badge = element("span", "todo-tab-lock", "🔒");
    badge.hidden = true;
    badge.setAttribute("role", "img");
    badge.setAttribute("aria-label", "かぎ");
    link.append(badge);
  }

  byId("previous-map").addEventListener("click", () => changeMap(-1));
  byId("next-map").addEventListener("click", () => changeMap(1));
  byId("undo-stamp").addEventListener("click", undoLast);
  byId("celebration-gift").addEventListener("click", (event) => {
    event.preventDefault();
    location.hash = "gift";
  });
  byId("test-chip").addEventListener("click", () => {
    if (state) openProof({ ...logic.specialChallenge("test100", state.settings), proof: "photo" });
  });
  byId("proof-dialog").addEventListener("close", () => views.proof.leave());
  compact.addEventListener("change", () => { if (state && route === "today") renderMap(); });
  window.addEventListener("hashchange", navigate);
  window.addEventListener("focus", refreshDay);
  document.addEventListener("visibilitychange", refreshDay);
  setInterval(refreshDay, 30_000);
  window.StampUI = Object.freeze({ element, button, kidDate, refresh, celebrateStamp, walkToday, adultAction,
    askConfirmation, trackDress, renderCurrent: render });
  void initialize();
})();

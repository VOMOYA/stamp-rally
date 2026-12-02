(function (root) {
  "use strict";

  const logic = root.StampLogic;
  let pending = Promise.resolve();
  let selection;
  let sharedPlay = null;
  let reconcilingPlay = false;

  async function chooseAdapter() {
    const artifact = root.StampArtifactAdapter;
    if (typeof artifact?.create === "function") {
      let timer;
      try {
        const shared = await Promise.race([
          artifact.create(),
          new Promise((resolve) => { timer = setTimeout(() => resolve(null), 10_000); }),
        ]);
        if (shared) return shared;
      } catch {
        // The local adapter keeps the app usable when the shared store is unavailable.
      } finally {
        clearTimeout(timer);
      }
    }
    return root.StampLocalAdapter.create();
  }

  function adapter() {
    selection ??= chooseAdapter();
    return selection;
  }

  function snapshot({ main, stamps, play }, source) {
    const normalized = logic.mergePlay(source.kind === "shared" ? sharedPlay : null, play, stamps);
    if (source.kind === "shared") sharedPlay = normalized;
    return {
      ...logic.migrate({ ...(main ?? logic.defaultMain()), stamps }),
      play: normalized,
      kind: source.kind,
      issue: source.kind === "local" ? source.getIssue?.() ?? "" : "",
    };
  }

  async function withLocalLock(source, action) {
    if (source.kind === "local" && source.lockName) {
      let started = false;
      try {
        const locks = root.navigator?.locks;
        if (locks) return await locks.request(source.lockName, () => {
          started = true;
          return action();
        });
      } catch (error) {
        if (started) throw error;
        // A sandbox can deny Web Locks while this session can still keep stamps.
      }
    }
    return action();
  }

  async function load() {
    const source = await adapter();
    return withLocalLock(source, async () => snapshot(await source.load(), source));
  }

  function mutate(change) {
    const next = pending.then(async () => {
      const source = await adapter();
      return withLocalLock(source, async () => {
        const { kind, issue, ...data } = snapshot(await source.load(), source);
        return change(source, logic.splitData(data));
      });
    });
    pending = next.catch(() => {});
    return next;
  }

  // シールに「そのとき いっしょに あるいていた なかま」を書く（いなければ付けない）
  function withWalkers(stamp, play, stamps, every) {
    if (!stamp || !play) return stamp;
    const look = logic.equippedLook(stamps.length, play, every);
    for (const kind of ["buddy", "friend"]) if (look[kind] !== "none") stamp[kind] = look[kind];
    return stamp;
  }

  function withLetter(main, play, stamps, stamp, now) {
    const date = logic.dayString(now);
    if (!stamp || !main.settings.letters || play.letters[date] || !root.StampLetters) return play;
    const from = [stamp.friend, stamp.buddy, "kitten"].find((id) =>
      logic.ownedNakama(stamps.length, play.seen, main.settings.nakamaEvery).some((friend) => friend.id === id));
    const previousDates = stamps.filter(({ id }) => id !== stamp.id);
    const close = [stamp.friend, stamp.buddy, "kitten"].filter(Boolean).find((id) =>
      logic.bondLevel(id, stamps, play.seen).kira && !logic.bondLevel(id, previousDates, play.seen).kira);
    const count = stamps.filter(({ challengeId }) => challengeId === stamp.challengeId).length;
    const active = main.challenges.filter(logic.activeChallenge);
    const all = active.some(({ id }) => id === stamp.challengeId) && stamp.date === date
      && active.every((challenge) => !logic.remainingForDay(challenge, stamps, date));
    let details;
    if (close) details = { kind: "bond", from: close, count: logic.bondLevel(close, stamps).count, unit: close === "kitten" ? "にち" : "こ" };
    else if ([5, 20, 50].includes(count)) details = { kind: "count", count, challengeId: stamp.challengeId };
    else if (all) details = { kind: "day", count: active.length };
    if (!details) return play;
    const letter = { ...root.StampLetters.make({ date, from, ...details }), stampAt: stamp.at };
    return { ...play, letters: { ...play.letters, [date]: letter } };
  }

  function addStamp(id, date, allowInactive, now = new Date(), byChild = false) {
    return mutate(async (source, { main, stamps, play }) => {
      if (byChild && logic.todoStatus(main, play, date).locked) return null;
      const challenge = main.challenges.find((entry) => entry.id === id && (logic.activeChallenge(entry) || allowInactive));
      if (!challenge || (!allowInactive && challenge.proof !== "none")) return null;
      if (challenge.graduatedOn && date > challenge.graduatedOn) return null;
      const stamp = logic.makeStamp(challenge, stamps, date, now);
      if (stamp) {
        if (byChild) withWalkers(stamp, play, stamps, main.settings.nakamaEvery);
        await source.putStamp(stamp);
        const placed = [...stamps, stamp];
        const next = byChild ? withLetter(main, play, placed, stamp, now) : play;
        if (next !== play) await writePlay(source, next, placed);
      }
      return stamp;
    });
  }

  async function complete(id, now = new Date()) {
    return addStamp(id, logic.dayString(now), false, now, true);
  }

  async function addPastStamp(id, date, now = new Date()) {
    if (date > logic.dayString(now)) return null;
    return addStamp(id, date, true, now);
  }

  function giveThanks(value, now = new Date()) {
    const note = typeof value === "string" ? value.normalize("NFC").trim() : "";
    if (!logic.validThanksNote(note)) return Promise.resolve(null);
    return mutate(async (source, { main, stamps }) => {
      const challenge = logic.specialChallenge("thanks", main.settings);
      const stamp = logic.makeStamp(challenge, stamps, logic.dayString(now), now);
      if (!stamp) return null;
      const gift = { ...stamp, note };
      await source.putStamp(gift);
      return gift;
    });
  }

  async function deleteStamp(id, { deletePhoto = false } = {}) {
    return mutate(async (source, { play, stamps }) => {
      const stamp = stamps.find((entry) => entry.id === id);
      if (!stamp) return false;
      const bonds = [stamp.buddy, stamp.friend, "kitten"].filter(Boolean).flatMap((id) => {
        const { level } = logic.bondLevel(id, stamps, play.seen);
        return level > 1 && !play.seen.includes(`bond:${id}:${level}`) ? [`bond:${id}:${level}`] : [];
      });
      if (bonds.length) await writePlay(source, { ...play, seen: [...play.seen, ...bonds] }, stamps);
      if (deletePhoto && stamp.proof?.asset) await source.deleteAsset(stamp.proof.asset);
      await source.deleteStamp(id);
      return true;
    });
  }

  async function updateMain(edit) {
    return mutate(async (source, { main, stamps }) => {
      const changed = edit(main, stamps);
      if (!changed) return false;
      await source.saveMain(logic.splitData(logic.migrate({ ...changed, stamps })).main);
      return true;
    });
  }

  function newId() {
    return root.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  async function saveChallenge({ id, label, icon, active, perDay, proof }) {
    const name = label.trim();
    const symbol = icon.trim();
    if (!name || name.length > 60 || !symbol || symbol.length > 24 || ![1, 2, 3].includes(perDay)) return false;
    return updateMain((main) => {
      const existing = main.challenges.find((entry) => entry.id === id);
      if (id && !existing) return null;
      const order = existing?.order ?? (Math.max(-1, ...main.challenges.map((entry) => entry.order)) + 1);
      const entry = {
        ...existing, id: id || newId(), label: name, icon: symbol, active, perDay, order,
        proof: proof ?? existing?.proof ?? "none",
      };
      if (!logic.proofTypes.includes(entry.proof)) return null;
      const challenges = id ? main.challenges.map((item) => item.id === id ? entry : item) : [...main.challenges, entry];
      return { ...main, challenges };
    });
  }

  function moveOrdered(key, id, step) {
    return updateMain((main) => {
      const items = logic.challengesInOrder(main[key]);
      const index = items.findIndex((entry) => entry.id === id);
      const target = index + step;
      if (index === -1 || target < 0 || target >= items.length || Math.abs(step) !== 1) return null;
      [items[index], items[target]] = [items[target], items[index]];
      return { ...main, [key]: items.map((entry, order) => ({ ...entry, order })) };
    });
  }

  function moveChallenge(id, step) {
    return moveOrdered("challenges", id, step);
  }

  function setGraduated(id, graduated, now = new Date()) {
    return updateMain((main) => {
      if (!main.challenges.some((challenge) => challenge.id === id)) return null;
      return { ...main, challenges: main.challenges.map((challenge) => challenge.id === id
        ? { ...challenge, graduatedOn: graduated ? challenge.graduatedOn ?? logic.dayString(now) : null }
        : challenge) };
    });
  }

  function setTodoDone(id, checked, now = new Date()) {
    return mutate(async (source, { main, play, stamps }) => {
      const date = logic.dayString(now);
      const { items, done } = logic.todoStatus(main, play, date);
      if (typeof checked !== "boolean" || !items.some((item) => item.id === id)) return false;
      if (done.has(id) === checked) return { completed: false };
      if (checked) done.add(id);
      else done.delete(id);
      const previous = play.todo[date];
      const at = nextRevision(previous?.at, now);
      const checkedAt = checked ? at : previous?.checkedAt ?? previous?.at;
      const next = await writePlay(source, { ...play, todo: { ...play.todo, [date]: { done: [...done], at, checkedAt } } }, stamps);
      return { completed: checked && next.todo[date]?.at === at && logic.todoStatus(main, next, date).remaining === 0 };
    });
  }

  function saveTodo({ id, label, icon, when, days, active }) {
    const name = typeof label === "string" ? label.normalize("NFC").trim() : "";
    const symbol = typeof icon === "string" ? icon.trim() : "";
    if (!logic.validTodoLabel(name) || !symbol || symbol.length > 24
      || !logic.validTodoWhen(when) || !logic.validTodoDays(days) || typeof active !== "boolean") return false;
    return updateMain((main) => {
      const existing = main.todos.find((item) => item.id === id);
      if (id && !existing) return null;
      const order = existing?.order ?? Math.max(-1, ...main.todos.map((item) => item.order)) + 1;
      const entry = { ...existing, id: id || newId(), label: name, icon: symbol, when, days, active, order };
      const todos = existing ? main.todos.map((item) => item.id === id ? entry : item) : [...main.todos, entry];
      return { ...main, todos };
    });
  }

  function moveTodo(id, step) {
    return moveOrdered("todos", id, step);
  }

  function deleteTodo(id) {
    return updateMain((main) => main.todos.some((item) => item.id === id)
      ? { ...main, todos: main.todos.filter((item) => item.id !== id) } : null);
  }

  function setSchoolDay(kind, now = new Date()) {
    if (kind !== "auto" && !["school", "holiday"].includes(kind)) return false;
    const date = logic.dayString(now);
    return updateMain((main) => {
      const overrides = { ...main.schoolDays.overrides };
      if (kind === "auto") delete overrides[date];
      else overrides[date] = kind;
      return { ...main, schoolDays: { ...main.schoolDays, overrides } };
    });
  }

  function addSchoolBreak({ label, from, to }) {
    const name = typeof label === "string" ? label.trim() : "";
    if (!name || !logic.validDate(from) || !logic.validDate(to) || from > to) return false;
    return updateMain((main) => ({
      ...main, schoolDays: { ...main.schoolDays, breaks: [...main.schoolDays.breaks, { id: newId(), label: name, from, to }] },
    }));
  }

  function deleteSchoolBreak(id) {
    return updateMain((main) => main.schoolDays.breaks.some((entry) => entry.id === id)
      ? { ...main, schoolDays: { ...main.schoolDays, breaks: main.schoolDays.breaks.filter((entry) => entry.id !== id) } }
      : null);
  }

  async function saveReward({ id, label, goal }) {
    const name = label.trim();
    if (!name || name.length > 60 || !logic.validGoal(goal)) return false;
    return updateMain((main) => {
      const existing = main.rewards.find((reward) => reward.id === id);
      if (id && !existing) return null;
      const entry = { ...existing, id: id || newId(), label: name, goal, givenAt: existing?.givenAt ?? null };
      const rewards = id ? main.rewards.map((reward) => reward.id === id ? entry : reward) : [...main.rewards, entry];
      return { ...main, rewards };
    });
  }

  async function giveReward(id, date = logic.dayString()) {
    return updateMain((main, stamps) => {
      const reward = main.rewards.find((entry) => entry.id === id);
      if (!reward || reward.givenAt || reward.goal > stamps.length || !logic.validDate(date)) return null;
      const rewards = main.rewards.map((entry) => entry === reward ? { ...entry, givenAt: date } : entry);
      return { ...main, rewards };
    });
  }

  async function deleteReward(id) {
    return updateMain((main) => main.rewards.some((reward) => reward.id === id)
      ? { ...main, rewards: main.rewards.filter((reward) => reward.id !== id) } : null);
  }

  async function saveSettings(changes) {
    return updateMain((main) => ({ ...main, settings: { ...main.settings, ...changes } }));
  }

  async function writePlay(source, candidate, stamps) {
    // A shared snapshot may have arrived while a stamp or an image was being saved.
    const current = await source.load();
    const next = logic.mergePlay(current.play, candidate, logic.mergeStamps(current.stamps, stamps));
    await source.savePlay(next);
    if (source.kind === "shared") sharedPlay = logic.mergePlay(sharedPlay, next, stamps);
    return next;
  }

  function nextRevision(previous, now = new Date()) {
    return new Date(Math.max(+now, (Date.parse(previous) || 0) + 1)).toISOString();
  }

  function rememberMatch(stamps, play, every) {
    const match = logic.matchingStyle(stamps.length, play, every);
    const id = match && "match:" + match.set;
    return id && !play.seen.includes(id) ? { ...play, seen: [...play.seen, id] } : play;
  }

  function setLook(changes) {
    return mutate(async (source, { main, play, stamps }) => {
      const every = main.settings.nakamaEvery;
      const available = logic.availableLook(stamps.length, play, every);
      const entries = Object.entries(changes);
      if (!entries.length || !entries.every(([key, value]) => Object.hasOwn(available, key) && available[key].includes(value))) return false;
      if (entries.some(([key]) => key === "outfit" || key === "effect")
        && logic.dressStatus(main.settings.dressMinutes, play.dress).resting) return false;
      const look = { ...play.look, ...changes };
      await writePlay(source, rememberMatch(stamps, { ...play, look, lookAt: nextRevision(play.lookAt) }, every), stamps);
      return true;
    });
  }

  function markSeen(ids) {
    return mutate(async (source, { main, play, stamps }) => {
      const every = main.settings.nakamaEvery;
      const delivered = logic.seenCandidates(stamps.length, play, stamps, every, main.challenges);
      const requested = new Set(ids);
      // ペアの紹介は同じ保存で確定する。
      for (const delivery of logic.newDeliveries(stamps.length, play, stamps, every)) {
        if (["nakama", "medal"].includes(delivery.kind) && delivery.seen.some((id) => requested.has(id))) {
          for (const id of delivery.seen) requested.add(id);
        }
      }
      const seen = [...play.seen, ...[...requested].filter((id) => delivered.has(id) && !play.seen.includes(id))];
      if (seen.length !== play.seen.length) await writePlay(source, { ...play, seen }, stamps);
      return seen.length !== play.seen.length || ids.every((id) => play.seen.includes(id));
    });
  }

  // なまえ：ひらがな・カタカナ・「ー」で1〜8文字。空なら名前を外す
  function setName(id, value, now = new Date()) {
    const name = typeof value === "string" ? value.normalize("NFC").trim() : null;
    if (name === null || (name !== "" && !logic.validName(name))) return Promise.resolve(false);
    return mutate(async (source, { main, play, stamps }) => {
      if (!logic.nameable(id, stamps.length, play, main.settings.nakamaEvery)) return false;
      const previous = play.names[id];
      if ((previous?.v ?? "") === name) return true;
      const names = { ...play.names, [id]: { v: name, at: nextRevision(previous?.at, now) } };
      await writePlay(source, { ...play, names }, stamps);
      return true;
    });
  }

  // おめかし：持っている なかま・持っている物・場所が合うときだけ（null で外す）
  function setWear(id, slot, accessoryId, now = new Date()) {
    return mutate(async (source, { main, play, stamps }) => {
      const every = main.settings.nakamaEvery;
      if (logic.dressStatus(main.settings.dressMinutes, play.dress, logic.dayString(now)).resting
        || !logic.canWear(id, slot, accessoryId, stamps.length, play, every)) return false;
      const current = play.wear[id];
      if (current && (current[slot] ?? null) === accessoryId) return true;
      const entry = { head: null, back: null, hand: null, ...current, [slot]: accessoryId, at: nextRevision(current?.at, now) };
      await writePlay(source, rememberMatch(stamps, { ...play, wear: { ...play.wear, [id]: entry } }, every), stamps);
      return true;
    });
  }

  function pickChest(number, id, now = new Date()) {
    return mutate(async (source, { main, play, stamps }) => {
      if (!logic.chestOptions(number, stamps.length, play, main.settings.nakamaEvery).some((item) => item.id === id)) return false;
      const next = await writePlay(source, { ...play, picks: { ...play.picks, [number]: id },
        pickAt: { ...play.pickAt, [number]: nextRevision(play.pickAt[number], now) } }, stamps);
      return next.picks[number] === id && logic.ownedAccessories(stamps.length, next).some((item) => item.id === id);
    });
  }

  function nudgeWear(id, slot, adjustment, now = new Date()) {
    return mutate(async (source, { main, play, stamps }) => {
      const item = logic.equippedWear(id, stamps.length, play)[slot];
      if (logic.dressStatus(main.settings.dressMinutes, play.dress, logic.dayString(now)).resting
        || !item || !logic.canWear(id, slot, item, stamps.length, play, main.settings.nakamaEvery) || !logic.validNudge(adjustment)) return false;
      const { dx, dy, s } = adjustment;
      const current = play.wear[id];
      const entry = { ...current, at: nextRevision(current.at, now),
        nudge: { ...current.nudge, [slot]: { ...current.nudge?.[slot], dx, dy, s, item } } };
      await writePlay(source, { ...play, wear: { ...play.wear, [id]: entry } }, stamps);
      return true;
    });
  }

  function savePlaza(scene, now = new Date()) {
    return mutate(async (source, { main, play, stamps }) => {
      const total = stamps.length;
      if (logic.dressStatus(main.settings.dressMinutes, play.dress, logic.dayString(now)).resting
        || !logic.plazaBackgrounds(total).some(({ id }) => id === scene?.bg)) return false;
      const allowed = new Set(logic.plazaScene(total, play, main.settings.nakamaEvery).items.map(({ id }) => id));
      const previous = new Map((play.plaza?.items ?? []).map((item) => [item.id, item]));
      const items = logic.readPlazaItems(scene.items).filter(({ id }) => allowed.has(id))
        .map(({ id, x, y, s }) => ({ ...previous.get(id), id, x, y, s }));
      const plaza = { ...play.plaza, bg: scene.bg, items, at: nextRevision(play.plaza?.at, now) };
      await writePlay(source, { ...play, plaza }, stamps);
      return true;
    });
  }

  function takePhoto(now = new Date()) {
    return mutate(async (source, { main, play, stamps }) => {
      if (play.photos.length >= logic.photoLimit
        || logic.dressStatus(main.settings.dressMinutes, play.dress, logic.dayString(now)).resting) return false;
      const total = stamps.length;
      const { bg, items } = logic.plazaScene(total, play, main.settings.nakamaEvery);
      const outfit = logic.equippedLook(total, play, main.settings.nakamaEvery).outfit;
      // 撮影時刻が同じ端末どうしでも、別々の写真として残す。
      const suffix = Array.from(newId(), (char) => String(char.charCodeAt(0)).padStart(3, "0")).join("");
      const at = now.toISOString().replace("Z", suffix + "Z");
      const photo = { at, bg, outfit, items: items.map((item) => {
        const id = item.id === "guide" ? "kitten" : item.id;
        return { ...item, name: logic.displayName(item.id, play, main.settings),
          wear: logic.equippedWear(id, total, play), nudge: logic.equippedNudges(id, total, play) };
      }) };
      await writePlay(source, { ...play, photos: [...play.photos, photo] }, stamps);
      return true;
    });
  }

  function deletePhoto(at, now = new Date()) {
    return mutate(async (source, { play, stamps }) => {
      if (!play.photos.some((photo) => photo.at === at)) return Object.hasOwn(play.gonePhotos, at);
      await writePlay(source, { ...play, photos: play.photos.filter((photo) => photo.at !== at),
        gonePhotos: { ...play.gonePhotos, [at]: now.toISOString() } }, stamps);
      return true;
    });
  }

  function addDressTime(seconds, now = new Date(), era) {
    if (!Number.isSafeInteger(seconds) || seconds < 1) return Promise.resolve(false);
    return mutate(async (source, { play, stamps }) => {
      if (era !== undefined && (play.eraAt ?? null) !== era) return false;
      const date = logic.dayString(now);
      const sec = (play.dress.date === date ? play.dress.sec : 0) + seconds;
      const next = await writePlay(source, { ...play, dress: { ...play.dress, date, sec } }, stamps);
      return next.dress;
    });
  }

  function kukuClear({ dan, mode, seconds, review = false }, now = new Date()) {
    return mutate(async (source, { main, play, stamps }) => {
      const date = logic.dayString(now);
      const previous = play.kuku;
      const kuku = { ...previous, level: [...previous.level], best: [...previous.best] };
      const empty = { stamp: null, newGem: false, newCrown: false };
      if (logic.todoStatus(main, play, date).locked) return empty;
      let firstClear = false;
      let stage;
      if (review) {
        if (!kuku.level.some(Boolean)) return empty;
        stage = "review";
        firstClear = kuku.review !== date;
      } else if (mode === "master") {
        if (!kuku.level.every((level) => level === 3)) return empty;
        stage = "master";
        firstClear = !kuku.master;
        kuku.master = true;
      } else {
        const level = ["up", "down", "random"].indexOf(mode) + 1;
        const index = dan - 1;
        if (!Number.isInteger(dan) || dan < 1 || dan > 9 || !level || level > kuku.level[index] + 1) return empty;
        stage = `${dan}:${mode}`;
        firstClear = level > kuku.level[index];
        kuku.level[index] = Math.max(level, kuku.level[index]);
        if (mode === "random" && Number.isFinite(seconds) && seconds >= 0) {
          kuku.best[index] = Math.min(kuku.best[index] ?? Infinity, seconds);
        }
      }

      const alreadyAwarded = stamps.some((entry) => entry.challengeId === "kuku" && entry.kukuStage === stage
        && (review ? entry.date === date : (entry.kukuRun ?? null) === (kuku.resetAt ?? null)));
      const challenge = logic.specialChallenge("kuku", main.settings);
      const stamp = firstClear && !alreadyAwarded ? logic.makeStamp(challenge, stamps, date, now) : null;
      if (stamp) {
        stamp.kukuStage = stage;
        if (kuku.resetAt) stamp.kukuRun = kuku.resetAt;
        withWalkers(stamp, play, stamps, main.settings.nakamaEvery);
        await source.putStamp(stamp);
      }
      if (review && (stamp || alreadyAwarded)) kuku.review = date;
      const placed = stamp ? [...stamps, stamp] : stamps;
      const next = await writePlay(source, withLetter(main, { ...play, kuku }, placed, stamp, now), placed);
      const specials = [];
      if (!stamp && kuku.master && !previous.master) {
        const before = new Set(logic.specialDeliveries(stamps, play).map(({ id }) => id));
        specials.push(...logic.specialDeliveries(placed, next).filter(({ id }) => !before.has(id)));
      }
      return {
        stamp,
        specials,
        newGem: !review && mode === "random" && firstClear,
        newCrown: !review && mode === "random" && (previous.best[dan - 1] ?? Infinity) > 45
          && (kuku.best[dan - 1] ?? Infinity) <= 45,
      };
    });
  }

  function gamesOnDate(games, date) {
    if (games.date === date) return games;
    const { resetAt, ...previous } = games;
    return { ...previous, date, used: 0, bonus: 0 };
  }

  function startGame(name, now = new Date()) {
    return mutate(async (source, { main, play, stamps }) => {
      const date = logic.dayString(now);
      if (!main.settings.games || !logic.gameNames.includes(name) || !logic.gameTurns(stamps, play.games, date)
        || logic.todoStatus(main, play, date).locked) return false;
      const games = gamesOnDate(play.games, date);
      await writePlay(source, { ...play, games: { ...games, used: games.used + 1 } }, stamps);
      return true;
    });
  }

  function gameResult(name, score) {
    return mutate(async (source, { play, stamps }) => {
      if (!logic.gameNames.includes(name) || !Number.isFinite(score) || score < 0) return false;
      const games = { ...play.games, best: { ...play.games.best, [name]: Math.max(play.games.best[name] ?? 0, score) } };
      await writePlay(source, { ...play, games }, stamps);
      return true;
    });
  }

  function adjustGames(reset, now = new Date()) {
    return mutate(async (source, { play, stamps }) => {
      const date = logic.dayString(now);
      const games = gamesOnDate(play.games, date);
      const changed = reset
        ? { ...games, bonus: 0, used: logic.stampsOnDay(stamps, date), resetAt: nextRevision(games.resetAt, now) }
        : { ...games, bonus: games.bonus + 1 };
      await writePlay(source, { ...play, games: changed }, stamps);
      return true;
    });
  }

  function resetKuku() {
    return mutate(async (source, { play, stamps }) => {
      const kuku = { ...play.kuku, ...logic.defaultPlay().kuku, resetAt: nextRevision(play.kuku.resetAt) };
      await writePlay(source, { ...play, kuku }, stamps);
      return true;
    });
  }

  function proofChallenge(main, id) {
    return id === "test100" ? logic.specialChallenge(id, main.settings)
      : main.challenges.find((challenge) => challenge.id === id);
  }

  function submitProof({ challengeId, type, blob, seconds = null, signature, verdict }, now = new Date()) {
    return mutate(async (source, { main, stamps, play }) => {
      const date = logic.dayString(now);
      const challenge = proofChallenge(main, challengeId);
      const isTest = challengeId === "test100";
      const allowed = isTest ? main.settings.test100 && type === "photo"
        : logic.activeChallenge(challenge) && challenge.proof === type && ["photo", "video"].includes(type);
      const result = (status, stamp = null) => ({ status, stamp });
      if (logic.todoStatus(main, play, date).locked || !allowed || (type === "video" && seconds !== null && (!Number.isFinite(seconds) || seconds < 20))) {
        return result("limit");
      }
      if (signature && play.sent.includes(signature)) return result("duplicate");
      // 親の承認を待つ分も、送ったときに いっしょに いた なかまを書いておく（承認でそのまま シールになる）
      const stamp = withWalkers(logic.makeStamp(challenge, [...stamps, ...play.pending], date, now),
        play, stamps, main.settings.nakamaEvery);
      const reviewed = isTest && main.settings.aiCheck && verdict?.test === true && verdict.score === 100 && verdict.sure === true;
      const immediate = !isTest || reviewed;
      if (!stamp || (!immediate && play.pending.length >= 6)) return result("limit");

      const asset = blob?.type?.startsWith("image/") ? await source.uploadAsset(blob) : null;
      const next = { ...play };
      if (signature) {
        next.sent = [...play.sent, signature];
        next.sentAt = { ...play.sentAt, [signature]: now.toISOString() };
      }
      if (immediate) {
        stamp.proof = { type, asset, seconds, check: reviewed ? "ai" : "self" };
        await source.putStamp(stamp);
        const placed = [...stamps, stamp];
        if (source.kind === "shared") sharedPlay = logic.mergePlay(sharedPlay, next, placed);
        await writePlay(source, withLetter(main, next, placed, stamp, now), placed);
        return result("stamped", stamp);
      }
      const pending = { ...stamp, type, asset, seconds, ...(signature ? { signature } : {}) };
      await writePlay(source, { ...next, pending: [...play.pending, pending] }, stamps);
      return result("pending");
    });
  }

  function removePending(id, approve) {
    return mutate(async (source, { main, stamps, play }) => {
      const waiting = play.pending.find((entry) => entry.id === id);
      if (!waiting) return approve ? null : false;
      let stamp = null;
      if (approve) {
        const { type, asset, seconds, signature, ...details } = waiting;
        const challenge = proofChallenge(main, waiting.challengeId);
        if (!challenge || !logic.remainingForDay(challenge, stamps, waiting.date)) return null;
        stamp = { ...details, proof: { type, asset, seconds, check: "parent" } };
        await source.putStamp(stamp);
      } else if (waiting.asset) {
        await source.deleteAsset(waiting.asset);
      }
      const dismissed = { ...play.dismissed, [logic.pendingKey(waiting)]: new Date().toISOString() };
      const placed = stamp ? [...stamps, stamp] : stamps;
      await writePlay(source, withLetter(main, { ...play, dismissed }, placed, stamp, new Date()), placed);
      return approve ? stamp : true;
    });
  }

  function deleteProofAsset(id) {
    return mutate(async (source, { stamps }) => {
      const stamp = stamps.find((entry) => entry.id === id);
      if (!stamp?.proof?.asset) return false;
      const removed = await source.deleteAsset(stamp.proof.asset);
      if (removed === null || removed === false) return false;
      await source.putStamp({ ...stamp, proof: { ...stamp.proof, asset: null } });
      return true;
    });
  }

  async function assetUrl(id) {
    return id ? (await adapter()).assetUrl(id) : null;
  }

  // 全部リセット：シール・着せかえ・クク・ゲームの記録・ごほうびの「渡した」を消す。
  // チャレンジとごほうびの中身、設定（名前・暗証番号など）、子どもが付けた なかまの なまえは残す。消す前の状態を控えに1つ残す。
  function resetAll(now = new Date()) {
    return mutate(async (source, { main, stamps, play }) => {
      if (typeof source.saveBackup === "function") {
        await source.saveBackup(JSON.stringify({ ...main, stamps, play, savedAt: now.toISOString() }));
      }
      const rewards = main.rewards.map((reward) => ({ ...reward, givenAt: null }));
      const nextMain = logic.splitData(logic.migrate({ ...main, rewards, stamps: [] })).main;
      if (source.kind === "local" && source.saveSnapshot) {
        await source.saveSnapshot({ main: nextMain, stamps: [] });
      } else {
        for (const stamp of stamps) await source.deleteStamp(stamp.id);
        await source.saveMain(nextMain);
      }
      const fresh = { ...logic.defaultPlay(), names: play?.names ?? {}, eraAt: nextRevision(play?.eraAt, now) };
      await source.savePlay(fresh);
      if (source.kind === "shared") sharedPlay = fresh;
      return true;
    });
  }

  async function resetBackup() {
    const source = await adapter();
    if (typeof source.loadBackup !== "function") return null;
    const text = await source.loadBackup();
    if (!text) return null;
    try {
      const parsed = JSON.parse(text);
      return { savedAt: parsed.savedAt ?? null, count: Array.isArray(parsed.stamps) ? parsed.stamps.length : 0, text };
    } catch {
      return null;
    }
  }

  async function undoReset() {
    const backup = await resetBackup();
    if (!backup) return false;
    const current = await load();
    const { savedAt, ...saved } = JSON.parse(backup.text);
    // 控えの記録を「いちばん新しい回」にして、リセット後の空の記録より優先させる
    saved.play = { ...(saved.play ?? logic.defaultPlay()), eraAt: nextRevision(current.play?.eraAt) };
    await importData(JSON.stringify(saved));
    const source = await adapter();
    if (typeof source.saveBackup === "function") await source.saveBackup(null);
    return true;
  }

  async function exportData() {
    const { kind, issue, ...data } = await load();
    return JSON.stringify(data, null, 2);
  }

  async function importData(text) {
    const parsed = JSON.parse(text);
    const incoming = logic.splitData(logic.migrate(parsed));
    return mutate(async (source, { main, stamps, play }) => {
      const preserveFields = (existing, entries) => {
        const byId = new Map(existing.map((entry) => [entry.id, entry]));
        return entries.map((entry) => ({ ...byId.get(entry.id), ...entry }));
      };
      const importedMain = {
        ...main, ...incoming.main,
        settings: parsed.version === 2 ? { ...main.settings, ...incoming.main.settings,
          nakamaEvery: parsed.settings.nakamaEvery ?? main.settings.nakamaEvery } : main.settings,
        challenges: preserveFields(main.challenges, incoming.main.challenges),
        rewards: preserveFields(main.rewards, incoming.main.rewards),
      };
      const merged = logic.mergeStamps(stamps, preserveFields(stamps, incoming.stamps));
      const importedPlay = logic.mergePlay(play, incoming.play, merged);
      if (source.kind === "local" && source.saveSnapshot) {
        await source.saveSnapshot({ main: importedMain, stamps: merged });
      } else {
        const existing = new Map(stamps.map((stamp) => [stamp.id, stamp]));
        for (const stamp of merged) {
          if (JSON.stringify(existing.get(stamp.id)) !== JSON.stringify(stamp)) await source.putStamp(stamp);
        }
        await source.saveMain(importedMain);
      }
      if (incoming.play || source.kind === "local") await writePlay(source, importedPlay, merged);
    });
  }

  function reconcileSharedPlay() {
    if (reconcilingPlay) return;
    reconcilingPlay = true;
    const job = mutate(async (source, { play }) => {
      const current = await source.load();
      const remote = logic.mergePlay(null, current.play, current.stamps);
      const merged = logic.mergePlay(remote, play, current.stamps);
      if (JSON.stringify(remote) !== JSON.stringify(merged)) await writePlay(source, merged, current.stamps);
    });
    void job.finally(() => { reconcilingPlay = false; }).catch(() => {});
  }

  async function subscribe(onChange) {
    const source = await adapter();
    return source.subscribe((data) => {
      const value = snapshot(data, source);
      if (source.kind === "shared") {
        const remote = logic.mergePlay(null, data.play, data.stamps);
        if (JSON.stringify(remote) !== JSON.stringify(value.play)) reconcileSharedPlay();
      }
      onChange(value);
    });
  }

  root.StampStore = Object.freeze({
    load, complete, addPastStamp, giveThanks, deleteStamp, saveChallenge, moveChallenge, setGraduated,
    saveReward, giveReward, deleteReward, saveSettings, exportData, importData, subscribe,
    setTodoDone, saveTodo, moveTodo, deleteTodo, setSchoolDay, addSchoolBreak, deleteSchoolBreak,
    setLook, markSeen, setName, setWear, pickChest, nudgeWear, savePlaza, takePhoto, deletePhoto, addDressTime,
    kukuClear, startGame, gameResult, adjustGames, resetKuku,
    resetAll, resetBackup, undoReset,
    submitProof, approveProof: (id) => removePending(id, true), rejectProof: (id) => removePending(id, false),
    assetUrl, deleteProofAsset,
  });
})(globalThis);

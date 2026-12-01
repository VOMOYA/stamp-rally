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
  function withBuddy(stamp, play, stamps) {
    if (!stamp || !play) return stamp;
    const { buddy } = logic.equippedLook(stamps.length, play);
    if (buddy !== "none") stamp.buddy = buddy;
    return stamp;
  }

  function addStamp(id, date, allowInactive, now = new Date(), byChild = false) {
    return mutate(async (source, { main, stamps, play }) => {
      const challenge = main.challenges.find((entry) => entry.id === id && (entry.active || allowInactive));
      if (!challenge || (!allowInactive && challenge.proof !== "none")) return null;
      const stamp = logic.makeStamp(challenge, stamps, date, now);
      if (stamp && byChild) withBuddy(stamp, play, stamps);
      if (stamp) await source.putStamp(stamp);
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

  async function deleteStamp(id, { deletePhoto = false } = {}) {
    return mutate(async (source, { stamps }) => {
      const stamp = stamps.find((entry) => entry.id === id);
      if (!stamp) return false;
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

  async function moveChallenge(id, step) {
    return updateMain((main) => {
      const challenges = logic.challengesInOrder(main.challenges);
      const index = challenges.findIndex((entry) => entry.id === id);
      const target = index + step;
      if (index === -1 || target < 0 || target >= challenges.length || Math.abs(step) !== 1) return null;
      [challenges[index], challenges[target]] = [challenges[target], challenges[index]];
      return { ...main, challenges: challenges.map((entry, order) => ({ ...entry, order })) };
    });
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
  }

  function nextRevision(previous, now = new Date()) {
    return new Date(Math.max(+now, (Date.parse(previous) || 0) + 1)).toISOString();
  }

  function setLook(changes) {
    return mutate(async (source, { play, stamps }) => {
      const available = logic.availableLook(stamps.length, play);
      const entries = Object.entries(changes);
      if (!entries.length || !entries.every(([key, value]) => Object.hasOwn(available, key) && available[key].includes(value))) return false;
      const look = { ...play.look, ...changes };
      await writePlay(source, { ...play, look, lookAt: nextRevision(play.lookAt) }, stamps);
      return true;
    });
  }

  function markSeen(ids) {
    return mutate(async (source, { play, stamps }) => {
      const delivered = logic.seenCandidates(stamps.length, play);
      const seen = [...play.seen, ...[...new Set(ids)].filter((id) => delivered.has(id) && !play.seen.includes(id))];
      if (seen.length !== play.seen.length) await writePlay(source, { ...play, seen }, stamps);
      return seen.length !== play.seen.length || ids.every((id) => play.seen.includes(id));
    });
  }

  // なまえ：ひらがな・カタカナ・「ー」で1〜8文字。空なら名前を外す
  function setName(id, value, now = new Date()) {
    const name = typeof value === "string" ? value.normalize("NFC").trim() : null;
    if (name === null || (name !== "" && !logic.validName(name))) return Promise.resolve(false);
    return mutate(async (source, { play, stamps }) => {
      if (!logic.nameable(id, stamps.length, play)) return false;
      const previous = play.names[id];
      if ((previous?.v ?? "") === name) return true;
      const names = { ...play.names, [id]: { v: name, at: nextRevision(previous?.at, now) } };
      await writePlay(source, { ...play, names }, stamps);
      return true;
    });
  }

  // おめかし：持っている なかま・持っている物・場所が合うときだけ（null で外す）
  function setWear(id, slot, accessoryId, now = new Date()) {
    return mutate(async (source, { play, stamps }) => {
      if (!logic.canWear(id, slot, accessoryId, stamps.length, play)) return false;
      const current = play.wear[id];
      if (current && (current[slot] ?? null) === accessoryId) return true;
      const entry = { head: null, back: null, hand: null, ...current, [slot]: accessoryId, at: nextRevision(current?.at, now) };
      await writePlay(source, { ...play, wear: { ...play.wear, [id]: entry } }, stamps);
      return true;
    });
  }

  function kukuClear({ dan, mode, seconds, review = false }, now = new Date()) {
    return mutate(async (source, { main, play, stamps }) => {
      const date = logic.dayString(now);
      const previous = play.kuku;
      const kuku = { ...previous, level: [...previous.level], best: [...previous.best] };
      const empty = { stamp: null, newGem: false, newCrown: false };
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
        withBuddy(stamp, play, stamps);
        await source.putStamp(stamp);
      }
      if (review && (stamp || alreadyAwarded)) kuku.review = date;
      await writePlay(source, { ...play, kuku }, stamp ? [...stamps, stamp] : stamps);
      return {
        stamp,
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
      if (!main.settings.games || !logic.gameNames.includes(name) || !logic.gameTurns(stamps, play.games, date)) return false;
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
        : challenge?.active && challenge.proof === type && ["photo", "video"].includes(type);
      const result = (status, stamp = null) => ({ status, stamp });
      if (!allowed || (type === "video" && seconds !== null && (!Number.isFinite(seconds) || seconds < 20))) {
        return result("limit");
      }
      if (signature && play.sent.includes(signature)) return result("duplicate");
      // 親の承認を待つ分も、送ったときに いっしょに いた なかまを書いておく（承認でそのまま シールになる）
      const stamp = withBuddy(logic.makeStamp(challenge, [...stamps, ...play.pending], date, now), play, stamps);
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
        await writePlay(source, next, placed);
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
      await writePlay(source, { ...play, dismissed }, stamp ? [...stamps, stamp] : stamps);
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
        settings: parsed.version === 2 ? { ...main.settings, ...incoming.main.settings } : main.settings,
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
    load, complete, addPastStamp, deleteStamp, saveChallenge, moveChallenge,
    saveReward, giveReward, deleteReward, saveSettings, exportData, importData, subscribe,
    setLook, markSeen, setName, setWear, kukuClear, startGame, gameResult, adjustGames, resetKuku,
    resetAll, resetBackup, undoReset,
    submitProof, approveProof: (id) => removePending(id, true), rejectProof: (id) => removePending(id, false),
    assetUrl, deleteProofAsset,
  });
})(globalThis);

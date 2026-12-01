(function (root) {
  "use strict";

  const commonJs = typeof module === "object" && module.exports;
  const { maps, mascotImage } = commonJs ? require("./maps.js") : root.StampMaps;
  const collection = commonJs ? require("./collection.js") : root.StampCollection;
  const settingsDefaults = {
    pin: "", sound: true, guideName: "", catName: "",
    kukuPerDay: 2, test100: true, aiCheck: true, games: true,
  };
  const proofTypes = ["none", "photo", "video"];
  const gameNames = ["hide", "cards", "catch", "wand", "rhythm"];
  const specialChallenges = {
    kuku: { id: "kuku", label: "クク チャレンジ", icon: "✖️" },
    test100: { id: "test100", label: "100てんの テスト", icon: "💯" },
  };

  function defaultMain() {
    const challenges = [
      ["vegetable", "やさいを ひとつ たべる", "🥕"],
      ["meal", "すわって ごはんを たべる", "🍚"],
      ["homework", "しゅくだいを する", "✏️"],
      ["reading", "ほんを よむ", "📚"],
      ["helping", "おてつだいを する", "🧺"],
    ].map(([id, label, icon], order) => ({ id, label, icon, active: true, order, perDay: 1, proof: "none" }));

    return {
      version: 2,
      settings: { ...settingsDefaults },
      challenges,
      rewards: [
        { id: "movie", label: "えいがを みにいく", goal: 10, givenAt: null },
        { id: "trip", label: "かぞくで りょこう", goal: 30, givenAt: null },
      ],
    };
  }

  function dayString(now = new Date()) {
    const part = (value) => String(value).padStart(2, "0");
    return `${now.getFullYear()}-${part(now.getMonth() + 1)}-${part(now.getDate())}`;
  }

  function validDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const instant = new Date(value);
    return Number.isFinite(+instant) && instant.toISOString().slice(0, 10) === value;
  }

  function requireValid(condition) {
    if (!condition) throw new Error("Invalid stamp rally data");
  }

  const hasId = (value) => typeof value === "string" && value.length > 0;
  const hasLabel = (value) => typeof value === "string" && value.trim().length > 0;
  const validGoal = (value) => Number.isInteger(value) && value >= 1 && value <= 999;
  const validPin = (value) => typeof value === "string" && /^\d{4}$/.test(value);

  function migrate(source) {
    requireValid(source && [undefined, 1, 2].includes(source.version));
    const { version, settings: savedSettings, challenges: savedChallenges,
      rewards: savedRewards, stamps: savedStamps, ...extra } = source;
    const legacy = version !== 2;
    requireValid([savedChallenges, savedRewards, savedStamps].every(Array.isArray));
    requireValid(legacy || (savedSettings && typeof savedSettings === "object" && !Array.isArray(savedSettings)));
    const settings = { ...settingsDefaults, ...savedSettings };
    requireValid(settings && (settings.pin === "" || validPin(settings.pin))
      && typeof settings.sound === "boolean" && typeof settings.guideName === "string"
      && typeof settings.catName === "string" && [0, 1, 2, 3].includes(settings.kukuPerDay)
      && ["test100", "aiCheck", "games"].every((key) => typeof settings[key] === "boolean"));

    const challenges = savedChallenges.map((entry, index) => {
      requireValid(entry && hasId(entry.id) && hasLabel(entry.label)
        && hasLabel(entry.icon) && typeof entry.active === "boolean");
      const { id, label, icon, active } = entry;
      const proof = entry.proof ?? "none";
      requireValid(!Object.hasOwn(specialChallenges, id) && proofTypes.includes(proof));
      const order = legacy ? index : entry.order;
      const perDay = legacy ? 1 : entry.perDay;
      requireValid(Number.isSafeInteger(order) && order >= 0 && [1, 2, 3].includes(perDay));
      return { ...entry, id, label, icon, active, order, perDay, proof };
    });

    const rewards = savedRewards.map((entry) => {
      requireValid(entry && hasId(entry.id) && hasLabel(entry.label) && validGoal(entry.goal));
      const { id, label, goal } = entry;
      const givenAt = legacy ? null : entry.givenAt;
      requireValid(givenAt === null || validDate(givenAt));
      return { ...entry, id, label, goal, givenAt };
    });

    // Legacy records preserve their placement even if the device clock previously ran backwards.
    const timesByDate = new Map();
    let previousTime = -Infinity;
    const stamps = savedStamps.map((entry) => {
      requireValid(entry && hasId(entry.id) && hasId(entry.challengeId) && validDate(entry.date)
        && hasLabel(entry.label) && hasLabel(entry.icon));
      const { id, challengeId, date, label, icon } = entry;
      let at = entry.at;
      if (legacy) {
        const noon = Date.parse(date + "T12:00:00+09:00");
        const onDate = timesByDate.get(date) ?? noon;
        const time = Math.max(onDate, previousTime + 1000);
        timesByDate.set(date, time + 1000);
        previousTime = time;
        at = new Date(time + 9 * 3600000).toISOString().slice(0, 19) + "+09:00";
      }
      requireValid(typeof at === "string"
        && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(at)
        && Number.isFinite(Date.parse(at)));
      if (entry.proof !== undefined) {
        const { proof } = entry;
        requireValid(proof && ["photo", "video"].includes(proof.type)
          && (proof.asset === null || typeof proof.asset === "string")
          && (proof.seconds == null || (Number.isFinite(proof.seconds) && proof.seconds >= 0))
          && ["ai", "parent", "self"].includes(proof.check));
      }
      return { ...entry, id, challengeId, date, label, icon, at };
    });

    for (const entries of [challenges, rewards]) {
      requireValid(new Set(entries.map(({ id }) => id)).size === entries.length);
    }
    return {
      version: 2,
      settings,
      challenges,
      rewards,
      stamps: mergeStamps([], stamps),
      ...extra,
    };
  }

  function compareId(first, second) {
    return first === second ? 0 : first < second ? -1 : 1;
  }

  function mergeStamps(existing, incoming) {
    const byId = new Map();
    for (const stamp of [...existing, ...incoming]) byId.set(stamp.id, stamp);
    return [...byId.values()].sort((first, second) =>
      Date.parse(first.at) - Date.parse(second.at) || compareId(first.id, second.id));
  }

  function splitData({ stamps, play = null, ...main }) {
    return { main, stamps, play };
  }

  function challengesInOrder(challenges) {
    return [...challenges].sort((a, b) => a.order - b.order || compareId(a.id, b.id));
  }

  function remainingForDay(challenge, stamps, date) {
    const count = stamps.filter((stamp) => stamp.date === date && stamp.challengeId === challenge.id).length;
    return Math.max(0, challenge.perDay - count);
  }

  function makeStamp(challenge, stamps, date, now = new Date()) {
    if (!validDate(date) || !remainingForDay(challenge, stamps, date)) return null;
    const first = `${date}:${challenge.id}`;
    const taken = new Set(stamps.map(({ id }) => id));
    const id = Array.from({ length: challenge.perDay }, (_, index) =>
      index === 0 ? first : `${first}:${index + 1}`).find((candidate) => !taken.has(candidate));
    if (!id) return null;
    const previousOnDate = stamps.filter((stamp) => stamp.date === date);
    const firstTime = date === dayString(now) ? +now : Date.parse(date + "T12:00:00+09:00");
    const at = new Date(previousOnDate.reduce((time, stamp) =>
      Math.max(time, Date.parse(stamp.at) + 1), firstTime)).toISOString();
    return { id, challengeId: challenge.id, date, label: challenge.label, icon: challenge.icon, at };
  }

  function specialChallenge(id, settings) {
    if (!Object.hasOwn(specialChallenges, id)) return null;
    return { ...specialChallenges[id], perDay: id === "kuku" ? settings.kukuPerDay : 2 };
  }

  function defaultPlay() {
    return {
      version: 1,
      look: { outfit: "base", buddy: "none", effect: "none" },
      seen: [],
      kuku: { level: Array(9).fill(0), best: Array(9).fill(null), master: false, review: null },
      games: { date: null, used: 0, bonus: 0, best: {} },
      pending: [],
      sent: [],
    };
  }

  const nonnegative = (value) => Number.isFinite(value) && value >= 0;
  const counter = (value) => Number.isSafeInteger(value) && value >= 0 ? value : 0;
  const ids = (values) => Array.isArray(values) ? values.filter(hasId) : [];
  const latest = (a, b) => a == null ? b : b == null ? a : a >= b ? a : b;
  const shortest = (a, b) => a == null ? b : b == null ? a : Math.min(a, b);

  function readPlay(play) {
    const defaults = defaultPlay();
    const kuku = play?.kuku;
    const games = play?.games;
    return {
      ...play,
      version: 1,
      look: Object.fromEntries(Object.entries({ ...defaults.look, ...play?.look })
        .map(([key, value]) => [key, Object.hasOwn(defaults.look, key) && !hasId(value) ? defaults.look[key] : value])),
      seen: ids(play?.seen),
      kuku: {
        ...kuku,
        level: defaults.kuku.level.map((_, i) => Math.min(3, counter(kuku?.level?.[i]))),
        best: defaults.kuku.best.map((_, i) => nonnegative(kuku?.best?.[i]) ? kuku.best[i] : null),
        master: kuku?.master === true,
        review: validDate(kuku?.review) ? kuku.review : null,
      },
      games: {
        ...games,
        date: validDate(games?.date) ? games.date : null,
        used: counter(games?.used),
        bonus: counter(games?.bonus),
        best: Object.fromEntries(Object.entries(games?.best ?? {}).filter(([, value]) => nonnegative(value))),
      },
      pending: Array.isArray(play?.pending) ? play.pending.filter((entry) =>
        entry && hasId(entry.id) && hasId(entry.challengeId) && validDate(entry.date)
        && typeof entry.at === "string" && Number.isFinite(Date.parse(entry.at))
        && ["photo", "video"].includes(entry.type)) : [],
      sent: ids(play?.sent),
    };
  }

  // Equal revisions can arrive in either order. Choose a stable winner for ties.
  function canonical(value) {
    if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
    if (value && typeof value === "object") {
      return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + canonical(value[key])).join(",") + "}";
    }
    return JSON.stringify(value);
  }

  function stable(a, b) {
    return canonical(a) >= canonical(b) ? a : b;
  }

  function mergeFields(a, b) {
    return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].sort().map((key) =>
      [key, !Object.hasOwn(a, key) ? b[key] : !Object.hasOwn(b, key) ? a[key] : stable(a[key], b[key])]));
  }

  const pendingKey = (entry) => JSON.stringify([entry.id, entry.at, entry.signature ?? null]);
  const signatureTime = (signature) => Number(signature.split(":").at(-1)) || 0;
  const revision = (value) => typeof value === "string" ? Date.parse(value) || 0 : 0;

  function mergePlay(first, second, stamps = []) {
    // A full reset starts a new era. The newer era replaces everything from before it,
    // so an old device cannot bring back cleared progress.
    const eraFirst = revision(first?.eraAt);
    const eraSecond = revision(second?.eraAt);
    if (eraFirst !== eraSecond) return readPlay(eraFirst > eraSecond ? first : second);
    const a = readPlay(first);
    const b = readPlay(second);
    const lookA = revision(a.lookAt);
    const lookB = revision(b.lookAt);
    const lookDefaults = defaultPlay().look;
    const customised = (look) => Object.keys(lookDefaults).some((key) => look[key] !== lookDefaults[key]);
    const lookOrder = lookA - lookB || (!lookA ? Number(customised(a.look)) - Number(customised(b.look)) : 0);
    const look = lookOrder === 0 ? stable(a.look, b.look) : lookOrder > 0 ? a.look : b.look;
    const result = { ...mergeFields(a, b), look: { ...mergeFields(a.look, b.look), ...look } };
    if (lookA || lookB) result.lookAt = new Date(Math.max(lookA, lookB)).toISOString();

    const ka = a.kuku;
    const kb = b.kuku;
    const resetA = revision(ka.resetAt);
    const resetB = revision(kb.resetAt);
    const kuku = resetA === resetB ? {
      level: ka.level.map((value, i) => Math.max(value, kb.level[i])),
      best: ka.best.map((value, i) => shortest(value, kb.best[i])),
      master: ka.master || kb.master,
      review: latest(ka.review, kb.review),
    } : resetA > resetB ? ka : kb;
    result.kuku = { ...mergeFields(ka, kb), ...kuku };

    const ga = a.games;
    const gb = b.games;
    const gameOrder = compareId(ga.date ?? "", gb.date ?? "") || revision(ga.resetAt) - revision(gb.resetAt);
    const records = Object.fromEntries(Object.keys(mergeFields(ga.best, gb.best)).map((name) =>
      [name, Math.max(ga.best[name] ?? 0, gb.best[name] ?? 0)]));
    const games = gameOrder === 0 ? {
      used: Math.max(ga.used, gb.used), bonus: Math.max(ga.bonus, gb.bonus), best: records,
    } : gameOrder > 0 ? ga : gb;
    result.games = { ...mergeFields(ga, gb), ...games };
    // A daily reset does not erase game records.
    if (ga.date === gb.date) result.games.best = records;
    if (gameOrder) {
      if (games.resetAt) result.games.resetAt = games.resetAt;
      else delete result.games.resetAt;
    }

    result.seen = [...new Set([...a.seen, ...b.seen])].sort();
    const discarded = mergeFields(a.dismissed ?? {}, b.dismissed ?? {});
    const dismissed = Object.entries(discarded).filter(([, at]) => revision(at)).sort(([x, xAt], [y, yAt]) =>
      revision(xAt) - revision(yAt) || compareId(x, y)).slice(-20);
    if (dismissed.length) result.dismissed = Object.fromEntries(dismissed);
    else delete result.dismissed;
    const excluded = new Set(dismissed.map(([key]) => key));
    const stamped = new Set(stamps.map(({ id }) => id));
    const waiting = new Map();
    for (const entry of [...a.pending, ...b.pending]) {
      if (stamped.has(entry.id) || excluded.has(pendingKey(entry))) continue;
      const other = waiting.get(entry.id);
      waiting.set(entry.id, !other || Date.parse(entry.at) > Date.parse(other.at) ? entry
        : Date.parse(entry.at) < Date.parse(other.at) ? other : stable(entry, other));
    }
    result.pending = [...waiting.values()].sort((x, y) =>
      Date.parse(x.at) - Date.parse(y.at) || compareId(x.id, y.id)).slice(0, 6);

    const sentAt = (signature) => Math.max(revision(a.sentAt?.[signature]), revision(b.sentAt?.[signature]));
    result.sent = [...new Set([...a.sent, ...b.sent])].sort((x, y) =>
      (sentAt(x) || signatureTime(x)) - (sentAt(y) || signatureTime(y)) || compareId(x, y)).slice(-20);
    const dated = result.sent.filter((signature) => sentAt(signature));
    if (dated.length) result.sentAt = Object.fromEntries(dated.map((signature) => [signature, new Date(sentAt(signature)).toISOString()]));
    else delete result.sentAt;
    return result;
  }

  function unlockedItems(total, seen = []) {
    return collection.deliveries.filter(({ id, at }) => total >= at || seen.includes(id));
  }

  function kukuTreasures(kuku) {
    const gems = collection.gems.filter(({ dan }) => kuku.level[dan - 1] === 3);
    const crowns = gems.filter(({ dan }) => kuku.best[dan - 1] !== null && kuku.best[dan - 1] <= 45);
    const effects = collection.effects.filter((effect) => effect.master ? kuku.master : gems.length >= effect.gems);
    return { gems, crowns, effects, master: kuku.master };
  }

  function newDeliveries(total, play) {
    const { gems, effects } = kukuTreasures(play.kuku);
    return [
      ...unlockedItems(total, play.seen),
      ...gems.map(({ dan }) => ({ id: `gem:${dan}`, name: `${dan}の だんの ほうせき`, kind: "gem", emoji: "💎" })),
      ...effects.map((item) => ({ ...item, id: `effect:${item.id}`, effect: item.id, kind: "effect" })),
    ].filter(({ id }) => !play.seen.includes(id));
  }

  function availableLook(total, play) {
    const unlocked = unlockedItems(total, play.seen);
    return {
      outfit: ["base", ...unlocked.filter(({ kind }) => kind === "outfit").map(({ id }) => id)],
      buddy: ["none", ...unlocked.filter(({ kind }) => kind === "buddy").map(({ id }) => id)],
      effect: ["none", ...kukuTreasures(play.kuku).effects.map(({ id }) => id)],
    };
  }

  function equippedLook(total, play) {
    return Object.fromEntries(Object.entries(availableLook(total, play)).map(([key, values]) =>
      [key, values.includes(play.look[key]) ? play.look[key] : values[0]]));
  }

  const stampsOnDay = (stamps, date) => stamps.filter((stamp) => stamp.date === date).length;

  function gameTurns(stamps, games, date = dayString()) {
    const sameDay = games.date === date;
    return Math.max(0, stampsOnDay(stamps, date) + (sameDay ? games.bonus - games.used : 0));
  }

  const rewardsInOrder = (rewards) => [...rewards].sort((a, b) => a.goal - b.goal);

  function nextReward(rewards, total) {
    const reward = rewardsInOrder(rewards).find(({ givenAt }) => !givenAt);
    return reward ? { ...reward, remaining: Math.max(0, reward.goal - total) } : null;
  }

  const loopSize = maps.reduce((size, map) => size + map.stops.length, 0);

  function mapPage(page) {
    const loop = Math.floor(page / maps.length) + 1;
    const index = page % maps.length;
    const start = (loop - 1) * loopSize
      + maps.slice(0, index).reduce((size, map) => size + map.stops.length, 0);
    return { map: maps[index], loop, index, start };
  }

  function pageForStamp(number) {
    const offset = Math.max(0, number - 1);
    let withinLoop = offset % loopSize;
    let page = Math.floor(offset / loopSize) * maps.length;
    for (const map of maps) {
      if (withinLoop < map.stops.length) break;
      withinLoop -= map.stops.length;
      page += 1;
    }
    return page;
  }

  function bookMaps(loop, total) {
    return maps.map((map, index) => {
      const page = (loop - 1) * maps.length + index;
      const { start } = mapPage(page);
      const count = Math.max(0, Math.min(total - start, map.stops.length));
      return { map, page, count };
    });
  }

  function rectangleClearance(map, rectangle, width, height, diameter, aspect = 1) {
    const { left, bottom, width: mascotWidth } = rectangle;
    const xMin = left * width / 100;
    const xMax = xMin + mascotWidth * width / 100;
    const yMax = height * (1 - bottom / 100);
    const yMin = yMax - (xMax - xMin) / aspect;
    return Math.min(...map.stops.map(([x, y]) => {
      const cx = x * width / 100;
      const cy = y * height / 100;
      return Math.hypot(Math.max(xMin - cx, 0, cx - xMax), Math.max(yMin - cy, 0, cy - yMax))
        - diameter / 2;
    }));
  }

  function mascotClearance(map, width, height, diameter) {
    return rectangleClearance(map, map.mascot, width, height, diameter, mascotImage.width / mascotImage.height);
  }

  function createPinGate() {
    let mistakes = 0;
    let lockedUntil = 0;
    const wait = (now = Date.now()) => Math.max(0, Math.ceil((lockedUntil - now) / 1000));
    return {
      wait,
      verify(input, pin, now = Date.now()) {
        if (wait(now) || !validPin(input) || !validPin(pin)) return false;
        if (input === pin) {
          mistakes = 0;
          return true;
        }
        mistakes += 1;
        if (mistakes === 3) {
          lockedUntil = now + 30_000;
          mistakes = 0;
        }
        return false;
      },
    };
  }

  const api = {
    defaultMain, dayString, validDate, validGoal, validPin, migrate, mergeStamps, splitData,
    challengesInOrder, remainingForDay, makeStamp, rewardsInOrder, nextReward,
    mapPage, pageForStamp, bookMaps, rectangleClearance, mascotClearance, createPinGate,
    specialChallenge, proofTypes, defaultPlay, mergePlay, pendingKey, unlockedItems, newDeliveries,
    kukuTreasures, availableLook, equippedLook, gameNames, gameTurns, stampsOnDay,
  };
  if (commonJs) module.exports = api;
  else root.StampLogic = api;
})(globalThis);

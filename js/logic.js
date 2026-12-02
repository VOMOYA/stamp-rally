(function (root) {
  "use strict";

  const commonJs = typeof module === "object" && module.exports;
  const { maps, mascotImage } = commonJs ? require("./maps.js") : root.StampMaps;
  const collection = commonJs ? require("./collection.js") : root.StampCollection;
  const letters = commonJs ? require("./letters.js") : root.StampLetters;
  const school = commonJs ? require("./school-days.js") : root.StampSchoolDays;
  const accessories = [...collection.accessories, ...collection.gemAccessories];
  const settingsDefaults = {
    pin: "", sound: true, guideName: "", catName: "",
    kukuPerDay: 2, test100: true, aiCheck: true, games: true, dressMinutes: 15, letters: true,
    nakamaEvery: collection.nakamaEvery, todoGate: true,
  };
  const proofTypes = ["none", "photo", "video"];
  const gameNames = ["hide", "cards", "catch", "wand", "rhythm"];
  const specialChallenges = {
    kuku: { id: "kuku", label: "クク チャレンジ", icon: "✖️" },
    test100: { id: "test100", label: "100てんの テスト", icon: "💯" },
    thanks: { id: "thanks", label: "ありがとう シール", icon: "💌" },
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
      todos: [
        ["laundry", "きゅうしょくぶくろや たいそうふくを せんたくに だす", "👕"],
        ["homework", "しゅくだいを する", "✏️"],
        ["tomorrow", "あしたの よういを する", "🎒"],
      ].map(([id, label, icon], order) => ({ id, label, icon, when: "school", days: [1, 2, 3, 4, 5], active: true, order })),
      schoolDays: { breaks: [], overrides: {} },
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
  const activeChallenge = (challenge) => Boolean(challenge?.active && !challenge.graduatedOn);
  const validThanksNote = (value) => typeof value === "string" && value.length <= 20
    && /^[ぁ-ゖゝゞァ-ヺヽヾー0-9０-９ 　]+$/u.test(value)
    && /[ぁ-ゖァ-ヺ0-9０-９]/u.test(value);

  const validTodoLabel = (value) => hasLabel(value) && value.length <= 60
    && /^[ぁ-ゖゝゞー 　]+$/u.test(value);
  const validTodoWhen = (value) => ["school", "holiday", "everyday"].includes(value);
  const validTodoDays = (value) => Array.isArray(value)
    && value.every((day) => Number.isInteger(day) && day >= 0 && day <= 6)
    && new Set(value).size === value.length;
  const validAt = (value) => typeof value === "string"
    && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)
    && Number.isFinite(Date.parse(value));

  function readTodos(todos) {
    requireValid(Array.isArray(todos));
    return todos.map((entry) => {
      requireValid(isRecord(entry) && hasId(entry.id) && validTodoLabel(entry.label)
        && hasLabel(entry.icon) && entry.icon.length <= 24 && validTodoWhen(entry.when)
        && validTodoDays(entry.days) && typeof entry.active === "boolean"
        && Number.isSafeInteger(entry.order) && entry.order >= 0);
      return { ...entry, days: [...entry.days] };
    });
  }

  function readSchoolDays(value, today) {
    requireValid(isRecord(value) && Array.isArray(value.breaks) && isRecord(value.overrides));
    const breaks = value.breaks.map((entry) => {
      requireValid(isRecord(entry) && hasId(entry.id) && hasLabel(entry.label)
        && validDate(entry.from) && validDate(entry.to) && entry.from <= entry.to);
      return { ...entry };
    });
    requireValid(new Set(breaks.map(({ id }) => id)).size === breaks.length);
    const overrides = Object.entries(value.overrides);
    requireValid(overrides.every(([date, kind]) => validDate(date) && ["school", "holiday"].includes(kind)));
    const cutoff = school.daysFrom(today, -60);
    return { ...value, breaks, overrides: Object.fromEntries(overrides.filter(([date]) => date >= cutoff)) };
  }

  function migrate(source, today = dayString()) {
    requireValid(source && [undefined, 1, 2].includes(source.version));
    const { version, settings: savedSettings, challenges: savedChallenges,
      rewards: savedRewards, stamps: savedStamps, todos: savedTodos, schoolDays: savedSchoolDays, ...extra } = source;
    const legacy = version !== 2;
    requireValid([savedChallenges, savedRewards, savedStamps].every(Array.isArray));
    requireValid(legacy || (savedSettings && typeof savedSettings === "object" && !Array.isArray(savedSettings)));
    const settings = { ...settingsDefaults, ...savedSettings };
    requireValid(settings && (settings.pin === "" || validPin(settings.pin))
      && typeof settings.sound === "boolean" && typeof settings.guideName === "string"
      && typeof settings.catName === "string" && [0, 1, 2, 3].includes(settings.kukuPerDay)
      && [0, 10, 15, 20].includes(settings.dressMinutes)
      && collection.nakamaIntervals.includes(settings.nakamaEvery)
      && ["test100", "aiCheck", "games", "letters", "todoGate"].every((key) => typeof settings[key] === "boolean"));

    const todos = readTodos(savedTodos === undefined ? defaultMain().todos : savedTodos);
    const schoolDays = readSchoolDays(savedSchoolDays === undefined ? { breaks: [], overrides: {} } : savedSchoolDays, today);
    const challenges = savedChallenges.map((entry, index) => {
      requireValid(entry && hasId(entry.id) && hasLabel(entry.label)
        && hasLabel(entry.icon) && typeof entry.active === "boolean");
      const { id, label, icon, active } = entry;
      const proof = entry.proof ?? "none";
      requireValid(!Object.hasOwn(specialChallenges, id) && proofTypes.includes(proof));
      requireValid(entry.graduatedOn == null || validDate(entry.graduatedOn));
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
      requireValid(validAt(at));
      if (entry.proof !== undefined) {
        const { proof } = entry;
        requireValid(proof && ["photo", "video"].includes(proof.type)
          && (proof.asset === null || typeof proof.asset === "string")
          && (proof.seconds == null || (Number.isFinite(proof.seconds) && proof.seconds >= 0))
          && ["ai", "parent", "self"].includes(proof.check));
      }
      // buddy＝貼ったとき いっしょに あるいていた なかま（文字か、なし）
      requireValid(["buddy", "friend"].every((key) => entry[key] === undefined || hasId(entry[key])));
      return { ...entry, id, challengeId, date, label, icon, at };
    });

    for (const entries of [challenges, rewards, todos]) {
      requireValid(new Set(entries.map(({ id }) => id)).size === entries.length);
    }
    return {
      version: 2,
      settings,
      challenges,
      rewards,
      todos,
      schoolDays,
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
    if (id === "thanks") return { ...specialChallenges.thanks, perDay: 1 };
    return { ...specialChallenges[id], perDay: id === "kuku" ? settings.kukuPerDay : 2 };
  }

  function defaultPlay() {
    return {
      version: 1,
      look: { outfit: "base", buddy: "none", effect: "none", friend: "none" },
      seen: [],
      kuku: { level: Array(9).fill(0), best: Array(9).fill(null), master: false, review: null },
      games: { date: null, used: 0, bonus: 0, best: {} },
      pending: [],
      sent: [],
      names: {},
      wear: {},
      picks: {},
      pickAt: {},
      pickSeen: [],
      plaza: null,
      photos: [],
      gonePhotos: {},
      dress: { date: null, sec: 0 },
      letters: {},
      todo: {},
    };
  }

  // なまえ：ひらがな・カタカナ・「ー」で1〜8文字
  const validName = (value) => typeof value === "string" && /^[ぁ-ゖァ-ヺー]{1,8}$/.test(value);
  const wearSlots = ["head", "back", "hand"];
  const isRecord = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  const stampedAt = (entry) => typeof entry?.at === "string" && Number.isFinite(Date.parse(entry.at));

  function readNames(names) {
    return Object.fromEntries(Object.entries(isRecord(names) ? names : {}).filter(([id, entry]) =>
      hasId(id) && isRecord(entry) && (entry.v === "" || validName(entry.v)) && stampedAt(entry)));
  }

  function readWear(wear) {
    return Object.fromEntries(Object.entries(isRecord(wear) ? wear : {})
      .filter(([id, entry]) => hasId(id) && isRecord(entry) && stampedAt(entry))
      .map(([id, entry]) => [id, { ...entry,
        ...Object.fromEntries(wearSlots.map((slot) => [slot, hasId(entry[slot]) ? entry[slot] : null])) }]));
  }

  const nonnegative = (value) => Number.isFinite(value) && value >= 0;
  const counter = (value) => Number.isSafeInteger(value) && value >= 0 ? value : 0;
  const ids = (values) => Array.isArray(values) ? values.filter(hasId) : [];
  const latest = (a, b) => a == null ? b : b == null ? a : a >= b ? a : b;
  const shortest = (a, b) => a == null ? b : b == null ? a : Math.min(a, b);
  const photoLimit = 12;
  const plazaSizes = [0.8, 1, 1.25];
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const mapExists = (id) => maps.some((map) => map.id === id);
  const isPlazaId = (id) => id === "guide" || Boolean(findNakama(id));

  function readPlazaItems(items) {
    const positions = new Map();
    for (const item of Array.isArray(items) ? items : []) {
      if (!item || !isPlazaId(item.id) || !Number.isFinite(item.x) || !Number.isFinite(item.y)) continue;
      positions.set(item.id, { ...item, x: clamp(item.x, 0, 100), y: clamp(item.y, 0, 100),
        s: plazaSizes.includes(item.s) ? item.s : 1 });
    }
    return [...positions.values()];
  }

  function readPlaza(plaza) {
    return stampedAt(plaza) && mapExists(plaza.bg) ? { ...plaza, items: readPlazaItems(plaza.items) } : null;
  }

  function todayTodos(main, date = dayString()) {
    const kind = school.dayKind(date, main.schoolDays);
    const weekday = school.weekdayOf(date);
    return challengesInOrder(main.todos).filter((item) =>
      item.active && item.days.includes(weekday) && (item.when === kind || item.when === "everyday"));
  }

  function todoStatus(main, play, date = dayString()) {
    const items = todayTodos(main, date);
    const done = new Set(play?.todo?.[date]?.done ?? []);
    const remaining = items.filter(({ id }) => !done.has(id)).length;
    return { items, done, remaining, locked: main.settings.todoGate && remaining > 0 };
  }

  function readTodo(todo, today) {
    const cutoff = school.daysFrom(today, -60);
    return Object.fromEntries(Object.entries(isRecord(todo) ? todo : {}).filter(([date, entry]) =>
      validDate(date) && date >= cutoff && isRecord(entry) && validAt(entry.at)
      && Array.isArray(entry.done) && entry.done.every(hasId))
      .map(([date, { done, at, checkedAt }]) => [date, { done: [...new Set(done)].sort(), at,
        ...(validAt(checkedAt) ? { checkedAt } : {}) }]));
  }

  function readPlay(play, today = dayString()) {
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
      todo: readTodo(play?.todo, today),
      pending: Array.isArray(play?.pending) ? play.pending.filter((entry) =>
        entry && hasId(entry.id) && hasId(entry.challengeId) && validDate(entry.date)
        && typeof entry.at === "string" && Number.isFinite(Date.parse(entry.at))
        && ["photo", "video"].includes(entry.type)) : [],
      sent: ids(play?.sent),
      names: readNames(play?.names),
      wear: readWear(play?.wear),
      picks: Object.fromEntries(Object.entries(isRecord(play?.picks) ? play.picks : {}).filter(([number, id]) =>
        /^[1-9]\d*$/.test(number) && chestItem(id) && +number <= chests().length)),
      pickAt: isRecord(play?.pickAt) ? play.pickAt : {},
      pickSeen: ids(play?.pickSeen).filter((id) => id.startsWith("chest:") || id.startsWith("acc:")),
      plaza: readPlaza(play?.plaza),
      photos: Array.isArray(play?.photos) ? play.photos.map(readPlaza).filter(Boolean) : [],
      gonePhotos: Object.fromEntries(Object.entries(isRecord(play?.gonePhotos) ? play.gonePhotos : {})
        .filter(([at, deleted]) => revision(at) && revision(deleted))),
      dress: { ...play?.dress, date: validDate(play?.dress?.date) ? play.dress.date : null, sec: counter(play?.dress?.sec) },
      letters: Object.fromEntries(Object.entries(isRecord(play?.letters) ? play.letters : {}).filter(([date, entry]) =>
        validDate(date) && entry?.id === date && findNakama(entry.from) && typeof entry.text === "string")),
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

  // names・wear：idごとに at の新しいほう（同じなら決まった側）
  function mergeStamped(x, y) {
    return Object.fromEntries([...new Set([...Object.keys(x), ...Object.keys(y)])].sort().map((key) => {
      if (!Object.hasOwn(x, key)) return [key, y[key]];
      if (!Object.hasOwn(y, key)) return [key, x[key]];
      const order = revision(x[key].at) - revision(y[key].at);
      return [key, order > 0 ? x[key] : order < 0 ? y[key] : stable(x[key], y[key])];
    }));
  }

  function mergePlay(first, second, stamps = [], today = dayString()) {
    // A full reset starts a new era. The newer era replaces everything from before it,
    // so an old device cannot bring back cleared progress.
    // ただし、子どもが付けた なまえ（names）は リセットでも消さない。
    const eraFirst = revision(first?.eraAt);
    const eraSecond = revision(second?.eraAt);
    const a = readPlay(eraFirst < eraSecond ? second : first, today);
    const b = readPlay(eraFirst > eraSecond ? first : second, today);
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

    result.seen = [...new Set([...permanentSeen(a), ...permanentSeen(b)])].sort();
    result.names = eraFirst === eraSecond ? mergeStamped(a.names, b.names)
      : mergeStamped(readNames(first?.names), readNames(second?.names));
    result.wear = mergeStamped(a.wear, b.wear);
    result.todo = mergeStamped(a.todo, b.todo);
    const selections = (play) => Object.fromEntries(Object.entries(play.picks).map(([number, id]) =>
      [number, { id, at: play.pickAt[number] ?? "" }]));
    const picks = mergeStamped(selections(a), selections(b));
    result.picks = Object.fromEntries(Object.entries(picks).map(([number, pick]) => [number, pick.id]));
    result.pickAt = Object.fromEntries(Object.entries(picks).filter(([, pick]) => revision(pick.at))
      .map(([number, pick]) => [number, pick.at]));
    result.pickSeen = [...chestProgress(result, result.seen).claims].flatMap(([number, id]) =>
      [`chest:${number}`, `acc:${id}`]).filter((id) => !result.seen.includes(id)).sort();
    result.seen = [...result.seen, ...result.pickSeen].sort();
    const plaza = mergeStamped(a.plaza ? { scene: a.plaza } : {}, b.plaza ? { scene: b.plaza } : {});
    result.plaza = plaza.scene ?? null;
    result.gonePhotos = mergeFields(a.gonePhotos, b.gonePhotos);
    const byPhoto = (photos) => Object.fromEntries(photos.map((photo) => [photo.at, photo]));
    result.photos = Object.values(mergeFields(byPhoto(a.photos), byPhoto(b.photos)))
      .filter(({ at }) => !Object.hasOwn(result.gonePhotos, at))
      .sort((x, y) => revision(y.at) - revision(x.at) || compareId(y.at, x.at)).slice(0, photoLimit);
    const dressOrder = compareId(a.dress.date ?? "", b.dress.date ?? "");
    const dress = dressOrder ? (dressOrder > 0 ? a.dress : b.dress)
      : { ...a.dress, sec: Math.max(a.dress.sec, b.dress.sec) };
    result.dress = { ...mergeFields(a.dress, b.dress), date: dress.date, sec: dress.sec };
    result.letters = mergeFields(a.letters, b.letters);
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

  // 衣装（10・30・60・80・100こ。いままでどおり）
  function unlockedItems(total, seen = []) {
    return collection.outfits.filter(({ id, at }) => at > 0 && (total >= at || seen.includes(id)))
      .map((item) => ({ ...item, kind: "outfit" }));
  }

  // ---- なかま（設計書_なかまとコレクション 2章・7.5） ----
  const findNakama = (id) => collection.nakama.find((friend) => friend.id === id) ?? null;
  const findAccessory = (id) => accessories.find((item) => item.id === id) ?? null;

  // 届く数：女の子とあいぼうは同じ slot。はじまりは0こ
  const girls = collection.nakama.filter(({ kind }) => kind === "girl");
  const pairFor = (girl) => [girl, findNakama(girl.partner)];
  const pairReady = (girl) => pairFor(girl).every(({ ready }) => ready);
  const specialFriends = collection.nakama.filter(({ series }) => series === "special");

  function zukanMembers(series, seen) {
    return collection.nakama.filter((friend) => friend.series === series
      && (series !== "special" || seen.includes(friend.id)));
  }

  function nakamaArrival(friend, every = collection.nakamaEvery) {
    if (friend?.series === "start") return 0;
    return Number.isInteger(friend?.slot) ? every * friend.slot : null;
  }

  // たからばこ（通しの番号 number＝1から）：every×number − half
  function chestArrival(number, every = collection.nakamaEvery, half = every / 2) {
    return every * number - half;
  }

  function chests(every = collection.nakamaEvery, half = every / 2) {
    return collection.accessories.filter(chestNumber)
      .map((accessory) => {
        const number = chestNumber(accessory);
        return { number, accessory, at: chestArrival(number, every, half) };
      })
      .sort((a, b) => a.number - b.number);
  }

  const chestAt = (count, every, half) => chests(every, half).find(({ at }) => at === count) ?? null;
  const goalNakama = (count, every) => girls.find((girl) => nakamaArrival(girl, every) === count) ?? null;
  const chestNumber = (item) => item?.chest ?? item?.from.n;
  const chestItem = (id) => Boolean(chestNumber(findAccessory(id)));
  const permanentSeen = (play) => (play?.seen ?? []).filter((id) => !play.pickSeen?.includes(id));

  // 選択でつけた印は箱の勝者から作り直す。旧版で開けた箱や、メダルで受け取った物は残す。
  function chestProgress(play, alreadySeen = permanentSeen(play)) {
    const boxes = chests();
    const seen = new Set(alreadySeen);
    const obtained = new Set(boxes.map(({ accessory }) => accessory.id).filter((id) => seen.has("acc:" + id)));
    const opened = new Set();
    const claims = new Map();
    for (const { number, accessory } of boxes) {
      if (seen.has("chest:" + number)
        || (seen.has("acc:" + accessory.id) && !seen.has("medal-item:" + accessory.id))) opened.add(number);
    }
    for (const { number } of boxes) {
      const pick = play?.picks?.[number];
      if (opened.has(number) || !chestItem(pick) || obtained.has(pick)) continue;
      obtained.add(pick);
      opened.add(number);
      claims.set(number, pick);
    }
    return { boxes, obtained, opened, claims };
  }

  function chestOptions(number, total, play, every) {
    const { boxes, obtained, opened } = chestProgress(play);
    if (boxes.find(({ number }) => !opened.has(number) && chestArrival(number, every) <= total)?.number !== number) return [];
    return boxes.map(({ accessory }) => accessory).filter(({ id }) => !obtained.has(id)).slice(0, 2);
  }

  const chestOpened = (number, play) => chestProgress(play).opened.has(number);

  // 紹介済みの子は、古い記録から引き継いだあいぼうも含めて持ちつづける。
  function ownedNakama(total, seen = [], every) {
    const arrived = new Set(girls.filter((girl) => total >= nakamaArrival(girl, every) && pairReady(girl))
      .flatMap((girl) => [girl.id, girl.partner]));
    return collection.nakama.filter(({ id, series }) => series === "start" || seen.includes(id) || arrived.has(id));
  }

  const owns = (id, total, seen, every) => ownedNakama(total, seen, every).some((friend) => friend.id === id);

  // 数に届いたペアも、絵がそろうまで未紹介の子は待つ。
  function waitingNakama(total, seen = [], every) {
    return girls.filter((girl) => total >= nakamaArrival(girl, every) && !pairReady(girl))
      .flatMap(pairFor).filter(({ id }) => !seen.includes(id));
  }

  function nextNakama(total, seen = [], every) {
    const girl = girls.find((entry) => nakamaArrival(entry, every) > total
      && pairFor(entry).some(({ id }) => !seen.includes(id)));
    if (!girl) return null;
    const at = nakamaArrival(girl, every);
    return { ...girl, at, remaining: at - total };
  }

  // 持っている アクセサリー：最初から ∪（seen の acc:…）
  function ownedAccessories(total, play) {
    const seen = play?.seen ?? [];
    const { obtained } = chestProgress(play);
    return accessories.filter(({ id, from }) => from.type === "start" || seen.includes(`acc:${id}`)
      || obtained.has(id) || (from.type === "gem" && play?.kuku?.level?.[from.dan - 1] === 3));
  }

  // 着けている物：持っていて場所が合う物だけ（合わない物は「なし」として描く。保存は直さない）
  function equippedWear(id, total, play) {
    const friend = findNakama(id);
    const saved = play?.wear?.[id] ?? {};
    const owned = new Set(ownedAccessories(total, play).map((item) => item.id));
    return Object.fromEntries(wearSlots.map((slot) => {
      const item = findAccessory(saved[slot]);
      const fits = friend && (!friend.always || slot === "head") && friend.slots.includes(slot)
        && item && item.slot === slot && owned.has(item.id);
      return [slot, fits ? item.id : null];
    }));
  }

  // 絵の中にいるこねこには、あたまの物を着けられる。
  function canWear(id, slot, accessoryId, total, play, every) {
    const friend = findNakama(id);
    if (!friend || (friend.always && slot !== "head") || !wearSlots.includes(slot) || !friend.slots.includes(slot)) return false;
    if (!owns(id, total, play?.seen ?? [], every)) return false;
    if (accessoryId === null) return true;
    const item = findAccessory(accessoryId);
    return Boolean(item && item.slot === slot && ownedAccessories(total, play).some(({ id: owned }) => owned === item.id));
  }

  const nameable = (id, total, play, every) => id === "guide" || owns(id, total, play?.seen ?? [], every);

  // 子どもが付けた名前（なければ おとなメニューの名前）。どちらもなければ ""
  function givenName(id, play, settings = {}) {
    const entry = play?.names?.[id];
    if (entry?.v) return entry.v;
    if (id === "guide") return settings.guideName || "";
    if (id === "kitten") return settings.catName || "";
    return "";
  }

  // 表示する名前：付けた名前 → しゅるいの名前
  function displayName(id, play, settings = {}) {
    return givenName(id, play, settings) || (id === "guide" ? "まほうしょうじょ" : findNakama(id)?.name ?? "");
  }

  function equippedNudges(id, total, play) {
    const equipped = equippedWear(id, total, play);
    return Object.fromEntries(Object.entries(play.wear?.[id]?.nudge ?? {}).filter(([slot, entry]) =>
      equipped[slot] && (!hasId(entry?.item) || entry.item === equipped[slot]) && validNudge(entry)));
  }

  function validNudge(value) {
    return Boolean(value && Number.isFinite(value.dx) && Number.isFinite(value.dy) && Number.isFinite(value.s)
      && Math.abs(value.dx) <= 0.08 && Math.abs(value.dy) <= 0.08 && value.s >= 0.8 && value.s <= 1.25);
  }

  const bondNames = ["ともだち", "なかよし", "だいなかよし", "しんゆう"];
  function bondLevel(id, stamps, seen = []) {
    const count = id === "kitten" ? new Set(stamps.map(({ date }) => date)).size
      : stamps.filter((stamp) => stamp.buddy === id || stamp.friend === id).length;
    const level = collection.bondSteps.reduce((highest, step, index) =>
      count >= step || seen.includes(`bond:${id}:${index + 1}`) ? index + 1 : highest, 1);
    return { count, level, name: bondNames[level - 1], kira: level === collection.bondSteps.length };
  }

  function medalKey(id, icon) {
    const { medalKeys } = collection;
    return medalKeys.find(({ ids }) => ids?.includes(id))
      ?? medalKeys.find(({ icons }) => icons?.some((symbol) => symbol.replace(/\uFE0F/g, "") === icon.replace(/\uFE0F/g, "")))
      ?? medalKeys.find(({ key }) => key === "other");
  }

  function specialDeliveries(stamps, play) {
    const candidates = specialFriends.filter(({ id, ready }) => ready && !play.seen.includes(id));
    if (!candidates.length) return [];
    const counts = new Map();
    for (const { challengeId, icon = "" } of stamps ?? []) {
      const { key } = medalKey(challengeId, icon);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return candidates.filter(({ special }) =>
      (special.master && play.kuku.master) || (counts.get(special.key) ?? 0) >= special.count)
      .map(({ id, name, emoji, hello }) => ({ id, kind: "special", nakama: id, name, emoji, hello }));
  }

  function medals(stamps, seen = []) {
    const groups = new Map();
    for (const { challengeId: id, icon, label } of stamps) {
      if (!groups.has(id)) groups.set(id, { id, icon, label, count: 0, rule: medalKey(id, icon) });
      groups.get(id).count++;
    }
    for (const entry of seen) {
      const saved = /^medal:(.+):(1|10|30|60)$/.exec(entry);
      if (!saved || groups.has(saved[1])) continue;
      const id = saved[1];
      groups.set(id, { id, icon: "", label: "チャレンジ", count: 0, rule: medalKey(id, "") });
    }
    return [...groups.values()].map(({ rule, ...entry }) => {
      const steps = rule.steps ?? collection.medalSteps;
      const attained = steps.filter((step) => entry.count >= step || seen.includes(`medal:${entry.id}:${step}`));
      return { ...entry, key: rule.key, attained, step: attained.at(-1) ?? 0 };
    });
  }

  function matchingStyle(total, play, every) {
    const { outfit, buddy, friend } = equippedLook(total, play, every);
    const { set } = collection.outfits.find(({ id }) => id === outfit);
    const wearers = [friend, buddy, "kitten"].filter((id) => id !== "none" &&
      Object.values(equippedWear(id, total, play)).some((id) => findAccessory(id)?.set === set));
    return wearers.length ? { set, wearers } : null;
  }

  function collectionLetters(play, challenges = []) {
    const ordinary = Object.values(play.letters ?? {}).map((letter) => ({ ...letter, date: letter.id }));
    const graduation = challenges.filter(({ graduatedOn }) => graduatedOn).map((challenge) => letters.graduation(challenge));
    return [...ordinary, ...graduation].sort((a, b) => compareId(b.date, a.date) || compareId(b.id, a.id));
  }

  function progressDeliveries(stamps, play, every) {
    const seen = play.seen;
    const match = matchingStyle(stamps.length, play, every);
    const owned = new Set(ownedAccessories(stamps.length, play).map(({ id }) => id));
    const gifts = [];
    const accessories = new Set();
    for (const medal of medals(stamps, seen)) {
      const fresh = medal.attained.map((step) => `medal:${medal.id}:${step}`).filter((id) => !seen.includes(id));
      if (!fresh.length) continue;
      const item = medalAccessory(medal.key);
      const accessory = item && !accessories.has(item.id) && !owned.has(item.id) ? item : null;
      if (accessory) accessories.add(accessory.id);
      const id = fresh.at(-1);
      gifts.push({ id, kind: "medal", medal, name: medal.label, emoji: medalSymbol(medal.step), accessory: accessory?.id,
        seen: [...fresh, ...(accessory ? ["acc:" + accessory.id, "medal-item:" + accessory.id] : [])] });
    }
    for (const { id } of ownedNakama(stamps.length, seen, every)) {
      const { level, name, kira } = bondLevel(id, stamps, seen);
      const marker = `bond:${id}:${level}`;
      if (level > 1 && !seen.includes(marker)) {
        gifts.push({ id: marker, kind: "bond", nakama: id, name, emoji: kira ? "✦" : "♥" });
      }
    }
    if (match && !seen.includes("match:" + match.set)) {
      gifts.push({ id: "match:" + match.set, kind: "match", name: "おそろい", emoji: "✨" });
    }
    return gifts;
  }

  const medalSymbol = (step) => ({ 1: "💮", 10: "🥉", 30: "🥈", 60: "🥇" })[step] ?? "";
  const medalAccessory = (key) => collection.accessories.find(({ from }) => from.type === "medal" && from.key === key);

  function polishedAccessories(stamps, play) {
    return new Set(medals(stamps, play.seen).filter(({ step }) => step >= 30)
      .map(({ key }) => medalAccessory(key)?.id).filter(Boolean));
  }

  function newDeliveries(total, play, stamps, every, challenges) {
    const seen = play.seen;
    const { gems, effects } = kukuTreasures(play.kuku);
    const friends = girls.filter((girl) => total >= nakamaArrival(girl, every) && pairReady(girl)
        && pairFor(girl).some(({ id }) => !seen.includes(id)))
      .map((girl) => ({ id: girl.id, kind: "nakama", nakama: girl.id, partner: girl.partner,
        name: girl.name, emoji: girl.emoji, seen: [girl.id, girl.partner] }));
    const { boxes: catalog, obtained, opened } = chestProgress(play);
    const boxes = catalog.filter(({ number }) => total >= chestArrival(number, every)
      && !opened.has(number) && obtained.size < catalog.length)
      .map(({ number, accessory }) => ({
        id: `chest:${number}`, kind: "chest", number, accessory: accessory.id, name: accessory.name, emoji: accessory.emoji,
        seen: [`chest:${number}`, ...(!obtained.has(accessory.id) ? [`acc:${accessory.id}`] : [])],
      }));
    return [
      ...specialDeliveries(stamps, play),
      ...friends,
      ...boxes,
      ...unlockedItems(total, seen),
      ...(stamps ? progressDeliveries(stamps, play, every) : []),
      ...(stamps || challenges ? collectionLetters(play, challenges).map((letter) =>
        ({ id: "letter:" + letter.id, kind: "letter", letter, name: "おてがみ", emoji: letter.emoji ?? "✉️" })) : []),
      ...gems.map(({ dan }) => ({ id: `gem:${dan}`, name: `${dan}の だんの ほうせき`, kind: "gem", emoji: "💎" })),
      ...effects.map((item) => ({ ...item, id: `effect:${item.id}`, effect: item.id, kind: "effect" })),
    ].filter(({ id, kind }) => kind === "nakama" || kind === "chest" || !seen.includes(id));
  }

  function stampDeliveries(stamps, stamp, play, previousTotal = stamps.length - 1, every) {
    const before = stamps.filter(({ id }) => id !== stamp.id);
    const beforePlay = stamp.kukuStage === "master" ? { ...play, kuku: { ...play.kuku, master: false } } : play;
    const previous = new Set(newDeliveries(previousTotal, beforePlay, before, every).map(({ id }) => id));
    return newDeliveries(stamps.length, play, stamps, every)
      .filter((item) => item.kind === "letter" ? item.letter.stampAt === stamp.at : !previous.has(item.id));
  }

  // markSeen が受けつける id（届きものの中身と、はじめの案内）
  function seenCandidates(total, play, stamps, every, challenges) {
    const ids = new Set(newDeliveries(total, play, stamps, every, challenges).flatMap((item) => item.seen ?? [item.id]));
    if (!play.seen.includes("welcome:2")) ids.add("welcome:2");
    return ids;
  }

  // はじめの案内で紹介する子（はじまりの3びきのうち、まだ紹介していない子）
  function welcomeNakama(play) {
    if (play.seen.includes("welcome:2")) return [];
    return collection.nakama.filter((friend) => friend.series === "start" && !friend.always && !play.seen.includes(friend.id));
  }

  function kukuTreasures(kuku) {
    const gems = collection.gems.filter(({ dan }) => kuku.level[dan - 1] === 3);
    const crowns = gems.filter(({ dan }) => kuku.best[dan - 1] !== null && kuku.best[dan - 1] <= 45);
    const effects = collection.effects.filter((effect) => effect.master ? kuku.master : gems.length >= effect.gems);
    return { gems, crowns, effects, master: kuku.master };
  }

  function availableLook(total, play, every) {
    const owned = ownedNakama(total, play.seen, every);
    return {
      outfit: ["base", ...unlockedItems(total, play.seen).map(({ id }) => id)],
      // いっしょに あるける：持っている どうぶつ全部（こねこは いつも いっしょなので選ばない）
      buddy: ["none", ...owned.filter(({ kind, always }) => kind === "creature" && !always).map(({ id }) => id)],
      friend: ["none", ...owned.filter(({ kind }) => kind === "girl").map(({ id }) => id)],
      effect: ["none", ...kukuTreasures(play.kuku).effects.map(({ id }) => id)],
    };
  }

  function equippedLook(total, play, every) {
    return Object.fromEntries(Object.entries(availableLook(total, play, every)).map(([key, values]) =>
      [key, values.includes(play.look[key]) ? play.look[key] : values[0]]));
  }

  function plazaBackgrounds(total) {
    return maps.slice(0, Math.min(maps.length, pageForStamp(total + 1) + 1));
  }

  function plazaScene(total, play, every) {
    const ids = ["guide", ...ownedNakama(total, play.seen, every).map(({ id }) => id)];
    const saved = new Map(readPlazaItems(play.plaza?.items).map((item) => [item.id, item]));
    const columns = Math.min(6, Math.ceil(Math.sqrt(ids.length * 1.6)));
    const rows = Math.ceil(ids.length / columns);
    const items = ids.map((id, index) => saved.get(id) ?? {
      id, x: ((index % columns) + 0.5) * 100 / columns,
      y: rows === 1 ? 78 : 42 + Math.floor(index / columns) * 48 / (rows - 1), s: 1,
    });
    const backgrounds = plazaBackgrounds(total);
    return { ...play.plaza, bg: backgrounds.some(({ id }) => id === play.plaza?.bg) ? play.plaza.bg : backgrounds[0].id, items };
  }

  function plazaPoint({ x, y }, dx, dy, width = 100, height = 100) {
    return { x: clamp(x + dx * 100 / width, 0, 100), y: clamp(y + dy * 100 / height, 0, 100) };
  }

  function dressStatus(limit, dress, date = dayString()) {
    const sec = dress?.date === date ? dress.sec : 0;
    const remaining = limit ? Math.max(0, limit * 60 - sec) : Infinity;
    return { sec, remaining, resting: remaining === 0, warning: remaining > 0 && remaining <= 120 };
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

  // なかまの わく（正方形の絵）：横 1＋左右の よゆう ： 縦 1＋上の よゆう
  const frameAspect = (1 + 2 * collection.frame.side) / (1 + collection.frame.top);

  function buddyClearance(map, width, height, diameter) {
    return rectangleClearance(map, map.buddy, width, height, diameter, frameAspect);
  }

  const [girlWidth, girlHeight] = girls[0].size;
  const girlAspect = girlWidth * (1 + 2 * collection.frame.side) / (girlHeight + girlWidth * collection.frame.top);

  function friendClearance(map, width, height, diameter) {
    return rectangleClearance(map, map.friend, width, height, diameter, girlAspect);
  }

  // ゴールの かげ絵は「上から◯%」で置くので、下からの位置に直して測る
  function goalRectangle(map, width, height) {
    const { left, top, width: size } = map.goal;
    return { left, bottom: 100 - top - size * width / height / girlAspect, width: size };
  }

  function goalClearance(map, width, height, diameter) {
    return rectangleClearance(map, goalRectangle(map, width, height), width, height, diameter, girlAspect);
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
    challengesInOrder, activeChallenge, remainingForDay, makeStamp, rewardsInOrder, nextReward, validThanksNote,
    mapPage, pageForStamp, bookMaps, rectangleClearance, mascotClearance, createPinGate,
    specialChallenge, proofTypes, defaultPlay, readPlay, mergePlay, pendingKey, unlockedItems, newDeliveries,
    todayTodos, todoStatus, validTodoLabel, validTodoWhen, validTodoDays,
    kukuTreasures, availableLook, equippedLook, gameNames, gameTurns, stampsOnDay,
    validName, wearSlots, findNakama, findAccessory, nakamaArrival, chestArrival, chests, chestAt, goalNakama,
    ownedNakama, waitingNakama, nextNakama, ownedAccessories, equippedWear, canWear, nameable, givenName, displayName,
    seenCandidates, welcomeNakama, frameAspect, buddyClearance, friendClearance, goalRectangle, goalClearance,
    chestOptions, chestOpened, bondLevel, medals, medalSymbol, polishedAccessories, matchingStyle, equippedNudges,
    validNudge, stampDeliveries, specialDeliveries, collectionLetters, zukanMembers,
    plazaScene, plazaBackgrounds, plazaSizes, readPlazaItems, plazaPoint, photoLimit, dressStatus,
  };
  if (commonJs) module.exports = api;
  else root.StampLogic = api;
})(globalThis);

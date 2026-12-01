(function () {
  "use strict";

  const logic = window.StampLogic;
  const store = window.StampStore;
  const buffered = new Map();
  const writing = new Map();
  const flushAfterWrite = new Set();
  let saved = { date: null, sec: 0 };
  let era;
  let minutes = 15;
  let activity = null;
  let last = null;
  let previous;

  function status() {
    const date = logic.dayString();
    const sec = Math.max(saved.date === date ? saved.sec : 0, writing.get(date)?.projected ?? 0)
      + Math.floor((buffered.get(date) ?? 0) / 1000);
    return logic.dressStatus(minutes, { date, sec }, date);
  }

  function remember(dress) {
    if (dress.date && (!saved.date || dress.date > saved.date || (dress.date === saved.date && dress.sec >= saved.sec))) saved = dress;
  }

  function flush(all = false) {
    for (const [date, ms] of buffered) {
      const sec = Math.floor(ms / 1000);
      if (!sec || (!all && sec < 60)) continue;
      if (writing.has(date)) {
        if (all) flushAfterWrite.add(date);
        continue;
      }
      buffered.set(date, ms - sec * 1000);
      const write = { projected: (saved.date === date ? saved.sec : 0) + sec };
      writing.set(date, write);
      const onDate = new Date(date + "T12:00:00");
      let completed = false;
      void store.addDressTime(sec, onDate, era ?? null).then((result) => {
        if (result && writing.get(date) === write) {
          remember(result);
          completed = true;
        }
      }).catch(() => {
        if (writing.get(date) === write) buffered.set(date, (buffered.get(date) ?? 0) + sec * 1000);
      }).finally(() => {
        if (writing.get(date) !== write) return;
        writing.delete(date);
        if (flushAfterWrite.delete(date) && completed) flush(true);
      });
    }
  }

  function sample(now) {
    if (last !== null && now >= last) {
      let start = last;
      while (start < now) {
        const instant = new Date(start);
        const date = logic.dayString(instant);
        const midnight = +new Date(instant.getFullYear(), instant.getMonth(), instant.getDate() + 1);
        const elapsed = Math.min(now, midnight) - start;
        const current = (buffered.get(date) ?? 0);
        const used = Math.max(saved.date === date ? saved.sec : 0, writing.get(date)?.projected ?? 0) * 1000 + current;
        const available = minutes ? Math.max(0, minutes * 60_000 - used) : elapsed;
        buffered.set(date, current + Math.min(elapsed, available));
        start = Math.min(now, midnight);
      }
    }
    last = now;
  }

  function track(nextActivity, state) {
    const now = Date.now();
    if (last !== null) sample(now);
    if (era !== state.play.eraAt) {
      era = state.play.eraAt;
      saved = state.play.dress;
      buffered.clear();
      writing.clear();
      flushAfterWrite.clear();
    } else remember(state.play.dress);
    minutes = state.settings.dressMinutes;
    const before = activity;
    activity = nextActivity;
    if (!activity || document.hidden) last = null;
    else last ??= now;
    const value = status();
    if (before && before !== activity) flush(true);
    previous = value;
    return value;
  }

  function tick() {
    if (!activity) return;
    sample(Date.now());
    if (document.hidden) last = null;
    const value = status();
    flush(value.resting || document.hidden);
    if (previous?.warning !== value.warning || previous?.resting !== value.resting) {
      previous = value;
      window.StampUI?.renderCurrent();
    }
  }

  setInterval(() => { if (!document.hidden) tick(); }, 1000);
  document.addEventListener("visibilitychange", tick);
  window.addEventListener("pagehide", () => { tick(); flush(true); });
  window.StampDressTime = { track, status };
})();

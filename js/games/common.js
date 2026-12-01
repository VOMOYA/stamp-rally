(function (root) {
  "use strict";

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function button(className, label, action) {
    const node = element("button", className, label);
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  }

  function art({ image, emoji, backup }, className = "") {
    const tile = element("span", `stamp-game-art ${className}`);
    tile.setAttribute("aria-hidden", "true");
    const fallback = element("span", "stamp-game-emoji", emoji);
    tile.append(fallback);
    if (image) {
      const picture = element("img");
      picture.alt = "";
      picture.draggable = false;
      picture.addEventListener("load", () => tile.classList.add("has-picture"));
      picture.addEventListener("error", () => {
        if (backup && picture.getAttribute("src") !== backup) picture.src = backup;
        else picture.remove();
      });
      tile.append(picture);
      picture.src = image;
    }
    return tile;
  }

  function cast(state) {
    const { StampCollection: collection, StampLogic: logic, StampMaps: { maps } } = root;
    const total = state.stamps.length;
    const unlocked = logic.availableLook(total, state.play, state.settings?.nakamaEvery).buddy;
    const { outfit } = logic.equippedLook(total, state.play);
    const base = collection.outfits[0];
    const dressed = collection.outfits.find((item) => item.id === outfit) ?? base;
    const mapIndex = Math.min(maps.length - 1, logic.pageForStamp(total));
    return {
      guide: { ...dressed, backup: base.image, emoji: "🧚" },
      buddies: collection.buddies.filter(({ id, always }) => always || unlocked.includes(id)),
      maps: maps.slice(0, mapIndex + 1),
    };
  }

  function shuffle(items, random = Math.random) {
    const shuffled = [...items];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const other = Math.floor(random() * (index + 1));
      [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
    }
    return shuffled;
  }

  const starsFor = (score, second, third) => score >= third ? 3 : score >= second ? 2 : 1;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  function starsText(score) {
    const stars = clamp(Math.trunc(score), 0, 3);
    return "★".repeat(stars) + "☆".repeat(3 - stars);
  }

  // Accumulate play time across visibility and clock-source changes.
  function makeClock(screenTime, audioTime = () => null) {
    let elapsed = 0;
    let lastScreen = screenTime();
    let lastAudio = audioTime();
    let running = false;

    function sample() {
      const screen = screenTime();
      const audio = audioTime();
      if (running) {
        elapsed += Math.max(0, audio !== null && lastAudio !== null ? audio - lastAudio : screen - lastScreen);
      }
      lastScreen = screen;
      lastAudio = audio;
      return elapsed;
    }

    return {
      now: sample,
      pause() { sample(); running = false; },
      resume() { sample(); running = true; },
    };
  }

  function unlockSound(enabled) {
    if (enabled) root.StampCelebrate.unlockAudio();
  }

  // The celebration synthesizer plays all notes. Rhythm needs an audio clock of its own.
  function openAudioClock() {
    try {
      const Context = root.AudioContext ?? root.webkitAudioContext;
      if (!Context) return null;
      const audio = new Context();
      const resume = () => {
        if (audio.state !== "running") void audio.resume().catch(() => {});
      };
      resume();
      return {
        context: audio,
        now: () => audio.state === "running" ? audio.currentTime : null,
        resume,
        close: () => { void audio.close().catch(() => {}); },
      };
    } catch {
      return null;
    }
  }

  function run(host, options, duration, setup) {
    const { signal, sound, audioClock } = options;
    if (signal.aborted) return Promise.resolve(null);

    return new Promise((resolve) => {
      const live = new AbortController();
      const listening = { signal: live.signal };
      const clock = makeClock(() => performance.now() / 1000, () => audioClock?.now() ?? null);
      const screen = element("div", "stamp-game-run");
      const hud = element("div", "stamp-game-hud");
      const status = element("p", "stamp-game-status");
      status.setAttribute("role", "status");
      const timer = element("p", "stamp-game-timer");
      const area = element("div", "stamp-game-area");
      const pausePanel = element("div", "stamp-game-pause");
      const resumeButton = button("stamp-game-button", "つづける", resume);
      pausePanel.append(element("p", "", "ひとやすみ"), resumeButton);
      pausePanel.hidden = true;
      hud.append(status, timer);
      screen.append(hud, area, pausePanel);
      host.replaceChildren(screen);

      let handlers;
      let active = false;
      let ended = false;
      let animation;
      let lastFrame = 0;
      let lastSeconds;
      let focused;

      function finish(result) {
        if (ended) return;
        ended = true;
        active = false;
        cancelAnimationFrame(animation);
        handlers?.pause?.();
        live.abort();
        resolve(result);
      }

      function setTimer(at) {
        const seconds = Math.ceil(Math.max(0, duration - at));
        if (seconds === lastSeconds) return;
        lastSeconds = seconds;
        timer.textContent = `あと ${seconds}びょう`;
      }

      function tick() {
        if (!active) return;
        const at = clock.now();
        setTimer(at);
        if (at >= duration) {
          finish(handlers.timeout());
          return;
        }
        handlers.update?.(at, at - lastFrame);
        lastFrame = at;
        if (active) animation = requestAnimationFrame(tick);
      }

      function pause() {
        if (ended || !active) return;
        active = false;
        cancelAnimationFrame(animation);
        clock.pause();
        handlers.pause?.();
        focused = area.contains(document.activeElement) ? document.activeElement : handlers.focus;
        hud.inert = true;
        area.inert = true;
        screen.classList.add("is-paused");
        pausePanel.hidden = false;
        resumeButton.focus();
      }

      function resume() {
        if (ended || active || document.hidden) return;
        unlockSound(sound());
        audioClock?.resume();
        hud.inert = false;
        area.inert = false;
        screen.classList.remove("is-paused");
        pausePanel.hidden = true;
        (focused ?? handlers.focus)?.focus({ preventScroll: true });
        lastFrame = clock.now();
        clock.resume();
        handlers.resume?.(lastFrame);
        active = true;
        animation = requestAnimationFrame(tick);
      }

      function playing() {
        return active && !document.hidden && clock.now() < duration;
      }

      handlers = setup({
        area, finish, playing, listening,
        now: clock.now,
        message(text) { if (status.textContent !== text) status.textContent = text; },
        tone(frequency, seconds) {
          if (sound() && active && !document.hidden) root.StampCelebrate.tone(frequency, seconds);
        },
        reveal(node) { node.dataset.gameReveal = ""; node.inert = true; },
        keys(onKey, onRelease) {
          const dialog = host.closest("dialog");
          dialog.addEventListener("keydown", (event) => {
            if (event.altKey || event.ctrlKey || event.metaKey || !playing()) return;
            if (onKey(event.key, event.repeat)) event.preventDefault();
          }, listening);
          if (onRelease) dialog.addEventListener("keyup", (event) => onRelease(event.key), listening);
        },
      });

      signal.addEventListener("abort", () => finish(null), listening);
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) pause();
        else if (!pausePanel.hidden) resumeButton.focus();
      }, listening);
      setTimer(0);
      clock.resume();
      active = true;
      if (document.hidden) pause();
      else {
        handlers.resume?.(0);
        handlers.focus?.focus({ preventScroll: true });
        animation = requestAnimationFrame(tick);
      }
    });
  }

  function showResult(host, outcome, best, format, close) {
    const reveal = host.querySelector("[data-game-reveal]");
    const layout = element("div", "stamp-game-result-layout");
    if (reveal) {
      const recap = element("div", "stamp-game-recap");
      recap.append(reveal);
      layout.append(recap);
    }
    const result = element("div", "stamp-game-result");
    const title = element("h3", "", "おしまい！");
    title.tabIndex = -1;
    const rating = element("p", "stamp-game-stars", starsText(outcome.stars));
    rating.setAttribute("aria-label", `ほし ${outcome.stars}こ`);
    const record = element("strong", "stamp-game-record");
    const news = element("p", "stamp-game-news");
    const notice = element("p", "stamp-game-notice");
    notice.setAttribute("role", "status");
    result.append(title, rating, record, news, notice, button("stamp-game-button", "あそぶに もどる", close));
    layout.append(result);
    host.replaceChildren(layout);
    update(best);
    title.focus();

    function update(oldBest, saved = true, latest = outcome.score) {
      record.textContent = `じぶんの さいこう　${format(Math.max(oldBest ?? 0, saved ? latest : 0))}`;
      if (!saved && oldBest == null) record.textContent = "じぶんの さいこう　まだ";
      news.textContent = saved && outcome.score > (oldBest ?? -1) && outcome.score >= latest ? "しんきろく！" : "";
      notice.textContent = saved ? "" : "きろくを のこせなかったよ";
    }
    return update;
  }

  const common = {
    element, button, art, cast, shuffle, starsFor, starsText, clamp,
    makeClock, unlockSound, openAudioClock, run, showResult,
  };
  if (typeof module === "object" && module.exports) module.exports = common;
  else root.StampGames = { common };
})(globalThis);

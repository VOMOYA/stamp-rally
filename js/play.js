(() => {
  "use strict";

  const { element, button, art, cast, starsText, unlockSound, openAudioClock, showResult } = StampGames.common;
  const store = window.StampStore;
  const logic = window.StampLogic;
  const audio = window.StampSound;
  const ids = ["hide", "cards", "catch", "wand", "rhythm"];
  const noTurns = "シールを はると あそべるよ";
  const format = (id, score) => id === "hide" || id === "cards" ? starsText(score) : `${score}こ`;
  const todaysTurns = (state) => state.settings.games ? logic.gameTurns(state.stamps, state.play.games) : 0;

  let view;
  let current;
  let active;

  function mount(host) {
    host.closest("#view-play")?.classList.add("stamp-play");
    const ticket = element("div", "stamp-play-ticket");
    const dots = element("span", "stamp-play-dots");
    dots.setAttribute("aria-hidden", "true");
    const count = element("strong", "stamp-play-count");
    count.setAttribute("role", "status");
    const ticketTop = element("div", "stamp-play-ticket-top");
    ticketTop.append(element("span", "", "🎮 きょう あそべる かいすう"), dots, count);
    ticket.append(ticketTop, element("p", "stamp-play-hint", "シールを 1こ はると 1かい あそべるよ"));
    const cards = element("ul", "stamp-play-grid");
    const entries = ids.map((id) => {
      const game = StampGames[id];
      const card = element("li", "stamp-play-card");
      card.dataset.game = id;
      const icon = element("span", "stamp-play-icon", game.icon);
      icon.setAttribute("aria-hidden", "true");
      const record = element("p", "stamp-play-best");
      const control = button("stamp-game-button", "あそぶ", () => {
        if (!current.settings.games) return;
        if (todaysTurns(current) > 0) open(id, control);
        else location.hash = "today";
      });
      card.append(icon, element("h2", "stamp-play-name", game.label), record, control);
      cards.append(card);
      return { id, control, record };
    });
    const disabled = element("p", "stamp-play-disabled", "ミニゲームは おやすみ");
    host.replaceChildren(ticket, cards, disabled);
    return { host, ticket, dots, count, cards, entries, disabled };
  }

  function render(host, state) {
    current = state;
    if (view?.host !== host) view = mount(host);
    view.ticket.hidden = view.cards.hidden = !state.settings.games;
    view.disabled.hidden = state.settings.games;
    if (!state.settings.games) {
      close();
      return;
    }

    const date = logic.dayString();
    const games = state.play.games;
    const turns = todaysTurns(state);
    const slots = Math.min(11, Math.max(5, turns + (games.date === date ? games.used : 0)));
    view.dots.textContent = "● ".repeat(Math.min(slots, turns)) + "○ ".repeat(Math.max(0, slots - turns));
    view.count.textContent = `あそべる ${turns}かい`;
    for (const { id, control, record } of view.entries) {
      const score = games.best[id];
      record.textContent = `さいこう ${score == null ? "まだ" : format(id, score)}`;
      control.textContent = turns ? "あそぶ" : noTurns;
      control.classList.toggle("stamp-game-button-help", !turns);
      control.setAttribute("aria-label", `${StampGames[id].label}　${control.textContent}`);
    }
    if (active?.phase === "intro") active.start.disabled = !turns;
  }

  function close(restoreFocus = true) {
    if (!active) return;
    const session = active;
    active = null;
    session.controller.abort();
    audio.setScene(null);
    session.audioClock?.close();
    session.audioClock = null;
    if (session.dialog.open) session.dialog.close();
    session.dialog.remove();
    if (restoreFocus) session.trigger.focus({ preventScroll: true });
  }

  function open(id, trigger) {
    if (active) return;
    const game = StampGames[id];
    const dialog = element("dialog", "stamp-game-dialog");
    dialog.lang = "ja";
    const heading = element("h2", "stamp-game-title", `${game.icon}　${game.label}`);
    heading.id = "stamp-game-title";
    dialog.setAttribute("aria-labelledby", heading.id);
    const bar = element("header", "stamp-game-bar");
    bar.append(heading, button("stamp-game-button stamp-game-quit", "やめる", () => close()));
    const body = element("div", "stamp-game-body");
    dialog.append(bar, body);
    document.body.append(dialog);

    const session = { phase: "intro", dialog, body, trigger, controller: new AbortController(), audioClock: null };
    active = session;
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      close();
    });
    dialog.addEventListener("close", () => {
      if (active === session) close();
    });

    const intro = element("div", "stamp-game-intro");
    const pictures = cast(current);
    const image = id === "hide" ? pictures.buddies : [pictures.guide];
    const scene = element("div", "stamp-game-intro-scene");
    scene.append(...image.map((item) => art(item)), element("span", "stamp-game-intro-icon", game.icon));
    const notice = element("p", "stamp-game-notice");
    notice.setAttribute("role", "status");
    const start = button("stamp-game-button", "スタート", () => begin(session, id, notice));
    session.start = start;
    const speech = element("p", "character-speech", "");
    speech.setAttribute("role", "status");
    speech.hidden = true;
    session.speech = speech;
    bar.after(speech);
    intro.append(scene, element("p", "stamp-game-instructions", game.instructions),
      element("p", "stamp-game-keys", game.keys), notice, start);
    body.append(intro);
    dialog.showModal();
    audio.setScene(id === "rhythm" ? null : `game-${id}`);
    start.focus();
  }

  async function refresh() {
    try {
      return await window.StampUI.refresh();
    } catch {
      return null;
    }
  }

  async function begin(session, id, notice) {
    if (active !== session || session.phase !== "intro" || !todaysTurns(current)) return;
    session.phase = "starting";
    session.start.disabled = true;
    notice.textContent = "まってね";
    const sound = () => current.settings.sound;
    unlockSound(sound());
    if (id === "rhythm") session.audioClock = openAudioClock();

    let started;
    try {
      started = await store.startGame(id);
    } catch {
      if (active === session) resetIntro(session, notice, "はじめられなかったよ。もういちど おしてね");
      return;
    }
    if (active !== session) {
      if (started) void refresh();
      return;
    }
    if (!started) {
      resetIntro(session, notice, noTurns);
      void refresh();
      return;
    }

    session.phase = "playing";
    session.speech.textContent = audio.speak("hero", "gameStart", "いっしょに あそぼう！");
    session.speech.hidden = false;
    void refresh();
    let outcome;
    try {
      outcome = await StampGames[id].start(session.body, {
        cast: cast(current), signal: session.controller.signal, sound, audioClock: session.audioClock,
      });
    } catch {
      if (active === session) {
        session.body.replaceChildren(element("p", "stamp-game-notice", "あそべなかったよ"));
        session.dialog.querySelector(".stamp-game-quit").focus();
      }
    }
    if (active === session) {
      session.audioClock?.close();
      session.audioClock = null;
    }
    if (!outcome) return;

    if (active === session) {
      const cleared = outcome.stars >= 2;
      if (cleared) audio.playJingle("clear", () => window.StampCelebrate.chime(true));
      session.speech.textContent = audio.speak("hero", cleared ? "gameClear" : "gameTry",
        cleared ? "やったね！" : "いっしょに あそべて たのしかったよ");
    }
    const before = current.play.games.best[id];
    const update = active === session && showResult(session.body, outcome, before, (score) => format(id, score), () => close());
    let saved = false;
    try {
      saved = await store.gameResult(id, outcome.score);
    } catch {
      // Keep the stars visible even if the shared record is temporarily unavailable.
    }
    if (!saved) {
      if (active === session) update(before, false);
      return;
    }
    const latest = await refresh();
    if (active === session) update(before, true, latest?.play.games.best[id] ?? outcome.score);
  }

  function resetIntro(session, notice, message) {
    session.audioClock?.close();
    session.audioClock = null;
    session.phase = "intro";
    session.start.disabled = !todaysTurns(current);
    notice.textContent = message;
    (session.start.disabled ? session.dialog.querySelector(".stamp-game-quit") : session.start).focus();
  }

  window.StampViews ??= {};
  window.StampViews.play = { render, leave: () => close(false) };
})();

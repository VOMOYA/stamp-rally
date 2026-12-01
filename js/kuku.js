(function () {
  "use strict";

  const { stages, rowModes, createAttempt } = window.StampKukuData;
  const logic = window.StampLogic;
  const store = window.StampStore;
  const collection = window.StampCollection;
  const celebrate = window.StampCelebrate;
  const ui = () => window.StampUI;

  let host;
  let state;
  let selected = 1;
  let round;
  let feedbackTimer;
  let clock;

  function label({ dan, mode }) {
    return dan ? `${dan}の だん ${stages[mode].name}` : stages[mode].name;
  }

  function remaining() {
    const challenge = logic.specialChallenge("kuku", state.settings);
    return logic.remainingForDay(challenge, state.stamps, logic.dayString());
  }

  const noMoreStamps = "きょうの シールは もう もらったよ。つづきは また あした";

  function jewel(dan) {
    const gem = ui().element("span", "kuku-gem");
    gem.style.setProperty("--gem-color", collection.gems[dan - 1].color);
    gem.setAttribute("role", "img");
    gem.setAttribute("aria-label", `${dan}の だんの ほうせき`);
    return gem;
  }

  function showChooser(focus) {
    const { element, button } = ui();
    const { level, review, master } = state.play.kuku;
    const { gems, crowns } = logic.kukuTreasures(state.play.kuku);
    const left = remaining();
    const cap = state.settings.kukuPerDay;
    const day = logic.dayString();
    const reviewDone = review === day || state.stamps.some((stamp) => stamp.date === day && stamp.kukuStage === "review");
    const previousDan = Number(document.activeElement?.dataset.kukuDan);
    const chooser = element("div", "kuku-chooser");
    const stampLine = element("p", "kuku-stamp-line", cap === 0 ? "きょうの シールは おやすみ"
      : `きょうの シール  ${"★".repeat(cap - left)}${"☆".repeat(left)}  ${left ? `あと ${left}こ もらえるよ` : "ぜんぶ もらったよ"}`);
    const rows = element("div", "kuku-rows");
    const rowButtons = level.map((step, i) => {
      const dan = i + 1;
      const row = button("kuku-row", "", () => {
        selected = dan;
        showChooser("row");
      });
      row.dataset.kukuDan = String(dan);
      row.setAttribute("aria-label", `${dan}の だん、3つの うち ${step}つ クリア`);
      row.setAttribute("aria-pressed", String(dan === selected));
      const marks = element("span", "kuku-row-marks");
      if (gems.some((gem) => gem.dan === dan)) marks.append(jewel(dan));
      if (crowns.some((crown) => crown.dan === dan)) {
        marks.append(element("span", "kuku-crown", "👑"));
        row.setAttribute("aria-label", `${dan}の だん、ほうせきと おうかん`);
      }
      row.append(element("span", "kuku-row-label", `${dan}の だん`),
        element("span", "kuku-row-progress", "●".repeat(step) + "○".repeat(3 - step)), marks);
      return row;
    });
    rows.append(...rowButtons);

    function option(stage, detail, locked = false) {
      const name = stage.dan ? stages[stage.mode].name : label(stage);
      const tile = button("kuku-option", "", () => start(stage));
      tile.append(element("strong", "", name), element("span", "", detail));
      tile.disabled = locked;
      return tile;
    }

    const levelNow = level[selected - 1];
    const modes = element("div", "kuku-modes");
    const modeButtons = rowModes.map((mode, i) => {
      const locked = i > levelNow;
      const detail = i < levelNow ? "✓ クリア" : locked
        ? `🔒 ${stages[rowModes[i - 1]].name}の あと` : "→ つぎは これ";
      const tile = option({ dan: selected, mode }, detail, locked);
      tile.classList.toggle("kuku-next-mode", i === levelNow);
      return tile;
    });
    modes.append(...modeButtons);
    const extra = element("div", "kuku-extra");
    const canReview = level.some(Boolean);
    extra.append(
      option({ mode: "review" }, !canReview ? "🔒 あがりを 1つ クリアで ひらく"
        : reviewDone ? "きょうの シールは もらったよ" : "シールは 1にち 1かい", !canReview),
      option({ mode: "master" }, master ? "✓ ククマスター" : gems.length < 9
        ? "🔒 ほうせき 9こで ひらく" : "20もんに チャレンジ", gems.length < 9),
    );
    chooser.append(stampLine, rows, element("h2", "", `${selected}の だん`), modes, extra);
    host.replaceChildren(chooser);
    if (focus === "row" || previousDan) rowButtons[(focus === "row" ? selected : previousDan) - 1].focus();
  }

  function stopRound() {
    clearTimeout(feedbackTimer);
    clearInterval(clock);
    round = null;
  }

  function chooseAgain() {
    stopRound();
    showChooser("row");
  }

  function start(stage) {
    const { element, button } = ui();
    stopRound();
    const attempt = createAttempt(stage, state.play.kuku.level);
    if (!attempt.total) return;
    if (state.settings.sound) celebrate.unlockAudio();
    const arena = element("section", "kuku-arena");
    const heading = element("div", "kuku-arena-heading");
    const title = element("h2", "", label(stage));
    const time = element("span", "kuku-time");
    time.hidden = !stages[stage.mode].timed;
    heading.append(title, time, button("map-button kuku-quit", "やめる", chooseAgain));
    const progress = element("div", "kuku-progress");
    progress.setAttribute("role", "progressbar");
    progress.setAttribute("aria-label", "すすみぐあい");
    progress.setAttribute("aria-valuemin", "0");
    progress.setAttribute("aria-valuemax", String(attempt.total));
    const marks = Array.from({ length: attempt.total }, () => element("i"));
    progress.append(...marks);
    const hearts = element("div", "kuku-hearts");
    const score = element("div", "kuku-score");
    score.append(progress, hearts);

    const equation = element("div", "kuku-equation");
    equation.tabIndex = -1;
    const operands = element("span");
    const answer = element("span", "kuku-answer");
    equation.append(operands, answer);
    const keypad = element("div", "kuku-keypad");
    for (let n = 1; n <= 9; n += 1) keypad.append(button("kuku-key", String(n), () => type(String(n))));
    keypad.append(button("kuku-key kuku-key-word", "けす", erase),
      button("kuku-key", "0", () => type("0")),
      button("kuku-key kuku-key-word kuku-primary", "こたえる", submit));

    const guide = element("div", "kuku-guide");
    const image = element("img");
    image.alt = "";
    image.width = 628;
    image.height = 900;
    const outfitName = element("span", "kuku-outfit-name");
    const reading = element("p", "kuku-reading");
    reading.setAttribute("role", "status");
    const speech = element("p", "character-speech", window.StampSound.speak("hero", "kukuStart", "ククを はじめよう！"));
    speech.setAttribute("role", "status");
    guide.append(image, outfitName, reading, speech);
    const dots = element("div", "kuku-dots");
    dots.setAttribute("role", "img");
    const next = button("map-button kuku-primary kuku-next", "つぎへ", advance);
    arena.append(heading, score, equation, guide, keypad, dots, next);
    host.replaceChildren(arena);

    round = { stage, attempt, started: performance.now(), time, progress, marks, hearts, equation,
      operands, answer, keypad, image, outfitName, reading, speech, dots, next };
    updateOutfit();
    if (!time.hidden) {
      showTime();
      clock = setInterval(showTime, 250);
    }
    showQuestion();
    equation.focus();
  }

  function showTime() {
    round.time.textContent = `⏱ ${Math.floor((performance.now() - round.started) / 1000)}びょう`;
  }

  function updateOutfit() {
    const look = logic.equippedLook(state.stamps.length, state.play, state.settings.nakamaEvery);
    const outfit = collection.outfitImage(round.image, look.outfit);
    round.outfitName.textContent = outfit.name;
  }

  function showProgress() {
    const { attempt, progress, marks, hearts } = round;
    marks.forEach((mark, i) => mark.classList.toggle("kuku-mark-done", i < attempt.right));
    progress.setAttribute("aria-valuenow", String(attempt.right));
    hearts.textContent = "♥".repeat(attempt.hearts) + "♡".repeat(attempt.allowance - attempt.hearts);
    hearts.setAttribute("aria-label", `ハート あと ${attempt.hearts}こ`);
  }

  function showQuestion() {
    const { attempt, operands, answer, keypad, reading, dots, next } = round;
    const { dan, times, reading: chant } = attempt.question;
    round.phase = "question";
    round.input = "";
    operands.textContent = `${dan} × ${times} ＝`;
    answer.textContent = "？";
    answer.className = "kuku-answer";
    reading.textContent = attempt.retrying ? "もういちど やってみよう" : `${chant.split(" ")[0]}…？`;
    keypad.hidden = false;
    dots.hidden = true;
    next.hidden = true;
    showProgress();
  }

  function type(digit) {
    if (round.phase !== "question" || round.input.length === 2) return;
    round.input += digit;
    round.answer.textContent = round.input;
  }

  function erase() {
    if (round.phase !== "question") return;
    round.input = round.input.slice(0, -1);
    round.answer.textContent = round.input || "？";
  }

  function shake(answer) {
    if (celebrate.motion.matches) return;
    answer.animate([{ translate: "0" }, { translate: "-5px" }, { translate: "5px" }, { translate: "0" }],
      { duration: 280 });
  }

  function submit() {
    if (round.phase !== "question") return;
    const { attempt, input, reading, answer, keypad, dots, next } = round;
    const question = attempt.question;
    const correct = attempt.answer(input);
    if (correct === null) {
      shake(answer);
      return;
    }
    showProgress();
    answer.textContent = String(question.answer);
    if (correct) {
      round.phase = "correct";
      reading.textContent = question.reading;
      answer.classList.add("kuku-answer-right");
      if (attempt.done) {
        round.seconds = (performance.now() - round.started) / 1000;
        clearInterval(clock);
      }
      feedbackTimer = setTimeout(advance, 600);
      return;
    }
    round.phase = "wrong";
    answer.classList.add("kuku-answer-near");
    shake(answer);
    reading.textContent = `おしい！ ${question.reading}`;
    round.speech.textContent = window.StampSound.speak("hero", "kukuMiss", "おしい！ もういっかい みてみよう");
    keypad.hidden = true;
    dots.style.setProperty("--dot-columns", String(question.dan));
    dots.setAttribute("aria-label", `${question.dan}この まるが ${question.times}れつ`);
    dots.replaceChildren(...Array.from({ length: question.answer }, () => ui().element("i")));
    dots.hidden = false;
    next.hidden = false;
    next.setAttribute("aria-disabled", "true");
    next.focus();
    feedbackTimer = setTimeout(() => {
      if (round.phase === "wrong") {
        round.phase = "next";
        next.removeAttribute("aria-disabled");
      }
    }, 1500);
  }

  function advance() {
    if (round.phase !== "correct" && round.phase !== "next") return;
    if (round.attempt.done) {
      if (round.attempt.cleared) void saveClear(round);
      else showResult(round, null);
      return;
    }
    const fromWrong = round.phase === "next";
    showQuestion();
    if (fromWrong) round.equation.focus();
  }

  function treasureLine({ newGem, newCrown }, stage) {
    const items = [];
    if (newGem) items.push(`💎 ${stage.dan}の だんの ほうせき`);
    if (newCrown) items.push("👑 はやさの おうかん");
    return items.length ? `${items.join(" と ")}を もらったよ！` : "";
  }

  async function saveClear(current) {
    const { stage, seconds } = current;
    current.phase = "saving";
    current.keypad.hidden = true;
    current.next.hidden = true;
    current.reading.textContent = "きろく しているよ";
    if (state.settings.sound) celebrate.unlockAudio();
    let result;
    try {
      result = await store.kukuClear({ ...stage, seconds, review: stage.mode === "review" });
    } catch {
      if (round === current) showResult(current, null, true);
      return;
    }
    if (round !== current || location.hash !== "#kuku") {
      await ui().refresh();
      return;
    }
    if (result.stamp) {
      const title = document.getElementById("celebration-title");
      const previousTitle = title.textContent;
      const prize = treasureLine(result, stage);
      const mark = prize && ui().element("p", "kuku-shared-prize", prize);
      title.textContent = `${label(stage)} クリア！`;
      if (mark) title.after(mark);
      try {
        await ui().celebrateStamp(result.stamp, { voiceEvent: "kukuClear", message: "クク、クリアだね！" });
      } finally {
        title.textContent = previousTitle;
        if (mark) mark.remove();
      }
      return;
    }
    await ui().refresh();
    if (round === current) {
      window.StampSound.playJingle("clear", () => celebrate.chime(Boolean(result.newGem || result.newCrown)));
      showResult(current, result);
    }
  }

  function showResult(current, result, saveFailed = false) {
    const { element, button } = ui();
    const { stage } = current;
    current.phase = "result";
    const panel = element("section", "kuku-result");
    const title = element("h2", "", saveFailed ? "きろく できなかったよ" : result
      ? `${label(stage)} クリア！` : "あと すこし！ もういちど やってみよう");
    title.tabIndex = -1;
    panel.append(title);
    if (result) {
        const sound = window.StampSound;
        const lines = [sound.select("hero", "kukuClear", "クク、クリアだね！")];
        panel.append(element("p", "character-speech", lines[0].text));
        for (const friend of result.specials ?? []) {
          const tap = sound.select(friend.nakama, "tap");
          if (tap.file) lines.push(tap);
          panel.append(element("p", "character-speech", `${friend.emoji} ${friend.name}「${friend.hello}」`));
          if (tap.text && tap.text !== friend.hello) panel.append(element("p", "character-speech", tap.text));
        }
        if (result.specials?.length) {
          const visit = element("a", "map-button", "あいに いく");
          visit.href = "#dress";
          panel.append(visit);
        }
        sound.voice(...lines);
      const prize = treasureLine(result, stage);
      if (result.newGem) panel.append(jewel(stage.dan));
      if (prize) panel.append(element("p", "kuku-prize", prize));
      panel.append(element("p", "", !state.settings.kukuPerDay ? "きょうの シールは おやすみ"
        : !remaining() ? noMoreStamps : stage.mode === "review"
          ? "おさらいの シールは また あした" : "この ステージは シールを 1かい もらえるよ"));
    }
    panel.append(button("map-button kuku-primary", saveFailed ? "もういちど きろく" : "もういちど",
      saveFailed ? () => void saveClear(current) : () => start(stage)),
    button("map-button", "だんを えらぶ", chooseAgain));
    host.replaceChildren(panel);
    title.focus();
  }

  function onKey(event) {
    if (!round || !host.contains(document.activeElement) || document.querySelector("dialog[open]")
      || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    const { key } = event;
    if (key === "Enter" && document.activeElement === round.next) {
      event.preventDefault();
      if (!event.repeat) advance();
      return;
    }
    if (round.phase !== "question") return;
    const digit = /^Numpad([0-9])$/.exec(event.code)?.[1] ?? key;
    if (/^[0-9]$/.test(digit)) type(digit);
    else if (key === "Backspace") erase();
    else if (key === "Enter" && document.activeElement !== host.querySelector(".kuku-quit")) {
      if (!event.repeat) submit();
    } else return;
    event.preventDefault();
  }

  function render(element, snapshot) {
    if (!host) document.addEventListener("keydown", onKey);
    host = element;
    state = snapshot;
    if (!round) showChooser();
    else updateOutfit();
  }

  function leave() {
    stopRound();
    host?.replaceChildren();
    host = null;
    document.removeEventListener("keydown", onKey);
  }

  window.StampViews ??= {};
  window.StampViews.kuku = { render, leave };
})();

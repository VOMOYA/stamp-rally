(() => {
  "use strict";

  const { element, button, art, starsFor, run } = StampGames.common;
  const pitches = [
    { lane: 0, hz: 261.63 }, { lane: 0, hz: 293.66 },
    { lane: 1, hz: 329.63 }, { lane: 1, hz: 349.23 },
    { lane: 2, hz: 392 }, { lane: 2, hz: 440 },
  ];
  const verse = [[0, 0, 4, 4, 5, 5, 4], [3, 3, 2, 2, 1, 1, 0]];
  const middle = [4, 4, 3, 3, 2, 2, 1];
  const phrases = [...verse, middle, middle, ...verse];
  const beat = .6;
  const countIn = 3;
  const travel = 2;
  const hitWindow = .45;
  const duration = countIn + phrases.length * 8 * beat;

  function start(host, options) {
    return run(host, options, duration, (round) => {
      const stage = element("div", "stamp-rhythm");
      const field = element("div", "stamp-rhythm-field");
      const controls = element("div", "stamp-rhythm-pads");
      const guide = art(options.cast.guide, "stamp-rhythm-guide");
      const line = element("div", "stamp-rhythm-line");
      line.setAttribute("aria-hidden", "true");
      field.append(guide, line);
      const names = ["ひだり", "まんなか", "みぎ"];
      const arrows = ["←", "↓", "→"];
      const keys = ["ArrowLeft", "ArrowDown", "ArrowRight"];
      const pads = names.map((name, lane) => {
        const rail = element("div", "stamp-rhythm-rail");
        rail.dataset.lane = lane;
        rail.setAttribute("aria-hidden", "true");
        field.append(rail);
        const pad = button("stamp-rhythm-pad", undefined, () => hit(lane));
        pad.dataset.lane = lane;
        const cue = element("span", "stamp-rhythm-arrow", arrows[lane]);
        cue.setAttribute("aria-hidden", "true");
        pad.append(cue, element("span", "", name));
        controls.append(pad);
        return pad;
      });
      stage.append(field, controls);
      round.area.append(stage);

      const chart = phrases.flatMap((phrase, measure) => phrase.map((pitch, index) => ({
        ...pitches[pitch],
        time: countIn + (measure * 8 + index) * beat,
        length: index === 6 ? .43 : .22,
      })));
      const litUntil = [0, 0, 0];
      let score = 0;
      let count;

      function hit(lane) {
        if (!round.playing()) return;
        const time = round.now();
        let nearest;
        let distance = Infinity;
        for (const note of chart) {
          if (note.lane !== lane || note.hit) continue;
          const gap = Math.abs(note.time - time);
          if (gap <= hitWindow && gap < distance) {
            nearest = note;
            distance = gap;
          }
        }
        if (!nearest) return;
        nearest.hit = true;
        nearest.node?.remove();
        score += 1;
        litUntil[lane] = time + .23;
        round.tone(nearest.hz, nearest.length);
        round.message(`${distance <= .25 ? "ぴったり！" : "おしい！"}　${score}こ`);
      }

      round.keys((key, repeat) => {
        const arrow = keys.indexOf(key);
        const lane = arrow >= 0 ? arrow : ["a", "s", "d"].indexOf(key.toLowerCase());
        if (lane < 0) return false;
        if (!repeat) hit(lane);
        return true;
      });

      let stopMusic;
      round.message("はじまるよ　3");
      return {
        focus: pads[0],
        resume(elapsed) {
          stopMusic = window.StampSound.startRhythm(options.audioClock?.context, elapsed, beat, countIn, phrases.length);
        },
        pause() { stopMusic?.(); stopMusic = null; },
        update(at) {
          const next = Math.ceil(Math.max(0, countIn - at));
          if (next !== count) {
            count = next;
            if (count) round.message(`はじまるよ　${count}`);
            else if (!score) round.message("せんに きたら おそう　0こ");
          }
          const lineY = line.offsetTop + line.offsetHeight / 2;
          for (const note of chart) {
            const until = note.time - at;
            if (note.hit || until > travel) continue;
            if (until < -hitWindow) {
              note.node?.remove();
              continue;
            }
            if (!note.node) {
              note.node = element("span", "stamp-rhythm-note", "♪");
              note.node.dataset.lane = note.lane;
              note.node.setAttribute("aria-hidden", "true");
              field.append(note.node);
            }
            const y = (1 - until / travel) * lineY - 22;
            note.node.style.transform = `translate3d(-50%, ${y}px, 0)`;
          }
          pads.forEach((pad, lane) => pad.classList.toggle("is-hit", at < litUntil[lane]));
          guide.style.setProperty("--beat-tilt", `${Math.sin(at * Math.PI / beat) * 6}deg`);
        },
        timeout: () => ({ score, stars: starsFor(score, 20, 34) }),
      };
    });
  }

  StampGames.rhythm = {
    label: "おんがく リズム ゲーム",
    icon: "🎵",
    instructions: "きらきらぼしを ひこう。♪ が せんに きたら、おなじ れつを おそう。",
    keys: "← ↓ → でも おせるよ。",
    start,
  };
})();

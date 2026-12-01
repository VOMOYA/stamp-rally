(() => {
  "use strict";

  const { element, button, art, starsFor, run } = StampGames.common;
  const hearts = [
    { color: "ピンク", arrow: "ArrowUp", pitch: 261.63 },
    { color: "みずいろ", arrow: "ArrowRight", pitch: 329.63 },
    { color: "きいろ", arrow: "ArrowDown", pitch: 392 },
    { color: "みどり", arrow: "ArrowLeft", pitch: 523.25 },
  ];
  const randomHeart = () => Math.floor(Math.random() * hearts.length);

  function start(host, options) {
    return run(host, options, 60, (round) => {
      const field = element("div", "stamp-wand-field");
      const guide = art(options.cast.guide, "stamp-wand-guide");
      field.append(guide);
      round.area.append(field);

      const pattern = [randomHeart(), randomHeart()];
      let lit = -1;
      let answered = 0;
      let best = 0;
      let retried = false;
      let showing = true;
      let showAt = .5;
      const result = () => ({ score: best, stars: starsFor(best, 4, 6) });

      const pads = hearts.map(({ color }, index) => {
        const pad = button("stamp-wand-pad", undefined, () => press(index));
        pad.dataset.heart = index;
        pad.setAttribute("aria-label", `${index + 1}　${color}の ハート`);
        pad.setAttribute("aria-disabled", "true");
        pad.append(element("span", "stamp-wand-heart"), element("span", "stamp-wand-number", index + 1));
        field.append(pad);
        return pad;
      });

      function light(index) {
        if (lit === index) return;
        if (lit >= 0) pads[lit].classList.remove("is-lit");
        lit = index;
        guide.classList.toggle("is-cue", lit >= 0);
        if (lit >= 0) {
          pads[lit].classList.add("is-lit");
          round.tone(hearts[lit].pitch, .28);
        }
      }

      function showAgain(text, delay) {
        showing = true;
        answered = 0;
        showAt = round.now() + delay;
        pads.forEach((pad) => pad.setAttribute("aria-disabled", "true"));
        light(-1);
        round.message(text);
      }

      function press(index) {
        if (!round.playing() || showing) return;
        if (pattern[answered] !== index) {
          if (retried) round.finish(result());
          else {
            retried = true;
            showAgain("もういちど みてみよう", .8);
          }
          return;
        }

        round.tone(hearts[index].pitch, .15);
        answered += 1;
        if (answered === pattern.length) {
          best = pattern.length;
          pattern.push(randomHeart());
          showAgain(`できたよ！　${best}こ`, .75);
        } else {
          round.message(`その ちょうし！　${answered} / ${pattern.length}`);
        }
      }

      round.keys((key, repeat) => {
        const index = hearts.findIndex(({ arrow }, position) => key === arrow || key === String(position + 1));
        if (index < 0) return false;
        if (!repeat) press(index);
        return true;
      });

      round.message("みててね");
      return {
        focus: pads[0],
        update(at) {
          if (!showing || at < showAt) return;
          const played = at - showAt;
          const index = Math.floor(played / .75);
          if (index >= pattern.length) {
            showing = false;
            light(-1);
            pads.forEach((pad) => pad.removeAttribute("aria-disabled"));
            round.message(`どうぞ！　${pattern.length}こ`);
          } else {
            round.message("みててね");
            light(played % .75 < .5 ? pattern[index] : -1);
          }
        },
        timeout: result,
      };
    });
  }

  StampGames.wand = {
    label: "まほうの ステッキ",
    icon: "💖",
    instructions: "ハートが ひかる じゅんばんを おぼえて、おなじ じゅんばんで おそう。",
    keys: "1・2・3・4 や ↑ → ↓ ← でも おせるよ。",
    start,
  };
})();

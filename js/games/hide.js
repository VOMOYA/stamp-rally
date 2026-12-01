(() => {
  "use strict";

  const { element, button, art, shuffle, starsFor, run } = StampGames.common;

  function start(host, options) {
    return run(host, options, 45, (round) => {
      const field = element("div", "stamp-hide-field");
      const scene = shuffle(options.cast.maps)[0];
      const background = element("img", "stamp-hide-map");
      background.alt = "";
      background.draggable = false;
      background.src = scene.image;
      field.append(background);

      const counter = element("p", "stamp-hide-count");
      round.area.append(counter, field);
      const friends = shuffle(options.cast.buddies);
      const hiding = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 5);
      const found = [];
      const bushes = [];
      const counterLabel = () => {
        counter.textContent = found.map(({ emoji }) => emoji).join(" ") + " ●".repeat(5 - found.length);
        counter.setAttribute("aria-label", `${found.length}ひき みつけたよ。ぜんぶで 5ひき`);
      };
      const result = () => {
        const stars = starsFor(found.length, 3, 5);
        return { score: stars, stars };
      };

      for (let i = 0; i < 9; i += 1) {
        const slot = hiding.indexOf(i);
        const friend = slot < 0 ? null : friends[slot % friends.length];
        const bush = button("stamp-hide-bush", undefined, () => {
          if (!round.playing() || bush.getAttribute("aria-disabled") === "true") return;
          if (!friend) {
            bush.classList.add("is-empty");
            round.message("ここには いないよ");
            return;
          }
          const hadFocus = document.activeElement === bush;
          bush.classList.add("is-found");
          bush.setAttribute("aria-disabled", "true");
          bush.tabIndex = -1;
          bush.setAttribute("aria-label", `${friend.name}を みつけたよ`);
          found.push(friend);
          counterLabel();
          round.message("みつけた！");
          round.tone(880, .15);
          if (found.length === 5) {
            round.finish(result());
          } else if (hadFocus) {
            const next = [...bushes.slice(i + 1), ...bushes.slice(0, i)].find((item) => item.tabIndex === 0);
            next?.focus({ preventScroll: true });
          }
        });
        bush.setAttribute("aria-label", `${i + 1}ばんの しげみ`);
        // A loose 3-by-3 arrangement leaves room for labels and touch targets.
        bush.style.setProperty("--bush-x", `${16 + (i % 3) * 34 + (Math.random() - .5) * 14}%`);
        bush.style.setProperty("--bush-y", `${24 + Math.floor(i / 3) * 27.5 + (Math.random() - .5) * 5}%`);
        bush.style.setProperty("--peek-delay", `${-(i * .67)}s`);
        if (friend) bush.append(art(friend, "stamp-hide-friend"));
        const leaves = element("span", "stamp-hide-leaves");
        leaves.setAttribute("aria-hidden", "true");
        bush.append(leaves);
        field.append(bush);
        bushes.push(bush);
      }

      counterLabel();
      round.message("なかまを 5ひき みつけよう");
      return {
        focus: bushes[0],
        timeout() {
          hiding.forEach((index) => {
            if (!bushes[index].classList.contains("is-found")) bushes[index].classList.add("is-revealed");
          });
          round.reveal(field);
          return result();
        },
      };
    });
  }

  StampGames.hide = {
    label: "かくれんぼ さがし",
    icon: "🔍",
    instructions: "しげみを おして、かくれた なかまを 5ひき みつけよう。",
    keys: "キーでも しげみを えらんで おせるよ。",
    start,
  };
})();

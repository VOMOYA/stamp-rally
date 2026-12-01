(() => {
  "use strict";

  const { element, art, clamp, starsFor, run } = StampGames.common;
  const treats = ["⭐", "⭐", "⭐", "🥕", "🍅", "🥦", "🌽"];
  const cadence = [.9, .77, .64, .5];
  const speed = [3.4, 3, 2.6, 2.2];

  function start(host, options) {
    return run(host, options, 40, (round) => {
      const field = element("div", "stamp-catch-field");
      field.tabIndex = 0;
      field.setAttribute("aria-label", "まほうしょうじょを ひだり・みぎに うごかそう");
      const guide = art(options.cast.guide, "stamp-catch-guide");
      field.append(guide);
      round.area.append(field);

      const falling = [];
      const held = new Set();
      let avatarX = .5;
      let target = null;
      let score = 0;
      let spawned = 0;
      let next = .15;
      let slowUntil = 0;

      function steer(event) {
        if (!round.playing()) return;
        const bounds = field.getBoundingClientRect();
        target = clamp((event.clientX - bounds.left) / bounds.width, 0, 1);
      }

      field.addEventListener("pointerdown", (event) => {
        if (event.pointerType !== "mouse") field.setPointerCapture(event.pointerId);
        steer(event);
      }, round.listening);
      field.addEventListener("pointermove", steer, round.listening);
      round.keys((key) => {
        if (key !== "ArrowLeft" && key !== "ArrowRight") return false;
        target = null;
        held.add(key);
        return true;
      }, (key) => held.delete(key));
      window.addEventListener("blur", () => held.clear(), round.listening);

      function spawn(at, level) {
        const cloud = ++spawned % 10 === 0;
        const node = element("span", "stamp-catch-drop", cloud ? "☁️" : treats[Math.floor(Math.random() * treats.length)]);
        node.setAttribute("aria-hidden", "true");
        field.append(node);
        falling.push({ node, cloud, x: .08 + Math.random() * .84, y: 0, born: at, speed: speed[level] });
      }

      function update(at, delta) {
        const level = Math.min(cadence.length - 1, Math.floor(at / 10));
        if (at >= next && falling.length < 5) {
          spawn(at, level);
          next = at + cadence[level];
        }

        const width = field.clientWidth;
        const height = field.clientHeight;
        const halfGuide = guide.offsetWidth / (2 * width);
        const slowed = at < slowUntil;
        const step = delta * (slowed ? .27 : .85);
        const direction = Number(held.has("ArrowRight")) - Number(held.has("ArrowLeft"));
        if (target !== null) avatarX += slowed ? clamp(target - avatarX, -step, step) : target - avatarX;
        else avatarX += direction * step;
        avatarX = clamp(avatarX, halfGuide, 1 - halfGuide);
        guide.style.transform = `translate3d(${avatarX * width - guide.offsetWidth / 2}px, 0, 0)`;
        guide.classList.toggle("is-slow", slowed);

        for (let i = falling.length - 1; i >= 0; i -= 1) {
          const drop = falling[i];
          const y = (at - drop.born) / drop.speed;
          const caught = y >= .72 && drop.y <= .72 + .28 / 3 && Math.abs(drop.x - avatarX) <= halfGuide;
          if (caught || y > 1.07) {
            drop.node.remove();
            falling.splice(i, 1);
            if (caught && drop.cloud) {
              slowUntil = at + 2;
              round.message(`くもで ゆっくり　${score}こ`);
            } else if (caught) {
              score += 1;
              round.message(`キャッチ！　${score}こ`);
              round.tone(660 + score % 4 * 65, .12);
            }
          } else {
            drop.node.style.transform = `translate3d(${drop.x * width - 20}px, ${y * height - 20}px, 0)`;
            drop.y = y;
          }
        }
      }

      round.message("うけとった かず　0こ");
      return {
        focus: field,
        update,
        pause() { held.clear(); },
        timeout: () => ({ score, stars: starsFor(score, 10, 20) }),
      };
    });
  }

  StampGames.catch = {
    label: "ほしを キャッチ",
    icon: "⭐",
    instructions: "まほうしょうじょを うごかして、ほしや やさいを うけとろう。",
    keys: "ゆびや マウス、← → で うごくよ。",
    start,
  };
})();

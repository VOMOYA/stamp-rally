(() => {
  "use strict";

  const { element, button, art, shuffle, starsFor, run } = StampGames.common;
  const fillers = [
    { name: "ほし", emoji: "⭐" },
    { name: "つき", emoji: "🌙" },
    { name: "いちご", emoji: "🍓" },
    { name: "にじ", emoji: "🌈" },
    { name: "ちょうちょ", emoji: "🦋" },
  ];

  function start(host, options) {
    return run(host, options, 60, (round) => {
      const grid = element("div", "stamp-cards-grid");
      round.area.append(grid);
      const faces = [...options.cast.buddies, ...shuffle(fillers)].slice(0, 5);
      const deck = shuffle([...faces, ...faces]);
      let first = null;
      let mismatch = null;
      let matched = 0;
      const result = () => {
        const stars = starsFor(matched, 3, 5);
        return { score: stars, stars };
      };

      function turn(card, up) {
        card.front.hidden = !up;
        card.back.hidden = up;
        card.node.classList.toggle("is-up", up);
        card.node.setAttribute("aria-label", `${card.number}ばんの カード${up ? `、${card.face.name}` : ""}`);
      }

      const cards = deck.map((face, index) => {
        const node = button("stamp-memory-card", undefined, () => flip(card));
        const card = {
          node, face, number: index + 1, matched: false,
          front: art(face, "stamp-memory-front"),
          back: element("span", "stamp-memory-back", "♥"),
        };
        card.back.setAttribute("aria-hidden", "true");
        node.append(card.back, card.front);
        turn(card, false);
        grid.append(node);
        return card;
      });

      function flip(card) {
        if (!round.playing() || mismatch || card.matched || card === first) return;
        turn(card, true);
        if (!first) {
          first = card;
          return;
        }
        if (first.face === card.face) {
          const focused = [first.node, card.node].includes(document.activeElement);
          [first, card].forEach((item) => {
            item.matched = true;
            item.node.tabIndex = -1;
            item.node.setAttribute("aria-disabled", "true");
            item.node.classList.add("is-matched");
          });
          first = null;
          matched += 1;
          round.message(`そろったよ！　${matched} / 5`);
          round.tone(740, .16);
          if (matched === 5) {
            round.finish(result());
          } else if (focused) {
            const next = [...cards.slice(card.number), ...cards.slice(0, card.number)].find((item) => !item.matched);
            next.node.focus({ preventScroll: true });
          }
        } else {
          mismatch = { first, second: card, until: round.now() + .9 };
          first = null;
          round.message(`つぎの カードを さがそう　${matched} / 5`);
        }
      }

      round.keys((key) => {
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(key)) return false;
        const open = cards.filter((card) => !card.matched);
        const index = open.findIndex(({ node }) => node === document.activeElement);
        const focused = open[index]?.node;
        const step = key === "ArrowLeft" || key === "ArrowUp" ? -1 : 1;
        let next;
        if (focused && (key === "ArrowUp" || key === "ArrowDown")) {
          const rows = [...new Set(open.map(({ node }) => node.offsetTop))];
          const row = rows.indexOf(focused.offsetTop);
          if (rows.length > 1) {
            const target = rows[(row + step + rows.length) % rows.length];
            next = open.filter(({ node }) => node.offsetTop === target).sort((a, b) =>
              Math.abs(a.node.offsetLeft - focused.offsetLeft) - Math.abs(b.node.offsetLeft - focused.offsetLeft))[0];
          }
        }
        (next ?? open[(index < 0 ? 0 : index + step + open.length) % open.length])?.node.focus({ preventScroll: true });
        return true;
      });

      round.message("おなじ えを そろえよう　0 / 5");
      return {
        focus: cards[0].node,
        update(at) {
          if (mismatch && at >= mismatch.until) {
            turn(mismatch.first, false);
            turn(mismatch.second, false);
            mismatch = null;
          }
        },
        timeout() {
          cards.forEach((card) => turn(card, true));
          round.reveal(grid);
          return result();
        },
      };
    });
  }

  StampGames.cards = {
    label: "えあわせ カード",
    icon: "🃏",
    instructions: "カードを 2まい めくって、おなじ えを 5くみ そろえよう。",
    keys: "← ↑ ↓ → で カードを えらべるよ。",
    start,
  };
})();

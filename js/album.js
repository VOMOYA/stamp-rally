(function () {
  "use strict";

  const views = window.StampViews;
  let filter = "";
  let detail;
  let openStampId;

  function leave() {
    if (detail?.open) detail.close();
    detail?.remove();
    detail = null;
    openStampId = undefined;
  }

  function render(el, state) {
    const { element, button, kidDate } = window.StampUI;
    const { assetTile } = views.proof;
    const content = el.querySelector(".album-content") ?? element("div", "album-content");
    if (!content.isConnected) el.append(content);
    const stamps = window.StampLogic.mergeStamps([], state.stamps).filter(({ proof }) => proof).reverse();
    const filters = new Map([["", "ぜんぶ"], ["test100", "💯 100てん"]]);
    for (const challenge of window.StampLogic.challengesInOrder(state.challenges)) {
      if (challenge.proof === "photo" || challenge.proof === "video") {
        filters.set(challenge.id, `${challenge.icon} ${challenge.label}`);
      }
    }
    for (const stamp of stamps) {
      if (!filters.has(stamp.challengeId)) filters.set(stamp.challengeId, `${stamp.icon} ${stamp.label}`);
    }
    if (!filters.has(filter)) filter = "";

    function duration(stamp) {
      const { seconds, type } = stamp.proof;
      return type === "video" ? seconds == null ? "ながさは わからないよ" : `${Math.floor(seconds)}びょう` : "";
    }

    function showDetail(stamp) {
      leave();
      const modal = element("dialog", "adult-dialog album-detail");
      const heading = element("header", "adult-heading");
      const title = element("h2", "", `${stamp.icon} ${stamp.label}`);
      title.id = "album-detail-title";
      modal.setAttribute("aria-labelledby", title.id);
      heading.append(title, button("map-button", "とじる", () => modal.close()));
      const image = assetTile(stamp.icon, stamp.proof.type === "video" ? "どうがの 1こま" : "しゃしん", stamp.proof.asset);
      image.dataset.asset = stamp.proof.asset ?? "";
      const metadata = element("p", "album-date", [kidDate(stamp.date), duration(stamp)].filter(Boolean).join("　"));
      modal.append(heading, image, metadata);
      modal.addEventListener("close", () => {
        modal.remove();
        if (detail === modal) {
          detail = null;
          openStampId = undefined;
          [...el.querySelectorAll("[data-album-stamp]")].find((control) => control.dataset.albumStamp === stamp.id)?.focus();
        }
      });
      detail = modal;
      openStampId = stamp.id;
      el.append(modal);
      modal.showModal();
    }

    const tabs = element("div", "album-filters");
    tabs.setAttribute("role", "group");
    tabs.setAttribute("aria-label", "アルバムの きりかえ");
    for (const [id, label] of filters) {
      const control = button("map-button", label, () => {
        filter = id;
        render(el, state);
        el.querySelector('[aria-pressed="true"]').focus();
      });
      control.setAttribute("aria-pressed", String(filter === id));
      tabs.append(control);
    }

    const grid = element("ul", "album-grid");
    for (const stamp of stamps.filter(({ challengeId }) => !filter || challengeId === filter)) {
      const item = element("li");
      const tile = button("album-tile", "", () => showDetail(stamp));
      tile.dataset.albumStamp = stamp.id;
      const text = stamp.challengeId === "test100" ? "💯 100てん" : `${stamp.icon} ${stamp.label}`;
      const subtitle = element("span", "album-date", kidDate(stamp.date));
      const caption = element("span", "album-caption", text);
      tile.append(assetTile(stamp.icon, stamp.proof.type === "video" ? "どうがの 1こま" : "しゃしん", stamp.proof.asset), caption);
      const length = duration(stamp);
      if (length) tile.append(element("span", "proof-seconds", length));
      tile.append(subtitle);
      item.append(tile);
      grid.append(item);
    }

    const empty = element("p", "album-empty", "ここに しゃしんや どうがの 1こまが ならぶよ");
    const current = stamps.find(({ id }) => id === openStampId);
    if (!current) leave();
    content.replaceChildren(tabs, grid.childElementCount ? grid : empty);
    if (current && detail) {
      const oldImage = detail.querySelector(".proof-image");
      if (oldImage.dataset.asset !== (current.proof.asset ?? "")) {
        const image = assetTile(current.icon, current.proof.type === "video" ? "どうがの 1こま" : "しゃしん", current.proof.asset);
        image.dataset.asset = current.proof.asset ?? "";
        oldImage.replaceWith(image);
      }
    }
  }

  views.album = { render, leave };
})();

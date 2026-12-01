(function (root) {
  "use strict";

  // なまえを つける（設計書_なかまとコレクション 5.6）
  // 50音のボタンで入れる（タブレットの文字入力は、漢字への変換や予測が出て低学年には使いにくいため）。
  // パソコンではキーボードでも同じ入力らんに打てる。ひらがな・カタカナ・「ー」で1〜8文字

  const LIMIT = 8;
  const rows = ["あいうえお", "かきくけこ", "さしすせそ", "たちつてと", "なにぬねの",
    "はひふへほ", "まみむめも", "や ゆ よ", "らりるれろ", "わをんー "];
  const toKatakana = (text) => text.replace(/[ぁ-ゖ]/g, (char) => String.fromCharCode(char.charCodeAt(0) + 0x60));
  const valid = (text) => /^[ぁ-ゖァ-ヺー]{1,8}$/.test(text);
  const count = (text) => Array.from(text).length;

  function pairs(text) {
    const map = new Map();
    for (const source of [text, toKatakana(text)]) {
      for (let index = 0; index < source.length; index += 2) map.set(source[index], source[index + 1]);
    }
    return map;
  }
  const reverse = (map) => new Map([...map].map(([from, to]) => [to, from]));
  const voiced = pairs("かがきぎくぐけげこごさざしじすずせぜそぞただちぢつづてでとどはばひびふぶへべほぼうゔ");
  const semi = pairs("はぱひぴふぷへぺほぽ");
  const small = pairs("あぁいぃうぅえぇおぉつっやゃゆゅよょわゎ");
  const plainOfVoiced = reverse(voiced);
  const plainOfSemi = reverse(semi);
  const plainOfSmall = reverse(small);

  // 直前の1文字に「゛」「゜」「ちいさく」を付ける（もう一度押すと もどる）
  function mark(char, kind) {
    if (kind === "voiced") {
      if (voiced.has(char)) return voiced.get(char);
      if (plainOfVoiced.has(char)) return plainOfVoiced.get(char);
      if (plainOfSemi.has(char)) return voiced.get(plainOfSemi.get(char));
    } else if (kind === "semi") {
      if (semi.has(char)) return semi.get(char);
      if (plainOfSemi.has(char)) return plainOfSemi.get(char);
      if (plainOfVoiced.has(char) && semi.has(plainOfVoiced.get(char))) return semi.get(plainOfVoiced.get(char));
    } else if (kind === "small") {
      if (small.has(char)) return small.get(char);
      if (plainOfSmall.has(char)) return plainOfSmall.get(char);
    }
    return char;
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function button(className, text, action) {
    const node = element("button", className, text);
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  }

  // open({ who, current, suggestions, art, onSave }) → 閉じたら、決めた名前（やめたら null）
  function open({ who = "", current = "", suggestions = [], art = null, onSave }) {
    const opener = document.activeElement;
    const dialog = element("dialog", "name-pad");
    dialog.lang = "ja";
    dialog.setAttribute("aria-labelledby", "name-pad-title");
    let katakana = false;
    let saving = false;
    let result = null;

    const title = element("h2", "", who ? `${who}の なまえを つけよう` : "なまえを つけよう");
    title.id = "name-pad-title";
    const later = button("map-button name-pad-later", "あとで", () => dialog.close());
    const head = element("div", "name-pad-head");
    head.append(title, later);

    const input = element("input", "name-pad-input");
    input.type = "text";
    input.value = current;
    input.setAttribute("inputmode", "none");
    input.setAttribute("autocomplete", "off");
    input.setAttribute("spellcheck", "false");
    input.setAttribute("aria-describedby", "name-pad-limit");
    const field = element("label", "name-pad-field");
    field.append(element("span", "", "なまえ"), input);
    const limit = element("span", "name-pad-limit", `${LIMIT}もじ まで`);
    limit.id = "name-pad-limit";
    const message = element("p", "name-pad-message");
    message.setAttribute("role", "status");

    function check() {
      const value = input.value.normalize("NFC");
      if (value && !/^[ぁ-ゖァ-ヺー]*$/.test(value)) message.textContent = "ひらがなか カタカナで かいてね";
      else if (count(value) > LIMIT) message.textContent = `${LIMIT}もじ まで だよ`;
      else message.textContent = "";
    }

    function type(char) {
      if (count(input.value) >= LIMIT) {
        message.textContent = `${LIMIT}もじ まで だよ`;
        return;
      }
      input.value += char;
      check();
    }

    function change(kind) {
      const chars = Array.from(input.value);
      if (!chars.length) return;
      chars[chars.length - 1] = mark(chars.at(-1), kind);
      input.value = chars.join("");
      check();
    }

    input.addEventListener("input", check);
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.isComposing) {
        event.preventDefault();
        void save();
      }
    });

    const entry = element("div", "name-pad-entry");
    const entryRow = element("div", "name-pad-entry-row");
    entryRow.append(field, limit);
    entry.append(entryRow);
    if (suggestions.length) {
      const list = element("div", "name-pad-suggest");
      list.setAttribute("role", "group");
      list.setAttribute("aria-label", "おすすめ");
      list.append(element("span", "", "おすすめ："));
      for (const name of suggestions) list.append(button("map-button", name, () => { input.value = name; check(); }));
      entry.append(list);
    }
    entry.append(message);
    const top = element("div", "name-pad-top");
    if (art) {
      const holder = element("span", "name-pad-art");
      holder.setAttribute("aria-hidden", "true");
      holder.append(art);
      top.append(holder);
    }
    top.append(entry);

    const modes = element("div", "name-pad-modes");
    modes.setAttribute("role", "group");
    modes.setAttribute("aria-label", "もじの しゅるい");
    const keys = element("div", "name-pad-keys");
    function drawKeys() {
      keys.replaceChildren(...rows.flatMap((row) => Array.from(row).map((char) => {
        if (char === " ") return element("span", "name-pad-gap");
        const shown = katakana ? toKatakana(char) : char;
        return button("name-pad-key", shown, () => type(shown));
      })));
      for (const control of modes.children) control.setAttribute("aria-pressed", String((control.dataset.mode === "katakana") === katakana));
    }
    for (const [mode, label] of [["hiragana", "ひらがな"], ["katakana", "カタカナ"]]) {
      const control = button("map-button", label, () => {
        katakana = mode === "katakana";
        drawKeys();
      });
      control.dataset.mode = mode;
      modes.append(control);
    }
    drawKeys();

    const save = async () => {
      if (saving) return;
      const value = input.value.normalize("NFC").trim();
      if (!value) {
        message.textContent = "なまえを いれてね";
        return;
      }
      if (!valid(value)) {
        check();
        if (!message.textContent) message.textContent = "ひらがなか カタカナで かいてね";
        return;
      }
      saving = true;
      decide.disabled = true;
      try {
        if (await onSave(value)) {
          result = value;
          dialog.close();
          return;
        }
        message.textContent = "もういちど ためしてね";
      } catch {
        message.textContent = "もういちど ためしてね";
      } finally {
        saving = false;
        decide.disabled = false;
      }
    };
    const decide = button("adult-primary name-pad-decide", "これに する", save);
    const actions = element("div", "name-pad-actions");
    const tools = element("div", "name-pad-tools");
    tools.append(
      button("map-button", "゛", () => change("voiced")),
      button("map-button", "゜", () => change("semi")),
      button("map-button", "ちいさく", () => change("small")),
      button("map-button", "← けす", () => {
        input.value = Array.from(input.value).slice(0, -1).join("");
        check();
      }),
    );
    tools.children[0].setAttribute("aria-label", "てんてん");
    tools.children[1].setAttribute("aria-label", "まる");
    tools.children[0].classList.add("name-pad-mark");
    tools.children[1].classList.add("name-pad-mark");
    actions.append(tools, decide);

    dialog.append(head, top, modes, keys, actions);
    document.body.append(dialog);
    return new Promise((resolve) => {
      dialog.addEventListener("close", () => {
        dialog.remove();
        if (opener?.isConnected) opener.focus({ preventScroll: true });
        resolve(result);
      }, { once: true });
      dialog.showModal();
      (dialog.querySelector(".name-pad-suggest button") ?? keys.querySelector("button")).focus({ preventScroll: true });
    });
  }

  root.StampNamePad = Object.freeze({ open, mark, valid, LIMIT });
})(globalThis);

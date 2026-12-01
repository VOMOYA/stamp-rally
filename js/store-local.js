(function (root) {
  "use strict";

  const logic = root.StampLogic;
  const storageKey = "sacchan-stamp-rally-v2";
  const oldStorageKey = "sacchan-adventure-stamp-card-v1";

  function create({ key = storageKey, legacyKey = oldStorageKey, playKey = key + "-play" } = {}) {
    let memory = { main: null, stamps: [], play: null };
    let issue = "";

    function write(next) {
      memory = { ...memory, ...next };
      if (issue) return;
      try {
        root.localStorage.setItem(key, JSON.stringify({ ...next.main, stamps: next.stamps }));
      } catch {
        issue = "unavailable";
      }
    }

    function read() {
      if (issue) return memory;
      try {
        const raw = root.localStorage.getItem(key) || null;
        const legacy = raw === null ? root.localStorage.getItem(legacyKey) : null;
        if (raw === null && legacy === null) {
          memory = { ...memory, main: null, stamps: [] };
        } else {
          try {
            const { main, stamps } = logic.splitData(logic.migrate(JSON.parse(raw ?? legacy)));
            memory = { ...memory, main, stamps };
          } catch {
            issue = "invalid";
          }
          if (legacy !== null && !issue) write(memory);
        }
        const rawPlay = root.localStorage.getItem(playKey);
        try {
          memory = { ...memory, play: rawPlay === null ? null : JSON.parse(rawPlay) };
        } catch {
          issue = "invalid";
        }
      } catch {
        issue = "unavailable";
      }
      return memory;
    }

    return {
      kind: "local",
      lockName: key,
      getIssue: () => issue,
      async load() { return read(); },
      async saveSnapshot(next) {
        if (issue === "invalid") issue = "";
        write(next);
      },
      async savePlay(play) {
        memory = { ...memory, play };
        if (issue) return;
        try {
          root.localStorage.setItem(playKey, JSON.stringify(play));
        } catch {
          issue = "unavailable";
        }
      },
      async saveBackup(text) {
        try {
          if (text) root.localStorage.setItem(key + "-backup", text);
          else root.localStorage.removeItem(key + "-backup");
        } catch {
          // ブラウザに保存できない環境では控えを残さない
        }
      },
      async loadBackup() {
        try {
          return root.localStorage.getItem(key + "-backup");
        } catch {
          return null;
        }
      },
      async uploadAsset() { return null; },
      async deleteAsset() { return null; },
      async assetUrl() { return null; },
      async saveMain(main) { write({ ...read(), main }); },
      async putStamp(stamp) {
        const current = read();
        const main = current.main ?? logic.defaultMain();
        write({ main, stamps: logic.mergeStamps(current.stamps, [stamp]) });
      },
      async deleteStamp(id) {
        const current = read();
        write({ ...current, stamps: current.stamps.filter((stamp) => stamp.id !== id) });
      },
      subscribe(onChange) {
        const changed = (event) => {
          if (event.key === null || event.key === key || event.key === legacyKey || event.key === playKey) onChange(read());
        };
        root.addEventListener("storage", changed);
        return () => root.removeEventListener("storage", changed);
      },
    };
  }

  root.StampLocalAdapter = { create };
})(globalThis);

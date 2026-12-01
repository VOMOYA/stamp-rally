/* claude.ai の共有の保存場所（db）につなぐアダプタ。
   ローカルで開いたとき（window.claude がない／db が使えない）は null を返し、store.js がブラウザ内の保存に切り替える。
   置き方：設定＝ rally/main ／着せかえ・遊び＝ rally/play ／シール＝ stamps/<シールid> */
(() => {
  "use strict";

  const MAIN_PATH = "rally/main";
  const PLAY_PATH = "rally/play";
  const BACKUP_PATH = "rally/backup";
  const STAMPS_PATH = "stamps";

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function plain(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  async function withRetry(run) {
    try {
      return await run();
    } catch (error) {
      if (error && error.code === "unavailable") {
        await sleep(400 + Math.random() * 800);
        return run();
      }
      throw error;
    }
  }

  // 同じ文書への書き込みは1つずつ（前の書き込みが終わってから次へ）
  function makeQueue() {
    const tails = new Map();
    return (key, task) => {
      const previous = tails.get(key) || Promise.resolve();
      const next = previous.catch(() => {}).then(task);
      tails.set(key, next);
      next.finally(() => {
        if (tails.get(key) === next) tails.delete(key);
      }).catch(() => {});
      return next;
    };
  }

  function readStamps(snapshot) {
    return snapshot.docs
      .filter((doc) => doc.exists)
      .map((doc) => plain(doc.data()))
      .filter((stamp) => stamp && typeof stamp.id === "string");
  }

  async function create() {
    if (typeof window.claude?.use !== "function") return null;
    let db = null;
    try {
      db = await window.claude.use("db");
    } catch {
      return null;
    }
    if (!db) return null;

    const mainRef = db.doc(MAIN_PATH);
    const playRef = db.doc(PLAY_PATH);
    const stampsRef = db.collection(STAMPS_PATH);
    const enqueue = makeQueue();

    // つながるか最初に確かめる（だめなら null でブラウザ内の保存へ）
    let current;
    try {
      const [mainSnap, stampsSnap, playSnap] = await Promise.all([
        withRetry(() => mainRef.get()),
        withRetry(() => stampsRef.get()),
        withRetry(() => playRef.get()),
      ]);
      current = {
        main: mainSnap.exists ? plain(mainSnap.data()) : null,
        stamps: readStamps(stampsSnap),
        play: playSnap.exists ? plain(playSnap.data()) : null,
      };
    } catch {
      return null;
    }

    let assets;
    async function assetCapability() {
      assets ??= (async () => {
        try {
          return await window.claude.use("assets");
        } catch {
          return null;
        }
      })();
      return assets;
    }

    async function useAsset(method, value) {
      const capability = await assetCapability();
      if (!capability) return null;
      return window.StampProofAssets?.[method]?.(capability, value) ?? null;
    }

    const listeners = new Set();
    let unsubscribe;
    let subscriptionReady = false;

    return {
      kind: "shared",

      async load() {
        return plain(current);
      },

      saveMain(main) {
        const body = plain(main);
        return enqueue(MAIN_PATH, async () => {
          await withRetry(() => mainRef.set(body));
          current = { ...current, main: body };
        });
      },

      // 全部リセットの前の控え（1つだけ。null で消す）
      saveBackup(text) {
        const backupRef = db.doc(BACKUP_PATH);
        return enqueue(BACKUP_PATH, () => withRetry(() => (text
          ? backupRef.set({ text, savedAt: new Date().toISOString() })
          : backupRef.delete())));
      },

      async loadBackup() {
        const snap = await withRetry(() => db.doc(BACKUP_PATH).get());
        return snap.exists ? snap.data()?.text ?? null : null;
      },

      savePlay(play) {
        const body = plain(play);
        return enqueue(PLAY_PATH, async () => {
          await withRetry(() => playRef.set(body));
          current = { ...current, play: body };
        });
      },

      putStamp(stamp) {
        const body = plain(stamp);
        const path = `${STAMPS_PATH}/${body.id}`;
        return enqueue(path, async () => {
          await withRetry(() => stampsRef.doc(body.id).set(body));
          current = {
            ...current,
            stamps: [...current.stamps.filter((entry) => entry.id !== body.id), body],
          };
        });
      },

      deleteStamp(id) {
        const path = `${STAMPS_PATH}/${id}`;
        return enqueue(path, async () => {
          await withRetry(() => stampsRef.doc(id).delete());
          current = { ...current, stamps: current.stamps.filter((entry) => entry.id !== id) };
        });
      },

      uploadAsset: (blob) => useAsset("uploadAsset", blob),
      deleteAsset: (id) => useAsset("deleteAsset", id),
      assetUrl: (id) => useAsset("assetUrl", id),

      // すべての文書の初回通知がそろってから配信する。
      subscribe(onChange) {
        listeners.add(onChange);
        if (!unsubscribe) {
          const ready = new Set();
          const watch = (key, ref, read) => ref.onSnapshot((snap) => {
            current = { ...current, [key]: read(snap) };
            ready.add(key);
            if (ready.size === 3) {
              subscriptionReady = true;
              for (const listener of listeners) listener(plain(current));
            }
          }, () => {});
          const readDoc = (snap) => snap.exists ? plain(snap.data()) : null;
          const stops = [
            watch("main", mainRef, readDoc),
            watch("stamps", stampsRef, readStamps),
            watch("play", playRef, readDoc),
          ];
          unsubscribe = () => stops.forEach((stop) => stop());
        } else {
          // A later listener also waits if the initial snapshots are still in flight.
          if (subscriptionReady) onChange(plain(current));
        }
        return () => {
          listeners.delete(onChange);
          if (listeners.size === 0) {
            unsubscribe?.();
            unsubscribe = null;
            subscriptionReady = false;
          }
        };
      },
    };
  }

  window.StampArtifactAdapter = { create };
})();

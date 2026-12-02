(function (root) {
  "use strict";

  const heroEvents = "greet greet-morning greet-afternoon greet-noon greet-evening greet-day greet-night sticker allDone todoStart todoDone present friend outfit gameStart gameClear gameTry kukuStart kukuClear kukuMiss photo mapNext".split(" ");
  const girlEvents = ["hello", "tap", "walk", "wear", "cheer"];
  const animalEvents = ["hello", "tap"];
  const musicKeys = ["today", "nakama", "book", "kuku", "game-hide", "game-cards", "game-catch", "game-wand"];
  const sceneMusic = { plaza: "nakama", photos: "nakama" };
  const jingleKeys = ["sticker", "present", "friend", "clear", "allDone"];
  const defaults = { music: true, voice: true, bgmVolume: 0.35, voiceVolume: 1, sfxVolume: 0.6 };
  const storageKey = "stamp-rally-sound";
  const fadeMs = 800;
  const duck = 0.4;

  const record = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  const unit = (value) => Number.isFinite(value) && value >= 0 && value <= 1;
  const audioFile = (file) => typeof file === "string" && file.startsWith("audio/")
    && !/[\\?#%\u0000-\u001f]/.test(file)
    && file.split("/").slice(1).every((part) => part && part !== "." && part !== "..");
  const clip = (value) => record(value) && audioFile(value.file) && (value.gain === undefined || unit(value.gain));
  const voiceLine = (value) => clip(value) && typeof value.text === "string" && Boolean(value.text.trim());
  const eventsFor = (id) => id === "hero" ? heroEvents : id.startsWith("girl-") ? girlEvents : animalEvents;

  function validateData(data) {
    if (data == null) return [];
    if (!record(data) || data.version !== 1) return ["version"];
    const errors = [];
    for (const [section, keys] of [["bgm", musicKeys], ["jingles", jingleKeys]]) {
      if (!record(data[section])) { errors.push(section); continue; }
      for (const [key, item] of Object.entries(data[section])) {
        if (!keys.includes(key) || !clip(item)) errors.push(`${section}.${key}`);
      }
    }
    if (!record(data.voices)) return [...errors, "voices"];
    for (const [id, character] of Object.entries(data.voices)) {
      if (!record(character?.events)) { errors.push(`voices.${id}.events`); continue; }
      for (const [event, lines] of Object.entries(character.events)) {
        if (!eventsFor(id).includes(event) || !Array.isArray(lines) || !lines.length || !lines.every(voiceLine)) {
          errors.push(`voices.${id}.${event}`);
        }
      }
    }
    return errors;
  }

  function createSound(env, random = Math.random) {
    const doc = env.document;
    let settings = { ...defaults };
    try {
      const saved = JSON.parse(env.localStorage.getItem(storageKey));
      for (const key of Object.keys(defaults)) {
        const value = saved?.[key];
        if (typeof defaults[key] === "boolean" ? typeof value === "boolean" : unit(value)) settings[key] = value;
      }
    } catch {
      // ストレージが使えないときは、このページの中だけで覚える。
    }

    let unlocked = false;
    let scene = "today";
    let suspended = false;
    let effectsEnabled = true;
    let activeVoice;
    let activeVoiceGain = 1;
    let jingle;
    let queued = [];
    let currentTrack;
    let pendingTrack;
    let musicContext;
    let rhythm;
    const fading = new Set();
    const buffers = new Map();
    const lastLines = new Map();

    const visible = () => !suspended && !doc?.hidden;
    const data = () => env.StampSoundData?.version === 1 ? env.StampSoundData : undefined;
    const bgmVolume = () => settings.music && unlocked && visible() ? settings.bgmVolume * (activeVoice ? duck : 1) : 0;
    const effectsVolume = () => effectsEnabled && visible() ? settings.sfxVolume : 0;

    function player(item, loop = false) {
      if (!clip(item) || typeof env.Audio !== "function") return null;
      try {
        const audio = new env.Audio(item.file);
        audio.loop = loop;
        return audio;
      } catch {
        return null;
      }
    }

    function play(audio, onFailure) {
      try {
        Promise.resolve(audio.play()).catch(onFailure);
      } catch {
        onFailure();
      }
    }

    function trackVolume(track) {
      track.volume(bgmVolume() * track.level * (track.item.gain ?? 1));
    }

    function mix() {
      for (const track of fading) trackVolume(track);
      if (currentTrack) trackVolume(currentTrack);
      if (activeVoice) activeVoice.volume = settings.voiceVolume * activeVoiceGain;
      if (jingle) jingle.audio.volume = effectsVolume() * (jingle.item.gain ?? 1);
      if (rhythm && rhythm.context.state !== "closed") {
        rhythm.gain.setValueAtTime(bgmVolume(), rhythm.context.currentTime);
      }
    }

    function releaseTrack(track) {
      if (track.frame != null) env.cancelAnimationFrame(track.frame);
      track.stop();
      fading.delete(track);
      if (currentTrack === track) currentTrack = null;
    }

    function fade(track, target) {
      if (track.frame != null) env.cancelAnimationFrame(track.frame);
      const start = env.performance.now();
      const level = track.level;
      function tick(now) {
        const progress = Math.min(1, Math.max(0, (now - start) / fadeMs));
        track.level = level + (target - level) * progress;
        trackVolume(track);
        if (progress < 1) track.frame = env.requestAnimationFrame(tick);
        else {
          track.frame = null;
          if (!target) releaseTrack(track);
        }
      }
      track.frame = env.requestAnimationFrame(tick);
    }

    function fadeOutCurrent() {
      if (!currentTrack) return;
      fading.add(currentTrack);
      fade(currentTrack, 0);
      currentTrack = null;
    }

    function startTrack(item, output) {
      fadeOutCurrent();
      const track = { ...output, item, level: 0, frame: null };
      currentTrack = track;
      trackVolume(track);
      fade(track, 1);
      return track;
    }

    function startMedia(item) {
      const audio = player(item, true);
      if (!audio) { fadeOutCurrent(); return; }
      const track = startTrack(item, {
        volume: (level) => { audio.volume = level; },
        stop: () => audio.pause(),
      });
      const failed = () => releaseTrack(track);
      audio.addEventListener("error", failed, { once: true });
      play(audio, failed);
    }

    function bufferFor(context, file) {
      let request = buffers.get(file);
      if (request) buffers.delete(file);
      else {
        request = (async () => {
          const response = await env.fetch(file);
          if (!response.ok) throw new Error("BGM unavailable");
          return context.decodeAudioData(await response.arrayBuffer());
        })();
        void request.catch(() => { if (buffers.get(file) === request) buffers.delete(file); });
      }
      buffers.set(file, request);
      // 曲を切り替えたときに使い回す分だけ残す。
      if (buffers.size > 2) buffers.delete(buffers.keys().next().value);
      return request;
    }

    async function startBuffer(request, AudioContext) {
      const { item } = request;
      let source;
      let gain;
      try {
        if (!musicContext || musicContext.state === "closed") {
          musicContext = new AudioContext();
          buffers.clear();
        }
        const context = musicContext;
        const resumed = context.state === "running" ? Promise.resolve() : context.resume();
        const [buffer] = await Promise.all([bufferFor(context, item.file), resumed]);
        if (pendingTrack !== request) return;
        source = context.createBufferSource();
        gain = context.createGain();
        gain.gain.value = 0;
        source.buffer = buffer;
        source.loop = true;
        source.loopEnd = item.seconds;
        source.connect(gain);
        gain.connect(context.destination);
        source.start();
        pendingTrack = null;
        startTrack(item, {
          volume: (level) => { gain.gain.value = level; },
          stop: () => {
            source.stop();
            source.disconnect();
            gain.disconnect();
          },
        });
      } catch {
        source?.disconnect();
        gain?.disconnect();
        if (pendingTrack === request) {
          pendingTrack = null;
          startMedia(item);
        }
      }
    }

    function updateMusic() {
      if (!unlocked || !visible() || !settings.music) {
        pendingTrack = null;
        for (const track of fading) releaseTrack(track);
        if (currentTrack) releaseTrack(currentTrack);
        return;
      }
      const item = data()?.bgm?.[sceneMusic[scene] ?? scene];
      if (pendingTrack && pendingTrack.item === item) return;
      pendingTrack = null;
      if (currentTrack && currentTrack.item === item) return;
      if (!clip(item)) { fadeOutCurrent(); return; }
      const AudioContext = env.AudioContext ?? env.webkitAudioContext;
      if (typeof AudioContext === "function" && typeof env.fetch === "function"
        && Number.isFinite(item.seconds) && item.seconds > 0) {
        pendingTrack = { item };
        void startBuffer(pendingTrack, AudioContext);
      } else {
        startMedia(item);
      }
    }

    function select(id, event, fallback = "") {
      const key = `${id}:${event}`;
      const lines = eventsFor(id).includes(event) && data()?.voices?.[id]?.events?.[event];
      const valid = Array.isArray(lines) ? lines.filter(voiceLine) : [];
      const alternatives = valid.filter(({ text }) => text !== lastLines.get(key));
      const pool = alternatives.length ? alternatives : valid;
      const line = pool[Math.floor(random() * pool.length)];
      if (line) lastLines.set(key, line.text);
      return line ?? { text: fallback };
    }

    function stopVoice() {
      queued = [];
      const audio = activeVoice;
      activeVoice = null;
      audio?.pause();
      mix();
    }

    function playVoices(lines) {
      if (!unlocked || !visible() || !settings.voice || !settings.voiceVolume) return;
      const [line, ...rest] = lines;
      if (!line) { mix(); return; }
      const audio = player(line);
      if (!audio) { playVoices(rest); return; }
      activeVoice = audio;
      activeVoiceGain = line.gain ?? 1;
      mix();
      const finish = () => {
        if (activeVoice !== audio) return;
        activeVoice = null;
        playVoices(rest);
      };
      audio.addEventListener("ended", finish, { once: true });
      audio.addEventListener("error", finish, { once: true });
      play(audio, finish);
    }

    function voice(...lines) {
      stopVoice();
      if (!visible() || !settings.voice) return;
      if (unlocked) playVoices(lines);
      else queued = lines;
    }

    function speak(id, event, fallback) {
      const line = select(id, event, fallback);
      voice(line);
      return line.text;
    }

    function stopJingle() {
      const previous = jingle;
      jingle = null;
      previous?.audio.pause();
    }

    function playJingle(key, fallback) {
      stopJingle();
      if (!unlocked || !effectsVolume()) return;
      const item = jingleKeys.includes(key) && data()?.jingles?.[key];
      const audio = player(item);
      if (!audio) { fallback?.(); return; }
      const entry = { audio, item };
      jingle = entry;
      mix();
      const failed = () => {
        if (jingle !== entry) return;
        stopJingle();
        if (effectsVolume()) fallback?.();
      };
      audio.addEventListener("error", failed, { once: true });
      audio.addEventListener("ended", () => { if (jingle === entry) stopJingle(); }, { once: true });
      play(audio, failed);
    }

    function setScene(next) {
      if (next === scene) return;
      scene = next;
      stopVoice();
      stopJingle();
      updateMusic();
    }

    function setEffectsEnabled(enabled) {
      effectsEnabled = enabled;
      if (!enabled) stopJingle();
      mix();
    }

    function configure(changes) {
      settings = { ...settings, ...changes };
      try { env.localStorage.setItem(storageKey, JSON.stringify(settings)); } catch {}
      if (!settings.voice || !settings.voiceVolume) stopVoice();
      updateMusic();
      mix();
      return { ...settings };
    }

    function setHidden(hidden) {
      suspended = hidden;
      if (!visible()) {
        stopVoice();
        stopJingle();
      }
      updateMusic();
      mix();
    }

    function unlock() {
      if (!visible()) return;
      if (unlocked) {
        if (!currentTrack && !pendingTrack) updateMusic();
        return;
      }
      unlocked = true;
      updateMusic();
      const lines = queued;
      queued = [];
      playVoices(lines);
    }

    // 同じ AudioContext の時計でゲームの判定と伴奏を動かす。
    function startRhythm(context, elapsed, beat, countIn, bars) {
      if (!context || context.state === "closed" || elapsed >= countIn + bars * 8 * beat) return () => {};
      const bus = context.createGain();
      bus.connect(context.destination);
      const entry = { gain: bus.gain, context };
      rhythm = entry;
      mix();

      const c = [48, 60, 64, 67];
      const f = [53, 60, 65, 69];
      const g = [55, 59, 62, 67];
      const harmony = [[c, f, c, f, c, g, c, c], [f, c, f, c, g, c, g, c],
        [c, g, f, c, c, g, g, g]];
      const parts = [0, 1, 2, 2, 0, 1];
      const sources = [];
      const origin = context.currentTime - elapsed;
      const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
      function note(frequency, at, length, level, type = "sine") {
        const time = at + origin;
        if (at < elapsed) return;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = type;
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.linearRampToValueAtTime(level, time + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
        oscillator.connect(gain).connect(bus);
        oscillator.start(time);
        oscillator.stop(time + length);
        sources.push(oscillator);
      }
      for (let step = 0; step * beat < countIn; step += 1) note(220, step * beat, 0.05, 0.12, "triangle");
      for (let bar = 0; bar < bars; bar += 1) {
        for (let step = 0; step < 8; step += 1) {
          const at = countIn + (bar * 8 + step) * beat;
          const [bass, ...chord] = harmony[parts[bar % parts.length]][step];
          if (step % 2 === 0) note(hz(bass), at, 0.31, 0.2, "triangle");
          else for (const pitch of chord) note(hz(pitch), at, 0.25, 0.08);
          note(step % 2 === 0 ? 155 : 440, at, 0.045, 0.08, "triangle");
        }
      }
      return () => {
        bus.disconnect();
        for (const oscillator of sources) oscillator.stop();
        if (rhythm === entry) rhythm = null;
      };
    }

    if (doc) {
      for (const event of ["pointerdown", "keydown", "click"]) {
        doc.addEventListener(event, () => {
          if (env.navigator?.userActivation?.isActive !== false) unlock();
        }, { capture: true });
      }
      doc.addEventListener("visibilitychange", () => setHidden(doc.hidden));
      env.addEventListener("pagehide", () => setHidden(true));
      env.addEventListener("pageshow", () => setHidden(false));
    }
    return { configure, preferences: () => ({ ...settings }), select, speak, voice, stopVoice,
      setScene, setEffectsEnabled, effectsVolume, playJingle, startRhythm, unlock };
  }

  if (typeof module === "object" && module.exports) module.exports = { createSound, validateData };
  else root.StampSound = createSound(root);
})(globalThis);

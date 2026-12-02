(function () {
  "use strict";

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let audio;

  function unlockAudio() {
    try {
      const Context = window.AudioContext ?? window.webkitAudioContext;
      if (Context) {
        audio ??= new Context();
        if (audio.state === "suspended") void audio.resume().catch(() => {});
      }
    } catch {
      // Sound is optional.
    }
  }

  function tone(frequency, seconds = .24, at = audio?.currentTime) {
    if (audio?.state !== "running" || !Number.isFinite(frequency) || frequency <= 0
      || !Number.isFinite(seconds) || seconds <= 0) return;
    const level = window.StampSound.effectsVolume();
    if (!level) return;
    const oscillator = audio.createOscillator();
    const volume = audio.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    volume.gain.setValueAtTime(0.001, at);
    volume.gain.exponentialRampToValueAtTime(0.055 * level + 0.001, at + Math.min(.025, seconds / 2));
    volume.gain.exponentialRampToValueAtTime(0.001, at + seconds);
    oscillator.connect(volume).connect(audio.destination);
    oscillator.start(at);
    oscillator.stop(at + seconds + .01);
  }

  function chime(special) {
    if (audio?.state !== "running") return;
    const start = audio.currentTime;
    const notes = special ? [659.25, 783.99, 987.77, 1318.51] : [783.99, 1046.5, 1318.51];
    notes.forEach((note, index) => tone(note, .24, start + index * .075));
  }

  function scatter(container, count) {
    const pieces = Array.from({ length: count }, (_, index) => {
      const piece = document.createElement("i");
      const angle = (index / count) * Math.PI * 2;
      const radius = 72 + (index % 5) * 22;
      piece.style.setProperty("--tx", `${Math.cos(angle) * radius}px`);
      piece.style.setProperty("--ty", `${Math.sin(angle) * radius}px`);
      piece.style.setProperty("--delay", `${(index % 7) * 37}ms`);
      return piece;
    });
    container.replaceChildren(...pieces);
  }

  function play({ overlay, icon, particles, mark, total, message, special, sound, jingle = "sticker", keepOpen = false, target, onLand }) {
    const reduced = motion.matches;
    const skip = overlay.querySelector("button");
    let landed = false;
    let flight;
    let flightTimer;
    let closeTimer;
    let finish;
    const finished = new Promise((resolve) => { finish = resolve; });

    function land() {
      if (!landed) {
        landed = true;
        onLand();
      }
    }

    function stop() {
      clearTimeout(flightTimer);
      clearTimeout(closeTimer);
      flight?.cancel();
      land();
      if (overlay.open) overlay.close();
    }

    overlay.addEventListener("close", () => {
      stop();
      overlay.removeEventListener("click", stop);
      particles.replaceChildren();
      finish();
    }, { once: true });

    icon.textContent = mark;
    overlay.querySelector("#celebration-total").textContent = total;
    overlay.querySelector("#celebration-message").textContent = message;
    overlay.classList.toggle("special", special);
    overlay.classList.remove("has-flown");
    overlay.addEventListener("click", stop);
    overlay.showModal();
    skip.focus({ preventScroll: true });
    if (sound) window.StampSound.playJingle(jingle, () => chime(special));
    if (!reduced) {
      scatter(particles, special ? 35 : 18);
      flightTimer = setTimeout(() => {
        const destination = target();
        if (!destination) { land(); return; }
        const start = icon.getBoundingClientRect();
        const end = destination.getBoundingClientRect();
        const x = end.left + (end.width - start.width) / 2 - start.left;
        const y = end.top + (end.height - start.height) / 2 - start.top;
        flight = icon.animate([
          { transform: "translate(0, 0) scale(1)", opacity: 1 },
          { transform: `translate(${x * 0.53}px, ${y * 0.53 - 45}px) scale(0.76)`, opacity: 1 },
          { transform: `translate(${x}px, ${y}px) scale(${end.width / start.width})`, opacity: 1 },
        ], { duration: 600, easing: "cubic-bezier(.42,0,.31,1)", fill: "forwards" });
        flight.onfinish = () => {
          overlay.classList.add("has-flown");
          land();
          destination.animate([{ scale: 0.83 }, { scale: 1.15 }, { scale: 1 }], { duration: 290 });
        };
      }, 860);
    } else {
      land();
    }
    if (!keepOpen) closeTimer = setTimeout(stop, 2500);
    return finished;
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && audio) {
      void audio.close().catch(() => {});
      audio = null;
    }
  });
  window.StampCelebrate = { play, unlockAudio, chime, tone, scatter, motion };
})();

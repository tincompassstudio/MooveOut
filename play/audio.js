// Moove Out web demo: sound. Effects are decoded once into Web Audio buffers and
// overlap freely; music streams from an <audio> element through a gain node, so the
// volume works on iOS too, and cross-fades between tracks. Browsers keep audio
// locked until the player's first tap or key press; this unlocks it then.
window.mooAudio = (() => {
  const C = window.AudioContext || window.webkitAudioContext;
  const ctx = C ? new C() : null;
  const buffers = {};
  let music = null;   // { el, gain }
  let paused = false;

  function unlock() {
    if (ctx && ctx.state === 'suspended' && !paused) ctx.resume().catch(() => {});
    if (music && music.el.paused && !paused) music.el.play().catch(() => {});
  }
  ['pointerdown', 'touchend', 'keydown'].forEach(e => window.addEventListener(e, unlock, { capture: true, passive: true }));

  function ramp(gain, to, ms) {
    const t = ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(to, t + ms / 1000);
  }

  return {
    load(name, url) {
      if (!ctx) return;
      fetch(url).then(r => r.arrayBuffer())
        .then(b => new Promise((ok, fail) => ctx.decodeAudioData(b, ok, fail)))
        .then(buf => { buffers[name] = buf; })
        .catch(() => {});
    },
    play(name, vol) {
      if (!ctx || ctx.state !== 'running') return;
      const buf = buffers[name];
      if (!buf) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.value = vol;
      src.connect(g).connect(ctx.destination);
      src.start();
    },
    // url '' fades the music out.
    music(url, vol) {
      if (!ctx) return;
      const old = music;
      music = null;
      if (old) {
        ramp(old.gain, 0, 600);
        setTimeout(() => { old.el.pause(); old.el.removeAttribute('src'); old.el.load(); }, 700);
      }
      if (!url) return;
      const el = new Audio();
      el.src = url;
      el.loop = true;
      el.preload = 'auto';
      const gain = ctx.createGain();
      gain.gain.value = 0;
      ctx.createMediaElementSource(el).connect(gain).connect(ctx.destination);
      music = { el, gain };
      if (!paused) el.play().catch(() => {});
      ramp(gain, vol, 900);
    },
    pause() {
      paused = true;
      if (music) music.el.pause();
      if (ctx) ctx.suspend().catch(() => {});
    },
    resume() {
      paused = false;
      if (ctx) ctx.resume().catch(() => {});
      if (music) music.el.play().catch(() => {});
    },
  };
})();

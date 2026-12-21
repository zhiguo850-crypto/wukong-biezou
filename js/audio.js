/* 程序合成音效，不依赖外部音频文件。 */
(function (global) {
  let ctx = null;
  let muted = false;
  let musicOn = true;
  let musicTimer = 0;
  let musicStep = 0;

  function ensure() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slide) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.05, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function tickMusic() {
    if (!musicOn || muted) return;
    const notes = [392, 440, 494, 440, 392, 330, 349, 392];
    tone(notes[musicStep % notes.length], 0.28, "triangle", 0.018);
    musicStep += 1;
  }

  const api = {
    setMuted(v) { muted = !!v; },
    isMuted() { return muted; },
    setMusic(v) {
      musicOn = !!v;
      if (musicOn && !musicTimer) musicTimer = setInterval(tickMusic, 520);
      if (!musicOn && musicTimer) {
        clearInterval(musicTimer);
        musicTimer = 0;
      }
    },
    isMusic() { return musicOn; },
    unlock() {
      ensure();
      if (musicOn && !musicTimer) musicTimer = setInterval(tickMusic, 520);
    },
    click() { tone(520, 0.06, "triangle", 0.03); },
    summon() { tone(660, 0.12, "sine", 0.045, 880); },
    merge() { tone(420, 0.1, "triangle", 0.05, 640); tone(840, 0.16, "sine", 0.03); },
    general() {
      tone(196, 0.35, "sine", 0.06);
      tone(294, 0.4, "triangle", 0.04);
      tone(392, 0.5, "sine", 0.035);
    },
    dig() { tone(140, 0.12, "square", 0.02, 80); },
    hit() { tone(240, 0.04, "square", 0.015, 160); },
    leak() { tone(160, 0.22, "sawtooth", 0.04, 70); },
    wave() { tone(330, 0.16, "triangle", 0.04, 440); },
    win() { [392, 494, 587, 784].forEach((f, i) => setTimeout(() => tone(f, 0.22, "sine", 0.045), i * 120)); },
    lose() { [330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.28, "triangle", 0.04), i * 140)); },
    skill() { tone(180, 0.28, "sawtooth", 0.03, 420); tone(720, 0.2, "sine", 0.03); },
  };

  global.HGAudio = api;
})(window);

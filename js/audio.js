/* 程序合成音效，不依赖外部音频文件。 */
(function (global) {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (muted) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slide) {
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

  function noise(dur, gain) {
    const ac = ensure();
    if (!ac) return;
    const n = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, n, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ac.createBufferSource();
    const g = ac.createGain();
    const f = ac.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 900;
    src.buffer = buf;
    g.gain.value = gain || 0.04;
    src.connect(f);
    f.connect(g);
    g.connect(ac.destination);
    src.start();
  }

  const api = {
    setMuted(v) { muted = !!v; },
    isMuted() { return muted; },
    unlock() { ensure(); },
    click() { tone(520, 0.06, "triangle", 0.03); },
    summon() { tone(660, 0.12, "sine", 0.045, 880); },
    merge() { tone(420, 0.1, "triangle", 0.05, 640); tone(840, 0.16, "sine", 0.03); },
    general() {
      tone(196, 0.35, "sine", 0.06);
      tone(294, 0.4, "triangle", 0.04);
      tone(392, 0.5, "sine", 0.035);
    },
    dig() { noise(0.16, 0.05); tone(140, 0.12, "square", 0.02, 80); },
    bless() { tone(523, 0.18, "sine", 0.04, 784); tone(784, 0.28, "sine", 0.03); },
    hit() { tone(240, 0.04, "square", 0.015, 160); },
    leak() { tone(160, 0.22, "sawtooth", 0.04, 70); },
    wave() { tone(330, 0.16, "triangle", 0.04, 440); },
    win() {
      [392, 494, 587, 784].forEach((f, i) => setTimeout(() => tone(f, 0.22, "sine", 0.045), i * 120));
    },
    lose() {
      [330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.28, "triangle", 0.04), i * 140));
    },
    spell() { tone(180, 0.28, "sawtooth", 0.03, 420); tone(720, 0.2, "sine", 0.03); },
  };

  global.WKAudio = api;
})(window);

// 効果音は外部ファイルを使わず、Web Audio で作る。
function stationSound() {
  let ctx = null;
  function audio() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, { type = 'sine', vol = 0.2, delay = 0, slideTo = null } = {}) {
    const a = audio();
    const t0 = a.currentTime + delay;
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.linearRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(a.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }
  function noise(dur, vol, delay = 0) {
    const a = audio();
    const len = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = a.createBufferSource();
    const gain = a.createGain();
    gain.gain.value = vol;
    src.buffer = buf;
    src.connect(gain).connect(a.destination);
    src.start(a.currentTime + delay);
  }
  return {
    beep() { tone(1040, 0.08, { type: 'square', vol: 0.05 }); },
    deny() { tone(190, 0.28, { type: 'sawtooth', vol: 0.08 }); },
    clunk() { tone(110, 0.22, { type: 'triangle', vol: 0.35 }); noise(0.05, 0.25); },
    flicker() { noise(0.04, 0.12); },
    // 通過する列車の警笛と走行音
    train(duration) {
      tone(349, 1.8, { type: 'sawtooth', vol: 0.07 });
      tone(440, 1.8, { type: 'sawtooth', vol: 0.07 });
      tone(55, duration, { type: 'sine', vol: 0.18, slideTo: 40 });
      noise(duration, 0.06);
    },
    // 電源が入ったときの低い音
    powerUp() { tone(60, 1.2, { type: 'sine', vol: 0.25, slideTo: 120 }); tone(880, 0.3, { type: 'triangle', vol: 0.08, delay: 0.5 }); },
    // 脱出
    chime() { [0, 0.25, 0.5, 0.75].forEach((d, i) => tone([523, 659, 784, 1046][i], 0.5, { type: 'triangle', vol: 0.12, delay: d })); }
  };
}

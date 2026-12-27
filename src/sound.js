// 効果音。外部の音声素材を使わず、Web Audio で合成する。
// ブラウザの決まりで、最初の操作（タイトルの「はじめる」）の後から鳴る。
window.Station = window.Station || {};
window.Station.sound = (() => {
  let ctx = null;
  let master = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = null) {
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.linearRampToValueAtTime(slideTo, t0 + dur);
    env.gain.setValueAtTime(gain, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, gain, cutoff, when = 0) {
    const t0 = ctx.currentTime + when;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(env).connect(master);
    src.start(t0);
  }

  const effects = {
    // 発車ベルに近い2音
    chime() { tone(988, 0.6, 'sine', 0.25); tone(1319, 0.9, 'sine', 0.2, 0.25); },
    // 操作が正しくない
    ng() { tone(180, 0.35, 'square', 0.15); },
    // 小さな金属音（スイッチ・錠）
    clack() { noise(0.05, 0.4, 2000); },
    // 扉や シャッターが動く
    open() { tone(200, 0.9, 'sawtooth', 0.06, 0, 90); noise(0.9, 0.12, 600); },
    // ブレーカーが落ちる
    trip() { noise(0.3, 0.5, 800); tone(120, 0.4, 'square', 0.18); },
    // 列車が通る音
    rumble() { noise(4.5, 0.35, 160); },
    // 警笛
    horn() { tone(370, 1.6, 'sawtooth', 0.09); tone(466, 1.6, 'sawtooth', 0.08); },
    // 時計の秒
    tick() { tone(1800, 0.02, 'square', 0.05); },
    // 正解の上昇音
    ok() { tone(660, 0.15, 'triangle', 0.25); tone(990, 0.3, 'triangle', 0.25, 0.15); },
    // 出口の開放
    fanfare() { tone(523, 0.3, 'triangle', 0.25); tone(659, 0.3, 'triangle', 0.25, 0.25); tone(784, 0.6, 'triangle', 0.25, 0.5); },
  };

  return {
    play(name) {
      if (!ensure() || !effects[name]) return;
      effects[name]();
    },
    // 駅の構内の低い音（ループ）。開始は一度だけ
    startAmbience() {
      if (!ensure()) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 55;
      gain.gain.value = 0.04;
      osc.connect(gain).connect(master);
      osc.start();
    },
  };
})();

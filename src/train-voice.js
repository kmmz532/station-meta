// 車内放送。電車の進みの変化から、流す文を順に並べる。声は assets/voice-embed.js（作り方は tools/voice/make-voice.mjs）。
// 番号は行先の番号（STATION_LINE_STOPS の順。米田は STATION_HOME_STOP）。

// 次に止まる駅と、そこへ着く向きの、扉が開く側。ホームはどの駅も線路の南にある
function stationVoiceStop(state) {
  const { phase, leg, stop } = state;
  if (phase !== 'testing' || leg === 'halt' || leg === 'again' || leg === 'out') return null;
  return { stop: leg === 'home' ? STATION_HOME_STOP : leg === 'onward' ? 2 : stop, exit: stationTrialWay(state) > 0 ? 'exit-right' : 'exit-left' };
}

function stationTrainVoice(view, state, dt, { cleared, target }) {
  const voice = view.voice ??= { queue: [], wait: 0, phase: state.phase, leg: state.leg, soon: false };
  const say = (...lines) => { voice.queue = lines; }; // 新しい放送は、残りの放送に替わる
  const next = stationVoiceStop(state), started = state.phase === 'testing' && (voice.phase !== 'testing' || voice.leg !== state.leg);
  if (state.phase === 'testing' && voice.phase !== 'testing') say(0.9, 'doors');
  if (started && state.leg === 'halt') say(1.5, 'signal');
  if (started && next) {
    const { stop, exit } = next, lead = voice.phase === 'testing' ? 1 : STATION_TRAIN.start - 0.9 + 0.6, about = [];
    if (cleared && !state.through && target) about.push(`${target.local ? 'local' : 'express'}-${target.pointed}`, 0.5); // 始発から終点までの案内
    const long = Math.abs(stationLegEnd(state) - state.from) > 200;
    if (about.length && !target.local && long) about.push('skip', 0.5);
    say(...(voice.phase === 'testing' ? [] : [0.9, 'doors']), lead, ...about, `next-${stop}`, 0.4, exit);
    voice.soon = !long; // 短い区間は「次は」だけにする
  }
  if (next && !voice.soon && stationTrialSeconds(state) - state.t < 15) {
    voice.soon = true;
    say(`soon-${next.stop}`, 0.4, next.exit, ...(next.stop === 2 ? [0.4, 'short'] : []));
  }
  if (state.phase !== 'testing' && voice.phase === 'testing') say(...(voice.queue.length ? voice.queue : [2.2, 'thanks']));
  voice.phase = state.phase;
  voice.leg = state.leg;
  // 前の文が終わったら、次の文を流す。数は、間を空ける秒数
  voice.wait = Math.max(0, voice.wait - dt);
  while (!voice.wait && voice.queue.length) {
    const line = voice.queue.shift();
    if (typeof line === 'number') { voice.wait = line; continue; }
    view.playSound(`voice/${line}`, { range: 34 });
    voice.wait = STATION_VOICE[line];
  }
  return voice.queue.length > 0;
}

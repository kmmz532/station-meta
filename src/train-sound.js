// 電車が走る音。モーター（VVVFインバーター）と、車輪の響き。
// インバーターは、速くなるほど1周期のパルスの数を減らす。切り替わるたびに音の高さが下がり、また上がっていく。

const STATION_INVERTER = Object.freeze({
  hz: 11,        // 速さ1 m/sあたりの、モーターへ流す電気の周波数
  start: [21, 19], // 動き始め（[パルスの数, 周波数]）。速さによらず同じ高さで鳴る
  gears: [[9, null], [15, 27], [25, 15], [38, 9], [50, 5], [Infinity, 3]] // [この周波数まで, パルスの数]
});
const STATION_MOTORS = [...new Set([STATION_INVERTER.start[0], ...STATION_INVERTER.gears.map(([, pulses]) => pulses).filter(Boolean)])];

// 今の速さ（m/s）と、加速・減速の強さ（m/s²）。位置の式から求める
function stationTrainPace(state) {
  const step = 0.1, at = (dt) => stationTrainX({ ...state, t: Math.max(0, state.t + dt) });
  const [before, now, after] = [at(-step), at(0), at(step)];
  return { speed: Math.abs(after - before) / (2 * step), push: Math.abs(after - 2 * now + before) / step ** 2 };
}

// 鳴らすモーターの音。{ pulses, rate }
function stationMotorTone(speed) {
  const { hz, start, gears } = STATION_INVERTER, frequency = speed * hz;
  const pulses = gears.find(([to]) => frequency < to)[1];
  return pulses === null ? { pulses: start[0], rate: start[1] / 50 } : { pulses, rate: frequency / 50 };
}

function stationTrainSound(view, state) {
  const { speed, push } = view.object.moving ? stationTrainPace(state) : { speed: 0, push: 0 };
  const running = speed > 0.03;
  const tone = stationMotorTone(speed);
  // 加速と減速の間は大きく、一定の速さで走る間は、電気をほとんど流さない
  const load = running ? (push > 0.2 ? 0.34 : 0.05) : 0;
  for (const pulses of STATION_MOTORS)
    view.loopSound(`audio/motor:${pulses}`, { volume: pulses === tone.pulses ? load : 0, rate: tone.rate, range: 55 });
  view.loopSound('audio/rumble', { volume: running ? Math.min(0.9, 0.12 + speed * 0.13) : 0, rate: 0.6 + Math.min(1, speed / 8) * 0.8, range: 60 });
}

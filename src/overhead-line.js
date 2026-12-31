// 架線。電車の屋根のパンタグラフ（上端が STATION_WIRE.y）に触れる高さに、線路に沿って張る。
// 地下は、天井から支える棒（剛体架線）。屋外（岬公園駅）は、柱でつるした線。

const STATION_WIRE = Object.freeze({
  y: 4.065,        // 下面の高さ（線路の高さに対して）
  pitch: 5,        // 地下で支える間隔（m）
  open: [STATION_MISAKI.mouth + 1.6, STATION_CITY.mouth - 1.6], // 屋外の範囲（坑門の外側の面）
  posts: [280, 303, 326, 353, 376], // 柱の x。灯台を見る所を避ける
  postZ: -40.8,    // 柱の位置（線路の北の護岸・掘割の壁の上）
  hang: 1.15,      // 柱の所での、つり線と架線の間
  sag: 0.55        // 柱の間の中央で、つり線が下がる長さ
});

function stationBuildOverheadLine(context) {
  const { THREE } = Metaroom, { scene } = context.render, { trackZ, mouthTop, westX, mouthX } = PLATFORM_TRACK;
  const { y, pitch, open, posts, postZ, hang, sag } = STATION_WIRE, { x: vault } = STATION_VAULT, items = [];
  const grey = 0xa9aeb0, dark = 0x4a4f52, brown = 0x7a4a34;
  const add = (size, at, color, turn) => items.push({ size, at, color, turn });
  // 2点 [x, y] を結ぶ、細い棒
  const link = ([x0, y0], [x1, y1], thick, color, z = trackZ) => add([Math.hypot(x1 - x0, y1 - y0), thick, thick], [(x0 + x1) / 2, (y0 + y1) / 2, z], color, [0, 0, Math.atan2(y1 - y0, x1 - x0)]);
  // from から to までを、およそ step ごとに分けた x
  const split = (from, to, step) => { const n = Math.max(1, Math.round((to - from) / step)); return Array.from({ length: n + 1 }, (_, k) => from + (to - from) * k / n); };
  const rail = (x) => y + stationTrackY(x);

  // 地下。top は、その x での天井の高さ
  const rigid = (from, to, top) => {
    const line = split(from, to, 4);
    for (let k = 1; k < line.length; k += 1) {
      const a = line[k - 1], b = line[k], c = (a + b) / 2, turn = [0, 0, Math.atan2(rail(b) - rail(a), b - a)], long = Math.hypot(b - a, rail(b) - rail(a)) + 0.004;
      add([long, 0.02, 0.03], [c, (rail(a) + rail(b)) / 2 + 0.01, trackZ], 0xb87345, turn); // 銅の線
      add([long, 0.05, 0.09], [c, (rail(a) + rail(b)) / 2 + 0.045, trackZ], grey, turn);    // それを抱える棒
    }
    for (const x of split(from, to, pitch).slice(1, -1)) {
      const base = rail(x), up = top(x);
      add([0.07, 0.05, 0.07], [x, base + 0.095, trackZ], brown);
      add([0.06, 0.04, 0.72], [x, base + 0.14, trackZ], dark);
      for (const side of [-1, 1]) add([0.035, up - base - 0.12, 0.035], [x, (up + base + 0.12) / 2, trackZ + side * 0.33], dark);
    }
  };
  const slab = (x) => mouthTop + stationTrackY(x);
  rigid(-westX + 0.1, -mouthX.west - 0.2, slab);
  rigid(-mouthX.west - 0.2, mouthX.east + 0.2, () => STATION_SIZE.platformHeight);
  rigid(mouthX.east + 0.2, open[0] + 0.5, slab);
  rigid(open[1] - 0.5, vault[0] - 0.06, slab);
  rigid(vault[0] - 0.06, vault[1] + 0.06, () => stationVaultTop(trackZ - 0.33) - STATION_CITY.depth);
  rigid(vault[1] + 0.06, STATION_CITY.end - 0.1, slab);

  // 屋外。両端は坑門の壁に留める
  const ends = [open[0], ...posts, open[1]];
  const high = (x) => rail(x) + hang;
  split(...open, 4).forEach((b, k, line) => { if (k) link([line[k - 1], rail(line[k - 1]) + 0.012], [b, rail(b) + 0.012], 0.022, 0xb87345); });
  for (let k = 1; k < ends.length; k += 1) {
    const [a, b] = [ends[k - 1], ends[k]], line = split(a, b, 3);
    const rope = (x) => { const t = (x - a) / (b - a); return high(a) + (high(b) - high(a)) * t - sag * 4 * t * (1 - t); };
    for (let n = 1; n < line.length; n += 1) {
      link([line[n - 1], rope(line[n - 1])], [line[n], rope(line[n])], 0.024, dark);
      if (n < line.length - 1) add([0.012, rope(line[n]) - rail(line[n]), 0.012], [line[n], (rope(line[n]) + rail(line[n])) / 2, trackZ], dark);
    }
  }
  for (const x of posts) {
    const top = high(x) + 0.55, reach = trackZ - postZ;
    const foot = -1.4; // 護岸や壁の中から立てる
    add([0.2, top - foot, 0.2], [x, (top + foot) / 2, postZ], 0x8b9294);
    add([0.26, 0.05, 0.26], [x, top + 0.025, postZ], dark);
    add([0.07, 0.07, reach + 0.3], [x, high(x) + 0.06, postZ + (reach + 0.3) / 2], 0x8b9294); // 腕
    const brace = Math.hypot(reach * 0.6, 0.45);
    add([0.045, 0.045, brace], [x, high(x) + 0.3, postZ + reach * 0.3], 0x8b9294, [Math.atan2(0.45, reach * 0.6), 0, 0]);
    add([0.05, 0.05, reach - 0.5], [x, rail(x) + 0.28, postZ + (reach - 0.5) / 2], 0x8b9294); // 架線の左右を決める腕
    add([0.03, 0.03, 0.62], [x, rail(x) + 0.15, trackZ - 0.27], dark, [Math.atan2(0.26, 0.55), 0, 0]);
    for (const [py, pz] of [[high(x) + 0.06, postZ + 0.45], [rail(x) + 0.28, postZ + 0.45]]) for (let n = 0; n < 4; n += 1) add([0.13, 0.13, 0.035], [x, py, pz + n * 0.075], brown); // 碍子
  }
  // 遠くの区間は描かずに済むよう、場所ごとに分ける
  const groups = new Map();
  for (const item of items) { const key = Math.floor(item.at[0] / 60); groups.set(key, [...(groups.get(key) ?? []), item]); }
  for (const list of groups.values()) stationBoxes(scene, list, { surface: 'steel', roughness: 0.5, metalness: 0.2 });
}

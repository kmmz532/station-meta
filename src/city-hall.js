// 市役所。広場の南に建つ、時計塔のある3階建て。正面は北（-Z）を向く。
// 形は、正面の下の中央を原点とし、+Z を広場の側とした座標で作り、材質ごとに1つの形へまとめる。
// 寸法は m。時計の針は stationNow() の時刻を指し、正時に塔の鐘が時刻の数だけ鳴る。

const STATION_HALL = Object.freeze({
  wing: 22, deep: 14, bay: 6.3, out: 0.6, // 建物の幅の半分・奥行き、中央の張り出しの幅の半分と出
  bays: [8.1, 11.7, 15.3, 18.9], piers: [9.9, 13.5, 17.1, 20.7], // 翼の窓と柱形の中心
  porch: { half: 6.1, front: 5, floor: 0.48, columns: [-5.25, -3.15, -1.05, 1.05, 3.15, 5.25], z: 4.45 },
  tower: { z: -4, half: 2.6, dial: 20.5, bell: 26, radius: 1.5 },
  bell: [624, 0, 20], // 広場の鐘
  stone: 'plaster/#b5b0a5', trim: 'plaster/#e6e2d8', granite: 'concrete/#8d877c', copper: 'steel/#5f9684', seam: 'steel/#4b7c6c',
  frame: 'wood/#efe8d6', oak: 'wood/#5a3a22', gold: 'brass/#c79a4a', iron: 'paint/#2d3532', dark: 'dark/#2a2621', glow: 'lamp/#fff0cc'
});

// 文字盤・窓・扉・札の絵を1枚に集める。cells は [左, 上, 幅, 高さ]（1辺を2048とした値）
const STATION_HALL_CELLS = Object.freeze({
  dial: [0, 0, 1024, 1024], window: [1024, 0, 256, 512], door: [1024, 512, 448, 924], hours: [1536, 512, 512, 324],
  plaque: [1536, 860, 128, 540], name: [0, 1460, 2048, 276], bell: [0, 1760, 1024, 200]
});
function stationHallPictures() {
  const { THREE } = Metaroom, serif = '"Yu Mincho", "Hiragino Mincho ProN", serif';
  const paint = (glow) => (g, S) => {
    g.scale(S / 2048, S / 2048);
    g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 2048);
    const cell = ([x, y, w, h], draw) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(w, h); g.restore(); };
    const text = (words, x, y, size, color, wide) => { g.fillStyle = color; g.font = `700 ${size}px ${serif}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(words, x, y, wide); };
    const fade = (h, stops) => { const f = g.createLinearGradient(0, 0, 0, h); stops.forEach(([t, color]) => f.addColorStop(t, color)); return f; };
    cell(STATION_HALL_CELLS.dial, (w) => {
      const c = w / 2;
      g.fillStyle = glow ? '#8d7d58' : '#f3ecd8'; g.fillRect(0, 0, w, w);
      g.translate(c, c);
      g.strokeStyle = glow ? '#000' : '#26221c'; g.lineWidth = 7;
      for (const r of [494, 452, 300]) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
      for (let k = 0; k < 60; k++) { g.save(); g.rotate(k * Math.PI / 30); g.fillStyle = g.strokeStyle; g.fillRect(k % 5 ? -4 : -10, -492, k % 5 ? 8 : 20, 40); g.restore(); }
      ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, k) => { g.save(); g.rotate(k * Math.PI / 6); text(n, 0, -374, 132, g.strokeStyle, 150); g.restore(); });
    });
    const [wx, wy, ww, wh] = STATION_HALL_CELLS.window;
    for (let k = 0; k < 4; k++) cell([wx + k * ww, wy, ww, wh], (w, h) => { // 0・1 は消えた窓、2・3 は明かりのある窓
      const lit = k > 1;
      if (glow && !lit) return;
      g.fillStyle = lit ? fade(h, glow ? [[0, '#c98d45'], [0.35, '#a86e32'], [1, '#6b431d']] : [[0, '#ffe2ab'], [1, '#c99a5e']]) : fade(h, [[0, '#8fa9ba'], [0.45, '#54697a'], [1, '#2b3a45']]);
      g.fillRect(0, 0, w, h);
      if (lit) { g.fillStyle = glow ? '#ffe0a0' : '#fff6da'; g.beginPath(); g.ellipse(w * 0.5, h * 0.2, 30, 18, 0, 0, 7); g.fill(); g.fillStyle = glow ? '#2b1a0a' : '#6b4526'; g.fillRect(w * 0.12, h * 0.72, w * (k === 2 ? 0.34 : 0.7), h * 0.28); }
      for (const s of [0, 1]) for (let f = 0; f < 5; f++) { // 両脇のカーテン
        g.fillStyle = glow ? ['#5a3a1a', '#6e4822'][f % 2] : lit ? ['#d8b98a', '#c5a473'][f % 2] : ['#a9aea6', '#8d948f'][f % 2];
        const cx = s ? w - 10 - f * 10 : f * 10; g.fillRect(cx, 0, 10, h);
      }
      if (!lit && k) { g.fillStyle = '#c9c6b6'; g.fillRect(50, 0, w - 100, h * 0.42); g.fillStyle = '#a5a294'; g.fillRect(50, h * 0.42, w - 100, 6); }
      if (!glow) { g.fillStyle = 'rgba(235,245,250,0.16)'; g.beginPath(); g.moveTo(0, h * 0.55); g.lineTo(w, h * 0.1); g.lineTo(w, h * 0.3); g.lineTo(0, h * 0.75); g.fill(); }
    });
    cell(STATION_HALL_CELLS.door, (w, h) => { // ガラスの奥に見える、玄関広間と階段
      g.fillStyle = fade(h, glow ? [[0, '#a87738'], [0.5, '#8a5c2a'], [1, '#4a2f16']] : [[0, '#f3d8a6'], [0.7, '#c79b62'], [1, '#8a6238']]); g.fillRect(0, 0, w, h);
      g.fillStyle = glow ? '#ffdf9c' : '#fff4d4'; g.beginPath(); g.ellipse(w / 2, h * 0.3, 46, 24, 0, 0, 7); g.fill();
      for (let k = 0; k < 9; k++) { const t = k / 9; g.fillStyle = glow ? (k % 2 ? '#5b3a1b' : '#734b24') : (k % 2 ? '#a87b4c' : '#c2935e'); g.fillRect(w * (0.16 + t * 0.12), h * (0.8 - t * 0.2), w * (0.68 - t * 0.24), h * 0.024); }
      for (const x of [0.06, 0.86]) { g.fillStyle = glow ? '#6d4620' : '#e0c08c'; g.fillRect(w * x, h * 0.3, w * 0.08, h * 0.55); }
      g.fillStyle = glow ? '#3a2411' : '#7a5633'; g.fillRect(0, h * 0.85, w, h * 0.15);
    });
    const dim = (color) => (glow ? '#3a3222' : color);
    cell(STATION_HALL_CELLS.hours, (w, h) => {
      g.fillStyle = glow ? '#1c1c18' : '#f6f1e2'; g.fillRect(0, 0, w, h);
      text('開庁時間', w / 2, h * 0.27, 74, glow ? '#000' : '#2a2620');
      text('8:30〜17:15', w / 2, h * 0.6, 84, glow ? '#000' : '#23513f', w * 0.92);
      text('土曜・日曜・祝日は閉庁', w / 2, h * 0.86, 38, glow ? '#000' : '#2a2620');
    });
    cell(STATION_HALL_CELLS.plaque, (w, h) => { g.fillStyle = glow ? '#120e08' : '#5a3c22'; g.fillRect(0, 0, w, h); [...'米田市役所'].forEach((letter, k) => text(letter, w / 2, h * (0.12 + k * 0.19), 90, dim('#f3deb0'))); });
    cell(STATION_HALL_CELLS.name, (w, h) => {
      g.fillStyle = glow ? '#0b0d0c' : '#2e3a36'; g.fillRect(0, 0, w, h);
      g.strokeStyle = dim('#c8a256'); g.lineWidth = 8; g.strokeRect(18, 18, w - 36, h - 36);
      [...'米田市役所'].forEach((letter, k) => text(letter, w * (0.18 + k * 0.16), h * 0.53, 196, glow ? '#8a6f3c' : '#f0d394'));
    });
    cell(STATION_HALL_CELLS.bell, (w, h) => { g.fillStyle = glow ? '#141008' : '#4d3420'; g.fillRect(0, 0, w, h); text('広場の鐘　ご自由にお鳴らしください', w / 2, h * 0.53, 56, dim('#f6e6c0'), w * 0.94); });
  };
  const map = stationCanvasTexture(paint(false), 2048, 1, 1), emissiveMap = stationCanvasTexture(paint(true), 512, 1, 1);
  return new THREE.MeshStandardMaterial({ map, emissiveMap, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.4 });
}

// 形を材質ごとに集める入れ物。at を変えると、以後の部品はその位置と向きに置かれる
class StationHallParts {
  constructor() { this.bags = new Map(); this.at = new Metaroom.THREE.Matrix4(); }
  turned(yaw, [x, y, z] = [0, 0, 0], draw) {
    const { THREE } = Metaroom, before = this.at;
    this.at = before.clone().multiply(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z));
    draw();
    this.at = before;
  }
  add(key, geometry, [x, y, z] = [0, 0, 0], turn) {
    if (turn) geometry.rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]);
    geometry.translate(x, y, z).applyMatrix4(this.at);
    if (!this.bags.has(key)) this.bags.set(key, []);
    this.bags.get(key).push(geometry);
  }
  box(key, size, at, turn) { this.add(key, new Metaroom.THREE.BoxGeometry(...size), at, turn); }
  // 幅 [a, b]・高さ [y0, y1]・奥行き [z0, z1] の箱
  span(key, [a, b], [y0, y1], [z0, z1]) { this.box(key, [b - a, y1 - y0, z1 - z0], [(a + b) / 2, (y0 + y1) / 2, (z0 + z1) / 2]); }
  shape(key, shape, depth, at) { this.add(key, new Metaroom.THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 14 }), at); }
  lathe(key, points, at, sides = 28) { this.add(key, new Metaroom.THREE.LatheGeometry(points.map(([r, y]) => new Metaroom.THREE.Vector2(r, y)), sides), at); }
  // 絵の一部を貼った面
  picture([cx, cy, cw, ch], [w, h], at, round = false) {
    const { THREE } = Metaroom, geometry = round ? new THREE.CircleGeometry(w / 2, 48) : new THREE.PlaneGeometry(w, h), { uv } = geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (cx + uv.getX(i) * cw) / 2048, 1 - (cy + (1 - uv.getY(i)) * ch) / 2048);
    this.add('picture', geometry, at);
  }
  build(parent, pictures) {
    const { THREE, surfaceMesh } = Metaroom;
    for (const [key, list] of this.bags) {
      const geometry = stationMerge(list), [kind, color] = key.split('/');
      if (kind === 'picture') { parent.add(new THREE.Mesh(geometry, pictures)); continue; }
      const { position, normal, uv } = geometry.attributes; // 質感は、面の向きに合わせて実寸で貼る
      for (let i = 0; i < uv.count; i++) {
        const nx = Math.abs(normal.getX(i)), ny = Math.abs(normal.getY(i)), nz = Math.abs(normal.getZ(i));
        uv.setXY(i, nx > ny && nx > nz ? position.getZ(i) : position.getX(i), ny > nx && ny > nz ? position.getZ(i) : position.getY(i));
      }
      geometry.userData.metricUV = true;
      const material = stationMaterial(kind, color);
      parent.add(material.userData.surface ? surfaceMesh(geometry, material) : new THREE.Mesh(geometry, material));
    }
  }
}

const stationHallRect = (path, a, b, y0, y1) => { path.moveTo(a, y0); path.lineTo(b, y0); path.lineTo(b, y1); path.lineTo(a, y1); path.closePath(); return path; };
const stationHallArch = (path, x, half, y0, spring) => { path.moveTo(x - half, y0); path.lineTo(x + half, y0); path.lineTo(x + half, spring); path.absarc(x, spring, half, 0, Math.PI, false); path.closePath(); return path; };
function stationHallRing(x, y, r0, r1) {
  const ring = new Metaroom.THREE.Shape();
  ring.absarc(x, y, r1, 0, Math.PI, false); ring.absarc(x, y, r0, Math.PI, 0, true); ring.closePath();
  return ring;
}

// 半円の窓か扉の、枠と桟とせり石
function stationHallArchParts(p, x, half, bottom, spring, door, pick) {
  const { frame, oak, gold, trim } = STATION_HALL, wood = door ? oak : frame, z = -0.2;
  p.picture(door ? STATION_HALL_CELLS.door : pick, [half * 2, spring + half - bottom], [x, (bottom + spring + half) / 2, -0.26]);
  p.shape(wood, stationHallRing(x, spring, half - 0.09, half + 0.02), 0.1, [0, 0, z - 0.05]);
  for (const a of [Math.PI / 3, Math.PI * 2 / 3]) p.box(wood, [half * 0.95, 0.045, 0.06], [x + Math.cos(a) * half / 2, spring + Math.sin(a) * half / 2, z], [0, 0, a]);
  p.box(wood, [half * 2, 0.11, 0.12], [x, spring, z]);
  for (const s of [-1, 1]) p.span(wood, [x + s * (half - 0.045) - 0.045, x + s * (half - 0.045) + 0.045], [bottom, spring], [z - 0.05, z + 0.05]);
  if (door) for (const s of [-1, 1]) { // 両開きのガラス扉
    const c = x + s * half / 2;
    p.box(oak, [0.09, spring - bottom, 0.07], [x + s * 0.052, (bottom + spring) / 2, z]);
    p.box(oak, [half, 0.3, 0.07], [c, bottom + 0.16, z]);
    p.box(oak, [half, 0.07, 0.06], [c, bottom + 1.0, z]);
    p.box(gold, [half - 0.2, 0.2, 0.012], [c, bottom + 0.17, z + 0.04]);
    p.add(gold, stationLimb([x + s * 0.16, bottom + 0.8, z + 0.1], [x + s * 0.16, bottom + 1.5, z + 0.1], 0.018, 0.018, 10));
    for (const y of [0.86, 1.44]) p.box(gold, [0.025, 0.025, 0.1], [x + s * 0.16, bottom + y, z + 0.05]);
  } else {
    p.box(wood, [0.07, spring - bottom, 0.08], [x, (bottom + spring) / 2, z]);
    for (const t of [0.36, 0.7]) p.box(wood, [half * 2, 0.045, 0.06], [x, bottom + (spring - bottom) * t, z]);
    p.box(wood, [half * 2, 0.1, 0.1], [x, bottom + 0.05, z]);
    p.box(trim, [half * 2 + 0.4, 0.14, 0.62], [x, bottom - 0.06, -0.06]);
  }
  for (let k = 0; k < 9; k++) { // せり石。中央は要石
    const a = (k + 0.5) * Math.PI / 9, key = k === 4, r = half + 0.21 + (key ? 0.05 : 0);
    p.box(trim, [key ? 0.56 : 0.4, key ? 0.32 : (half + 0.16) * Math.PI / 9 - 0.025, key ? 0.3 : 0.2], [x + Math.cos(a) * r, spring + Math.sin(a) * r, key ? 0.05 : 0.02], [0, 0, a]);
  }
}

// 四角い窓。枠・桟・窓台・持ち送り・庇
function stationHallWindow(p, x, half, bottom, height, gable, pick) {
  const { THREE } = Metaroom, { frame, trim } = STATION_HALL, z = -0.2, top = bottom + height;
  p.picture(pick, [half * 2, height], [x, bottom + height / 2, -0.26]);
  for (const s of [-1, 1]) {
    p.box(frame, [0.09, height, 0.1], [x + s * (half - 0.045), bottom + height / 2, z]);
    p.box(trim, [0.17, height, 0.1], [x + s * (half + 0.09), bottom + height / 2, 0.03]);
    p.box(trim, [0.15, 0.22, 0.2], [x + s * (half - 0.05), bottom - 0.25, 0.08]);
    if (gable) p.box(trim, [0.16, 0.34, 0.26], [x + s * (half + 0.09), top + 0.12, 0.11]);
  }
  for (const [y, h, d] of [[0.05, 0.1, 0.1], [height - 0.05, 0.1, 0.1], [height * 0.62, 0.09, 0.1], [height * 0.31, 0.04, 0.06], [height * 0.81, 0.04, 0.06]]) p.box(frame, [half * 2, h, d], [x, bottom + y, z]);
  p.box(frame, [0.07, height, 0.08], [x, bottom + height / 2, z]);
  p.box(trim, [half * 2 + 0.5, 0.14, 0.64], [x, bottom - 0.06, -0.04]);
  p.box(trim, [half * 2 + 0.34, 0.26, 0.14], [x, top + 0.13, 0.05]);
  p.box(trim, [half * 2 + 0.7, 0.1, 0.44], [x, top + 0.31, 0.17]);
  if (!gable) return p.box(trim, [0.3, 0.42, 0.24], [x, top + 0.13, 0.1]);
  const w = half + 0.35, hood = new THREE.Shape([new THREE.Vector2(x - w, 0), new THREE.Vector2(x + w, 0), new THREE.Vector2(x, 0.44)]);
  p.shape(trim, hood, 0.22, [0, top + 0.355, -0.02]);
  const slope = Math.atan2(0.44, w);
  for (const s of [-1, 1]) p.box(trim, [Math.hypot(w, 0.44) + 0.05, 0.09, 0.42], [x + s * w / 2, top + 0.36 + 0.25, 0.18], [0, 0, -s * slope]);
}

// 壁1面。run は壁の範囲、ends は左右の端を外へ回すか、bays と piers は窓と柱形の中心、doors は扉の中心
function stationHallFace(p, { run: [a, b], trimRun = [a, b], ends = [0, 0], bays, piers, doors = null, thick = 0.4, seed = 0 }) {
  const { THREE } = Metaroom, { stone, trim, granite } = STATION_HALL, half = 0.85;
  const wall = stationHallRect(new THREE.Shape(), a, b, 0, 14), lows = doors ?? bays, low = doors ? 0.48 : 1.4;
  const [wx, wy, ww, wh] = STATION_HALL_CELLS.window, pick = (k) => [wx + ((seed + k * 7) % 5 === 0 ? 2 + k % 2 : k % 2) * ww, wy, ww, wh];
  for (const x of lows) wall.holes.push(stationHallArch(new THREE.Path(), x, half, low, 3.15));
  for (const x of bays) for (const [y, h] of doors ? [[10, 2.1]] : [[5.9, 2.4], [10, 2.1]]) wall.holes.push(stationHallRect(new THREE.Path(), x - 0.8, x + 0.8, y, y + h));
  p.shape(stone, wall, thick, [0, 0, -thick]);
  lows.forEach((x, k) => stationHallArchParts(p, x, half, low, 3.15, Boolean(doors), pick(k)));
  bays.forEach((x, k) => { if (!doors) stationHallWindow(p, x, 0.8, 5.9, 2.4, true, pick(k + 11)); stationHallWindow(p, x, 0.8, 10, 2.1, false, pick(k + 23)); });
  // 壁に沿って回す帯
  const band = (key, y, h, d, gaps) => stationCut(trimRun[0] - ends[0] * d, trimRun[1] + ends[1] * d, gaps).forEach((part) => p.span(key, part, [y, y + h], [0.04 - Math.min(thick, 0.6), d]));
  const gaps = lows.map((x) => [x - half - 0.006, x + half + 0.006]), openings = doors ? gaps : [];
  // 腰石と、1階の石積み。目地の分だけ間を空ける
  const course = (key, y, h, d, wide, row, holes) => stationCut(trimRun[0] - ends[0] * d, trimRun[1] + ends[1] * d, holes).forEach(([from, to]) => {
    const count = Math.max(1, Math.round((to - from) / wide)), step = (to - from) / count, shift = row % 2 && count > 1 ? step / 2 : 0;
    for (let k = 0; k <= count; k++) {
      const lo = Math.max(from, from + k * step - shift), hi = Math.min(to, from + (k + 1) * step - shift);
      if (hi - lo > 0.05) p.span(key, [lo + (lo > from ? 0.022 : 0), hi - (hi < to ? 0.022 : 0)], [y, y + h - 0.045], [-0.05, d]);
    }
  });
  course(granite, 0, 0.5, 0.16, 1.3, 0, openings); course(granite, 0.5, 0.47, 0.13, 1.3, 1, openings);
  band(trim, 0.97, 0.12, 0.2, openings);
  for (let row = 0; row < 5; row++) course(stone, 1.12 + row * 0.406, 0.406, 0.13, 1.1, row, gaps);
  for (const [y, h, d] of [[4.6, 0.16, 0.16], [4.76, 0.22, 0.1], [4.98, 0.16, 0.28], [9.38, 0.1, 0.1], [9.48, 0.12, 0.18], [13.02, 0.2, 0.2], [13.22, 0.36, 0.14], [13.74, 0.2, 0.72], [13.94, 0.18, 0.84]]) band(trim, y, h, d, []);
  // 軒の歯形と持ち送り
  for (let u = trimRun[0] + 0.1; u < trimRun[1]; u += 0.3) p.box(trim, [0.16, 0.16, 0.24], [u, 13.64, 0.1]);
  for (let u = trimRun[0] + 0.45; u < trimRun[1]; u += 0.9) p.box(trim, [0.2, 0.15, 0.56], [u, 13.67, 0.27]);
  for (const x of piers) { // 2階と3階を通す柱形
    p.span(trim, [x - 0.42, x + 0.42], [5.14, 5.5], [-0.02, 0.24]);
    p.span(stone, [x - 0.33, x + 0.33], [5.5, 12.4], [-0.02, 0.17]);
    for (const s of [-1, 1]) p.span(trim, [x + s * 0.28 - 0.06, x + s * 0.28 + 0.06], [5.5, 12.4], [-0.03, 0.2]);
    p.span(trim, [x - 0.38, x + 0.38], [12.4, 12.55], [-0.02, 0.24]); p.span(trim, [x - 0.35, x + 0.35], [12.55, 12.84], [-0.02, 0.22]); p.span(trim, [x - 0.47, x + 0.47], [12.84, 13.02], [-0.02, 0.32]);
  }
}

// 四角い筒の斜めの面。[半分の幅, 半分の奥行き, 高さ] の2つの断面をつなぐ
function stationHallSlope(p, key, [w0, d0, y0], [w1, d1, y1], z = 0) {
  const { THREE } = Metaroom, ring = (w, d, y) => [[-w, y, d], [w, y, d], [w, y, -d], [-w, y, -d]], low = ring(w0, d0, y0), high = ring(w1, d1, y1), points = [];
  for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; points.push(low[k], low[n], high[n], low[k], high[n], high[k]); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(points.length * 2).fill(0), 2));
  geometry.computeVertexNormals();
  p.add(key, geometry, [0, 0, z]);
  for (let k = 0; k < 4; k++) p.add(STATION_HALL.seam, stationLimb([low[k][0], y0, low[k][2] + z], [high[k][0], y1, high[k][2] + z], 0.09, 0.07, 8));
}

function stationHallRoof(p) {
  const { THREE } = Metaroom, { copper, seam, trim, stone, wing, deep, piers } = STATION_HALL, mid = -deep / 2;
  const w = wing - 0.5, d = deep / 2 - 0.5, y0 = 14.1, y1 = 17.5, inset = 2.1, slope = Math.atan2(inset, y1 - y0), length = Math.hypot(inset, y1 - y0);
  stationHallSlope(p, copper, [w, d, y0], [w - inset, d - inset, y1], mid);
  stationHallSlope(p, copper, [w - inset + 0.12, d - inset + 0.12, y1], [w - inset - 3, 0.1, y1 + 1.3], mid);
  p.span(seam, [-w + inset - 0.2, w - inset + 0.2], [y1 - 0.08, y1 + 0.08], [mid - d + inset - 0.2, mid + d - inset + 0.2]);
  p.box(seam, [2 * (w - inset - 3), 0.16, 0.24], [0, y1 + 1.34, mid]);
  for (const [half, out, yaws] of [[w - inset, d - inset / 2, [0, Math.PI]], [d - inset, w - inset / 2, [Math.PI / 2, -Math.PI / 2]]]) for (const yaw of yaws)
    p.turned(yaw, [0, 0, mid], () => { for (let u = -half; u <= half; u += 0.62) p.box(seam, [0.045, length, 0.09], [u, (y0 + y1) / 2, out], [-slope, 0, 0]); });
  // 屋根窓
  const [wx, wy, ww] = STATION_HALL_CELLS.window;
  [-17.1, -11.7, 11.7, 17.1].forEach((x, k) => {
    p.span(stone, [x - 0.75, x + 0.75], [14.3, 16], [-2.6, -0.65]);
    p.picture([wx + (k === 1 || k === 2 ? 2 : 0) * ww + 50, wy + 100, 156, 156], [1, 1], [x, 15.25, -0.63], true);
    p.add(trim, new THREE.TorusGeometry(0.54, 0.09, 10, 32), [x, 15.25, -0.62]);
    for (const turn of [0, Math.PI / 2]) p.box(STATION_HALL.frame, [1, 0.05, 0.04], [x, 15.25, -0.61], [0, 0, turn]);
    p.shape(trim, new THREE.Shape([new THREE.Vector2(x - 0.95, 0), new THREE.Vector2(x + 0.95, 0), new THREE.Vector2(x, 0.6)]), 2.4, [0, 16, -2.9]);
    for (const s of [-1, 1]) p.box(copper, [1.16, 0.08, 2.6], [x + s * 0.5, 16.36, -1.65], [0, 0, -s * Math.atan2(0.6, 0.95)]);
  });
  // 煙突
  for (const x of [-14.4, 14.4]) { p.span(stone, [x - 0.6, x + 0.6], [16.5, 19.7], [mid - 0.4, mid + 0.4]); p.span(trim, [x - 0.75, x + 0.75], [19.3, 19.6], [mid - 0.55, mid + 0.55]); for (const s of [-0.28, 0.28]) p.add('plaster/#a4623f', new THREE.CylinderGeometry(0.14, 0.17, 0.5, 14), [x + s, 19.95, mid]); }
  // 手すり。柱形の上に台を立て、間に丸い子柱を並べる
  const posts = [];
  const rail = (u0, u1, stands) => {
    p.span(trim, [u0, u1], [14.12, 14.3], [0.02, 0.4]); p.span(trim, [u0, u1], [14.98, 15.14], [0, 0.42]);
    for (const u of stands) { p.span(trim, [u - 0.38, u + 0.38], [14.12, 15.2], [-0.08, 0.5]); p.lathe(trim, [[0.2, 0], [0.09, 0.08], [0.09, 0.16], [0.3, 0.42], [0.31, 0.52], [0.16, 0.6], [0.1, 0.74], [0, 0.8]], [u, 15.2, 0.21], 16); }
    for (let u = u0 + 0.2; u < u1; u += 0.32) if (stands.every((at) => Math.abs(at - u) > 0.48)) posts.push(new THREE.Vector3(u, 14.3, 0.21).applyMatrix4(p.at));
  };
  rail(STATION_HALL.bay + 0.1, wing + 0.42, [...piers, wing]); rail(-wing - 0.42, -STATION_HALL.bay - 0.1, [...piers.map((x) => -x), -wing]);
  for (const s of [-1, 1]) p.turned(s * Math.PI / 2, [s * wing, 0, mid], () => rail(-7, 6.98, [-1.8, 1.8]));
  return posts;
}

// 車寄せ。石段・円柱・破風・ガラス扉の前の灯・銘板
function stationHallPorch(p) {
  const { THREE } = Metaroom, { trim, stone, granite, copper, seam, gold, iron, glow, out, porch: { half, front, floor, columns, z } } = STATION_HALL;
  for (let k = 0; k < 4; k++) p.span(granite, [-5.45, 5.45], [k * 0.12, (k + 1) * 0.12 - 0.001], [k === 3 ? out : front - 0.2, front + (3 - k) * 0.35]);
  for (let k = 0; k < 4; k++) p.span('concrete/#a59e90', [-5.45, 5.45], [(k + 1) * 0.12 - 0.02, (k + 1) * 0.12 + 0.002], [front + (3 - k) * 0.35 - 0.05, front + (3 - k) * 0.35 + 0.015]); // 段鼻
  for (const s of [-1, 1]) {
    p.span(granite, s < 0 ? [-half, -5.45] : [5.45, half], [0, floor], [out, front]);
    p.span(granite, s < 0 ? [-half, -5.45] : [5.45, half], [0, 0.78], [front, front + 1.15]);
    p.span(trim, s < 0 ? [-half - 0.05, -5.4] : [5.4, half + 0.05], [0.78, 0.9], [front - 0.05, front + 1.2]);
    const x = s * (half + 5.45) / 2, lz = front + 0.62; // 袖石の上の灯
    p.lathe(iron, [[0.2, 0.9], [0.2, 0.96], [0.1, 1.04], [0.05, 1.2], [0.045, 2.5], [0.08, 2.54], [0.045, 2.6], [0.12, 2.72]], [x, 0, lz], 18);
    p.add(glow, new THREE.SphereGeometry(0.24, 24, 18), [x, 2.92, lz]); p.lathe(iron, [[0.13, 3.12], [0.09, 3.18], [0.02, 3.24], [0, 3.36]], [x, 0, lz], 18);
  }
  // 円柱。縦溝を彫り、上へ少し細くする
  const shaft = new THREE.CylinderGeometry(0.31, 0.37, 3.86, 80, 6, true), { position } = shaft.attributes;
  for (let i = 0; i < position.count; i++) { const a = Math.atan2(position.getZ(i), position.getX(i)), cut = 1 - 0.09 * Math.abs(Math.sin(a * 10)); position.setX(i, position.getX(i) * cut); position.setZ(i, position.getZ(i) * cut); }
  shaft.computeVertexNormals();
  for (const x of columns) {
    p.box(trim, [0.96, 0.14, 0.96], [x, floor + 0.07, z]);
    p.lathe(trim, [[0.47, 0.14], [0.48, 0.2], [0.45, 0.26], [0.39, 0.29], [0.42, 0.34], [0.38, 0.4]], [x, floor, z]);
    p.add(trim, shaft.clone(), [x, floor + 0.36 + 1.93, z]);
    p.lathe(trim, [[0.3, 4.2], [0.34, 4.22], [0.34, 4.27], [0.31, 4.29], [0.33, 4.36], [0.45, 4.48]], [x, floor, z]);
    p.box(trim, [0.94, 0.16, 0.94], [x, floor + 4.55, z]);
  }
  for (const s of [-1, 1]) for (const x of [5.25]) p.span(trim, [s * x - 0.35, s * x + 0.35], [floor, 5.11], [out, out + 0.2]);
  // 桁・天井・軒
  const y = 5.11;
  for (const [h0, h1, e] of [[0, 0.3, 0], [0.3, 1.02, -0.04], [1.02, 1.14, 0.12], [1.14, 1.32, 0.34]]) p.span(trim, [-5.72 - e, 5.72 + e], [y + h0, y + h1], [h0 > 1 ? out : z - 0.42, z + 0.42 + e]);
  for (const s of [-1, 1]) p.span(trim, s < 0 ? [-5.7, -4.9] : [4.9, 5.7], [y, y + 1.02], [out, z - 0.42]);
  p.span(stone, [-4.9, 4.9], [y + 0.32, y + 0.42], [out, z - 0.42]);
  for (const x of [-2.1, 0, 2.1]) p.span(trim, [x + (x > 0 ? 1 : -1) * 0.05 - 0.12 + (x ? 0 : 1.05), x + (x > 0 ? 1 : -1) * 0.05 + 0.12 + (x ? 0 : 1.05)], [y + 0.1, y + 0.32], [out, z - 0.42]);
  for (const x of [-3.2, 0, 3.2]) { p.lathe(gold, [[0.24, -0.03], [0.24, 0.02], [0.05, 0.1], [0.05, 0.32]], [x, y, 2.4], 20); p.add(glow, new THREE.SphereGeometry(0.21, 20, 14), [x, y - 0.05, 2.4]); }
  for (let u = -5.6; u < 5.7; u += 0.28) p.box(trim, [0.15, 0.13, 0.16], [u, y + 0.95, z + 0.44]);
  // 破風
  const base = y + 1.32, w = 6.06, rise = 1.75, slope = Math.atan2(rise, w), length = Math.hypot(w, rise);
  p.shape(stone, new THREE.Shape([new THREE.Vector2(-w, 0), new THREE.Vector2(w, 0), new THREE.Vector2(0, rise)]), z + 0.3 - out, [0, base, out]);
  for (const s of [-1, 1]) {
    p.box(trim, [length + 0.1, 0.26, 0.5], [s * w / 2, base + rise / 2 + 0.06, z + 0.54], [0, 0, -s * slope]);
    p.box(copper, [length + 0.16, 0.09, z + 0.95 - out], [s * (w / 2 + 0.02), base + rise / 2 + 0.23, (z + 0.95 + out) / 2], [0, 0, -s * slope]);
    for (let k = 1; k < 9; k++) p.box(seam, [0.05, 0.08, z + 0.93 - out], [s * w * k / 9, base + rise * (1 - k / 9) + 0.31, (z + 0.95 + out) / 2], [0, 0, -s * slope]);
  }
  p.add(seam, stationLimb([0, base + rise + 0.27, out], [0, base + rise + 0.27, z + 1], 0.11, 0.11, 12));
  // 市章。輪の中に、米の字の形
  p.add(gold, new THREE.TorusGeometry(0.46, 0.05, 10, 40), [0, base + 0.72, z + 0.32]);
  for (let k = 0; k < 4; k++) p.box(gold, [0.74, 0.08, 0.06], [0, base + 0.72, z + 0.33], [0, 0, k * Math.PI / 4]);
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) p.add(trim, new THREE.SphereGeometry(0.17 - k * 0.018, 12, 8).scale(1.5, 0.7, 0.5), [s * (0.85 + k * 0.42), base + 0.42 - k * 0.025 + Math.sin(k * 1.1) * 0.05, z + 0.32]);
  p.picture(STATION_HALL_CELLS.name, [4.9, 0.66], [0, y + 0.66, z + 0.43]);
  // 扉の両脇の札
  const sign = (cell, x, cy, sw, sh) => { p.box(gold, [sw + 0.1, sh + 0.1, 0.08], [x, cy, out + 0.1]); p.picture(cell, [sw, sh], [x, cy, out + 0.145]); };
  sign(STATION_HALL_CELLS.hours, 4.25, 2.1, 1.2, 0.76); sign(STATION_HALL_CELLS.plaque, -4.2, 2.35, 0.42, 1.77);
}

// 中央の飾り破風と、時計塔。塔の四面は同じ形を回して置く
function stationHallTower(p) {
  const { THREE } = Metaroom, { stone, trim, copper, seam, gold, dark, iron, out, tower: { z, half, dial, radius } } = STATION_HALL;
  p.span(stone, [-5.6, 5.6], [14.1, 15.2], [-1.3, out + 0.1]); p.span(trim, [-5.8, 5.8], [15.2, 15.42], [-1.3, out + 0.35]);
  const gable = new THREE.Shape();
  gable.moveTo(-4.2, 0); gable.lineTo(4.2, 0); gable.quadraticCurveTo(0, 2.7, -4.2, 0);
  p.shape(stone, gable, 1.3, [0, 15.42, -0.9]);
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-4.4, 15.44, 0.32), new THREE.Vector3(0, 18.2, 0.32), new THREE.Vector3(4.4, 15.44, 0.32));
  p.add(trim, new THREE.TubeGeometry(curve, 40, 0.17, 8)); p.add(gold, new THREE.TorusGeometry(0.4, 0.05, 10, 32), [0, 16.05, 0.44]);
  for (let k = 0; k < 4; k++) p.box(gold, [0.62, 0.07, 0.06], [0, 16.05, 0.44], [0, 0, k * Math.PI / 4]);
  const { cos, sin, PI } = Math, inner = half - 0.35;
  for (let k = 0; k < 4; k++) p.turned(k * PI / 2, [0, 0, z], () => {
    p.span(stone, [-inner, inner], [14, 22.7], [inner - 0.1, half]);
    const arch = stationHallRect(new THREE.Shape(), -inner, inner, 23.2, 26.3);
    arch.holes.push(stationHallArch(new THREE.Path(), 0, 1.25, 23.3, 24.75));
    p.shape(stone, arch, 0.348, [0, 0, inner]);
    p.shape(trim, stationHallRing(0, 24.75, 1.25, 1.5), 0.1, [0, 0, half]); p.box(trim, [0.36, 0.52, 0.22], [0, 26.1, half + 0.04]);
    for (const s of [-1, 1]) { p.span(trim, s < 0 ? [-1.62, -1.2] : [1.2, 1.62], [24.6, 24.78], [half - 0.3, half + 0.14]); p.span(trim, [s * 1.4 - 0.13, s * 1.4 + 0.13], [23.3, 24.6], [half, half + 0.08]); }
    p.span(trim, [-1.25, 1.25], [23.6, 23.7], [half - 0.28, half - 0.08]);
    for (let u = -1.05; u < 1.2; u += 0.3) p.box(trim, [0.1, 0.3, 0.1], [u, 23.45, half - 0.18]);
    // 角の石。長短を交互に積む
    for (let row = 0; row < 11; row++) { const w = row % 2 ? 0.78 : 0.56, yy = 18.62 + row * 0.37; for (const s of [-1, 1]) p.span(trim, s < 0 ? [-half - 0.07, -half + w] : [half - w, half + 0.07], [yy, yy + 0.34], [half - 0.2, half + 0.07]); }
    p.span(stone, [half - 0.35, half], [14, 26.3], [half - 0.35, half]);
    for (const [y, h, d] of [[18.2, 0.16, 0.14], [18.36, 0.2, 0.26], [22.66, 0.16, 0.14], [22.82, 0.2, 0.42], [23.02, 0.18, 0.54], [26.2, 0.24, 0.12], [26.44, 0.18, 0.4], [26.62, 0.16, 0.52]]) p.span(trim, [-half - d, half - 0.05], [y, y + h], [half - 0.3, half + d]);
    for (let u = -half + 0.1; u < half; u += 0.32) { p.box(trim, [0.16, 0.16, 0.2], [u, 22.76, half + 0.18]); p.box(trim, [0.16, 0.14, 0.2], [u, 26.38, half + 0.16]); }
    // 文字盤と、その縁
    p.picture(STATION_HALL_CELLS.dial, [radius * 2, radius * 2], [0, dial, half + 0.05], true);
    p.add(trim, new THREE.TorusGeometry(radius + 0.14, 0.17, 12, 64), [0, dial, half + 0.03]); p.add(gold, new THREE.TorusGeometry(radius + 0.01, 0.045, 8, 64), [0, dial, half + 0.1]);
    for (let q = 0; q < 4; q++) p.box(trim, [0.34, 0.3, 0.3], [cos(q * PI / 2) * (radius + 0.27), dial + sin(q * PI / 2) * (radius + 0.27), half + 0.08], [0, 0, q * PI / 2]);
    for (const s of [-1, 1]) for (const v of [-1, 1]) p.add(trim, new THREE.SphereGeometry(0.16, 14, 10).scale(1, 1, 0.5), [s * 1.52, dial + v * 1.55, half]);
    p.lathe(trim, [[0.22, 0], [0.22, 0.1], [0.1, 0.16], [0.24, 0.42], [0.12, 0.62], [0.05, 1.05], [0, 1.1]], [half + 0.1, 26.78, half + 0.1], 14);
  });
  p.span(dark, [-inner, inner], [23.15, 23.28], [z - inner, z + inner]); p.span(dark, [-inner, inner], [26.2, 26.3], [z - inner, z + inner]);
  // 屋根。裾を反らせた四角い尖り屋根と、避雷針
  [[2.95, 26.78], [2.3, 27.25], [1.55, 28.3], [0.75, 29.7], [0.12, 30.9]].forEach(([w, y], k, list) => { const next = list[k + 1]; if (next) stationHallSlope(p, copper, [w, w, y], [next[0], next[0], next[1]], z); });
  p.lathe(gold, [[0.17, 30.8], [0.2, 30.9], [0.08, 31], [0.2, 31.15], [0.22, 31.27], [0.16, 31.4], [0.04, 31.48]], [0, 0, z], 18);
  p.add(iron, stationLimb([0, 31.4, z], [0, 32.7, z], 0.03, 0.012, 8)); p.box(seam, [6.1, 0.06, 6.1], [0, 26.8, z]);
}

// 釣鐘の形。上の面を原点とし、下へ h、口の半径 r
function stationBellShape(r, h) {
  const points = [[0.94, -1], [1, -0.99], [0.97, -0.93], [0.8, -0.78], [0.68, -0.58], [0.6, -0.34], [0.56, -0.17], [0.46, -0.06], [0.24, -0.01], [0, 0]];
  const inside = [[0, -0.08], [0.4, -0.12], [0.52, -0.3], [0.62, -0.6], [0.86, -0.92], [0.94, -1]];
  return new Metaroom.THREE.LatheGeometry([...inside, ...points].map(([x, y]) => new Metaroom.THREE.Vector2(x * r, y * h)), 40);
}

function stationHallClasses(pictures) {
  const { THREE, EntityObject, ObjectView } = Metaroom, bronze = 0x8f6436;
  const strike = (view, notes, range) => notes.forEach((note) => view.playSound(`audio/notes:${note}`, { range }));

  class StationHallClock extends EntityObject {}

  // 塔の針と鐘。原点は文字盤の高さの、塔の中心。時刻は画面ごとに進むため、鐘もその画面の時刻で鳴らす
  class StationHallClockView extends ObjectView {
    constructor(object, plaza) {
      super(object);
      const { tower: { half, dial, bell } } = STATION_HALL;
      this.plaza = plaza;
      this.root = new THREE.Group();
      this.add(this.root);
      const hand = (length, wide, tail) => {
        const shape = new THREE.Shape();
        [[-wide * 0.5, -tail], [wide * 0.5, -tail], [wide * 0.36, length * 0.55], [wide * 1.1, length * 0.68], [0, length], [-wide * 1.1, length * 0.68], [-wide * 0.36, length * 0.55]].forEach(([x, y], k) => shape[k ? 'lineTo' : 'moveTo'](x, y));
        const boss = new THREE.CylinderGeometry(wide * 0.95, wide * 0.95, 0.05, 24).rotateX(Math.PI / 2).translate(0, 0, 0.025);
        const mesh = new THREE.InstancedMesh(stationMerge([new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: false }), boss]), stationMaterial('dark', 0x15130f), 4);
        mesh.frustumCulled = false;
        this.root.add(mesh);
        return mesh;
      };
      this.hour = hand(0.92, 0.15, 0.24); this.minute = hand(1.36, 0.1, 0.34);
      this.faces = [0, 1, 2, 3].map((k) => new THREE.Matrix4().makeRotationY(k * Math.PI / 2).multiply(new THREE.Matrix4().makeTranslation(0, 0, half + 0.09)));
      stationPart(this.root, [5, 0.22, 0.26], [0, bell - dial, 0], 'wood', 0x4a3220);
      this.swinging = new THREE.Group();
      this.swinging.position.y = bell - dial;
      this.root.add(this.swinging);
      stationMesh(this.swinging, stationBellShape(0.95, 1.45), [0, -0.12, 0], 'chrome', bronze);
      this.clapper = stationMesh(this.swinging, stationMerge([stationLimb([0, -0.2, 0], [0, -1.35, 0], 0.03, 0.03, 8), new THREE.SphereGeometry(0.13, 16, 12).translate(0, -1.4, 0)]), [0, 0, 0], 'paint', 0x2d2b28);
      this.left = 0;    // 残りの鳴らす回数
      this.swing = 0;   // 揺れの大きさ
      this.time = 0;
    }

    animating() { return this.plaza.visible && (this.swing > 0 || this.left > 0 || Math.floor(STATION_CLOCK.minutes) !== this.shown); }

    update(dt = 0) {
      const now = stationNow(), minutes = Math.floor(STATION_CLOCK.minutes);
      if (minutes !== this.shown) {
        // 正時に鳴らす
        if (minutes % 60 === 0 && minutes - this.shown === 1) { this.left = now.getHours() % 12 || 12; this.time = 0; }
        this.shown = minutes;
        const turn = new THREE.Matrix4(), at = new THREE.Matrix4(), m = now.getMinutes();
        for (const [mesh, angle, z] of [[this.hour, (now.getHours() % 12 + m / 60) * Math.PI / 6, 0], [this.minute, m * Math.PI / 30, 0.05]]) {
          this.faces.forEach((face, k) => mesh.setMatrixAt(k, at.copy(face).multiply(turn.makeRotationZ(-angle).setPosition(0, 0, z))));
          mesh.instanceMatrix.needsUpdate = true;
        }
      }
      if (!this.left && !this.swing) return;
      const before = Math.floor(this.time / 1.8);
      this.time += dt;
      this.swing = this.left ? Math.min(1, this.swing + dt * 1.5) : Math.max(0, this.swing - dt * 0.35);
      if (this.left && Math.floor(this.time / 1.8) !== before) { this.left -= 1; strike(this, ['G2', 'D3', 'G3', 'A#3'], 170); }
      const phase = this.time * Math.PI / 1.8;
      this.swinging.rotation.x = Math.sin(phase + Math.PI / 2) * 0.5 * this.swing;
      this.clapper.rotation.x = Math.sin(phase + Math.PI / 2 - 0.7) * 0.22 * this.swing;
    }
  }

  class StationPlazaBell extends EntityObject {
    static state = { rings: 0 }; // 鳴らした回数
    static actions = { ring: { label: '紐を引く', reach: 2.6 } };
    ring() { this.state.rings += 1; }
  }

  // 広場の鐘。原点は地面で、+Z が立つ人の側。石の台に木の枠を組み、銅の小屋根の下に吊る
  class StationPlazaBellView extends ObjectView {
    constructor(object) {
      super(object);
      const { granite, trim, oak, copper, seam, gold, iron } = STATION_HALL, p = new StationHallParts(), top = 2.42;
      p.box(granite, [2.3, 0.16, 1.5], [0, 0.08, 0]); p.box('concrete/#a59e90', [2.06, 0.2, 1.26], [0, 0.26, 0]); p.box(trim, [2.12, 0.05, 1.32], [0, 0.375, 0]);
      for (const s of [-1, 1]) {
        p.box(iron, [0.26, 0.14, 0.26], [s * 0.78, 0.45, 0]); p.box(oak, [0.17, 2.3, 0.17], [s * 0.78, 1.6, 0]);
        for (const f of [-1, 1]) { p.add(oak, stationLimb([s * 0.78, 1.15, f * 0.02], [s * 0.78, 0.44, f * 0.5], 0.05, 0.05, 8)); p.box(iron, [0.14, 0.05, 0.14], [s * 0.78, 0.42, f * 0.5]); }
        p.add(oak, stationLimb([s * 0.76, 2.2, 0], [s * 0.4, 2.7, 0], 0.045, 0.045, 8));
        p.box(iron, [0.03, 0.2, 0.2], [s * 0.68, top, 0]);
        for (const y of [0.62, 2.66]) p.box(iron, [0.19, 0.05, 0.19], [s * 0.78, y, 0]);
        for (const z of [-0.42, 0.42]) p.box(oak, [0.1, 0.1, 0.1], [s * 0.78, 2.78, z]);
        p.box(oak, [0.12, 0.1, 1.05], [s * 0.78, 2.76, 0]);
        // 小屋根
        p.box(copper, [2.36, 0.05, 0.72], [0, 3.02, s * 0.31], [s * 0.6, 0, 0]);
        for (let k = 0; k < 9; k++) p.box(seam, [0.035, 0.05, 0.72], [-1.12 + k * 0.28, 3.055, s * 0.32], [s * 0.6, 0, 0]);
        p.shape(oak, new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 0.34)]), 0.05, [0, 0, 0]);
      }
      p.box(oak, [1.9, 0.18, 0.18], [0, 2.78, 0]); p.add(seam, stationLimb([-1.22, 3.24, 0], [1.22, 3.24, 0], 0.05, 0.05, 12));
      p.box(gold, [1.34, 0.32, 0.03], [0, 0.6, 0.55]); p.picture(STATION_HALL_CELLS.bell, [1.28, 0.25], [0, 0.6, 0.567]);
      for (const s of [-1, 1]) p.box(iron, [0.05, 0.3, 0.05], [s * 0.5, 0.5, 0.52]);
      p.build(this, pictures);
      // 横木と一緒に揺れる鐘と、紐を結ぶ腕
      this.swinging = new THREE.Group();
      this.swinging.position.y = top;
      this.add(this.swinging);
      stationMesh(this.swinging, stationMerge([stationLimb([-0.7, 0, 0], [0.7, 0, 0], 0.035, 0.035, 12), new THREE.BoxGeometry(0.5, 0.12, 0.1), stationLimb([0.42, 0, 0], [0.42, 0.04, 0.5], 0.022, 0.016, 10), new THREE.TorusGeometry(0.03, 0.01, 8, 16).translate(0.42, 0.02, 0.51)]), [0, 0, 0], 'paint', 0x2d3532);
      stationMesh(this.swinging, stationMerge([stationBellShape(0.4, 0.66), ...[[0.392, -0.6], [0.335, -0.5], [0.24, -0.16]].map(([r, y]) => new THREE.TorusGeometry(r, 0.012, 8, 40).rotateX(Math.PI / 2).translate(0, y, 0))]), [0, -0.07, 0], 'chrome', bronze);
      this.clapper = stationMesh(this.swinging, stationMerge([stationLimb([0, -0.1, 0], [0, -0.66, 0], 0.012, 0.012, 8), new THREE.SphereGeometry(0.055, 16, 12).translate(0, -0.68, 0)]), [0, 0, 0], 'paint', 0x2d2b28);
      this.cord = new THREE.Group();
      this.cord.position.set(0.42, top, 0.51);
      this.add(this.cord);
      stationMesh(this.cord, stationMerge([stationLimb([0, 0, 0], [0, -1.12, 0], 0.013, 0.013, 10), new THREE.SphereGeometry(0.04, 16, 12).translate(0, -1.12, 0), new THREE.CylinderGeometry(0.022, 0.045, 0.2, 16).translate(0, -1.24, 0)]), [0, 0, 0], 'cloth', 0xb23a2c);
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 12), new THREE.MeshBasicMaterial({ visible: false })); // 細い紐を狙いやすくする
      grip.position.y = -0.98;
      this.cord.add(grip);
      this.button(grip, 'ring', null, { label: '鐘の紐' });
      stationSolid(this, [1.9, 0.4, 1.0], [0, 0.2, -0.05]);
      for (const s of [-1, 1]) stationSolid(this, [0.2, 2.4, 0.3], [s * 0.78, 1.55, 0]);
      this.sway = 0;
    }

    animating() { return this.sway > 0; }

    update(dt = 0) {
      const { rings } = this.object.state;
      if (rings > (this.rings ?? rings)) { this.sway = 1; strike(this, ['E4', 'B4', 'E5', 'G5'], 60); }
      this.rings = rings;
      this.sway = Math.max(0, this.sway - dt * 0.28);
      const wave = Math.sin((1 - this.sway) * 24) * this.sway ** 1.5;
      this.swinging.rotation.x = wave * 0.5;
      this.clapper.rotation.x = -Math.sin((1 - this.sway) * 24 - 0.8) * this.sway ** 1.5 * 0.3;
      this.cord.position.y = this.swinging.position.y - Math.sin(wave * 0.5) * 0.5;
    }
  }
  return { StationHallClock, StationHallClockView, StationPlazaBell, StationPlazaBellView };
}

function* stationBuildCityHall(context, plaza) {
  const { THREE, surfaceMesh } = Metaroom, o = context.objects, { wing, deep, bay, out, bays, piers, porch, tower, trim } = STATION_HALL;
  const { x: X, z: Z } = STATION_SQUARE.hall, pictures = stationHallPictures();
  const hall = new THREE.Group();
  hall.name = 'city-hall';
  hall.position.set(X, 0, Z);
  hall.rotation.y = Math.PI;
  plaza.add(hall);

  yield;
  const p = new StationHallParts(), back = (list) => list.map((x) => -x);
  stationHallFace(p, { run: [bay, wing], ends: [0, 1], bays, piers, seed: 1 });
  stationHallFace(p, { run: [-wing, -bay], ends: [1, 0], bays: back(bays), piers: back(piers), seed: 3 });
  p.turned(0, [0, 0, out], () => stationHallFace(p, { run: [-bay, bay], ends: [1, 1], bays: [-2.6, 0, 2.6], doors: [-2.6, 0, 2.6], piers: [-5.7, -4.1, -1.3, 1.3, 4.1, 5.7], thick: 1, seed: 2 }));
  const side = (s) => ({ run: s > 0 ? [0.4, deep - 0.4] : [0.4 - deep, -0.4], trimRun: s > 0 ? [0, deep] : [-deep, 0], bays: [3.4, 7, 10.6].map((u) => u * s), piers: [1.2, 5.2, 8.8, 12.8].map((u) => u * s), seed: 4 });
  for (const s of [1, -1]) p.turned(s * Math.PI / 2, [s * wing, 0, 0], () => stationHallFace(p, side(s)));
  p.turned(Math.PI, [0, 0, -deep], () => stationHallFace(p, { run: [-wing, wing], ends: [1, 1], bays: [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => k * 4.6), piers: [-4.5, -2.5, -0.5, 0.5, 2.5, 4.5].map((k) => k * 4.6), seed: 0 }));
  yield;
  const posts = stationHallRoof(p);
  stationHallPorch(p);
  stationHallTower(p);
  yield;
  p.build(hall, pictures);
  yield;
  const post = new THREE.LatheGeometry([[0.1, 0], [0.1, 0.05], [0.05, 0.1], [0.1, 0.24], [0.06, 0.46], [0.045, 0.54], [0.1, 0.62], [0.1, 0.68]].map(([r, y]) => new THREE.Vector2(r, y)), 12);
  const balusters = new THREE.InstancedMesh(surfaceMesh(post, stationMaterial(...trim.split('/'))).geometry, stationMaterial(...trim.split('/')), posts.length);
  posts.forEach((at, k) => balusters.setMatrixAt(k, new THREE.Matrix4().setPosition(at)));
  hall.add(balusters);

  // 当たり判定。建物・石段・袖石・円柱。位置は世界の座標
  const solid = ([a, b], [y0, y1], [z0, z1]) => o.addBox({ size: [b - a, y1 - y0, z1 - z0], position: [X - (a + b) / 2, (y0 + y1) / 2, Z - (z0 + z1) / 2], opacity: 0, parent: plaza });
  solid([-wing - 0.1, wing + 0.1], [0, 14], [-deep - 0.1, 0.1]);
  solid([-bay, bay], [0, 14], [0.1, out + 0.05]);
  for (let k = 0; k < 4; k++) solid([-porch.half, porch.half], [0, (k + 1) * 0.12], [k === 3 ? out : porch.front, porch.front + (3 - k) * 0.35]);
  for (const s of [-1, 1]) solid(s < 0 ? [-porch.half, -5.45] : [5.45, porch.half], [0, 0.9], [porch.front, porch.front + 1.15]);
  for (const x of porch.columns) o.addCylinder({ radius: 0.4, height: 4.6, position: [X - x, porch.floor + 2.3, Z - porch.z], opacity: 0, parent: plaza });

  const { StationHallClock, StationHallClockView, StationPlazaBell, StationPlazaBellView } = stationHallClasses(pictures);
  const clock = new StationHallClock(), clockView = new StationHallClockView(clock, plaza);
  context.entities.place('city.clock', clock, { position: [X, tower.dial, Z - tower.z], yaw: Math.PI, room: STATION_CITY.room, view: clockView, label: '市役所の時計', prompts: false });
  const bell = new StationPlazaBell(), bellView = new StationPlazaBellView(bell);
  context.entities.place('city.bell', bell, { position: STATION_HALL.bell, yaw: Math.PI - 0.48, room: STATION_CITY.room, view: bellView, label: '広場の鐘', prompts: false });
  context.hooks.on('simulation:tick', () => { clockView.root.visible = bellView.visible = plaza.visible; }); // 地下では描かない
}

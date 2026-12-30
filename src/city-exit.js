// 市役所前駅の出口。1番は東の前室から、2番はホームの奥の壁から、通路と階段で地上の広場へ上がる。

const STATION_CITY_EXIT = Object.freeze({
  width: 2.4,
  height: 2.6,     // 通路と階段の天井の高さ
  steps: [38, 37], // 踊り場の手前と先の段数
  rise: 0.12, run: 0.28,
  landing: 1.5     // 踊り場の奥行き
});
// 出口ごとの、通路の中央 x・壁の奥の面 wall・階段の下の端 start（ここから南（+Z）へ上る）・地面の穴の z の範囲 hole（南の端が地上への出口）
const STATION_CITY_EXITS = Object.freeze([
  { ...STATION_CITY_EXIT, no: '1', x: 636.9, wall: -30, start: -28, hole: [-12, -5.5], guide: ['市役所', '時計塔の広場'] },
  { ...STATION_CITY_EXIT, no: '2', x: 611.7, wall: -26.4, start: -24.4, hole: [-8.4, -1.9], guide: ['広場の西', '商店街・薬局'] }
]);
const STATION_CITY_EXIT_FRAME = 0x45404f; // 上屋と枠の金物の色

// 蹴上げの下の端を結ぶ線
function stationCityExitLine({ wall, start, steps: [lower], rise, run, landing, hole }) {
  const floor = -STATION_CITY.depth, restZ = start + lower * run, restY = floor + lower * rise;
  return [[wall, floor], [start, floor], [restZ, restY], [restZ + landing, restY], [hole[1], 0]];
}

function stationBuildCityExit(context, city, exit) {
  const { THREE } = Metaroom;
  const { x, width, height, wall, start, steps: [lower, upper], rise, run, landing, hole } = exit;
  const half = width / 2, floor = -STATION_CITY.depth, slab = -0.2;
  const restZ = start + lower * run, restY = floor + lower * rise, restEnd = restZ + landing;
  const line = stationCityExitLine(exit);
  const mesh = (geometry, material) => {
    const made = new THREE.Mesh(geometry, material);
    city.add(made);
    return made;
  };
  // 地下は光源が届かないため、模様のまま弱く光らせる
  const glowing = (kind, color, glow) => {
    const material = stationMaterial(kind, color, { emissive: color, emissiveIntensity: glow });
    material.emissiveMap = material.map;
    return material;
  };
  const surface = (parts, material) => {
    const geometry = stationCityMetric(stationMerge(parts));
    geometry.userData.metricUV = true;
    const made = Metaroom.surfaceMesh(geometry, material);
    city.add(made);
    return made;
  };
  const box = ([w, h, d], [px, py, pz]) => new THREE.BoxGeometry(w, h, d).translate(px, py, pz);
  const solid = (size, at) => {
    const made = mesh(new THREE.BoxGeometry(...size), stationCityHidden());
    made.position.set(...at);
    made.raycast = () => {};
    context.objects.addCollider(made);
  };
  const both = (make) => [-1, 1].flatMap((side) => make(side));
  // 壁の面から depth だけ出た、線に沿う帯
  const band = (lo, hi, depth, options) => both((side) => stationCityRibbon(line, [lo, hi], side < 0 ? [x - half, x - half + depth] : [x + half - depth, x + half], options));

  // 段と床。踏み面と蹴上げは1つの形にまとめ、当たり判定だけを段ごとに置く
  const treads = [];
  for (let k = 0; k < lower + upper; k += 1) {
    const top = floor + (k + 1) * rise, z = start + (k + 0.5) * run + (k < lower ? 0 : landing);
    treads.push({ top, z });
  }
  surface([
    box([width, 0.3, start - wall + 0.2], [x, floor - 0.15, (start + wall - 0.2) / 2]),
    box([width, 0.3, landing], [x, restY - 0.15, (restZ + restEnd) / 2]),
    ...treads.map(({ top, z }) => box([width, 0.3, run], [x, top - 0.15, z]))
  ], glowing('floorTile', 0xb3ada0, 0.13));
  solid([width, 0.3, start - wall + 0.2], [x, floor - 0.15, (start + wall - 0.2) / 2]);
  solid([width, 0.3, landing], [x, restY - 0.15, (restZ + restEnd) / 2]);
  for (const { top, z } of treads) solid([width, 0.3, run], [x, top - 0.15, z]);
  // 段鼻の滑り止め（黒い台に黄色の線）
  stationBoxes(city, treads.flatMap(({ top, z }) => [
    { size: [width - 0.06, 0.006, 0.05], at: [x, top + 0.002, z - run / 2 + 0.028], color: 0x2b2a2d },
    { size: [width - 0.06, 0.05, 0.006], at: [x, top - 0.024, z - run / 2 - 0.002], color: 0x2b2a2d },
    { size: [width - 0.1, 0.004, 0.014], at: [x, top + 0.0055, z - run / 2 + 0.028], color: 0xf0c22e }
  ]), { roughness: 0.7, emissive: 0x4a4434, emissiveIntensity: 0.5 });
  // 点字ブロック。階段の上り口・踊り場・下り口の手前
  const dots = [start - 0.32, restZ + 0.32, restEnd - 0.32, hole[1] + 0.32];
  surface(dots.map((z, k) => box([width - 0.1, 0.012, 0.3], [x, [floor, restY, restY, 0][k] + 0.006, z])), glowing('tactileDots', 0xe3b21c, 0.25));

  // 壁。上の端は地面の板の下
  const high = slab - floor + 0.2, long = hole[1] - wall;
  surface(both((side) => [box([0.2, high, long], [x + side * (half + 0.1), slab - high / 2, wall + long / 2])]), glowing('tile', 0xe9e4d6, 0.24));
  for (const side of [-1, 1]) solid([0.2, high, long], [x + side * (half + 0.1), slab - high / 2, wall + long / 2]);
  surface(band(0.32, 1.12, 0.012, { limit: slab }), glowing('tile', STATION_LINE.color, 0.3));
  surface([...band(-0.05, 0.3, 0.03, { limit: slab }), ...band(1.12, 1.17, 0.024, { limit: slab })], glowing('concrete', 0x77727c, 0.14));
  // 天井。段に沿って上り、地面の穴の北の端で板の下に付く
  surface(stationCityRibbon(line, [height, height + 0.15], [x - half, x + half], { to: hole[0] }), glowing('ceiling', 0xe2ddd2, 0.3));
  const seams = [];
  for (let z = start + 0.4; z < hole[0] - 0.2; z += 1.5) seams.push(...stationCityRibbon(line, [height - 0.025, height + 0.02], [x - half, x + half], { from: z, to: z + 0.07 }));
  mesh(stationMerge(seams), stationMaterial('paint', 0x8b8690, { emissive: 0x8b8690, emissiveIntensity: 0.1 }));

  // 壁の上に沿う照明。器具の箱・乳白の光る面・壁へ広がる光
  const end = hole[0] - 0.15, lampAt = [2.24, 2.4];
  mesh(stationMerge(band(lampAt[0], lampAt[1], 0.09, { to: end })), stationMaterial('paint', 0x6f6a78, { emissive: 0x6f6a78, emissiveIntensity: 0.15 }));
  mesh(stationMerge(both((side) => {
    const inner = x + side * (half - 0.05);
    return [
      ...stationCityRibbon(line, [lampAt[0] - 0.012, lampAt[0] + 0.01], [inner - 0.032, inner + 0.032], { to: end - 0.03 }),
      ...stationCityRibbon(line, [lampAt[0] + 0.03, lampAt[1] - 0.03], side < 0 ? [inner + 0.03, inner + 0.044] : [inner - 0.044, inner - 0.03], { to: end - 0.03 })
    ];
  })), new THREE.MeshStandardMaterial({ color: 0xf4efe2, emissive: 0xfff0d2, emissiveIntensity: 1.15, roughness: 0.4 }));
  const wash = stationCanvasTexture((g, W, H) => {
    const fall = g.createLinearGradient(0, 0, 0, H);
    [[0, 'rgb(120,108,86)'], [0.25, 'rgb(62,55,43)'], [0.6, 'rgb(20,18,14)'], [1, 'rgb(0,0,0)']].forEach(([t, color]) => fall.addColorStop(t, color));
    g.fillStyle = fall; g.fillRect(0, 0, W, H);
  }, 8, 1, 16);
  const washed = mesh(stationMerge(both((side) => {
    const face = x + side * (half - 0.0135);
    return stationCityWash(line, [0.5, lampAt[0]], face, side, end);
  })), new THREE.MeshBasicMaterial({ map: wash, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  washed.renderOrder = 1;

  // 手すりと受け金具。上の端は、上屋の腰壁に沿って水平に伸びる
  const rails = [], arms = [], hand = 0.86, near = half - 0.09;
  for (const side of [-1, 1]) {
    const path = [[wall + 0.25, floor], [start - 0.05, floor], [restZ, restY], [restEnd, restY], [hole[1] - 0.05, 0]].map(([z, y]) => [x + side * near, y + hand, z]);
    path.slice(1).forEach((to, k) => rails.push(stationLimb(path[k], to, 0.02, 0.02, 14)));
    for (const at of path.slice(1, -1)) rails.push(new THREE.SphereGeometry(0.02, 12, 8).translate(...at));
    for (const at of [path[0], path[path.length - 1]]) rails.push(stationLimb(at, [x + side * (half + 0.005), at[1], at[2]], 0.02, 0.02, 14), new THREE.SphereGeometry(0.02, 12, 8).translate(...at));
    for (let z = wall + 0.8; z < hole[1] - 0.3; z += 1.4) {
      const y = stationCityLineY(line, z) + hand;
      arms.push(stationLimb([x + side * near, y - 0.012, z], [x + side * near, y - 0.07, z], 0.007, 0.007, 8), stationLimb([x + side * near, y - 0.07, z], [x + side * half, y - 0.07, z], 0.007, 0.007, 8), new THREE.CylinderGeometry(0.03, 0.03, 0.01, 16).rotateZ(Math.PI / 2).translate(x + side * (half - 0.016), y - 0.07, z));
    }
  }
  const steel = stationMaterial('chrome', 0xc6cacd, { emissive: 0x55585c, emissiveIntensity: 0.35 });
  mesh(stationMerge(rails), steel);
  mesh(stationMerge(arms), steel);

  // 踊り場の両側の壁の、周辺案内図と広場のポスター
  const middle = (restZ + restEnd) / 2;
  stationCityWallBoard(city, [x + half, restY + 1.62, middle], -1, [1.3, 0.88], (g, W, H) => stationCityMapPicture(g, W, H, exit));
  stationCityWallBoard(city, [x - half, restY + 1.62, middle], 1, [1.24, 0.88], (g, W, H) => {
    g.fillStyle = '#f6f2e6'; g.fillRect(0, 0, W, H);
    g.save(); g.beginPath(); g.rect(W * 0.03, H * 0.04, W * 0.94, H * 0.72); g.clip();
    g.translate(W * 0.03, H * 0.04); g.scale(W * 0.94 / 330, W * 0.94 / 330);
    g.fillStyle = '#d6ecf5'; g.fillRect(0, 0, 330, 226);
    g.translate(0, -28); stationSpotPicture(g, STATION_LINE_STOPS[STATION_PASSING.city.stop].draw);
    g.restore();
    stationCityText(g, '時計塔のある広場へ', W * 0.05, H * 0.84, H * 0.1, '#3b3350');
    stationCityText(g, '階段を上がって、すぐ', W * 0.05, H * 0.94, H * 0.055, '#6c6478');
  });

  stationCityExitRoof(context, city, exit);
  stationCityExitCamera(context, exit);
}

// 三人称のカメラを、市役所前駅のホームと階段の中に収める
function stationCityExitCamera(context, exit) {
  const { x, width, height, wall, hole } = exit, line = stationCityExitLine(exit), { top } = STATION_PASSING, floor = -STATION_CITY.depth, vault = STATION_VAULT.x[1];
  const point = new Metaroom.THREE.Vector3(), { clamp } = Metaroom.THREE.MathUtils;
  const side = width / 2 - 0.12, low = floor + 0.12, high = floor + top - 0.15;
  const inside = ({ x: px, y: py, z: pz }) => {
    if (pz < wall) return py > low && py < high;
    if (pz > hole[1]) return py > 0.1;
    if (Math.abs(px - x) > side) return py > 1.2; // 腰壁より上なら、上屋のガラス越しに見る
    const y = stationCityLineY(line, pz);
    return py > y + 0.2 && (pz > hole[0] + 0.1 || py < y + height - 0.12);
  };
  context.hooks.filter('camera:clamp', (camera, head) => {
    const { group, view } = context.player ?? {};
    if (!view || group.position.x < STATION_CITY.border || group.position.y > -0.05) return camera;
    const climbing = head.z > wall - 0.2 && Math.abs(head.x - x) < width / 2;
    if (!climbing && context.entities.ride()) return camera; // 電車の中に収めたカメラは変えない
    // 足元の高さで切られる前の位置を、視線の上下の角度から求める
    camera.y = head.y + Math.hypot(camera.x - head.x, camera.z - head.z) * Math.tan(clamp(view.state.pitch, -1.4, 1.4));
    if (!climbing) { camera.y = clamp(camera.y, low, head.x < vault ? floor + 4.3 : high); return camera; }
    let near = 0, far = 1;
    for (let k = 1; k <= 24; k += 1) {
      if (inside(point.lerpVectors(head, camera, k / 24))) { near = k / 24; continue; }
      far = k / 24;
      break;
    }
    if (near === 1) return camera;
    for (let k = 0; k < 6; k += 1) {
      const middle = (near + far) / 2;
      if (inside(point.lerpVectors(head, camera, middle))) near = middle; else far = middle;
    }
    return camera.lerpVectors(head, camera, near);
  });
}

const stationCityHidden = () => stationMaterial('dark', 0x000000, { visible: false });

// 線（[z, y] の並び）の、z での高さ
function stationCityLineY(line, z) {
  const k = Math.max(1, line.findIndex(([end]) => z <= end)), [z0, y0] = line[k - 1], [z1, y1] = line[k];
  return y0 + (y1 - y0) * (z - z0) / (z1 - z0);
}

// 線に沿って傾けた長い箱。高さは線から lo〜hi、limit より上は切り落とす
function stationCityRibbon(line, [lo, hi], [x0, x1], { from = line[0][0], to = line[line.length - 1][0], limit = Infinity } = {}) {
  const { THREE } = Metaroom, cuts = [from, to];
  line.forEach(([z, y], k) => {
    cuts.push(z);
    const [z1, y1] = line[k + 1] ?? [z, y];
    if (y1 > y) for (const offset of [lo, hi]) {
      const cross = z + (limit - offset - y) * (z1 - z) / (y1 - y);
      if (cross > z && cross < z1) cuts.push(cross);
    }
  });
  const at = [...new Set(cuts)].filter((z) => z >= from && z <= to).sort((a, b) => a - b), parts = [];
  for (let k = 1; k < at.length; k += 1) {
    const [z0, z1] = [at[k - 1], at[k]], ys = [z0, z1].map((z) => stationCityLineY(line, z));
    if (z1 - z0 < 1e-4 || Math.min(...ys) + lo > limit - 1e-4) continue;
    const geometry = new THREE.BoxGeometry(x1 - x0, 1, z1 - z0).translate((x0 + x1) / 2, 0, (z0 + z1) / 2).toNonIndexed(), { position } = geometry.attributes;
    for (let i = 0; i < position.count; i += 1) position.setY(i, Math.min(limit, ys[Number(position.getZ(i) > (z0 + z1) / 2)] + (position.getY(i) > 0 ? hi : lo)));
    geometry.computeVertexNormals();
    parts.push(geometry);
  }
  return parts;
}

// 壁に落ちる光の面。上が明るく、下へ消える
function stationCityWash(line, [lo, hi], x, side, end) {
  const { THREE } = Metaroom, stops = [...line.map(([z]) => z).filter((z) => z < end), end];
  return stops.slice(1).map((z1, k) => {
    const z0 = stops[k], [y0, y1] = [z0, z1].map((z) => stationCityLineY(line, z));
    const corners = [[z0, y0 + lo, 0], [z1, y1 + lo, 0], [z1, y1 + hi, 1], [z0, y0 + lo, 0], [z1, y1 + hi, 1], [z0, y0 + hi, 1]];
    if (side < 0) corners.reverse(); // 通路の側を表にする
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap(([z, y]) => [x, y, z]), 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(corners.flatMap(([, , v]) => [0.5, v]), 2));
    geometry.computeVertexNormals();
    return geometry;
  });
}

// 模様を、面の向きと位置（m）から敷く
function stationCityMetric(geometry) {
  const { position, normal, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const sideways = Math.abs(normal.getX(i)) > 0.5, flat = Math.abs(normal.getY(i)) > 0.5;
    uv.setXY(i, sideways ? position.getZ(i) : position.getX(i), flat ? position.getZ(i) : position.getY(i));
  }
  return geometry;
}

function stationCityText(g, value, x, y, size, color, align = 'left', width) {
  g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
  g.font = `700 ${Math.round(size)}px ${STATION_LCD.font}`;
  g.fillText(value, x, y, width);
}

// 壁の額入りの絵。into は、壁から通路への向き（x）
function stationCityWallBoard(parent, [x, y, z], into, [w, h], draw) {
  const { THREE } = Metaroom, root = new THREE.Group();
  root.position.set(x, y, z);
  root.rotation.y = into * Math.PI / 2;
  parent.add(root);
  const bar = 0.045, frame = [];
  for (const s of [-1, 1]) {
    frame.push({ size: [w + bar * 2, bar, 0.05], at: [0, s * (h + bar) / 2, 0.025], color: 0x8f8a96 });
    frame.push({ size: [bar, h, 0.05], at: [s * (w + bar) / 2, 0, 0.025], color: 0x8f8a96 });
  }
  frame.push({ size: [w, h, 0.028], at: [0, 0, 0.014], color: 0x55505c });
  stationBoxes(root, frame, { roughness: 0.4, metalness: 0.4, emissive: 0x3a3740, emissiveIntensity: 0.5 });
  const map = stationCanvasTexture(draw, 1024, w, h);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.62, roughness: 0.35 }));
  face.position.z = 0.031;
  root.add(face);
}

// 周辺案内図。階段を上る人の向き（南）を上にして、広場を真上から見た図を描く
function stationCityMapPicture(g, W, H, exit) {
  const { x: [west, east], z: [, south], road, north, hall } = STATION_SQUARE, ink = '#2f2b3a';
  g.fillStyle = '#f7f5ee'; g.fillRect(0, 0, W, H);
  g.fillStyle = STATION_LINE.color; g.fillRect(0, 0, W, H * 0.13);
  stationCityText(g, '周辺案内図', W * 0.03, H * 0.07, H * 0.075, '#ffffff');
  stationCityText(g, 'Area Map', W * 0.29, H * 0.075, H * 0.05, '#d9d2ea');
  // 図の範囲。東が左、南が上
  const left = W * 0.03, top = H * 0.17, wide = W * 0.62, tall = H * 0.79, [x0, x1, z0, z1] = [west - 8, east + 8, north - 6, south + 14];
  const px = (x) => left + (x1 - x) / (x1 - x0) * wide, py = (z) => top + (z1 - z) / (z1 - z0) * tall;
  const area = (xa, xb, za, zb, color) => { g.fillStyle = color; g.fillRect(px(xb), py(zb), px(xa) - px(xb), py(za) - py(zb)); };
  const tag = (value, x, z, size = 0.042, color = ink) => stationCityText(g, value, px(x), py(z), H * size, color, 'center');
  area(x0, x1, z0, z1, '#d5d0c4');
  area(x0, x1, ...road, '#ffffff');
  area(west, east, road[1], south, '#ece3cd');
  area(hall.x - hall.width / 2, hall.x + hall.width / 2, south, south + 11, '#b9a5cf');
  area(hall.x - 4, hall.x + 4, south - 1.5, south + 11, '#8f76b0');
  tag('市役所', hall.x + 13.5, south + 5.5, 0.042); tag('時計塔', hall.x, south + 5.5, 0.025, '#ffffff');
  g.fillStyle = '#8fc4de'; g.beginPath(); g.arc(px(hall.x), py(12), wide * 0.055, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#4f8fb0'; g.lineWidth = H * 0.006; g.stroke();
  tag('噴水', hall.x, 12, 0.036); tag('広場', hall.x + 19, 12, 0.055); tag('道路', hall.x - 24, (road[0] + road[1]) / 2, 0.036, '#6d6a66');
  // 今いる出口
  const { x, no } = exit, foot = exit.hole[1] + 3.9;
  for (const { x: at, hole, no: number } of STATION_CITY_EXITS) { area(at - 2, at + 2, ...hole, '#f2c230'); tag(number, at, (hole[0] + hole[1]) / 2, 0.045); }
  g.fillStyle = '#d43c2c'; g.beginPath(); g.arc(px(x), py(foot), H * 0.013, 0, Math.PI * 2); g.fill();
  stationCityText(g, `現在地（出口${no}）`, px(x - 3.5), py(foot - 3.4), H * 0.042, '#c22f20');
  // 案内。上が南のため、方位の針は下を指す
  const side = W * 0.69;
  [['時', '市役所・時計塔', '出て正面'], ['泉', '噴水', '広場の中央'], ['パ', 'ベーカリー', '広場のまわり'], ['M', '市役所前駅', 'この階段の下']].forEach(([mark, name, where], k) => {
    const y = H * (0.24 + k * 0.145);
    g.fillStyle = ['#8f76b0', '#4f8fb0', '#c0703a', '#2f5d50'][k];
    g.beginPath(); g.arc(side + H * 0.035, y, H * 0.036, 0, Math.PI * 2); g.fill();
    stationCityText(g, mark, side + H * 0.035, y + H * 0.002, H * 0.042, '#ffffff', 'center');
    stationCityText(g, name, side + H * 0.09, y - H * 0.022, H * 0.046, ink);
    stationCityText(g, where, side + H * 0.09, y + H * 0.032, H * 0.034, '#6d6880');
  });
  const cx = W * 0.9, cy = H * 0.86;
  g.fillStyle = ink; g.beginPath(); g.moveTo(cx, cy + H * 0.06); g.lineTo(cx - H * 0.022, cy - H * 0.04); g.lineTo(cx + H * 0.022, cy - H * 0.04); g.fill();
  stationCityText(g, '北', cx - H * 0.055, cy + H * 0.035, H * 0.045, ink, 'center');
}

// 地上の出口の上屋。穴の北・東・西を腰壁とガラスで囲み、南を空ける
function stationCityExitRoof(context, city, exit) {
  const { THREE } = Metaroom, o = context.objects;
  const { x, width, hole: [z0, z1] } = exit, half = width / 2, long = z1 - z0, middle = (z0 + z1) / 2;
  const frame = STATION_CITY_EXIT_FRAME, stone = 0xcfcabb, t = 0.2, eaves = 2.92, items = [];
  const bar = (size, at, color = frame) => items.push({ size, at, color });
  // 腰壁
  for (const side of [-1, 1]) o.addBox({ size: [t, 1, long + t], position: [x + side * (half + t / 2), 0.5, middle - t / 2], surface: 'tile', color: stone, parent: city });
  o.addBox({ size: [width, 1, t], position: [x, 0.5, z0 - t / 2], surface: 'tile', color: stone, parent: city });
  // 地面の穴の縁の見切り石、腰壁の根元の石、笠木
  for (const side of [-1, 1]) {
    bar([0.03, 0.26, long - 0.02], [x + side * (half - 0.013), -0.09, middle - 0.01], 0x8d8893);
    bar([0.04, 0.16, long + t], [x + side * (half + t + 0.018), 0.08, middle - t / 2], 0x77727c);
    bar([t + 0.08, 0.05, long + t + 0.06], [x + side * (half + t / 2), 1.024, middle - t / 2]);
  }
  bar([width, 0.26, 0.03], [x, -0.09, z0 + 0.013], 0x8d8893);
  bar([width + t * 2 + 0.07, 0.16, 0.04], [x, 0.08, z0 - t - 0.018], 0x77727c);
  bar([width, 0.05, t + 0.08], [x, 1.024, z0 - t / 2]);
  // 柱と、ガラスの上下の枠・方立
  const bays = 4;
  for (const side of [-1, 1]) {
    const px = x + side * (half + t / 2);
    for (let k = 0; k <= bays; k += 1) {
      const post = k === 0 || k === bays;
      const z = k === 0 ? z0 - t / 2 : k === bays ? z1 - 0.06 : z0 + long * k / bays;
      bar(post ? [0.12, eaves - 1.04, 0.12] : [0.05, eaves - 1.04, 0.07], [px, (eaves + 1.04) / 2, z]);
    }
    bar([0.06, 0.05, long], [px, 1.075, middle]);
    bar([0.1, 0.12, long], [px, eaves - 0.06, middle]);
    bar([0.045, 0.03, long], [px, 2.25, middle]);
  }
  for (const dx of [-0.42, 0.42]) bar([0.05, eaves - 1.04, 0.07], [x + dx, (eaves + 1.04) / 2, z0 - t / 2]);
  bar([width, 0.05, 0.06], [x, 1.075, z0 - t / 2]);
  bar([width, 0.12, 0.1], [x, eaves - 0.06, z0 - t / 2]);
  bar([width, 0.03, 0.045], [x, 2.25, z0 - t / 2]);
  // ガラス
  const pane = (w, at, yaw) => new THREE.PlaneGeometry(w, eaves - 1.08).rotateY(yaw).translate(...at), high = (eaves + 1.04) / 2;
  city.add(new THREE.Mesh(stationMerge([
    pane(long, [x - half - t / 2, high, middle], Math.PI / 2), pane(long, [x + half + t / 2, high, middle], Math.PI / 2), pane(width, [x, high, z0 - t / 2], 0)
  ]), new THREE.MeshStandardMaterial({ color: 0xcfe6e6, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false })));
  // 屋根。鼻隠し・笠木・木の軒天・南へ伸びる庇と腕
  const [r0, r1] = [z0 - 0.75, z1 + 1.15], deep = r1 - r0, rz = (r0 + r1) / 2, wide = width + 1.3;
  bar([wide, 0.16, deep], [x, eaves + 0.09, rz], 0x6f6a78);
  for (const side of [-1, 1]) {
    bar([0.06, 0.26, deep + 0.06], [x + side * wide / 2, eaves + 0.12, rz]);
    bar([0.07, 0.1, 1.1], [x + side * (half + t / 2), eaves - 0.05, z1 + 0.55]);
    bar([0.07, eaves - 0.02, 0.07], [x + side * (wide / 2 + 0.05), eaves / 2 + 0.01, r0 + 0.12], 0x5b5665); // 雨どい
  }
  bar([wide, 0.26, 0.06], [x, eaves + 0.12, r0]);
  bar([wide, 0.26, 0.06], [x, eaves + 0.12, r1]);
  const slats = Math.floor(deep / 0.16);
  for (let k = 0; k < slats; k += 1) bar([wide - 0.1, 0.018, 0.135], [x, eaves + 0.004, r0 + 0.1 + k * (deep - 0.2) / (slats - 1)], k % 3 ? 0xa8794c : 0x9c6e43);
  // 軒下の灯
  const lamps = [];
  for (const z of [z0 + 1.2, middle, z1 - 1.2, z1 + 0.6]) lamps.push({ size: [1.1, 0.04, 0.12], at: [x, eaves - 0.022, z], color: 0xf4efe2 });
  stationBoxes(city, lamps, { emissive: 0xfff0d2, emissiveIntensity: 1, roughness: 0.4 });

  // 看板。広場の側（南）と道路の側（北）は出口の名前、階段の側は降りる人への案内
  const [w, h] = [3.4, 0.56], up = eaves + 0.25 + h / 2;
  const board = (draw, bw, bh, places) => {
    const map = stationCanvasTexture(draw, 1024, bw, bh);
    const faces = places.map(([at, yaw]) => new THREE.PlaneGeometry(bw, bh).rotateY(yaw).translate(...at));
    city.add(new THREE.Mesh(stationMerge(faces), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.4 })));
  };
  for (const [z, out] of [[r1 - 0.02, 1], [r0 + 0.02, -1]]) {
    items.push({ size: [w + 0.1, h + 0.1, 0.12], at: [x, up, z - out * 0.06], color: frame });
    for (const dx of [-1.2, 1.2]) items.push({ size: [0.06, 0.06, 0.6], at: [x + dx, up - 0.1, z - out * 0.4], color: 0x5b5665 }, { size: [0.06, h, 0.06], at: [x + dx, up - 0.05, z - out * 0.68], color: 0x5b5665 });
  }
  items.push({ size: [1.9, 0.36, 0.08], at: [x, 2.52, z1 - 0.06], color: frame });
  for (const dx of [-0.8, 0.8]) items.push({ size: [0.03, 0.26, 0.03], at: [x + dx, 2.82, z1 - 0.06], color: frame });
  // 骨組みと看板の箱は、色を頂点に持たせて1つの形にまとめる
  const shape = stationMerge(items.map(({ size, at }) => new THREE.BoxGeometry(...size).translate(...at)));
  const tint = new THREE.Color(), colors = items.flatMap(({ color }) => Array(36).fill(tint.set(color).toArray()).flat());
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  city.add(new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 })));
  board((g, W, H) => {
    g.fillStyle = '#f7f6f0'; g.fillRect(0, 0, W, H);
    g.fillStyle = STATION_LINE.color; g.fillRect(0, 0, H * 1.15, H);
    stationCityText(g, exit.no, H * 0.575, H * 0.54, H * 0.78, '#ffffff', 'center');
    stationCityText(g, '市役所前駅', H * 1.45, H * 0.4, H * 0.46, '#17211d');
    stationCityText(g, 'Shiyakusho-mae Station', H * 1.47, H * 0.79, H * 0.19, '#4d5a55');
    g.fillStyle = STATION_LINE.mark; g.beginPath(); g.arc(W - H * 0.62, H * 0.5, H * 0.4, 0, Math.PI * 2); g.fill();
    stationCityText(g, STATION_LINE_STOPS[STATION_PASSING.city.stop].no, W - H * 0.62, H * 0.52, H * 0.3, '#ffffff', 'center');
  }, w, h, [[[x, up, r1 - 0.015], 0], [[x, up, r0 + 0.015], Math.PI]]);
  board((g, W, H) => {
    g.fillStyle = '#23303a'; g.fillRect(0, 0, W, H);
    stationCityText(g, '↓', W * 0.09, H * 0.52, H * 0.62, '#f2c230', 'center');
    stationCityText(g, 'のりば  Trains', W * 0.18, H * 0.53, H * 0.44, '#ffffff');
  }, 1.8, 0.28, [[[x, 2.52, z1 - 0.017], 0]]);
}

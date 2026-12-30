// 岬公園（M03）のホーム・上屋・待合所・駅名標・時刻表・街灯、線路の続き・東の口（坑門）・車止め、ホームの柵と草地・松。
// 線路は床より1.1 m下（道床の上面 -1.1、レールの上面 -0.84）。ホームの床の上面は y 0。
// 物はすべて group に入れ、座標は世界座標のまま使う。トンネルの中（x 296 より西）は作らない。

const STATION_MISAKI_PLATFORM = Object.freeze({
  trackZ: -37.6,           // 線路の中心
  bedTop: -1.1,            // 道床の上面
  mouthX: STATION_MISAKI.mouth, // 東の口
  mouthZ: [-40.2, -35.0],  // 口の北の縁と南の縁
  mouthTop: 4.4,           // 口の上の縁
  doors: [321.94, 338.06], // 電車の扉の中心（北の柵を空ける）
  doorWidth: 1.16,
  grass: -0.5,             // 草地の上面（ホームの床より低い）
  wood: 0x6b4a2c
});

function stationMisakiPlatform(context, group) {
  const { THREE, surfaceMesh } = Metaroom;
  const { x0, x1, z0, z1 } = STATION_MISAKI.platform;
  const { trackZ, bedTop, mouthX, mouthZ, mouthTop, doors, doorWidth, grass } = STATION_MISAKI_PLATFORM;
  const box = (size, position, surface, color, extra = {}) => context.objects.addBox({ size, position, surface, color, parent: group, ...extra });
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, depth = z1 - z0, width = x1 - x0;

  // ホームの床。上面は y 0。線路側の面は濃い帯で縁を見せ、点字の帯を縁の内側に置く
  box([width, 1.2, depth], [cx, -0.6, cz], 'concrete', 0xb3b0a7);
  box([width, 0.22, 0.06], [cx, -0.11, z0 - 0.03], 'steel', 0x3b4245, { collider: false });
  box([width, 0.02, 0.5], [cx, 0.01, z0 + 0.25], 'tactileBars', 0xe3b21c, { collider: false });

  // 線路の続き。東のトンネルへ下る所から先は、passing-stations.js で作る
  const eastX = STATION_CITY.slope[0], spanX = eastX - mouthX, midX = (eastX + mouthX) / 2;
  box([spanX, 1.2, 4.65], [midX, bedTop - 0.6, trackZ - 0.475], 'gravel', 0x6f6c66); // z -40.4〜-35.75
  for (const dz of [-0.75, 0.75]) box([spanX, 0.15, 0.1], [midX, -0.915, trackZ + dz], 'steel', 0xb8bcc0, { collider: false });
  const tie = surfaceMesh(new THREE.BoxGeometry(0.22, 0.12, 2.6), 'wood', { color: 0xa07a52 });
  const ties = new THREE.InstancedMesh(tie.geometry, tie.material, spanX);
  for (let k = 0; k < spanX; k += 1) ties.setMatrixAt(k, new THREE.Matrix4().setPosition(mouthX + 0.5 + k, -1.05, trackZ));
  ties.instanceMatrix.needsUpdate = true;
  group.add(ties);

  // 線路の北の護岸（低いコンクリートの壁）。上面は道床より少し高く、その先は海
  const revX0 = 294, revX1 = stationMisakiMirror(revX0), revLen = revX1 - revX0, revX = (revX1 + revX0) / 2; // 東西の掘割の、北の壁の間
  // 西の掘割の中の道床を、両側の壁まで広げる
  box([STATION_MISAKI.cut - mouthX, 1.2, 1.15], [(STATION_MISAKI.cut + mouthX) / 2, bedTop - 0.6, -35.175], 'gravel', 0x6f6c66);
  box([296 - mouthX, 1.2, 0.4], [(296 + mouthX) / 2, bedTop - 0.6, -40.6], 'gravel', 0x6f6c66);
  box([revLen, 1.6, 0.8], [revX, -1.4, -40.8], 'concrete', 0x8d8b84); // z -41.2〜-40.4、上面 -0.6
  box([revLen, 0.08, 1.0], [revX, -0.56, -40.8], 'concrete', 0xa9a79e, { collider: false });

  stationMisakiPortal(context, group, mouthX);
  stationMisakiPortal(context, group, STATION_CITY.mouth - 1.6, -stationTrackY(STATION_CITY.mouth));
  stationMisakiFence(context, group);

  stationMisakiLand(context, group);
  stationMisakiShelter(context, group);
  stationMisakiStreet(context, group);
}

// トンネルの口（坑門）。壁の厚み 1.6 m。口の両脇の柱と、上の横木。drop は、線路が低い分だけ柱を下へ延ばす長さ
function stationMisakiPortal(context, group, x, drop = 0) {
  const { THREE, surfaceMesh } = Metaroom;
  const { mouthZ, mouthTop, bedTop } = STATION_MISAKI_PLATFORM;
  const box = (size, position, surface, color, extra = {}) => context.objects.addBox({ size, position, surface, color, parent: group, ...extra });
  const thick = 1.6, cx = x + thick / 2, low = drop; // 横木の下の縁は、トンネルの天井に合わせる
  const h = mouthTop - bedTop, cy = (bedTop + mouthTop) / 2 - drop;
  box([thick, h, 1.0], [cx, cy, (-41.2 + mouthZ[0]) / 2], 'concrete', 0x77756f);
  box([thick, h, 0.8], [cx, cy, (mouthZ[1] + -34.2) / 2], 'concrete', 0x77756f);
  box([thick, 1.2 + low, 7.0], [cx, mouthTop + 0.6 - low / 2, -37.7], 'concrete', 0x77756f);
  box([thick + 0.1, 0.12, 7.2], [cx, mouthTop + 1.26, -37.7], 'steel', 0x3f4648, { collider: false });
}

// 線路側（北）と南と東西の柵。北は電車の扉の前だけ空ける。柵は横の棒と縦の棒（25 cm おき）
function stationMisakiFence(context, group) {
  const { THREE } = Metaroom;
  const { x0, x1, z0, z1 } = STATION_MISAKI.platform;
  const { doors, doorWidth } = STATION_MISAKI_PLATFORM;
  const steel = 0xb9bcc0, posts = [];
  const bar = (size, position) => context.objects.addBox({ size, position, surface: 'steel', color: steel, parent: group });
  const rail = (a, b, at, axis) => {
    const len = b - a, c = (a + b) / 2;
    const at2 = (u, y) => (axis === 'x' ? [u, y, at] : [at, y, u]);
    const size = axis === 'x' ? [len, 0.06, 0.08] : [0.08, 0.06, len];
    bar(size, at2(c, 0.97));
    bar(size, at2(c, 0.09));
    const n = Math.round(len / 0.25);
    for (let i = 0; i <= n; i += 1) posts.push(at2(a + (len * i) / n, 0.47));
  };
  const fenceN = z0 + 0.1, fenceS = z1 - 0.1, fenceW = x0 + 0.1, fenceE = x1 - 0.1;
  const gaps = doors.map((d) => [d - doorWidth / 2, d + doorWidth / 2]);
  rail(x0, gaps[0][0], fenceN, 'x');
  rail(gaps[0][1], gaps[1][0], fenceN, 'x');
  rail(gaps[1][1], x1, fenceN, 'x');
  rail(x0, x1, fenceS, 'x');
  rail(z0, z1, fenceW, 'z');
  rail(z0, z1, fenceE, 'z');

  const postMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.94, 0.04), new THREE.MeshStandardMaterial({ color: steel, roughness: 0.35, metalness: 0.7 }), posts.length);
  posts.forEach(([x, y, z], k) => postMesh.setMatrixAt(k, new THREE.Matrix4().setPosition(x, y, z)));
  postMesh.instanceMatrix.needsUpdate = true;
  group.add(postMesh);
}

// 上屋。木の柱4本と梁、垂木、両側に傾いた屋根。壁は作らない。中にベンチを2つ置く
function stationMisakiShelter(context, group) {
  const { THREE } = Metaroom;
  const { x0, x1, z0, z1 } = STATION_MISAKI.platform;
  const wood = STATION_MISAKI_PLATFORM.wood;
  const box = (size, position, surface, color, extra = {}) => context.objects.addBox({ size, position, surface, color, parent: group, ...extra });
  const [px, pz] = [[x0 + 4, x1 - 4], [-34.4, -30.0]];
  for (const x of px) for (const z of pz) box([0.16, 2.95, 0.16], [x, 1.475, z], 'wood', wood);
  for (const z of pz) box([px[1] - px[0] + 0.2, 0.2, 0.2], [(px[0] + px[1]) / 2, 3.0, z], 'wood', wood, { collider: false });
  // 垂木（1.2 m おき）。柱の上に渡す
  const rafter = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.12, 5.2), new THREE.MeshStandardMaterial({ color: 0x8a623c, roughness: 0.8 }), 26);
  for (let k = 0; k < 26; k += 1) rafter.setMatrixAt(k, new THREE.Matrix4().setPosition(315 + k * 1.2, 3.2, -32.2));
  rafter.instanceMatrix.needsUpdate = true;
  group.add(rafter);
  // 屋根。北と南の2面を、棟（中央）へ向けて傾ける
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x3c4d47, roughness: 0.55, metalness: 0.2 });
  for (const [z, rot] of [[-33.65, -0.25], [-30.75, 0.25]]) {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(31, 0.14, 2.9), roofMat);
    roof.position.set(330, 3.52, z);
    roof.rotation.x = rot;
    group.add(roof);
  }
  box([31, 0.2, 0.22], [330, 3.94, -32.2], 'steel', 0x3c4d47, { collider: false });
  // ベンチ。海の側を向いて座る
  context.objects.addModel('models/bench', { width: 1.6, position: [322.6, 0, -31.0], rotationY: Math.PI, seat: true, parent: group });
  context.objects.addModel('models/bench', { width: 1.6, position: [337.4, 0, -31.0], rotationY: Math.PI, seat: true, parent: group });
}

// 駅名標、お知らせ、街灯、木
function stationMisakiStreet(context, group) {
  const { THREE } = Metaroom;
  const box = (size, position, surface, color, extra = {}) => context.objects.addBox({ size, position, surface, color, parent: group, ...extra });
  const board = (w, h, position, draw, pixels, glow) => {
    const map = stationCanvasTexture(draw, pixels, w, h);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: glow, roughness: 0.6 }));
    mesh.position.set(...position);
    mesh.rotation.y = Math.PI;
    group.add(mesh);
    return mesh;
  };

  // 立て札。3人称のカメラと人の間に入ったときに隠れるよう、部品を1枚の面（userData.panel）にまとめる
  const standing = (x, width, height, build) => {
    const sign = new THREE.Group(), before = group.children.length;
    build();
    sign.position.set(x, height / 2, -29.3);
    sign.userData.panel = { width, height, depth: 0.1 };
    for (const part of group.children.slice(before)) {
      part.position.sub(sign.position);
      sign.add(part);
    }
    group.add(sign);
  };

  // 駅名標。電車の窓からも読める、柱2本の横長の板
  standing(330, 2.93, 2.3, () => {
    for (const dx of [-1.42, 1.42]) box([0.09, 2.3, 0.09], [330 + dx, 1.15, -29.3], 'steel', 0x4a4f52, { collider: false });
    box([2.76, 0.94, 0.06], [330, 1.78, -29.3], 'steel', 0x8b9294, { collider: false });
    const name = stationNameFace(2, 'south', 2.7, 0.5);
    name.position.set(330, 1.78, -29.334);
    name.rotation.y = Math.PI;
    group.add(name);
  });

  // お知らせ
  standing(325, 0.79, 2, () => {
    for (const dx of [-0.36, 0.36]) box([0.07, 2.0, 0.07], [325 + dx, 1.0, -29.3], 'wood', 0x5b3b22, { collider: false });
    box([0.72, 1.0, 0.05], [325, 1.45, -29.3], 'wood', 0x5b3b22, { collider: false });
    board(0.66, 0.92, [325, 1.45, -29.328], (g, W, H) => {
      g.fillStyle = '#f1ecdb'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#20453c'; g.fillRect(0, 0, W, H * 0.17);
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `700 ${Math.round(H * 0.085)}px "Yu Gothic", sans-serif`; g.fillText('お知らせ', W / 2, H * 0.09);
      g.fillStyle = '#2b2520'; g.textAlign = 'left'; g.font = `600 ${Math.round(H * 0.052)}px "Yu Gothic", sans-serif`;
      ['米田線は、本日の終電を', 'もちまして、運転を終了', 'いたしました。', '', '合図灯は、備品箱に', 'お預かりしています。'].forEach((row, i) => g.fillText(row, W * 0.08, H * (0.28 + i * 0.105)));
      g.textAlign = 'right'; g.fillText('米田駅長', W * 0.92, H * 0.92);
    }, 900, 0.35);
  });

  // 街灯。ホームの南の外側に立つ。球は発光する材質で表す
  const pole = new THREE.MeshStandardMaterial({ color: 0x2f3a36, metalness: 0.5, roughness: 0.45 });
  const bulb = new THREE.MeshStandardMaterial({ color: 0xf4efe0, emissive: 0xffdca0, emissiveIntensity: 1.6 });
  const lights = [];
  for (const x of [314.4, 345.6]) {
    const lamp = new THREE.Group();
    const add = (geometry, material, y) => { const m = new THREE.Mesh(geometry, material); m.position.y = y; lamp.add(m); };
    add(new THREE.CylinderGeometry(0.14, 0.18, 0.4, 20), pole, 0.2);
    add(new THREE.CylinderGeometry(0.045, 0.065, 3.6, 16), pole, 2.1);
    add(new THREE.CylinderGeometry(0.17, 0.11, 0.36, 20), bulb, 4.06);
    add(new THREE.CylinderGeometry(0.03, 0.24, 0.16, 20), pole, 4.32);
    lamp.position.set(x, -0.5, -27.2);
    const light = new THREE.PointLight(0xffd9a0, 0, 20, 1.3); // 夜だけともす
    light.position.set(0, 3.9, -0.4);
    lamp.add(light);
    lights.push(light);
    group.add(lamp);
  }
  context.hooks.on('frame', () => {
    const night = stationNightLevel();
    bulb.emissiveIntensity = 0.1 + night * 2.6;
    for (const light of lights) light.intensity = night * 16;
  }, { active: () => group.visible });

  // 木。草地に点在させる
  for (const [x, z, s] of [[274, -26, 1.2], [286, -29, 1.0], [294, -22, 1.25], [277, -47, 1.0], [303, -24, 1.3], [309, -14, 1.1], [319, -21, 1.0], [327, -11, 1.35], [339, -19, 1.1], [351, -13, 1.3], [358, -27, 1.0], [371, -17, 1.4]])
    stationTree(context, [x, (z < -41 ? stationMisakiCut(x, 'north') - 1 : stationMisakiGround(x, z)) - 0.05, z], s, { parent: group, planter: false });
}

// 東の掘割とトンネル（市役所前の方向）は、西の掘割と左右対称に作る
const stationMisakiMirror = (x) => 662 - x;

// 掘割の壁の上の高さ。トンネルの口から東へ下がり、cut で地面の高さになる。北（海の側）は早く下がり、先に海が見える
function stationMisakiCut(x, side) {
  const { mouth, cut } = STATION_MISAKI, end = side === 'north' ? 294 : cut;
  return STATION_MISAKI_PLATFORM.grass + 6.6 * (1 - Metaroom.THREE.MathUtils.smoothstep(Math.min(x, stationMisakiMirror(x)), mouth + 3, end));
}

// 南の草地の高さ。ホームのまわりは平らで、西は掘割の壁の高さに合わせ、南へ離れるほど丘になる
function stationMisakiGround(x, z) {
  const { smoothstep } = Metaroom.THREE.MathUtils;
  const south = smoothstep(z, -24, 24), away = smoothstep(z, -33, -14);
  const ripple = 0.5 * Math.sin(x * 0.17 + 1.3) * Math.cos(z * 0.21) + 0.22 * Math.sin(x * 0.49 + z * 0.37);
  return stationMisakiCut(x, 'south') + south * (4.2 + ripple * 2) + ripple * 0.8 * away;
}

// 草地、掘割の両側の壁、トンネルの上の山、海へ下る北の斜面
function stationMisakiLand(context, group) {
  const { THREE, surfaceMesh } = Metaroom;
  const { smoothstep } = THREE.MathUtils;
  const { z1, x0, x1 } = STATION_MISAKI.platform;
  const { mouth, cut } = STATION_MISAKI, { grass: flat, bedTop } = STATION_MISAKI_PLATFORM;
  // 高さの関数から、四角い範囲の地面を作る
  const land = ([xa, xb], [za, zb], step, height) => {
    const nx = Math.max(1, Math.round((xb - xa) / step)), nz = Math.max(1, Math.round((zb - za) / step));
    const geometry = new THREE.PlaneGeometry(xb - xa, zb - za, nx, nz).rotateX(-Math.PI / 2).translate((xa + xb) / 2, 0, (za + zb) / 2);
    const { position } = geometry.attributes, colors = new Float32Array(position.count * 3), color = new THREE.Color();
    for (let k = 0; k < position.count; k += 1) {
      const x = position.getX(k), z = position.getZ(k);
      position.setY(k, height(x, z));
      geometry.attributes.uv.setXY(k, x, z);
      const patch = 0.5 + 0.3 * Math.sin(x * 0.31 + z * 0.13) + 0.2 * Math.sin(z * 0.47 - x * 0.11);
      color.setHex(0x4d6a38).lerp(new THREE.Color(0x7c8450), patch * 0.55).toArray(colors, k * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    geometry.userData.metricUV = true; // 模様を、大きさによらず同じ細かさで敷く
    const mesh = surfaceMesh(geometry, 'soil', { color: 0xffffff });
    mesh.material = mesh.material.clone();
    mesh.material.vertexColors = true;
    group.add(mesh);
  };
  const front = mouth + 1.6, noise = (x, z) => 0.7 * Math.sin(x * 0.3) * Math.cos(z * 0.23);
  const toSea = (z) => smoothstep(-z, 43, 58);
  const far = stationMisakiMirror(front);
  land([front, x0], [-34.4, z1], 1, stationMisakiGround);
  land([x1, far], [-34.4, z1], 1, stationMisakiGround);
  for (const range of [[cut, x0], [x1, stationMisakiMirror(cut)]]) land(range, [-35.75, -34.4], 1, () => flat);
  land([front, far], [z1, 60], 1.6, stationMisakiGround);
  const mountain = (x, z) => {
    const top = 6.1 + (front - x) * 0.3 * smoothstep(front - x, 0, 12) + noise(x, z) * smoothstep(front - x, 0, 8) + smoothstep(z, -24, 24) * 4.2;
    return top + (-3.5 - top) * toSea(z);
  };
  const shore = (x, z) => {
    const top = stationMisakiCut(x, 'north') + noise(x, z) * 0.6 * smoothstep(-z, 41.5, 45);
    return top + (-3.5 - top) * toSea(z);
  };
  land([190, front], [-62, 60], 2.4, mountain);
  land([far, 472], [-62, 60], 2.4, (x, z) => mountain(stationMisakiMirror(x), z));
  land([front, 296], [-62, -41], 1.4, shore);
  land([stationMisakiMirror(296), far], [-62, -41], 1.4, shore);

  // 掘割の壁。上の縁は地面より少し高い。一定の間隔で、控えの柱を付ける
  for (const place of [(x) => x, stationMisakiMirror]) for (const [side, z, end] of [['south', -34.6, cut], ['north', -41, 296]]) {
    const line = Array.from({ length: 29 }, (_, k) => front + (end - front) * k / 28);
    const foot = place === stationMisakiMirror ? bedTop + stationTrackY(STATION_CITY.mouth) - 0.6 : bedTop; // 東は線路が下る
    const outline = [[front, foot], ...line.map((x) => [x, stationMisakiCut(x, side) + 0.25]), [end, foot]];
    const make = (points, depth, at, color) => {
      const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(place(x), y))), { depth, bevelEnabled: false });
      geometry.userData.metricUV = true;
      const wall = surfaceMesh(geometry, 'concrete', { color });
      wall.position.z = at;
      group.add(wall);
    };
    make(outline, 0.4, z, 0x85827a);
    make([...line.map((x) => [x, stationMisakiCut(x, side) + 0.25]), ...line.toReversed().map((x) => [x, stationMisakiCut(x, side) + 0.42])], 0.56, z - 0.08, 0xa9a79e); // 笠木
    for (let x = front + 4; x < end - 4; x += 5) {
      const top = stationMisakiCut(x + 0.25, side) + 0.2;
      make([[x, foot], [x + 0.5, foot], [x + 0.5, top], [x, top]], 0.14, side === 'south' ? z - 0.14 : z + 0.4, 0x77756f);
    }
  }
}

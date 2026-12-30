// 岬公園（M03）のホーム・上屋・待合所・駅名標・時刻表・街灯、線路の続き・東の口（坑門）・車止め、ホームの柵と草地・松。
// 線路は床より1.1 m下（道床の上面 -1.1、レールの上面 -0.84）。ホームの床の上面は y 0。
// 物はすべて group に入れ、座標は世界座標のまま使う。トンネルの中（x 296 より西）は作らない。

const STATION_MISAKI_PLATFORM = Object.freeze({
  trackZ: -37.6,           // 線路の中心
  bedTop: -1.1,            // 道床の上面
  mouthX: 296,             // 東の口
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

  // 線路の続き。道床（砂利）・レール・枕木は、東の口から東の車止めまで
  const eastX = 380, spanX = eastX - mouthX, midX = (eastX + mouthX) / 2;
  box([spanX, 1.2, 4.65], [midX, bedTop - 0.6, trackZ - 0.475], 'gravel', 0x6f6c66); // z -40.4〜-35.75
  for (const dz of [-0.75, 0.75]) box([spanX, 0.15, 0.1], [midX, -0.915, trackZ + dz], 'steel', 0xb8bcc0, { collider: false });
  const tie = surfaceMesh(new THREE.BoxGeometry(0.22, 0.12, 2.6), 'wood', { color: 0xa07a52 });
  const ties = new THREE.InstancedMesh(tie.geometry, tie.material, spanX);
  for (let k = 0; k < spanX; k += 1) ties.setMatrixAt(k, new THREE.Matrix4().setPosition(mouthX + 0.5 + k, -1.05, trackZ));
  ties.instanceMatrix.needsUpdate = true;
  group.add(ties);

  // 線路の北の護岸（低いコンクリートの壁）。上面は道床より少し高く、その先は海
  const revX0 = mouthX + 1.6, revLen = eastX - revX0, revX = (eastX + revX0) / 2; // 東の口の壁の先から
  box([revLen, 1.6, 0.8], [revX, -1.4, -40.8], 'concrete', 0x8d8b84); // z -41.2〜-40.4、上面 -0.6
  box([revLen, 0.08, 1.0], [revX, -0.56, -40.8], 'concrete', 0xa9a79e, { collider: false });

  // 車止め。レールの終わりに、コンクリートの台と赤い帯
  box([0.9, 0.9, 4.2], [eastX - 0.55, -0.65, trackZ], 'concrete', 0xd8d4c8);
  box([0.06, 0.5, 4.2], [eastX - 0.09, -0.6, trackZ], 'steel', 0xc0392b, { collider: false });

  stationMisakiPortal(context, group);
  stationMisakiFence(context, group);

  // 草地。ホームより低く、ホームの南と東西の外側に広がる
  const grassBox = (xa, xb, za, zb) => box([xb - xa, 1.0, zb - za], [(xa + xb) / 2, grass - 0.5, (za + zb) / 2], 'soil', 0x56703f, { collider: false });
  grassBox(mouthX + 1.6, x0, z0, -6);
  grassBox(x1, 420, z0, -6);
  grassBox(x0, x1, z1, -6);

  stationMisakiShelter(context, group);
  stationMisakiStreet(context, group);
}

// 東の口（坑門）。壁の厚み 1.6 m。口の両脇の柱と、上の横木。上の山は、壁の上から西へ上る斜面
function stationMisakiPortal(context, group) {
  const { THREE, surfaceMesh } = Metaroom;
  const { mouthX, mouthZ, mouthTop, bedTop } = STATION_MISAKI_PLATFORM;
  const box = (size, position, surface, color, extra = {}) => context.objects.addBox({ size, position, surface, color, parent: group, ...extra });
  const thick = 1.6, cx = mouthX + thick / 2, h = mouthTop - bedTop, cy = (bedTop + mouthTop) / 2;
  box([thick, h, 1.0], [cx, cy, (-41.2 + mouthZ[0]) / 2], 'concrete', 0x77756f);
  box([thick, h, 0.8], [cx, cy, (mouthZ[1] + -34.2) / 2], 'concrete', 0x77756f);
  box([thick, 1.2, 7.0], [cx, mouthTop + 0.6, -37.7], 'concrete', 0x77756f);
  box([thick + 0.1, 0.12, 7.2], [cx, mouthTop + 1.26, -37.7], 'steel', 0x3f4648, { collider: false });

  // 山の斜面。東の下の角は地面（y 0）、上の面は口の上の縁（y 5.7）から西へ上がる。下の土台は地面まで
  const slope = surfaceMesh(new THREE.BoxGeometry(12, 6.5, 12), 'soil', { color: 0x4d5e3c });
  slope.position.set(290.8, 5.73, -37.7);
  slope.rotation.z = -0.5;
  group.add(slope);
  const base = surfaceMesh(new THREE.BoxGeometry(16, 7.0, 12.5), 'soil', { color: 0x4d5e3c });
  base.position.set(mouthX - 8.2, 2.3, -37.25);
  group.add(base);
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
  // ベンチ。背もたれを壁のない側（北）へ向ける。座れる
  context.objects.addModel('models/bench', { width: 1.6, position: [322.6, 0, -31.0], rotationY: 0, seat: true, parent: group });
  context.objects.addModel('models/bench', { width: 1.6, position: [337.4, 0, -31.0], rotationY: 0, seat: true, parent: group });
}

// 駅名標（米田←）と時刻表、街灯、松の木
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

  // 駅名標。ホームの西側に立つ。板は北（線路側）を向き、ホームへ降りる人から読める
  box([0.08, 2.0, 0.08], [317.6, 1.0, -29.4], 'steel', 0x4a4f52, { collider: false });
  board(0.9, 1.1, [317.6, 1.9, -29.42], (g, W, H) => {
    g.fillStyle = '#20453c'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f4f1e6'; g.fillRect(W * 0.04, H * 0.04, W * 0.92, H * 0.92);
    g.fillStyle = '#20453c'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${Math.round(H * 0.2)}px "Yu Gothic", sans-serif`; g.fillText('岬公園', W / 2, H * 0.27);
    g.font = `700 ${Math.round(H * 0.14)}px sans-serif`; g.fillText('M03', W / 2, H * 0.55);
    g.font = `600 ${Math.round(H * 0.14)}px "Yu Gothic", sans-serif`; g.fillText('米田←', W / 2, H * 0.8);
  }, 1024, 0.25);

  // 時刻表。上屋の東の柱の横の板
  box([0.06, 1.4, 0.6], [341.0, 1.6, -29.35], 'wood', 0x5b3b22, { collider: false });
  board(0.6, 0.85, [340.95, 1.6, -29.38], (g, W, H) => {
    g.fillStyle = '#eee9d8'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#20453c'; g.textAlign = 'left'; g.textBaseline = 'top';
    g.font = `700 ${Math.round(H * 0.1)}px "Yu Gothic", sans-serif`; g.fillText('時刻表', W * 0.06, H * 0.05);
    g.font = `${Math.round(H * 0.075)}px "Yu Gothic", sans-serif`;
    ['5:20　米田行', '5:48　米田行', '6:15　米田行', '6:40　米田行'].forEach((row, i) => g.fillText(row, W * 0.06, H * (0.28 + i * 0.16)));
  }, 768, 0.2);

  // 街灯。ホームの南の外側に立つ。球は発光する材質で表す
  const pole = new THREE.MeshStandardMaterial({ color: 0x2f3a36, metalness: 0.5, roughness: 0.45 });
  const bulb = new THREE.MeshStandardMaterial({ color: 0xf4efe0, emissive: 0xffdca0, emissiveIntensity: 1.6 });
  for (const x of [314.4, 345.6]) {
    const lamp = new THREE.Group();
    const add = (geometry, material, y) => { const m = new THREE.Mesh(geometry, material); m.position.y = y; lamp.add(m); };
    add(new THREE.CylinderGeometry(0.14, 0.18, 0.4, 20), pole, 0.2);
    add(new THREE.CylinderGeometry(0.045, 0.065, 3.6, 16), pole, 2.1);
    add(new THREE.CylinderGeometry(0.17, 0.11, 0.36, 20), bulb, 4.06);
    add(new THREE.CylinderGeometry(0.03, 0.24, 0.16, 20), pole, 4.32);
    lamp.position.set(x, -0.5, -27.2);
    group.add(lamp);
  }

  // 松。草地に点在させる。幹と3段の葉
  for (const [x, z, s] of [[300, -22, 1.1], [307, -12, 0.9], [318, -8, 1.2], [364, -18, 1.0], [372, -8, 1.3], [392, -23, 1.2], [405, -12, 1.0], [352, -7, 0.85]]) stationMisakiPine(group, [x, z], s);
}

function stationMisakiPine(group, [x, z], s) {
  const { THREE } = Metaroom;
  const bark = new THREE.MeshStandardMaterial({ color: 0x5c4836, roughness: 0.95 });
  const needle = new THREE.MeshStandardMaterial({ color: 0x2f4a33, roughness: 0.9 });
  const tree = new THREE.Group();
  tree.position.set(x, -0.5, z);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.18 * s, 3.6 * s, 10), bark);
  trunk.position.y = 1.8 * s;
  tree.add(trunk);
  [[1.2, 2.2, 1.3], [2.4, 1.7, 0.95], [3.4, 1.2, 0.6]].forEach(([y, r, h]) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r * s, h * 1.6 * s, 14), needle);
    cone.position.y = y * s + (h * 0.8 * s);
    tree.add(cone);
  });
  group.add(tree);
}

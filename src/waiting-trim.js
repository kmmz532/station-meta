// 地下の部屋で共通に使う内装と家具。見切り材・腰壁・額縁・照明器具・机・椅子・電話台・傘立て・鉢植え。
// 寸法は m。飾りの部品は当たり判定を持たない。当たり判定は、見えない箱（opacity: 0）で別に置く。

// 金属に映り込む部屋の絵（天井の灯・壁・床）。金属の部品だけが使う
let stationRoomReflection = null;
function stationReflection() {
  if (stationRoomReflection) return stationRoomReflection;
  const { THREE } = Metaroom;
  const map = stationCanvasTexture((g, W, H) => {
    const room = g.createLinearGradient(0, 0, 0, H);
    [[0, '#b9b2a2'], [0.3, '#8f8a7e'], [0.5, '#6d685e'], [0.55, '#4a4640'], [1, '#5f5c56']].forEach(([t, color]) => room.addColorStop(t, color));
    g.fillStyle = room; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fffaf0';
    for (const x of [0.08, 0.33, 0.58, 0.83]) g.fillRect(W * x, H * 0.16, W * 0.1, H * 0.07);
    g.fillStyle = '#37332d'; g.fillRect(W * 0.2, H * 0.36, W * 0.07, H * 0.2); g.fillRect(W * 0.7, H * 0.38, W * 0.05, H * 0.18);
  }, 256, 2, 1);
  map.mapping = THREE.EquirectangularReflectionMapping;
  stationRoomReflection = map;
  return map;
}

// 部品の材質は、質感と色ごとに1つを使い回す（まとめ描きの対象にするため）。押す部品には使わない
const STATION_MATERIALS = new Map();
function stationMaterial(kind, color, options = {}) {
  const { THREE, surfaceMaterial } = Metaroom;
  const key = `${kind}/${color}/${JSON.stringify(options)}`;
  // 塗装と金属は、細かなむらと傷の質感を付ける。自分で光る物は、形をまとめて置くため無地とする
  const worn = !options.emissive && { paint: ['steel', { roughness: 0.45, metalness: 0.15, envMap: stationReflection(), envMapIntensity: 0.4 }], chrome: ['metal', { roughness: 0.75, metalness: 0.75, envMap: stationReflection() }] }[kind];
  if (worn && !STATION_MATERIALS.has(key)) STATION_MATERIALS.set(key, surfaceMaterial(worn[0], { color, ...worn[1], ...options }));
  if (!STATION_MATERIALS.has(key)) {
    const plain = { paint: { roughness: 0.45, metalness: 0.15, envMap: stationReflection(), envMapIntensity: 0.4 }, chrome: { roughness: 0.28, metalness: 0.75, envMap: stationReflection() }, dark: { roughness: 0.9 }, lamp: { roughness: 0.5, emissive: 0x55524a } }[kind];
    STATION_MATERIALS.set(key, plain ? new THREE.MeshStandardMaterial({ color, ...plain, ...options }) : surfaceMaterial(kind, { color, ...(kind === 'brass' || kind === 'metal' ? { metalness: 0.6, roughness: 0.4, envMap: stationReflection() } : {}), ...options }));
  }
  return STATION_MATERIALS.get(key);
}

function stationMesh(parent, geometry, at, kind, color, turn) {
  const { THREE, surfaceMesh } = Metaroom;
  const material = stationMaterial(kind, color);
  const mesh = material.userData.surface ? surfaceMesh(geometry, material) : new THREE.Mesh(geometry, material);
  if (kind === 'paint' || kind === 'chrome') mesh.castShadow = mesh.receiveShadow = false; // 小さな部品の影は描かない
  mesh.position.set(...at);
  if (turn) mesh.rotation.set(...turn);
  parent.add(mesh);
  return mesh;
}
// 機械や金具の材質。metalness が 0.5 以上なら磨いた金属、それより低ければ塗装した鋼。ゴムや布のように粗い物は無地
function stationFinish(color, roughness = 0.5, metalness = 0) {
  const { THREE, surfaceMaterial } = Metaroom;
  if (roughness >= 0.85) return new THREE.MeshStandardMaterial({ color, roughness, metalness });
  return metalness >= 0.5 ? surfaceMaterial('metal', { color, metalness, roughness: Math.min(1, roughness * 2) }) : surfaceMaterial('steel', { color, metalness, roughness });
}
// stationFinish の材質なら、模様を実寸に合わせてメッシュを作る。それ以外の材質はそのまま使う
function stationFinishMesh(geometry, material) {
  const { THREE, surfaceMesh } = Metaroom;
  if (!material.userData.surface || !geometry.attributes.uv || geometry.userData.finished) return new THREE.Mesh(geometry, material);
  geometry.userData.finished = true; // 同じ形を使い回す場合に、模様を2度合わせない
  const mesh = surfaceMesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = false;
  return mesh;
}
// InstancedMesh に渡す、模様を実寸に合わせた形と材質
function stationFinished(geometry, material) {
  const mesh = stationFinishMesh(geometry, material);
  return [mesh.geometry, mesh.material];
}
const stationPart = (parent, size, at, kind, color, turn) => stationMesh(parent, new Metaroom.THREE.BoxGeometry(...size), at, kind, color, turn);
const stationRod = (parent, [r1, r0, h], at, kind, color, turn, sides = 20) => stationMesh(parent, new Metaroom.THREE.CylinderGeometry(r1, r0, h, sides), at, kind, color, turn);
const stationTurned = (parent, points, at, kind, color) => stationMesh(parent, new Metaroom.THREE.LatheGeometry(points.map(([r, y]) => new Metaroom.THREE.Vector2(r, y)), 32), at, kind, color);

// 部品をまとめて置く原点。yaw が0なら正面は南（+Z）
function stationGroup(context, [x, y, z], yaw = 0) {
  const group = new Metaroom.THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = yaw;
  context.render.scene.add(group);
  return group;
}

// 区間から、開口の区間を引く
const stationCut = (from, to, gaps = []) => gaps.reduce((runs, [ga, gb]) => runs.flatMap(([a, b]) => (gb <= a || ga >= b ? [[a, b]] : [[a, ga], [gb, b]].filter(([p, q]) => q - p > 0.02))), [[from, to]]);

// 部屋の四辺を順に渡す。side ごとに、壁に沿った区間 [a, b] と、壁の面からの奥行きで部品を置く関数 put を使う
function stationWalls(context, { x0, x1, z0, z1, gaps = {}, sides = ['north', 'south', 'west', 'east'] }, each) {
  const scene = context.render.scene;
  for (const side of sides) {
    const alongX = side === 'north' || side === 'south';
    const face = { north: z0, south: z1, west: x0, east: x1 }[side], into = side === 'north' || side === 'west' ? 1 : -1;
    const [from, to] = alongX ? [x0, x1] : [z0, z1];
    // 壁の中へ 5 mm 入れて、面を重ねない。東西の壁の部品は、角で南北の部品の手前に止める
    const put = (a, b, y, h, depth, kind, color) => {
      const lo = alongX || a > from ? a : a + depth, hi = alongX || b < to ? b : b - depth;
      const out = face + into * (depth / 2 - 0.0025), mid = (lo + hi) / 2, d = depth + 0.005;
      stationPart(scene, alongX ? [hi - lo, h, d] : [d, h, hi - lo], alongX ? [mid, y + h / 2, out] : [out, y + h / 2, mid], kind, color);
    };
    stationCut(from, to, gaps[side]).forEach(([a, b]) => each(put, a, b, side));
  }
}

// 見切り材を部屋に回す。profile は [下端, 高さ, 奥行き, 質感, 色] の並び
function stationTrim(context, room, profile) {
  stationWalls(context, room, (put, a, b) => profile.forEach(([y, h, depth, kind, color]) => put(a, b, y, h, depth, kind, color)));
}
const stationCrown = (H, color = 0xf1ece0) => [[H - 0.13, 0.13, 0.035, 'plaster', color], [H - 0.06, 0.06, 0.08, 'plaster', color], [H - 0.145, 0.02, 0.05, 'plaster', color]];

// 扉のない出入口の枠。壁の両面に縁を回し、内側を薄い鋼板で巻く。at は開口の中央（床）、yaw は通り抜ける向き
function stationOpeningFrame(context, at, yaw, [w, h], wall = 0.2, color = 0x7d858a) {
  const root = stationGroup(context, at, yaw);
  for (const s of [-1, 1]) {
    stationPart(root, [0.012, h, wall], [s * (w / 2 - 0.006), h / 2, 0], 'steel', color);
    for (const face of [-1, 1]) stationPart(root, [0.1, h + 0.1, 0.025], [s * (w / 2 + 0.05), (h + 0.1) / 2, face * (wall / 2 + 0.01)], 'steel', color);
    stationPart(root, [w, 0.1, 0.025], [0, h + 0.05, s * (wall / 2 + 0.01)], 'steel', color);
  }
  stationPart(root, [w, 0.012, wall], [0, h - 0.006, 0], 'steel', color);
  stationPart(root, [w, 0.006, wall + 0.04], [0, 0.003, 0], 'chrome', 0x8b9294); // くつずり
}

// 腰壁（幅木・かまち・鏡板・笠木）と回り縁。待合室と切符売場で使う
function stationWainscotRoom(context, room) {
  const wood = 0x7a5234, dark = 0x5b3b22;
  stationWalls(context, room, (put, a, b) => {
    put(a, b, 0, 0.14, 0.05, 'wood', dark);
    put(a, b, 0.14, 0.08, 0.036, 'wood', wood);
    put(a, b, 0.86, 0.1, 0.036, 'wood', wood);
    put(a, b, 0.96, 0.035, 0.06, 'wood', dark);
    put(a, b, 0.995, 0.025, 0.08, 'wood', dark);
    // 鏡板。1枚の幅が 0.6 m 前後になるように割り、間に縦のかまちを立てる
    const count = Math.max(1, Math.round((b - a) / 0.62)), step = (b - a) / count;
    for (let k = 0; k <= count; k++) {
      const x = a + k * step;
      put(Math.max(a, x - 0.045), Math.min(b, x + 0.045), 0.22, 0.64, 0.034, 'wood', wood);
      if (k < count) {
        put(x + 0.045, x + step - 0.045, 0.22, 0.64, 0.012, 'wood', 0x6b4529);
        put(x + 0.1, x + step - 0.1, 0.28, 0.52, 0.022, 'wood', wood);
      }
    }
  });
  stationTrim(context, { ...room, gaps: {} }, stationCrown(room.H));
}

function stationWaitingTrim(context) {
  stationWainscotRoom(context, { x0: -5, x1: 5, z0: -4, z1: 4, H: STATION_SIZE.waitingHeight, gaps: { north: [[-0.87, 0.87]] } });
}

// 天井の照明。器具の枠と乳白の板を天井に付け、光源は天井から離して置く（近いと天井だけが白く飛ぶ）
function stationCeilingLight(context, [x, y, z], { size = [1.2, 0.05, 0.32], drop = 0.8, light = true, color = 0xfff1d6, intensity = 1, distance = 9 } = {}) {
  const panel = stationLamp(context, [x, y - 0.012, z], { size, color, light: false });
  const [w, , d] = size, root = stationGroup(context, [x, y, z]);
  for (const s of [-1, 1]) {
    stationPart(root, [w + 0.1, 0.085, 0.05], [0, -0.0375, s * (d / 2 + 0.025)], 'lamp', 0xe9e7e0);
    stationPart(root, [0.05, 0.085, d], [s * (w / 2 + 0.025), -0.0375, 0], 'lamp', 0xe9e7e0);
  }
  stationPart(root, [0.012, 0.03, d], [0, -0.06, 0], 'lamp', 0xe9e7e0);
  if (light) context.objects.addLight({ position: [x, y - drop, z], color, intensity, distance });
  return panel;
}

// 壁の紙や板を囲む枠。at は壁の面の上の中心
function stationFrame(context, { at, yaw = 0, size: [w, h], bar = 0.035, depth = 0.03, kind = 'chrome', color = 0xb9bdb8, parent }) {
  const root = parent ?? stationGroup(context, at, yaw), base = parent ? at : [0, 0, 0];
  const put = (size, x, y) => stationPart(root, size, [base[0] + x, base[1] + y, base[2] + depth / 2 - 0.002], kind, color);
  for (const s of [-1, 1]) {
    put([w + bar * 2, bar, depth], 0, s * (h / 2 + bar / 2));
    put([bar, h, depth], s * (w / 2 + bar / 2), 0);
  }
  return root;
}

// 紙を留める画びょう
function stationPins(context, { at, yaw = 0, size: [w, h], color = 0xb3261e }) {
  const root = stationGroup(context, at, yaw);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) stationMesh(root, new Metaroom.THREE.SphereGeometry(0.009, 12, 8), [sx * (w / 2 - 0.022), sy * (h / 2 - 0.022), 0.006], 'paint', color);
}

// 木の机。椅子は +Z の側。両袖のうち左に引き出しを付ける
function stationDesk(context, [x, z], { size: [w, h, d], yaw = 0, color = 0x8b5e34 }) {
  const root = stationGroup(context, [x, 0, z], yaw), dark = 0x6b4426;
  context.objects.addBox({ size: Math.abs(Math.sin(yaw)) > 0.5 ? [d, h, w] : [w, h, d], position: [x, h / 2, z], opacity: 0 });
  stationPart(root, [w, 0.035, d], [0, h - 0.0175, 0], 'wood', color);
  stationPart(root, [w - 0.04, 0.02, d - 0.04], [0, h - 0.045, 0], 'wood', dark);
  const side = 0.42, high = h - 0.055 - 0.06;
  stationPart(root, [side, high, d - 0.1], [-w / 2 + 0.03 + side / 2, 0.06 + high / 2, 0], 'wood', color);
  stationPart(root, [side - 0.04, 0.06, d - 0.16], [-w / 2 + 0.03 + side / 2, 0.03, 0], 'wood', dark);
  stationPart(root, [0.04, h - 0.055, d - 0.1], [w / 2 - 0.05, (h - 0.055) / 2, 0], 'wood', color);
  stationPart(root, [w - side - 0.1, 0.42, 0.02], [side / 2 - 0.01, h - 0.265, -d / 2 + 0.09], 'wood', color); // 幕板
  stationPart(root, [w - side - 0.12, 0.1, 0.02], [side / 2 - 0.01, h - 0.105, d / 2 - 0.07], 'wood', color); // 中央の引き出し
  stationRod(root, [0.012, 0.014, 0.024], [side / 2 - 0.01, h - 0.105, d / 2 - 0.05], 'brass', 0xb8934e, [Math.PI / 2, 0, 0]);
  const each = (high - 0.03) / 3;
  for (let k = 0; k < 3; k++) {
    const y = 0.075 + each * (k + 0.5);
    stationPart(root, [side - 0.05, each - 0.018, 0.02], [-w / 2 + 0.03 + side / 2, y, d / 2 - 0.045], 'wood', 0x9a6b3e);
    stationPart(root, [0.11, 0.014, 0.018], [-w / 2 + 0.03 + side / 2, y + 0.02, d / 2 - 0.028], 'brass', 0xb8934e);
  }
  return root;
}

// 木の椅子（座れる）。yaw の向きに座る
function stationChair(context, [x, z], yaw, cushion = 0x3c4b5e) {
  const root = stationGroup(context, [x, 0, z], yaw), wood = 0x6b4426;
  context.objects.addBox({ size: [0.42, 0.05, 0.42], position: [x, 0.435, z], surface: 'cloth', color: cushion, seat: { yaw } });
  stationPart(root, [0.45, 0.03, 0.45], [0, 0.395, 0], 'wood', wood);
  for (const sx of [-0.195, 0.195]) {
    stationPart(root, [0.04, 0.38, 0.04], [sx, 0.19, 0.195], 'wood', wood);
    stationPart(root, [0.04, 0.9, 0.04], [sx, 0.45, -0.205], 'wood', wood);
    stationPart(root, [0.025, 0.03, 0.36], [sx, 0.16, -0.005], 'wood', wood);
  }
  stationPart(root, [0.43, 0.09, 0.03], [0, 0.84, -0.205], 'wood', wood);
  for (const sx of [-0.1, 0, 0.1]) stationPart(root, [0.045, 0.34, 0.014], [sx, 0.63, -0.205], 'wood', wood);
  stationPart(root, [0.43, 0.04, 0.025], [0, 0.45, -0.205], 'wood', wood);
}

// 電話台。引き出しと棚板のある小机。上の面の高さは h
function stationPhoneTable(context, [x, z], yaw = 0, { size: [w, h, d] = [0.6, 0.7, 0.5], parent } = {}) {
  const root = stationGroup(context, [x, 0, z], yaw), wood = 0x5b3b22;
  parent?.add(root);
  context.objects.addBox({ size: Math.abs(Math.sin(yaw)) > 0.5 ? [d, h, w] : [w, h, d], position: [x, h / 2, z], opacity: 0, parent });
  stationPart(root, [w, 0.03, d], [0, h - 0.015, 0], 'wood', 0x73492a);
  stationPart(root, [w - 0.06, 0.16, d - 0.06], [0, h - 0.11, 0], 'wood', wood);
  stationPart(root, [w - 0.16, 0.11, 0.015], [0, h - 0.11, d / 2 - 0.024], 'wood', 0x73492a);
  stationMesh(root, new Metaroom.THREE.SphereGeometry(0.016, 16, 12), [0, h - 0.11, d / 2 - 0.006], 'brass', 0xb8934e);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) stationPart(root, [0.045, h - 0.03, 0.045], [sx * (w / 2 - 0.045), (h - 0.03) / 2, sz * (d / 2 - 0.045)], 'wood', wood);
  stationPart(root, [w - 0.09, 0.02, d - 0.09], [0, 0.17, 0], 'wood', wood);
  // 棚の電話帳
  stationPart(root, [0.22, 0.045, 0.28], [-0.06, 0.203, 0], 'paper', 0xd9cfae, [0, 0.12, 0]);
  stationPart(root, [0.224, 0.006, 0.284], [-0.06, 0.229, 0], 'cloth', 0xc9a13c, [0, 0.12, 0]);
}

// 閉じた傘。石突きを原点に置き、傾けて立てる
function stationUmbrella(parent, [x, y, z], [tiltX, tiltZ], color) {
  const { THREE } = Metaroom;
  const root = new THREE.Group();
  root.position.set(x, y, z);
  root.rotation.set(tiltX, 0, tiltZ);
  parent.add(root);
  stationRod(root, [0.004, 0.003, 0.05], [0, 0.025, 0], 'chrome', 0xc9cdd2, null, 10);
  stationTurned(root, [[0.006, 0], [0.018, 0.08], [0.03, 0.4], [0.026, 0.46], [0.014, 0.5], [0.022, 0.56], [0.008, 0.6]], [0, 0.05, 0], 'cloth', color);
  stationRod(root, [0.006, 0.006, 0.16], [0, 0.7, 0], 'chrome', 0xc9cdd2, null, 10);
  stationMesh(root, new THREE.TorusGeometry(0.035, 0.009, 10, 20, Math.PI), [0.035, 0.78, 0], 'wood', 0x5b3b22);
  stationRod(root, [0.009, 0.009, 0.035], [0.07, 0.765, 0], 'wood', 0x5b3b22, null, 10);
}

// 傘立て。四隅の柱と、上下の格子枠と、水受けの皿
function stationUmbrellaStand(context, [x, z], umbrellas = [0x2f5d8a, 0x8a2f2f, 0x3a3a3a], yaw = 0) {
  const root = stationGroup(context, [x, 0, z], yaw), w = 0.42, d = 0.24;
  context.objects.addBox({ size: [w, 0.6, d], position: [x, 0.3, z], opacity: 0 });
  stationPart(root, [w, 0.03, d], [0, 0.025, 0], 'paint', 0x33383c);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) stationRod(root, [0.011, 0.011, 0.56], [sx * (w / 2 - 0.012), 0.29, sz * (d / 2 - 0.012)], 'chrome', 0x9aa0a6, null, 12);
  for (const y of [0.56, 0.2]) {
    for (const sz of [-1, 0, 1]) stationPart(root, [w, 0.014, 0.014], [0, y, sz * (d / 2 - 0.012)], 'chrome', 0x9aa0a6);
    for (let k = 0; k < 5; k++) stationPart(root, [0.012, 0.012, d], [-w / 2 + 0.012 + k * (w - 0.024) / 4, y, 0], 'chrome', 0x9aa0a6);
  }
  umbrellas.forEach((color, k) => stationUmbrella(root, [-0.14 + k * 0.1, 0.04, k % 2 ? -0.06 : 0.05], [k % 2 ? 0.05 : -0.04, k % 2 ? 0.05 : -0.05], color));
}

// ごみ箱。上に投入口のある、丸い鋼の筒
function stationBin(context, [x, z], color = 0x4b5057) {
  const root = stationGroup(context, [x, 0, z]);
  context.objects.addCylinder({ radius: 0.18, height: 0.72, position: [x, 0.36, z], opacity: 0 });
  stationTurned(root, [[0.15, 0], [0.17, 0.01], [0.17, 0.05], [0.16, 0.06], [0.175, 0.5], [0.18, 0.51], [0.18, 0.54], [0.17, 0.55]], [0, 0, 0], 'paint', color);
  stationRod(root, [0.13, 0.13, 0.12], [0, 0.6, 0], 'dark', 0x101214);
  for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2; stationRod(root, [0.01, 0.01, 0.14], [Math.cos(a) * 0.15, 0.61, Math.sin(a) * 0.15], 'chrome', 0xb9bdb8, null, 10); }
  stationTurned(root, [[0.18, 0.66], [0.182, 0.68], [0.14, 0.72], [0.06, 0.74], [0, 0.742]], [0, 0, 0], 'paint', color);
}

// 鉢植え。素焼きの鉢に、反りのある葉を茎の周りに付ける（葉は1回で描く）
function stationPlant(context, [x, z], size = 1, seed = 1) {
  const { THREE } = Metaroom;
  const root = stationGroup(context, [x, 0, z], seed);
  context.objects.addCylinder({ radius: 0.22, height: 0.9, position: [x, 0.45, z], opacity: 0 });
  stationTurned(root, [[0, 0.012], [0.2, 0.012], [0.225, 0.02], [0.23, 0.045], [0.215, 0.045], [0.2, 0.03]], [0, 0, 0], 'plaster', 0x7d4c34);
  stationRod(root, [0.21, 0.2, 0.012], [0, 0.02, 0], 'plaster', 0x7d4c34);
  stationTurned(root, [[0.13, 0.03], [0.15, 0.03], [0.195, 0.33], [0.215, 0.335], [0.22, 0.4], [0.2, 0.4], [0.19, 0.36]], [0, 0, 0], 'plaster', 0xa4623f);
  stationRod(root, [0.19, 0.19, 0.02], [0, 0.355, 0], 'soil', 0x4a3626);
  const leaf = new THREE.PlaneGeometry(0.11, 0.3, 4, 8);
  leaf.translate(0, 0.15, 0);
  const at = leaf.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const t = at.getY(i) / 0.3, w = Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.06)) ** 0.8, u = at.getX(i) * w;
    at.setXYZ(i, u, t * 0.29, Math.abs(u) * 0.5 - t * t * 0.11);
  }
  leaf.computeVertexNormals();
  const count = 64;
  const leaves = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, side: THREE.DoubleSide }), count);
  const turn = new THREE.Object3D(), tint = new THREE.Color();
  const random = (k) => { const v = Math.sin((k + 1) * 127.1 + seed * 311.7) * 43758.5; return v - Math.floor(v); };
  const stems = Array.from({ length: 5 }, (_, k) => ({ a: k * 1.26 + seed, lean: k ? 0.16 + random(k) * 0.08 : 0.02, top: (k ? 0.45 + random(k + 9) * 0.3 : 0.85) * size }));
  stems.forEach(({ a, lean, top }) => {
    const mesh = stationRod(root, [0.006, 0.011, top], [Math.cos(a) * lean * top / 2, 0.36 + top / 2, Math.sin(a) * lean * top / 2], 'paint', 0x5d6b3a, null, 8);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * lean, 1, Math.sin(a) * lean).normalize());
  });
  for (let k = 0; k < count; k++) {
    const { a, lean, top } = stems[k % 5], t = 0.25 + 0.75 * ((k / 5 | 0) / (count / 5));
    turn.position.set(Math.cos(a) * lean * top * t, 0.36 + top * t, Math.sin(a) * lean * top * t);
    turn.rotation.set(0.45 + (1 - t) * 0.75 + random(k) * 0.25, a + k * 2.4, 0, 'YXZ');
    turn.scale.setScalar((0.65 + random(k + 50) * 0.45) * size);
    turn.updateMatrix();
    leaves.setMatrixAt(k, turn.matrix);
    leaves.setColorAt(k, tint.setHSL(0.27 + random(k + 7) * 0.04, 0.36, 0.2 + random(k + 3) * 0.1 + t * 0.05));
  }
  root.add(leaves);
}

// 布の幕。ひだを付けた面。幅の方向に波打つ
function stationCurtain(parent, [w, h], at, color, yaw = 0, folds = 14) {
  const { THREE } = Metaroom;
  const geometry = new THREE.PlaneGeometry(w, h, folds * 8, 1), { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) position.setZ(i, Math.sin((position.getX(i) / w) * folds * Math.PI * 2) * 0.018 + Math.sin(position.getX(i) * 9) * 0.006);
  geometry.computeVertexNormals();
  return stationMesh(parent, geometry, at, 'velvet', color, [0, yaw, 0]);
}

// 大きさの違う箱に、同じ縮尺の模様を付ける材質。箱の大きさは、置いた行列から求める
function stationBoxMaterial(surface, options) {
  const { THREE, surfaceMaterial } = Metaroom;
  if (!surface || options.emissive) return new THREE.MeshStandardMaterial({ roughness: 0.82, ...options });
  const material = surfaceMaterial(surface, { color: 0xffffff, roughness: 0.82, ...options }), [u, v] = material.userData.surface.tile;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      vec3 boxSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)), boxFace = abs(normal);
      vec2 boxUv = (uv - 0.5) * (boxFace.x > 0.5 ? boxSize.zy : boxFace.y > 0.5 ? boxSize.xz : boxSize.xy) / vec2(${u.toFixed(3)}, ${v.toFixed(3)});
      vMapUv = boxUv;
      vNormalMapUv = boxUv;
      #ifdef USE_ROUGHNESSMAP
        vRoughnessMapUv = boxUv;
      #endif`);
  };
  material.customProgramCacheKey = () => `station-boxes:${u},${v}`;
  return material;
}

// 色と大きさの違う箱を、1回の描画で済むようにまとめて置く。項目は { size, at, color, turn }。surface は箱に付ける質感
function stationBoxes(parent, items, { surface = 'plaster', ...options } = {}) {
  const { THREE } = Metaroom;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), stationBoxMaterial(surface, options), items.length);
  const dummy = new THREE.Object3D(), color = new THREE.Color();
  items.forEach((item, i) => {
    dummy.position.set(...item.at);
    dummy.rotation.set(...(item.turn ?? [0, 0, 0]), 'YXZ');
    dummy.scale.set(...item.size);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color.set(item.color));
  });
  mesh.userData.floating = true;
  parent.add(mesh);
  return mesh;
}

// 動かない形を1つの形にまとめる
function stationMerge(geometries) {
  const { THREE } = Metaroom;
  const flat = geometries.map((geometry) => (geometry.index ? geometry.toNonIndexed() : geometry));
  const merged = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const data = new Float32Array(flat.reduce((sum, geometry) => sum + geometry.attributes[name].array.length, 0));
    let offset = 0;
    for (const geometry of flat) { data.set(geometry.attributes[name].array, offset); offset += geometry.attributes[name].array.length; }
    merged.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  return merged;
}

// 2点を結ぶ丸棒の形
function stationLimb(from, to, r0, r1, sides = 12) {
  const { THREE } = Metaroom;
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const geometry = new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), sides);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return geometry.applyQuaternion(turn).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

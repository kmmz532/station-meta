// 電車の車体の部品。窓ガラスの透過、車両の間の貫通路、車内の設備。

const STATION_TRAIN_CAR = Object.freeze({
  pitch: 19.36 // 1両目の中央から、2両目の中央まで
});

// 窓ガラスの面（車体の側面の、窓の高さにある平らな面）を、車体から分けて透明にする。frame は、車体の中央を原点とする入れ物
function stationClearTrainWindows(model, frame) {
  const { THREE } = Metaroom;
  const toView = new THREE.Matrix4(), at = new THREE.Vector3(), glass = new THREE.MeshStandardMaterial({ color: 0x9fb3ad, transparent: true, opacity: 0.16, roughness: 0.12, side: THREE.DoubleSide, depthWrite: false });
  frame.updateWorldMatrix(true, true);
  const meshes = [];
  model.traverse((node) => { if (node.isMesh) meshes.push(node); });
  for (const mesh of meshes) {
    const { geometry } = mesh, { position } = geometry.attributes;
    const index = geometry.index ? [...geometry.index.array] : Array.from({ length: position.count }, (_, k) => k);
    toView.copy(frame.matrixWorld).invert().multiply(mesh.matrixWorld);
    const pane = (vertex) => {
      at.fromBufferAttribute(position, vertex).applyMatrix4(toView);
      return Math.abs(Math.abs(at.z) - 1.63) < 0.012 && ((at.y > 1.31 && at.y < 1.83) || (at.y > 1.87 && at.y < 2.19));
    };
    const kept = [], panes = [];
    for (let k = 0; k < index.length; k += 3) {
      const face = index.slice(k, k + 3);
      (face.every(pane) ? panes : kept).push(...face);
    }
    if (!panes.length) continue;
    const windows = geometry.clone();
    windows.setIndex(panes);
    mesh.geometry = geometry.clone().setIndex(kept);
    const sheet = new THREE.Mesh(windows, glass);
    sheet.renderOrder = 1;
    mesh.add(sheet);
  }
}

// 隣の車両へ通る所の、妻面の扉（車体の端の、中央の平らな面）を外す。end は、車両のどちらの端か（東が 1、西が -1）
function stationCutGangway(model, frame, end) {
  const { THREE } = Metaroom, toView = new THREE.Matrix4(), at = new THREE.Vector3(), meshes = [];
  frame.updateWorldMatrix(true, true);
  model.traverse((node) => { if (node.isMesh) meshes.push(node); });
  for (const mesh of meshes) {
    const { geometry } = mesh, { position } = geometry.attributes;
    const index = geometry.index ? [...geometry.index.array] : Array.from({ length: position.count }, (_, k) => k);
    toView.copy(frame.matrixWorld).invert().multiply(mesh.matrixWorld);
    const door = (vertex) => {
      at.fromBufferAttribute(position, vertex).applyMatrix4(toView);
      return at.x * end > 8.5 && at.x * end < 9.8 && Math.abs(at.z) < 0.56 && at.y > -0.3 && at.y < 2.35;
    };
    const low = (face) => face.every((vertex) => at.fromBufferAttribute(position, vertex).applyMatrix4(toView).y < 0.06); // 床は残す
    const kept = [];
    for (let k = 0; k < index.length; k += 3) if (![index[k], index[k + 1], index[k + 2]].every(door) || low(index.slice(k, k + 3))) kept.push(index[k], index[k + 1], index[k + 2]);
    if (kept.length < index.length) mesh.geometry = geometry.clone().setIndex(kept);
  }
}

// 車両の間の、幌・渡り板・内張りと、連結器
function stationTrainGangway(view) {
  const { THREE } = Metaroom, x = -STATION_TRAIN_CAR.pitch / 2;
  const matte = (color, roughness = 0.7, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const box = (size, position, material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...position);
    view.add(mesh);
  };
  const rubber = matte(0x2a2b2d, 0.9), lining = matte(0x8d918c, 0.6), steel = matte(0x7a7d7a, 0.4, 0.6);
  // 幌。車両の間の 0.5 m に、ひだを並べる
  for (let k = 0; k < 6; k += 1) {
    const at = x - 0.23 + k * 0.092, out = k % 2 ? 0.07 : 0;
    for (const side of [-1, 1]) box([0.09, 2.36, 0.08], [at, 1.14, side * (0.56 + out)], rubber);
    box([0.09, 0.08, 1.2 + out * 2], [at, 2.34 + out, 0], rubber);
    box([0.09, 0.06, 1.2 + out * 2], [at, -0.1 - out, 0], rubber);
  }
  // 両側の車両の、妻面の厚みを通る内張り
  for (const way of [-1, 1]) {
    for (const side of [-1, 1]) box([0.92, 2.3, 0.03], [x + way * 0.7, 1.15, side * 0.5], lining);
    box([0.92, 0.03, 1.0], [x + way * 0.7, 2.29, 0], lining);
    box([0.92, 0.02, 1.0], [x + way * 0.7, -0.012, 0], steel);
    for (const side of [-1, 1]) box([0.02, 0.9, 0.02], [x + way * 1.17, 1.1, side * 0.47], steel); // 手すり
  }
  box([0.62, 0.012, 0.86], [x, 0.004, 0], steel); // 渡り板
  box([1, 0.16, 0.2], [x, -0.42, 0], matte(0x3b3632, 0.6));
}

// 車内。長い座席・仕切りの棒・つり革・LCD・灯。root は車両の中央で、客室の光源を返す
function stationTrainInside(view, root) {
  const { THREE, surfaceMesh } = Metaroom, { floor, doors } = STATION_TRAIN;
  const paint = (color, roughness = 0.5) => new THREE.MeshStandardMaterial({ color, roughness });
  const steel = () => new THREE.MeshStandardMaterial({ color: 0xc6cacd, metalness: 0.65, roughness: 0.3 });
  const part = (parent, geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const room = new THREE.Group();
  room.position.y = floor;
  root.add(room);
  const makeSeat = stationTrainSeats();
  for (const side of [-1, 1]) {
    for (const x of [-4.3, 0, 4.3]) {
      const { root, cushion } = makeSeat();
      root.position.set(x, 0, side * 1.5);
      root.rotation.y = side > 0 ? Math.PI : 0;
      room.add(root);
      view.seat(cushion, { yaw: side > 0 ? Math.PI : 0 });
    }
    part(room, new THREE.CylinderGeometry(0.014, 0.014, 12.8, 12), steel(), 0, 2.1, side * 0.75).rotation.z = Math.PI / 2;
    for (let k = 0; k < 16; k++) {
      const x = -6 + k * 0.8;
      part(room, new THREE.BoxGeometry(0.025, 0.24, 0.008), paint(0x3b2f28, 0.8), x, 1.98, side * 0.75);
      part(room, new THREE.TorusGeometry(0.05, 0.009, 10, 24), paint(0xe9e4d6, 0.4), x, 1.81, side * 0.75).rotation.y = Math.PI / 2;
    }
  }
  // 出入口から客室へ上がる段
  for (const end of [-1, 1]) for (const [from, rate, to] of [[7.45, 1 / 3, 7.2], [7.2, 2 / 3, 6.9]]) {
    const step = surfaceMesh(new THREE.BoxGeometry(from - to, floor * rate, 2.9), 'steel', { color: 0x6f6a62 });
    step.position.set(end * (from + to) / 2, floor * rate / 2, 0);
    root.add(step);
  }
  // LCD。4つの扉の上に、車内へ向けて付ける
  for (const x of doors) for (const side of [-1, 1]) {
    const screen = view.lcd.panel();
    screen.position.set(x, STATION_TRAIN.lcd, side * 1.37);
    screen.rotation.set(0.32, side > 0 ? Math.PI : 0, 0, 'YXZ'); // 見上げて読めるよう、下へ傾ける
    root.add(screen);
  }
  for (const x of [-4.5, -1.5, 1.5, 4.5]) part(room, new THREE.BoxGeometry(1.2, 0.05, 0.16), view.tubes, x, 2.5, 0);
  const inside = new THREE.PointLight(0xfff0cf, 0, 13, 1.4);
  inside.position.set(0, 2.0, 0);
  room.add(inside);
  return inside;
}

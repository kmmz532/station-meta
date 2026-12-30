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
      if (STATION_TRAIN.doors.some((door) => Math.abs(at.x - door) < 0.64)) return false; // 扉の窓は、枠の外の板と同じ面にあるため残す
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

// 隣の車両へ通る所を、車体から箱の形に切り抜く。end は、車両のどちらの端か（東が 1、西が -1）
function stationCutGangway(model, frame, end) {
  const { THREE } = Metaroom, ends = [8.5 * end, 10 * end].sort((a, b) => a - b);
  const hole = new THREE.Box3(new THREE.Vector3(ends[0], 0.012, -0.49), new THREE.Vector3(ends[1], 2.28, 0.49)), meshes = [];
  frame.updateWorldMatrix(true, true);
  model.traverse((node) => { if (node.isMesh) meshes.push(node); });
  for (const mesh of meshes) mesh.geometry = stationCutBox(mesh.geometry, hole, frame.matrixWorld.clone().invert().multiply(mesh.matrixWorld));
}

// 形から、箱の中の部分を取り除く。箱の縁にかかる三角形は、縁で切り分ける。matrix は、形の座標から箱の座標へ直す行列
function stationCutBox(geometry, box, matrix) {
  const { THREE } = Metaroom, { position } = geometry.attributes, from = geometry.index?.array ?? Array.from({ length: position.count }, (_, k) => k);
  const at = Array.from({ length: position.count }, (_, k) => new THREE.Vector3().fromBufferAttribute(position, k).applyMatrix4(matrix));
  const planes = ['x', 'y', 'z'].flatMap((axis) => [[axis, box.min[axis], -1], [axis, box.max[axis], 1]]);
  const index = [], added = [], reach = new THREE.Box3(); // added は、足した頂点。{ mix: [[元の頂点, 割合], ...] }
  const fan = (shape) => { for (let k = 2; k < shape.length; k += 1) index.push(shape[0], shape[k - 1], shape[k]); };
  const between = (a, b, t) => {
    const mix = [[a, 1 - t], [b, t]].flatMap(([k, share]) => (k < position.count ? [[k, share]] : added[k - position.count].map(([source, part]) => [source, part * share])));
    added.push(mix);
    return at.push(at[a].clone().lerp(at[b], t)) - 1;
  };
  for (let k = 0; k < from.length; k += 3) {
    let inside = [from[k], from[k + 1], from[k + 2]];
    if (!reach.setFromPoints(inside.map((vertex) => at[vertex])).intersectsBox(box)) { fan(inside); continue; }
    for (const [axis, limit, way] of planes) {
      const outer = [], inner = [];
      inside.forEach((vertex, n) => {
        const next = inside[(n + 1) % inside.length], here = (at[vertex][axis] - limit) * way, there = (at[next][axis] - limit) * way;
        (here > 0 ? outer : inner).push(vertex);
        if ((here > 0) !== (there > 0)) { const cut = between(vertex, next, here / (here - there)); outer.push(cut); inner.push(cut); }
      });
      fan(outer); // この面の外側は残し、内側を次の面で切る
      inside = inner;
      if (inside.length < 3) break;
    }
  }
  if (!added.length) return index.length === from.length ? geometry : geometry.clone().setIndex(index);
  const result = new THREE.BufferGeometry();
  for (const [name, source] of Object.entries(geometry.attributes)) {
    const size = source.itemSize, values = new Float32Array((source.count + added.length) * size);
    for (let k = 0; k < source.count; k += 1) for (let n = 0; n < size; n += 1) values[k * size + n] = source.getComponent(k, n);
    added.forEach((mix, k) => { for (const [vertex, share] of mix) for (let n = 0; n < size; n += 1) values[(source.count + k) * size + n] += source.getComponent(vertex, n) * share; });
    result.setAttribute(name, new THREE.BufferAttribute(values, size));
  }
  return result.setIndex(index);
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
  for (const [way, wall] of [[-1, 0.36], [1, 0.66]]) { // wall は、車両の間の中央から、車内の妻面まで
    const long = wall - 0.16, at = x + way * (0.16 + long / 2);
    for (const side of [-1, 1]) box([long, 2.3, 0.03], [at, 1.15, side * 0.5], lining);
    box([long, 0.03, 1.0], [at, 2.29, 0], lining);
    box([0.92, 0.02, 1.0], [x + way * 0.7, 0.004, 0], steel);
    for (const side of [-1, 1]) box([0.02, 0.9, 0.02], [x + way * (wall - 0.02), 1.1, side * 0.475], steel); // 手すり
  }
  box([0.62, 0.012, 0.86], [x, 0.016, 0], steel); // 渡り板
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

// 電車の車体の部品。窓ガラスの透過と、西に連結した2両目。
// 2両目は扉を締め切った、乗れない車両。窓から、明かりのついた客室が見える。

const STATION_TRAIN_CAR = Object.freeze({
  pitch: 19.36,  // 1両目の中央から、2両目の中央まで
  plate: '締　切'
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

// 2両目。frame は1両目の見た目
function stationTrainTrailer(objects, frame) {
  const { THREE } = Metaroom;
  const { base, floor, height, doors } = STATION_TRAIN;
  const root = new THREE.Group();
  root.position.x = -STATION_TRAIN_CAR.pitch;
  frame.add(root);
  const model = objects.addModel('models/train', { height, rotationY: Math.PI / 2, position: [0, base, 0], collider: false, parent: root });
  model.ready.then(() => stationClearTrainWindows(model, root)).catch((error) => console.error(error));
  const matte = (color, roughness = 0.7) => new THREE.MeshStandardMaterial({ color, roughness });
  const box = (size, position, material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...position);
    root.add(mesh);
    return mesh;
  };
  const makeSeat = stationTrainSeats();
  for (const side of [-1, 1]) for (const x of [-4.3, 0, 4.3]) {
    const seat = makeSeat().root;
    seat.position.set(x, floor, side * 1.5);
    seat.rotation.y = side > 0 ? Math.PI : 0;
    root.add(seat);
  }
  box([18.4, 0.04, 2.9], [0, floor - 0.02, 0], matte(0x6f6a62));
  const tube = new THREE.MeshStandardMaterial({ color: 0xf4efe0, emissive: 0xfff0cf, emissiveIntensity: 1.1 });
  for (const x of [-4.5, -1.5, 1.5, 4.5]) box([1.2, 0.05, 0.16], [x, floor + 2.5, 0], tube);
  const light = new THREE.PointLight(0xfff0cf, 0, 12, 1.4);
  light.position.set(0, floor + 2, 0);
  root.add(light);
  // 扉の「締切」の札
  const map = stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#f3efe2'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#b3261e'; g.lineWidth = H * 0.07; g.strokeRect(H * 0.08, H * 0.08, W - H * 0.16, H * 0.84);
    g.fillStyle = '#b3261e'; g.font = `700 ${Math.round(H * 0.5)}px ${STATION_LCD.font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(STATION_TRAIN_CAR.plate, W / 2, H * 0.53);
  }, 384, 0.34, 0.14);
  const paper = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.2, roughness: 0.8 });
  for (const x of doors) for (const side of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.14), paper);
    plate.position.set(x + side * 0.29, 1.12, side * 1.7);
    plate.rotation.y = side > 0 ? 0 : Math.PI;
    root.add(plate);
  }
  // 1両目との間の幌と、連結器
  const gap = STATION_TRAIN_CAR.pitch / 2, rubber = matte(0x1c1d1f, 0.9), iron = matte(0x3b3632, 0.6);
  for (let k = 0; k < 5; k++) {
    const x = gap - 0.2 + k * 0.1, w = k % 2 ? 1.02 : 0.94, h = k % 2 ? 2.16 : 2.08;
    for (const side of [-1, 1]) box([0.06, h, 0.09], [x, 1.1, side * w / 2], rubber);
    box([0.06, 0.09, w], [x, 1.1 + h / 2, 0], rubber);
    box([0.06, 0.09, w], [x, 1.1 - h / 2, 0], rubber);
  }
  box([1, 0.16, 0.2], [gap, -0.3, 0], iron);
  stationSolid(frame, [18.8, 2.8, 3.2], [-STATION_TRAIN_CAR.pitch, 1.4, 0]);
  // 1両目の中央が x にあるときの、2両目の高さと傾き。勾配では、線路に沿って1両目より上か下にある
  const settle = (x) => {
    const { pitch } = STATION_TRAIN_CAR, far = stationTrackY(x - pitch * 1.5), near = stationTrackY(x - pitch / 2);
    root.position.y = (far + near) / 2 - stationTrackY(x);
    root.rotation.z = Math.atan2(near - far, pitch);
  };
  return { root, light, settle };
}

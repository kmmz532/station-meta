// 夜明けの駅前。地下通路の階段を上がった所にある。地面の高さは STATION_SURFACE.top。
// 階段の出口は西を向く。広場の先（西）に南北の通りがあり、通りの向こうと、広場の北・南・東を建物が囲む。
// 時刻は、出口に着いた人の画面で 5:30 から 6:20 まで約70秒かけて進む（stationNow を daylight プラグインが読む）。

const STATION_DAWN = { minutes: 330 }; // 0時からの分
function stationNow() {
  return new Date(2026, 11, 28, 0, Math.floor(STATION_DAWN.minutes));
}

function stationBuildOutside(context) {
  const { THREE } = Metaroom;
  const o = context.objects;
  const { top, west, z: exitZ } = STATION_SURFACE;
  const before = new Set(context.render.scene.children);
  const slab = (x0, x1, z0, z1, surface, color, y = top) => o.addBox({ size: [x1 - x0, 0.2, z1 - z0], position: [(x0 + x1) / 2, y - 0.1, (z0 + z1) / 2], surface, color });

  // 広場。階段の口（x -22.32〜-16）を空ける
  const surface = 'floorTile', color = 0xb9b3a6;
  const mouth = { x0: west, x1: -16, z0: exitZ - 1.5, z1: exitZ + 1.5 };
  slab(-48, mouth.x0, -84, -18, surface, color);
  slab(mouth.x1, 24, -84, -18, surface, color);
  slab(mouth.x0, mouth.x1, -84, mouth.z0, surface, color);
  slab(mouth.x0, mouth.x1, mouth.z1, -18, surface, color);
  // 通りと、向こう側の歩道
  slab(-58, -48, -120, 20, 'asphalt', 0x4a4c50, top - 0.12);
  slab(-64, -58, -120, 20, 'floorTile', 0xa9a498);
  for (let z = -116; z < 18; z += 6) o.addBox({ size: [0.14, 0.012, 3], position: [-53, top - 0.114, z], color: 0xe9e6da, collider: false });
  for (const x of [-48.12, -57.88]) o.addBox({ size: [0.2, 0.22, 139.9], position: [x, top - 0.1, -50], surface: 'concrete', color: 0xcdc9bd });
  for (let k = 0; k < 7; k++) o.addBox({ size: [0.9, 0.012, 3.4], position: [-49.3 - k * 1.25, top - 0.113, -39], color: 0xe9e6da, collider: false }); // 横断歩道
  // 点字の帯。出口から通りまで
  o.addBox({ size: [23.4, 0.02, 0.5], position: [-35.6, top + 0.01, exitZ + 2.6], surface: 'tactileBars', collider: false });

  stationExitRoof(context, mouth);
  const lit = stationTown(context);
  stationMonument(context, [-40.5, top, exitZ]);
  for (const [x, z, size] of [[-33, -61, 1.1], [-41, -64, 1.25], [-33, -44.5, 1], [-41, -42, 1.2], [-26, -66, 0.95], [-26, -40, 1.05], [-8, -62, 1.2], [-6, -44, 1.1]]) stationTree(context, [x, top, z], size);
  for (const [x, z, yaw] of [[-37, -59.2, 0], [-37, -46, Math.PI]]) o.addModel('models/bench', { width: 1.6, position: [x, top, z], rotationY: yaw, seat: true });

  // 街灯。明るくなると消える
  const bulb = new THREE.MeshStandardMaterial({ color: 0xf4efe0, emissive: 0xffdca0, emissiveIntensity: 2 });
  const pole = new THREE.MeshStandardMaterial({ color: 0x2f3a36, metalness: 0.5, roughness: 0.45 });
  for (const [x, z] of [[-30, -57.5], [-30, -47.7], [-45.5, -57.5], [-45.5, -47.7], [-45.5, -72], [-45.5, -30], [-60.5, -52], [-60.5, -75], [-60.5, -30]]) {
    const lamp = new THREE.Group();
    const add = (geometry, material, y) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.y = y; lamp.add(mesh); };
    add(new THREE.CylinderGeometry(0.14, 0.18, 0.4, 20), pole, 0.2);
    add(new THREE.CylinderGeometry(0.045, 0.065, 3.4, 16), pole, 2.1);
    add(new THREE.CylinderGeometry(0.17, 0.11, 0.36, 20), bulb, 3.96);
    add(new THREE.CylinderGeometry(0.03, 0.24, 0.16, 20), pole, 4.22);
    lamp.position.set(x, top, z);
    context.render.scene.add(lamp);
  }

  // 地下では見えないため描かない
  const outdoors = context.render.scene.children.filter((object) => !before.has(object) && !object.isLight);

  // 朝の光。東（駅の側）の低い所から差す。地下では強さを0にする
  const sun = new THREE.DirectionalLight(0xffc58a, 0);
  sun.position.set(60, 26, -34);
  sun.target.position.set(-40, top, -52);
  context.render.scene.add(sun, sun.target);
  const light = () => {
    const { x = 0, y = 0, z = 0 } = context.player?.group.position ?? {};
    const outside = y > 3.2;
    const seen = y > 0.1 || (x < 5 && z < -50.5); // 階段の下の通路から先
    for (const object of outdoors) object.visible = seen;
    const day = THREE.MathUtils.smoothstep(STATION_DAWN.minutes, 330, 380);
    sun.intensity = outside ? 0.15 + day * 1.9 : 0;
    bulb.emissiveIntensity = 2 * (1 - THREE.MathUtils.smoothstep(STATION_DAWN.minutes, 352, 366));
    for (const material of lit) material.emissiveIntensity = 0.75 - day * 0.5;
  };
  context.hooks.on('simulation:tick', (dt = 0) => {
    const y = context.player?.group.position.y ?? 0;
    if (y > top - 0.5 && STATION_DAWN.minutes < 380) STATION_DAWN.minutes = Math.min(380, STATION_DAWN.minutes + dt * 50 / 70);
    light();
  });
  light();
}

// 階段の出口の上屋。腰壁・ガラス・柱・屋根と、出口の名前
function stationExitRoof(context, { x0, x1, z0, z1 }) {
  const { THREE } = Metaroom;
  const o = context.objects;
  const { top } = STATION_SURFACE;
  const w = x1 - x0, x = (x0 + x1) / 2;
  const frame = 0x2f5d50;
  const glass = new THREE.MeshStandardMaterial({ color: 0xcfe6e6, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const pane = (width, height, at, yaw) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), glass);
    mesh.position.set(...at);
    mesh.rotation.y = yaw;
    context.render.scene.add(mesh);
  };
  for (const z of [z0 - 0.1, z1 + 0.1]) {
    o.addBox({ size: [w, 1.0, 0.2], position: [x, top + 0.5, z], surface: 'tile', color: 0xcfcabb });
    o.addBox({ size: [w, 0.06, 0.24], position: [x, top + 1.03, z], surface: 'steel', color: frame });
    pane(w, 1.8, [x, top + 1.96, z], 0);
    for (const px of [x0 + 0.06, x, x1 - 0.06]) o.addBox({ size: [0.12, 1.84, 0.12], position: [px, top + 1.98, z], surface: 'steel', color: frame });
  }
  o.addBox({ size: [0.2, 1.0, z1 - z0], position: [x1 + 0.1, top + 0.5, (z0 + z1) / 2], surface: 'tile', color: 0xcfcabb });
  pane(z1 - z0, 1.9, [x1 + 0.1, top + 1.95, (z0 + z1) / 2], Math.PI / 2);
  o.addBox({ size: [w + 1.6, 0.16, z1 - z0 + 1.5], position: [x - 0.2, top + 2.98, (z0 + z1) / 2], surface: 'steel', color: 0x3a4a45 });
  // 看板。通り側（西）と、階段を上る人の側（東向き）
  const face = x0 - 0.98;
  o.addBox({ size: [0.12, 0.5, z1 - z0 + 1.4], position: [face - 0.02, top + 3.28, (z0 + z1) / 2], surface: 'steel', color: frame });
  const map = stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#f7f6f0'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#2f5d50'; g.fillRect(0, 0, H * 1.05, H); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${Math.round(H * 0.7)}px sans-serif`; g.fillText('1', H * 0.52, H * 0.54);
    g.fillStyle = '#17211d'; g.textAlign = 'left'; g.font = `700 ${Math.round(H * 0.5)}px "Yu Gothic", sans-serif`; g.fillText('米田駅', H * 1.4, H * 0.53);
    g.font = `600 ${Math.round(H * 0.26)}px sans-serif`; g.fillText('Meta Station', H * 3.3, H * 0.56);
  }, 1024, 3.6, 0.42);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.42), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.6 }));
  sign.position.set(face - 0.09, top + 3.28, (z0 + z1) / 2);
  sign.rotation.y = -Math.PI / 2;
  context.render.scene.add(sign);
  stationLamp(context, [x0 + 2.4, top + 2.9, (z0 + z1) / 2], { size: [2.2, 0.06, 0.2], intensity: 3, distance: 9 });
}

// 街並み。建物の正面は6種類の絵を使い回す。明かりのついた窓だけが光る。光る材質の一覧を返す
function stationTown(context) {
  const { THREE } = Metaroom;
  const o = context.objects;
  const { top } = STATION_SURFACE;
  const kinds = [
    { shop: '喫茶 ともしび', wall: '#8d5a3f', trim: '#e9d9b8', sign: '#4a2a18', floors: 3 },
    { shop: '米田書店', wall: '#d8d0bd', trim: '#5e6f66', sign: '#2f5d50', floors: 4 },
    { shop: '花と緑の店', wall: '#b9c0b0', trim: '#f3efe2', sign: '#5a7d4a', floors: 3 },
    { shop: '時計・めがね', wall: '#74808a', trim: '#dfe5e8', sign: '#23355c', floors: 5 },
    { shop: 'ベーカリー 朝日', wall: '#caa67c', trim: '#fff3dc', sign: '#a9352a', floors: 3 },
    { shop: '駅前旅館', wall: '#6b5444', trim: '#d9c7a4', sign: '#2b211a', floors: 4 }
  ];
  const facades = kinds.map(({ shop, wall, trim, sign, floors }, kind) => {
    const height = floors * 3.1 + 0.8, width = 11;
    const paint = (glow) => stationCanvasTexture((g, W, H) => {
      const fy = H / height; // 1 m あたりの画素
      g.fillStyle = glow ? '#000000' : wall; g.fillRect(0, 0, W, H);
      if (!glow) for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},0.035)`; g.fillRect((i * 173) % W, (i * 91) % H, 26 + i % 40, 5); }
      for (let floor = 1; floor < floors; floor++) for (let k = 0; k < 5; k++) {
        const x = W * (0.07 + k * 0.18), y = H - (floor * 3.1 + 2.5) * fy, w = W * 0.13, h = 1.6 * fy;
        const on = (kind * 7 + floor * 5 + k * 3) % 4 === 0;
        if (glow) { if (on) { g.fillStyle = '#ffd08a'; g.fillRect(x, y, w, h); } continue; }
        g.fillStyle = trim; g.fillRect(x - 6, y - 6, w + 12, h + 12);
        g.fillStyle = on ? '#e8bf83' : '#33434f'; g.fillRect(x, y, w, h);
        if (!on) { g.fillStyle = 'rgba(190,215,235,0.22)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.6, y); g.lineTo(x, y + h * 0.8); g.fill(); }
        g.fillStyle = trim; g.fillRect(x + w / 2 - 3, y, 6, h); g.fillRect(x - 10, y + h + 4, w + 20, 9);
      }
      const base = H - 3.0 * fy;
      if (glow) { // 看板と、店の1つだけの明かり
        g.fillStyle = '#5a5140'; g.fillRect(W * 0.05, base - 0.05 * fy, W * 0.9, 0.62 * fy);
        if (kind === 4) { g.fillStyle = '#ffd9a0'; g.fillRect(W * 0.08, base + 0.8 * fy, W * 0.5, 1.7 * fy); }
        return;
      }
      g.fillStyle = trim; g.fillRect(0, base - 0.2 * fy, W, 0.12 * fy); g.fillRect(0, 0, W, 0.25 * fy);
      g.fillStyle = sign; g.fillRect(W * 0.05, base - 0.05 * fy, W * 0.9, 0.62 * fy);
      g.fillStyle = '#fbf6e8'; g.font = `700 ${Math.round(0.42 * fy)}px "Yu Gothic", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(shop, W / 2, base + 0.27 * fy);
      if (kind === 4) { g.fillStyle = '#ffdca6'; g.fillRect(W * 0.08, base + 0.8 * fy, W * 0.5, 1.7 * fy); g.fillStyle = '#8b5a2e'; for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(W * (0.13 + k * 0.08), base + 1.9 * fy, W * 0.03, 0.14 * fy, 0, 0, 7); g.fill(); } g.fillStyle = trim; g.fillRect(W * 0.08, base + 2.05 * fy, W * 0.5, 0.06 * fy); }
      else { g.fillStyle = '#7d8387'; g.fillRect(W * 0.08, base + 0.8 * fy, W * 0.5, 2.2 * fy); g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 0; y < 14; y++) g.fillRect(W * 0.08, base + (0.85 + y * 0.155) * fy, W * 0.5, 0.03 * fy); }
      g.fillStyle = trim; g.fillRect(W * 0.66, base + 0.75 * fy, W * 0.18, 2.25 * fy); g.fillStyle = '#26343c'; g.fillRect(W * 0.68, base + 0.85 * fy, W * 0.14, 2.15 * fy);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, H - 0.18 * fy, W, 0.18 * fy);
    }, 768, width, height);
    const material = new THREE.MeshStandardMaterial({ map: paint(false), emissiveMap: paint(true), emissive: 0xffffff, emissiveIntensity: 0.75, roughness: 0.8 });
    return { width, height, wall, material, depth: 9 };
  });

  // 正面の下の中央を at に置き、yaw の向き（0 が南、π/2 が東）へ向ける
  const building = (kind, [x, z], yaw) => {
    const { width, height, wall, material, depth } = facades[kind];
    const [nx, nz] = [Math.sin(yaw), Math.cos(yaw)].map(Math.round);
    o.addBox({ size: nx ? [depth, height, width] : [width, height, depth], position: [x - nx * depth / 2, top - 0.1 + height / 2, z - nz * depth / 2], surface: 'plaster', color: wall });
    o.addBox({ size: nx ? [depth + 0.4, 0.3, width + 0.02] : [width + 0.02, 0.3, depth + 0.4], position: [x - nx * depth / 2, top + height + 0.04, z - nz * depth / 2], surface: 'concrete', color: 0x8a877f, collider: false });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    front.position.set(x + nx * 0.02, top - 0.1 + height / 2, z + nz * 0.02);
    front.rotation.y = yaw;
    context.render.scene.add(front);
  };
  [2, 5, 1, 0, 4, 3, 2, 5, 1].forEach((kind, i) => building(kind, [-64, -100 + i * 11.4], Math.PI / 2)); // 通りの向こう
  [3, 1, 2, 5, 0, 3].forEach((kind, i) => building(kind, [-42 + i * 11.4, -84], 0));                      // 北
  [5, 4, 3, 1, 2, 0].forEach((kind, i) => building(kind, [-42 + i * 11.4, -18], Math.PI));                 // 南
  [1, 0, 3, 5, 2].forEach((kind, i) => building(kind, [24, -74 + i * 11.4], -Math.PI / 2));               // 東

  // 遠くの高い建物。窓の明かりだけの影
  const skyline = stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#000000'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < 22; y++) for (let x = 0; x < 10; x++) if ((x * 13 + y * 29 + x * y) % 7 === 0) { g.fillStyle = '#ffd9a0'; g.fillRect(W * (0.05 + x * 0.093), H * (0.03 + y * 0.044), W * 0.05, H * 0.018); }
  }, 256, 1, 2);
  const far = new THREE.MeshStandardMaterial({ color: 0x3d465a, emissiveMap: skyline, emissive: 0xffffff, emissiveIntensity: 0.75, roughness: 1 });
  [[-86, -96, 26, 12], [-88, -70, 19, 14], [-84, -48, 31, 11], [-90, -28, 22, 15], [-85, -8, 27, 12], [-30, -104, 24, 14], [-4, -102, 32, 12], [18, -100, 20, 14], [-24, 4, 23, 13], [6, 6, 29, 12], [44, -70, 25, 13], [46, -36, 21, 15]].forEach(([x, z, height, width]) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(width, height, width), far);
    tower.position.set(x, top + height / 2 - 1, z);
    tower.userData.floating = true;
    context.render.scene.add(tower);
  });
  return [...facades.map(({ material }) => material), far];
}

// 駅名の碑。記念撮影の背景になる
function stationMonument(context, [x, y, z]) {
  const { THREE } = Metaroom;
  const o = context.objects;
  o.addBox({ size: [0.9, 0.35, 4.6], position: [x, y + 0.175, z], surface: 'concrete', color: 0x8f8b80 });
  o.addBox({ size: [0.32, 1.35, 4.0], position: [x, y + 1.02, z], surface: 'concrete', color: 0x4d4a45 });
  const map = stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#4b4843'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#e8d5a4'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${Math.round(H * 0.52)}px "Yu Mincho", serif`; g.fillText('米 田 駅', W / 2, H * 0.42);
    g.font = `600 ${Math.round(H * 0.14)}px "Yu Mincho", serif`; g.fillText('M E T A', W / 2, H * 0.83);
  }, 1024, 3.8, 1.2);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.2), new THREE.MeshStandardMaterial({ map, roughness: 0.55, metalness: 0.15 }));
  face.position.set(x + 0.17, y + 1.03, z);
  face.rotation.y = Math.PI / 2;
  context.render.scene.add(face);
}

// 街路樹。枝分かれした幹と、形をくずした葉のかたまり
function stationTree(context, [x, y, z], size, { parent = context.render.scene, planter = true } = {}) {
  const { THREE } = Metaroom;
  const o = context.objects;
  if (planter) {
    o.addBox({ size: [1.5, 0.3, 1.5], position: [x, y + 0.15, z], surface: 'concrete', color: 0x9a968a });
    o.addBox({ size: [1.26, 0.04, 1.26], position: [x, y + 0.31, z], surface: 'gravel', color: 0x4d3b2a, collider: false });
  }
  const bark = new THREE.MeshStandardMaterial({ color: 0x5c4836, roughness: 0.95 });
  const tree = new THREE.Group();
  const limb = (from, to, r0, r1) => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), 12), bark);
    mesh.position.copy(a).lerp(b, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    tree.add(mesh);
  };
  limb([0, planter ? 0.3 : -0.2, 0], [0.05, 2.3, 0], 0.15, 0.1);
  limb([0.05, 2.2, 0], [0.8, 3.4, 0.3], 0.08, 0.04);
  limb([0.05, 2.2, 0], [-0.7, 3.5, 0.2], 0.08, 0.04);
  limb([0.05, 2.2, 0], [0.1, 3.8, -0.6], 0.08, 0.04);
  const seed = Math.abs(Math.round(x * 7 + z * 13));
  [[0, 4.1, 0, 1.15], [0.9, 3.6, 0.35, 0.85], [-0.85, 3.7, 0.3, 0.9], [0.15, 3.7, -0.85, 0.85], [0.1, 3.4, 0.8, 0.75], [0.35, 4.7, -0.2, 0.75]].forEach(([lx, ly, lz, r], i) => {
    const geometry = new THREE.IcosahedronGeometry(r, 3);
    const { position } = geometry.attributes;
    for (let k = 0; k < position.count; k++) { // 同じ位置の頂点が離れないよう、位置だけからずれを決める
      const p = new THREE.Vector3().fromBufferAttribute(position, k);
      const bump = Math.sin(p.x * 9 + seed) * Math.sin(p.y * 11 + i) * Math.sin(p.z * 10);
      p.multiplyScalar(1 + bump * 0.16);
      position.setXYZ(k, p.x, p.y, p.z);
    }
    geometry.computeVertexNormals();
    const leaves = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: [0x4f6f3d, 0x5a7d44, 0x456638][(seed + i) % 3], roughness: 0.95, flatShading: true }));
    leaves.position.set(lx, ly, lz);
    tree.add(leaves);
  });
  tree.scale.setScalar(size);
  tree.position.set(x, y, z);
  parent.add(tree);
}

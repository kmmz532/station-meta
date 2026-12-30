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

  // 路肩の線・舗装の継ぎ当て・広場の石の帯
  const paint = (x, z, w, d, color, y = top) => ({ size: [w, 0.012, d], at: [x, y + 0.002, z], color });
  const road = top - 0.12;
  stationBoxes(context.render.scene, [
    ...[-48.75, -57.25].map((x) => paint(x, -50, 0.14, 139, 0xd9d6ca, road)),
    paint(-55.4, -61, 1.5, 4.2, 0x44464a, road), paint(-50.6, -47.5, 1.2, 6.4, 0x454749, road), paint(-55.1, -33, 1.7, 2.6, 0x434548, road),
    paint(-54.3, -39 + 3.2, 5.4, 0.4, 0xe0ddd0, road),
    ...[-78, -70, -36, -28].map((z) => paint(-12, z, 71.6, 0.36, 0x857a6c)),
    ...[-45, -30.2].flatMap((x) => [paint(x, -74, 0.36, 7.6, 0x857a6c), paint(x, -32, 0.36, 7.6, 0x857a6c)])
  ]);
  for (const [x, z, y] of [[-52, -57, road], [-54.6, -44, road], [-34, -49, top], [-20, -62, top]]) stationRod(context.render.scene, [0.33, 0.33, 0.016], [x, y + 0.003, z], 'metal', 0x4a4b4a, null, 32);
  stationPowerLine(context, -58.7, top, [-112, -89, -66, -43, -20, 3]);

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
        if (kind === 4) stationBakeryWindow(g, W, base, fy, 0.75);
        return;
      }
      g.fillStyle = trim; g.fillRect(0, base - 0.2 * fy, W, 0.12 * fy); g.fillRect(0, 0, W, 0.25 * fy);
      g.fillStyle = sign; g.fillRect(W * 0.05, base - 0.05 * fy, W * 0.9, 0.62 * fy);
      g.fillStyle = '#fbf6e8'; g.font = `700 ${Math.round(0.42 * fy)}px "Yu Gothic", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(shop, W / 2, base + 0.27 * fy);
      if (kind === 4) { stationBakeryWindow(g, W, base, fy, 1); g.fillStyle = trim; g.fillRect(W * 0.07, base + 2.5 * fy, W * 0.52, 0.1 * fy); }
      else { g.fillStyle = '#7d8387'; g.fillRect(W * 0.08, base + 0.8 * fy, W * 0.5, 2.2 * fy); g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 0; y < 14; y++) g.fillRect(W * 0.08, base + (0.85 + y * 0.155) * fy, W * 0.5, 0.03 * fy); }
      g.fillStyle = trim; g.fillRect(W * 0.66, base + 0.75 * fy, W * 0.18, 2.25 * fy); g.fillStyle = '#26343c'; g.fillRect(W * 0.68, base + 0.85 * fy, W * 0.14, 2.15 * fy);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, H - 0.18 * fy, W, 0.18 * fy);
    }, 768, width, height);
    const material = new THREE.MeshStandardMaterial({ map: paint(false), emissiveMap: paint(true), emissive: 0xffffff, emissiveIntensity: 0.75, roughness: 0.8 });
    return { width, height, wall, material, depth: 9 };
  });

  const details = [];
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
    // 窓の庇と窓台、階の境の帯、看板の箱、日よけ、雨どい、屋上の設備で、正面に凹凸を付ける
    const { trim, sign, floors } = kinds[kind];
    const put = (size, [px, py, pz], color, tilt = 0) => details.push({ size, at: [x + nz * px + nx * pz, top - 0.1 + py, z - nx * px + nz * pz], color, turn: [tilt, yaw, 0] });
    for (let floor = 1; floor < floors; floor++) {
      put([width, 0.1, 0.1], [0, floor * 3.1 + 0.35, 0.05], trim);
      for (let k = 0; k < 5; k++) {
        const wx = (k * 0.18 - 0.365) * width;
        put([1.72, 0.09, 0.2], [wx, floor * 3.1 + 0.83, 0.1], trim);
        put([1.66, 0.08, 0.14], [wx, floor * 3.1 + 2.58, 0.07], trim);
      }
    }
    put([width, 0.34, 0.24], [0, height - 0.13, 0.12], trim);
    for (const s of [-1, 1]) put([0.34, 3.0, 0.16], [s * (width / 2 - 0.18), 1.5, 0.08], trim);
    put([0.09, height - 3.3, 0.09], [width / 2 - 0.3, 3.2 + (height - 3.3) / 2, 0.08], 0x77746c);
    put([width * 0.9 + 0.06, 0.68, 0.2], [0, 2.74, 0.1], sign);
    const board = new THREE.PlaneGeometry(width * 0.9, 0.62);
    const { uv } = board.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.05 + uv.getX(i) * 0.9, (2.43 + uv.getY(i) * 0.62) / height);
    const plate = new THREE.Mesh(board, material);
    plate.position.set(x + nx * 0.215, top - 0.1 + 2.74, z + nz * 0.215);
    plate.rotation.y = yaw;
    context.render.scene.add(plate);
    if (kind % 2 === 0) for (let k = 0; k < 12; k++) {
      const px = -1.87 + (k - 5.5) * 0.47, color = k % 2 ? 0xf1ead8 : sign;
      put([0.47, 0.03, 1.15], [px, 2.16, 0.6], color, 0.38);
      put([0.47, 0.16, 0.02], [px, 1.88, 1.13], color);
    } else put([5.7, 0.26, 0.26], [-1.87, 2.28, 0.13], 0x6d7275); // シャッターの箱
    put([2.2, 0.12, 0.5], [2.75, 0.16, 0.25], 0x9a968c);
    put([0.05, 0.5, 0.05], [3.05, 1.15, 0.05], 0xc9c4b4);
    for (const px of [-3.4, 1.6]) { put([0.85, 0.65, 0.34], [px, height + 0.62, -1.4], 0xc9c8c0); put([0.95, 0.1, 0.44], [px, height + 0.24, -1.4], 0x6f6d67); }
    put([2.6, 2.1, 2.4], [2.6, height + 1.2, -4.6], wall);
    put([2.8, 0.14, 2.6], [2.6, height + 2.3, -4.6], 0x8a877f);
    put([width, 0.5, 0.18], [0, height + 0.42, -0.02], wall);
  };
  [2, 5, 1, 0, 4, 3, 2, 5, 1].forEach((kind, i) => building(kind, [-64, -100 + i * 11.4], Math.PI / 2)); // 通りの向こう
  [3, 1, 2, 5, 0, 3].forEach((kind, i) => building(kind, [-42 + i * 11.4, -84], 0));                      // 北
  [5, 4, 3, 1, 2, 0].forEach((kind, i) => building(kind, [-42 + i * 11.4, -18], Math.PI));                 // 南
  [1, 0, 3, 5, 2].forEach((kind, i) => building(kind, [24, -74 + i * 11.4], -Math.PI / 2));               // 東

  // 遠くの高い建物。窓の並びと、まばらな明かり
  const tall = (glow) => stationCanvasTexture((g, W, H) => {
    g.fillStyle = glow ? '#000000' : '#66708a'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < 26; y++) for (let x = 0; x < 12; x++) {
      const on = (x * 13 + y * 29 + x * y) % 11 === 0;
      if (glow && !on) continue;
      g.fillStyle = glow ? '#ffd9a0' : ['#2f3a50', '#36425a', '#2a3449'][(x * 5 + y * 3) % 3];
      g.fillRect(W * (0.03 + x * 0.079), H * (0.03 + y * 0.0365), W * 0.062, H * 0.022);
    }
    if (!glow) { g.fillStyle = '#7b849b'; for (let x = 0; x <= 4; x++) g.fillRect(W * (0.012 + x * 0.237), 0, W * 0.012, H); }
  }, 512, 1, 2);
  const far = new THREE.MeshStandardMaterial({ map: tall(false), emissiveMap: tall(true), emissive: 0xffffff, emissiveIntensity: 0.75, roughness: 0.9 });
  [[-86, -96, 26, 12], [-88, -70, 19, 14], [-84, -48, 31, 11], [-90, -28, 22, 15], [-85, -8, 27, 12], [-30, -104, 24, 14], [-4, -102, 32, 12], [18, -100, 20, 14], [-24, 4, 23, 13], [6, 6, 29, 12], [44, -70, 25, 13], [46, -36, 21, 15]].forEach(([x, z, height, width], i) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(width, height, width), far);
    tower.position.set(x, top + height / 2 - 1, z);
    tower.userData.floating = true;
    context.render.scene.add(tower);
    const roof = top + height - 1;
    details.push({ size: [width + 0.5, 0.7, width + 0.5], at: [x, roof + 0.2, z], color: 0x59627a }, { size: [width * 0.45, 2.4, width * 0.4], at: [x + (i % 3 - 1) * 1.5, roof + 1.6, z], color: 0x4f586e }, { size: [0.14, 5, 0.14], at: [x + (i % 3 - 1) * 1.5, roof + 5, z], color: 0x3c4356 });
  });
  stationBoxes(context.render.scene, details);
  return [...facades.map(({ material }) => material), far];
}

// パン屋の窓。2段の棚にパンを並べる。light は明るさの割合
function stationBakeryWindow(g, W, base, fy, light) {
  const x0 = W * 0.08, w = W * 0.5, y0 = base + 0.8 * fy, h = 1.7 * fy;
  const shade = (r, gr, b) => `rgb(${[r, gr, b].map((v) => Math.round(v * light)).join(',')})`;
  const wall = g.createLinearGradient(0, y0, 0, y0 + h);
  wall.addColorStop(0, shade(255, 226, 176)); wall.addColorStop(1, shade(214, 160, 100));
  g.fillStyle = wall; g.fillRect(x0, y0, w, h);
  for (const [row, count] of [[0.95, 11], [1.55, 9]]) {
    const y = y0 + row * fy;
    g.fillStyle = shade(120, 78, 44); g.fillRect(x0, y, w, 0.06 * fy);
    for (let k = 0; k < count; k++) {
      const cx = x0 + w * (k + 0.5) / count, rx = w / count * 0.4, ry = (0.13 + (k * 7 % 3) * 0.035) * fy;
      const crust = g.createLinearGradient(0, y - ry * 1.6, 0, y);
      crust.addColorStop(0, shade(226, 158, 82)); crust.addColorStop(1, shade(138, 78, 34));
      g.fillStyle = crust; g.beginPath(); g.ellipse(cx, y, rx, ry * 1.6, 0, Math.PI, 0); g.fill();
      g.strokeStyle = shade(246, 206, 146); g.lineWidth = 2;
      for (const s of [-0.4, 0, 0.4]) { g.beginPath(); g.moveTo(cx + rx * (s - 0.1), y - ry * 0.7); g.lineTo(cx + rx * (s + 0.12), y - ry * 1.25); g.stroke(); }
    }
  }
  g.fillStyle = shade(92, 60, 36); for (const k of [0, 1 / 3, 2 / 3, 1]) g.fillRect(x0 + w * k - 3, y0, 6, h);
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

// 街路樹。枝分かれした幹と、葉の房を描いた小さな面を重ねた樹冠。形は3種類を使い回す
const STATION_TREES = new Map();
function stationTreeShape(variant, planter) {
  const key = `${variant}/${planter}`;
  if (STATION_TREES.has(key)) return STATION_TREES.get(key);
  const { THREE } = Metaroom;
  let seed = 7919 * (variant + 1);
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const foot = planter ? 0.3 : -0.2;
  const limbs = [stationLimb([0, foot, 0], [0.01, foot + 0.3, 0], 0.24, 0.155, 16), stationLimb([0.01, foot + 0.28, 0], [0.05, 2.35, 0], 0.155, 0.105, 16)];
  const crowns = [[0, 4.1, 0, 1.1], [0.95, 3.6, 0.35, 0.85], [-0.9, 3.7, 0.3, 0.9], [0.15, 3.65, -0.9, 0.85], [0.1, 3.4, 0.85, 0.75], [0.35, 4.75, -0.2, 0.75], [-0.5, 4.5, -0.45, 0.7]].map(([x, y, z, r]) => [x + (random() - 0.5) * 0.4, y + (random() - 0.5) * 0.3, z + (random() - 0.5) * 0.4, r]);
  for (const [x, y, z, r] of crowns) {
    const bend = [x * 0.45 + 0.03, 2.3 + (y - 2.3) * 0.45, z * 0.45];
    limbs.push(stationLimb([0.05, 2.2, 0], bend, 0.07, 0.05, 10), stationLimb(bend, [x, y + r * 0.3, z], 0.05, 0.02, 8));
  }
  // 葉の面。法線を樹冠の中心から外へ向け、かたまりとして陰影が付くようにする
  const position = [], normal = [], uv = [], color = [];
  const center = new THREE.Vector3(0, 3.7, 0);
  for (const [x, y, z, r] of crowns) for (let k = 0; k < Math.round(105 * r); k++) {
    const lift = random() * 1.95 - 0.98, turn = random() * Math.PI * 2, flat = Math.sqrt(Math.max(0, 1 - lift * lift));
    const out = new THREE.Vector3(Math.cos(turn) * flat, lift, Math.sin(turn) * flat).normalize();
    const at = out.clone().multiplyScalar(r * (0.62 + random() * 0.42)).add(new THREE.Vector3(x, y, z));
    const side = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    const face = out.clone().addScaledVector(side, 0.9).normalize();
    const u = new THREE.Vector3().crossVectors(face, side).normalize(), v = new THREE.Vector3().crossVectors(face, u);
    const half = 0.27 + random() * 0.13;
    const shine = at.clone().sub(center).normalize().lerp(out, 0.5).normalize();
    const tone = 0.55 + 0.3 * random() + 0.25 * THREE.MathUtils.clamp((at.y - 2.9) / 2.2, 0, 1);
    const corner = (a, b) => { const p = at.clone().addScaledVector(u, a * half).addScaledVector(v, b * half); position.push(p.x, p.y, p.z); normal.push(shine.x, shine.y, shine.z); uv.push((a + 1) / 2, (b + 1) / 2); color.push(tone * (0.92 + variant * 0.08), tone, tone * 0.9); };
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1], [-1, -1], [1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]]) corner(a, b);
  }
  const leaves = new THREE.BufferGeometry();
  for (const [name, data, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', color, 3]]) leaves.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  const core = stationMerge(crowns.map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r * 0.5, 2).translate(x, y, z)));
  const shape = { trunk: stationMerge(limbs), leaves, core };
  STATION_TREES.set(key, shape);
  return shape;
}

let stationTreeMaterials = null;
function stationTree(context, [x, y, z], size, { parent = context.render.scene, planter = true } = {}) {
  const { THREE, surfaceMesh } = Metaroom;
  const o = context.objects;
  if (planter) {
    for (const s of [-1, 1]) {
      o.addBox({ size: [1.5, 0.3, 0.14], position: [x, y + 0.15, z + s * 0.68], surface: 'concrete', color: 0x9a968a });
      o.addBox({ size: [0.14, 0.3, 1.22], position: [x + s * 0.68, y + 0.15, z], surface: 'concrete', color: 0x9a968a });
    }
    o.addBox({ size: [1.22, 0.24, 1.22], position: [x, y + 0.12, z], surface: 'gravel', color: 0x4d3b2a });
  }
  if (!stationTreeMaterials) {
    const map = stationCanvasTexture((g, W, H) => {
      g.clearRect(0, 0, W, H);
      for (let i = 0; i < 64; i++) {
        const turn = i * 2.4, far = Math.sqrt(i / 64) * 0.4;
        g.save();
        g.translate(W * (0.5 + Math.cos(turn) * far), H * (0.5 + Math.sin(turn) * far));
        g.rotate(turn + (i % 5) * 0.5);
        const l = W * (0.075 + (i % 4) * 0.008), w = l * 0.68;
        g.fillStyle = ['#6f9450', '#5f8544', '#7fa35c', '#547a3e'][i % 4];
        g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -w * 1.6, l, 0); g.quadraticCurveTo(0, w * 1.6, -l, 0); g.fill();
        g.strokeStyle = 'rgba(200,220,160,0.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l * 0.9, 0); g.stroke();
        g.restore();
      }
    }, 512, 1, 1);
    stationTreeMaterials = {
      leaves: new THREE.MeshStandardMaterial({ map, alphaTest: 0.4, vertexColors: true, roughness: 0.9 }),
      core: new THREE.MeshStandardMaterial({ color: 0x35492a, roughness: 1 })
    };
  }
  const variant = Math.abs(Math.round(x * 7 + z * 13)) % 3;
  const shape = stationTreeShape(variant, planter);
  const tree = new THREE.Group();
  tree.add(surfaceMesh(shape.trunk, 'wood', { color: 0x5c4a3a, roughness: 0.95 }), new THREE.Mesh(shape.core, stationTreeMaterials.core), new THREE.Mesh(shape.leaves, stationTreeMaterials.leaves));
  tree.scale.setScalar(size);
  tree.rotation.y = Math.abs(x * 3.1 + z * 1.7) % (Math.PI * 2);
  tree.position.set(x, y, z);
  parent.add(tree);
}

// 通りの電柱と電線
function stationPowerLine(context, x, y, zs) {
  const { THREE } = Metaroom;
  const solid = [], wires = [];
  for (const z of zs) {
    solid.push(stationLimb([x, y - 0.1, z], [x, y + 9.4, z], 0.17, 0.11, 16));
    for (const [h, w] of [[8.9, 1.7], [8.2, 1.3]]) solid.push(new THREE.BoxGeometry(w, 0.09, 0.09).translate(x, y + h, z + 0.14));
    for (const dx of [-0.75, 0, 0.75]) solid.push(new THREE.CylinderGeometry(0.035, 0.05, 0.16, 10).translate(x + dx, y + 9.02, z + 0.14));
    solid.push(new THREE.CylinderGeometry(0.24, 0.24, 0.72, 20).translate(x + 0.42, y + 7.3, z), new THREE.BoxGeometry(0.5, 0.06, 0.12).translate(x + 0.25, y + 6.9, z));
    for (let k = 0; k < 6; k++) solid.push(new THREE.BoxGeometry(0.42, 0.02, 0.02).translate(x, y + 2.6 + k * 0.7, z)); // 足場釘
  }
  for (let i = 1; i < zs.length; i++) for (const [dx, h, sag] of [[-0.75, 9.1, 0.5], [0, 9.1, 0.5], [0.75, 9.1, 0.5], [-0.5, 8.25, 0.6], [0.5, 8.25, 0.6], [0.14, 6.4, 0.7]]) {
    const points = [0, 0.25, 0.5, 0.75, 1].map((t) => new THREE.Vector3(x + dx, y + h - sag * 4 * t * (1 - t), zs[i - 1] + (zs[i] - zs[i - 1]) * t + 0.14));
    wires.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 14, h < 7 ? 0.022 : 0.013, 5));
  }
  for (const [list, color] of [[solid, 0x85837c], [wires, 0x1d2022]]) {
    const mesh = new THREE.Mesh(stationMerge(list), new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
    mesh.userData.floating = true;
    context.render.scene.add(mesh);
  }
}

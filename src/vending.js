// 自動販売機。陳列棚に缶と瓶が並び、ガラス越しに見える。使えない機械で、表示は「準備中」のまま。
// (x, z) は中央、正面は北（-Z）。幅 1.05 m、高さ 1.85 m、奥行き 0.74 m

const STATION_DRINKS = Object.freeze([0xc8402f, 0x2f6db5, 0x3d8f58, 0xd99a2b, 0x5a3a26, 0x7a4d9b, 0xe8e4d6, 0x1f7f86]);

function stationVending(context, [x, y, z], color = 0xa9352a) {
  const { THREE } = Metaroom, o = context.objects, root = new THREE.Group();
  root.position.set(x, y, z);
  root.rotation.y = Math.PI;
  context.render.scene.add(root);
  // 本体。棚の奥までの箱と、操作盤のある下の箱
  o.addBox({ size: [1.05, 1.79, 0.52], position: [x, y + 0.955, z + 0.11], surface: 'steel', color });
  o.addBox({ size: [1.05, 0.78, 0.22], position: [x, y + 0.45, z - 0.26], surface: 'steel', color });
  const box = (w, h, d, px, py, pz, tone, turn) => ({ size: [w, h, d], at: [px, py, pz], color: tone, turn });
  const front = 0.37, dark = 0x1b1f21, metal = 0xb4b9bc, floor = 0.84, top = 1.75, inner = 0.47;
  const parts = [
    box(0.98, 0.06, 0.66, 0, 0.03, 0, 0x2a2d2f), // 台座
    ...[-1, 1].map((s) => box(0.055, 1.01, 0.22, s * 0.4975, 1.345, 0.26, color)),
    box(0.94, 0.1, 0.22, 0, 1.8, 0.26, color),
    // ガラスの枠
    ...[-1, 1].map((s) => box(0.02, top - floor, 0.02, s * (inner - 0.01), (floor + top) / 2, front - 0.005, metal)),
    ...[floor + 0.01, top - 0.01].map((py) => box(inner * 2 - 0.04, 0.02, 0.02, 0, py, front - 0.005, metal)),
    // 操作盤。紙幣の口・硬貨の口・返却レバー・釣り銭の受け皿
    box(0.34, 0.3, 0.012, 0.29, 0.63, front + 0.006, 0x33393c),
    box(0.13, 0.045, 0.02, 0.21, 0.6, front + 0.02, metal), box(0.1, 0.007, 0.004, 0.21, 0.6, front + 0.031, dark),
    box(0.055, 0.075, 0.014, 0.37, 0.62, front + 0.018, metal), box(0.006, 0.036, 0.004, 0.37, 0.625, front + 0.026, dark),
    box(0.05, 0.016, 0.02, 0.37, 0.55, front + 0.02, metal, [0, 0, -0.35]),
    box(0.12, 0.075, 0.012, 0.37, 0.4, front + 0.006, metal), box(0.095, 0.05, 0.004, 0.37, 0.4, front + 0.013, dark),
    // 取り出し口。枠とふた
    box(0.68, 0.23, 0.02, -0.1, 0.225, front + 0.008, metal), box(0.62, 0.17, 0.012, -0.1, 0.225, front + 0.016, dark),
    box(0.58, 0.1, 0.012, -0.1, 0.25, front + 0.026, 0x3a4145, [0.12, 0, 0])
  ];
  // 棚・値札・押しボタン
  const lamps = [], cans = [], bottles = [], columns = 8, pitch = 0.112;
  [0, 1, 2].forEach((row) => {
    const shelf = floor + 0.06 + row * 0.3;
    parts.push(box(inner * 2, 0.012, 0.17, 0, shelf, 0.24, 0xdfe3e4), box(inner * 2, 0.05, 0.012, 0, shelf - 0.02, 0.33, 0xf2f3f0));
    for (let k = 0; k < columns; k += 1) {
      const px = (k - (columns - 1) / 2) * pitch, tone = STATION_DRINKS[(row * 5 + Math.floor(k / 2) * 3) % STATION_DRINKS.length];
      parts.push(box(0.05, 0.02, 0.004, px - 0.014, shelf - 0.02, 0.338, 0xffffff), box(0.034, 0.006, 0.003, px - 0.014, shelf - 0.02, 0.3405, 0x2b3134));
      lamps.push(box(0.018, 0.018, 0.012, px + 0.032, shelf - 0.02, 0.341, k % 3 ? 0xff7a4a : 0x59d98a));
      (row === 2 ? bottles : cans).push({ at: [px, shelf + 0.006, 0.25], tone, turn: 0.4 * (k % 3) - 0.4 });
    }
  });
  stationBoxes(root, parts, { roughness: 0.45, metalness: 0.15 });
  stationBoxes(root, lamps, { emissive: 0xff8a50, emissiveIntensity: 0.35 });

  // 棚の奥の光る板と、上の灯
  const glow = new THREE.MeshStandardMaterial({ color: 0xf6f8f6, emissive: 0xf4fbff, emissiveIntensity: 0.5, roughness: 0.6 });
  const light = (w, h, d, at) => { const made = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glow); made.position.set(...at); root.add(made); };
  light(inner * 2, top - floor, 0.006, [0, (floor + top) / 2, 0.154]);
  light(inner * 2 - 0.06, 0.018, 0.03, [0, top - 0.03, 0.31]);

  // 缶と瓶。色は1本ずつ変え、柄は共通にする
  const lathe = (points) => new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r, h)), 20);
  const rows = (geometry, items, material) => {
    const mesh = new THREE.InstancedMesh(geometry, material, items.length), at = new THREE.Object3D(), tone = new THREE.Color();
    items.forEach((item, k) => { at.position.set(...item.at); at.rotation.y = item.turn; at.updateMatrix(); mesh.setMatrixAt(k, at.matrix); mesh.setColorAt(k, tone.set(item.tone)); });
    mesh.userData.floating = true;
    root.add(mesh);
  };
  const label = stationVendingLabel();
  const drink = new THREE.MeshStandardMaterial({ map: label, emissiveMap: label, emissive: 0xffffff, emissiveIntensity: 0.12, roughness: 0.32, metalness: 0.1 });
  rows(lathe([[0, 0], [0.027, 0], [0.033, 0.008], [0.033, 0.11], [0.027, 0.121], [0.027, 0.123], [0, 0.121]]), cans, drink);
  rows(lathe([[0, 0], [0.031, 0], [0.033, 0.01], [0.033, 0.135], [0.026, 0.165], [0.013, 0.19], [0.013, 0.196], [0.016, 0.197], [0.016, 0.215], [0, 0.215]]), bottles, drink);

  // ガラス
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(inner * 2 - 0.04, top - floor - 0.04), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0.2, envMap: stationReflection(), depthWrite: false }));
  glass.position.set(0, (floor + top) / 2, front - 0.004);
  root.add(glass);

  // 表示窓と、機械の名前
  const sign = (w, h, at, pixels, draw, strength) => {
    const map = stationCanvasTexture(draw, pixels, w, h);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: strength, roughness: 0.4 }));
    board.position.set(...at);
    root.add(board);
  };
  const write = (g, value, px, py, size, tone, weight = 700) => { g.fillStyle = tone; g.font = `${weight} ${Math.round(size)}px "Yu Gothic", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(value, px, py); };
  sign(0.28, 0.07, [0.29, 0.725, front + 0.0135], 256, (g, W, H) => {
    g.fillStyle = '#0d1112'; g.fillRect(0, 0, W, H);
    write(g, '準備中', W / 2, H * 0.54, H * 0.62, '#ffb347');
  }, 0.9);
  sign(0.5, 0.3, [-0.19, 0.6, front + 0.002], 512, (g, W, H) => {
    g.fillStyle = `#${new THREE.Color(color).multiplyScalar(0.8).getHexString()}`; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,0.14)'; for (let k = 0; k < 4; k += 1) { g.beginPath(); g.arc(W * 0.86, H * 0.9, H * (0.3 + k * 0.22), 0, 7); g.fill(); }
    write(g, 'ひとやすみ', W * 0.43, H * 0.4, H * 0.24, '#ffffff');
    write(g, 'つめたい・あたたかい', W * 0.43, H * 0.68, H * 0.11, '#ffffff', 500);
  }, 0.2);
}

// 缶と瓶の柄。白地に帯と丸を描き、色は1本ずつの色を掛ける
let STATION_DRINK_LABEL = null;
function stationVendingLabel() {
  STATION_DRINK_LABEL ??= stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, H * 0.24, W, H * 0.05); g.fillRect(0, H * 0.7, W, H * 0.05);
    g.fillStyle = 'rgba(0,0,0,0.4)';
    for (const at of [0.25, 0.75]) { g.beginPath(); g.ellipse(W * at, H * 0.49, W * 0.09, H * 0.13, 0, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,0.5)'; for (let k = 0; k < 9; k += 1) g.fillRect(W * (0.44 + k * 0.012), H * 0.4, W * 0.005, H * 0.16);
  }, 256, 1, 1);
  return STATION_DRINK_LABEL;
}

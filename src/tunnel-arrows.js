// 暗い通路（謎12）。緑の合図灯を近づけると、分かれ道の壁に矢印が浮かぶ。答えは 左・右・左。
// 状態は持たない。合図灯（train.lantern）の色と位置だけから見た目を決めるため、全員の画面で同じになる。
// 違う道は行き止まりで、昔の駅の写真を飾る。

const TUNNEL_ARROWS = Object.freeze({
  green: 2,            // 合図灯の色の番号
  near: 2.6, far: 5.5, // この距離までは明るく、この距離で消える（m）
  // 壁の面の位置と向き。turn は矢印の向き（見る人から見て 1 が右、-1 が左）
  marks: [
    { at: [8, 1.35, -47.98], yaw: 0, turn: -1 },
    { at: [1.62, 1.35, -46.6], yaw: Math.PI / 2, turn: 1 },
    { at: [3, 1.35, -53.98], yaw: 0, turn: -1 }
  ],
  photos: [
    { at: [12.4, 1.45, -46.6], yaw: -Math.PI / 2, draw: 'opening', text: '開業の日の米田駅' },
    { at: [3, 1.45, -42.2], yaw: Math.PI, draw: 'snow', text: '大雪の朝 始発を待つ人' },
    { at: [7.4, 1.45, -52.6], yaw: -Math.PI / 2, draw: 'staff', text: '駅長と 三人の駅員' }
  ]
});

function stationBuildTunnelArrows(context) {
  const { THREE } = Metaroom;
  const scene = context.render.scene;
  const board = ({ at, yaw }, w, h, material) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.set(...at);
    mesh.rotation.y = yaw;
    scene.add(mesh);
    return mesh;
  };

  stationTunnelFittings(scene);

  // 入口の札
  const sign = stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#20302a'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#b8924a'; g.lineWidth = H * 0.05; g.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H * 0.88);
    g.fillStyle = '#f3ead2'; g.font = `700 ${Math.round(H * 0.4)}px "Yu Mincho", serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('緑の光に、道は答える', W / 2, H * 0.53);
  }, 1024, 1.5, 0.26);
  context.objects.addBox({ size: [1.54, 0.3, 0.03], position: [8, 2.12, -47.985], surface: 'brass', color: 0xa9803c, collider: false });
  board({ at: [8, 2.12, -47.965], yaw: 0 }, 1.5, 0.26, new THREE.MeshStandardMaterial({ map: sign, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.6 }));

  // 矢印。蓄光塗料のように、縁のかすれた緑で光る
  const arrow = stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#000000'; g.fillRect(0, 0, W, H);
    g.shadowColor = '#ffffff'; g.shadowBlur = H * 0.09; g.fillStyle = '#ffffff';
    g.beginPath();
    [[0.1, 0.4], [0.58, 0.4], [0.58, 0.2], [0.9, 0.5], [0.58, 0.8], [0.58, 0.6], [0.1, 0.6]].forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](W * x, H * y));
    g.fill();
    g.shadowBlur = 0; g.globalCompositeOperation = 'multiply';
    for (let i = 0; i < 500; i++) { // 塗料のむら
      const shade = 150 + (i * 37) % 100;
      g.fillStyle = `rgb(${shade},${shade},${shade})`;
      g.fillRect((i * 197) % W, (i * 311) % H, 3 + i % 11, 2 + i % 4);
    }
  }, 512, 1.5, 0.75);
  const marks = TUNNEL_ARROWS.marks.map((mark) => {
    const material = new THREE.MeshBasicMaterial({ color: 0x5cff9d, alphaMap: arrow, transparent: true, opacity: 0, depthWrite: false });
    const mesh = board(mark, 1.5, 0.75, material);
    mesh.scale.x = mark.turn;
    mesh.userData.floating = true;
    return mesh;
  });

  const { Holdable } = Metaroom;
  context.hooks.on('frame', () => {
    const lantern = context.entities.get('train.lantern');
    const holder = lantern?.component(Holdable).state.heldBy;
    const at = (holder && lantern.world.player(holder)?.position) || lantern?.position;
    const { near, far, green } = TUNNEL_ARROWS;
    for (const mesh of marks) {
      const distance = at && lantern.state.color === green ? Math.hypot(at.x - mesh.position.x, at.z - mesh.position.z) : Infinity;
      mesh.material.opacity = 1 - THREE.MathUtils.smoothstep(distance, near, far);
      mesh.visible = mesh.material.opacity > 0.01;
    }
  });

  TUNNEL_ARROWS.photos.forEach((photo) => {
    const map = stationCanvasTexture((g, W, H) => stationOldPhoto(g, W, H, photo), 900, 1.2, 0.9);
    const nx = Math.sin(photo.yaw), nz = Math.cos(photo.yaw);
    const [x, y, z] = photo.at;
    const flat = Math.abs(nx) > 0.5;
    context.objects.addBox({ size: flat ? [0.04, 1.02, 1.32] : [1.32, 1.02, 0.04], position: [x + nx * 0.02, y, z + nz * 0.02], surface: 'wood', color: 0x4a2f1c, collider: false });
    board({ at: [x + nx * 0.046, y, z + nz * 0.046], yaw: photo.yaw }, 1.2, 0.9, new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.5 }));
  });
}

// 通路の壁の細部。型枠の継ぎ目と固定具の跡、床際の巾木、天井際の電線管と留め金
function stationTunnelFittings(scene) {
  // 壁の面 [軸, 面の位置, 始点, 終点, 部屋の側の向き]。軸 x は x の向きに延びる壁
  const walls = [
    ['z', 6.6, -45, -43.4, 1], ['z', 9.4, -45, -43.4, -1], ['x', -48, 4.4, 12.4, 1], ['z', 12.4, -48, -45.2, -1], ['x', -45.2, 4.4, 12.4, -1, [7.25, 8.75]],
    ['z', 1.6, -51.2, -42.2, 1], ['z', 4.4, -45.2, -42.2, -1], ['x', -42.2, 1.6, 4.4, -1], ['z', 4.4, -51.2, -48, -1],
    ['x', -54, -10, 7.4, 1], ['x', -51.2, -10, 1.6, -1], ['x', -51.2, 4.4, 7.4, -1], ['z', 7.4, -54, -51.2, -1]
  ];
  const items = [];
  for (const [axis, face, from, to, side, gap] of walls) {
    const put = (along, y, length, h, depth, color, off = 0) => items.push({
      size: axis === 'x' ? [length, h, depth] : [depth, h, length],
      at: axis === 'x' ? [along, y, face + side * (off + depth / 2)] : [face + side * (off + depth / 2), y, along], color
    });
    const span = to - from, middle = (from + to) / 2;
    for (const [a, b] of stationCut(from, to, gap ? [gap] : [])) put((a + b) / 2, 0.06, b - a, 0.12, 0.03, 0x3a3936);
    if (!gap) put(middle, 1.98, span, 0.008, 0.003, 0x2f2e2b);
    const panels = Math.max(1, Math.round(span / 1.8));
    for (let k = 1; k < panels; k++) {
      const at = from + span * k / panels;
      if (gap && at > gap[0] - 0.2 && at < gap[1] + 0.2) continue;
      put(at, 1.3, 0.008, 2.36, 0.003, 0x2f2e2b);
    }
    for (const y of [2.42, 2.49]) put(middle, y, span, 0.032, 0.032, y < 2.45 ? 0x6e726f : 0x4b4f4d, 0.02);
    for (let at = from + 0.4; at < to; at += 1.2) put(at, 2.455, 0.04, 0.15, 0.06, 0x8a8d88);
  }
  stationBoxes(scene, items);
}

// 昔の写真（セピア）。下の余白に説明を書く
function stationOldPhoto(g, W, H, { draw, text }) {
  g.fillStyle = '#efe6d0'; g.fillRect(0, 0, W, H);
  g.save();
  g.beginPath(); g.rect(W * 0.05, H * 0.05, W * 0.9, H * 0.74); g.clip();
  const sky = g.createLinearGradient(0, 0, 0, H * 0.8);
  sky.addColorStop(0, '#b9a27c'); sky.addColorStop(1, '#dccba6');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const dark = '#3e2f1f', mid = '#7d6545', pale = '#e9dcbb';
  const box = (color, x, y, w, h) => { g.fillStyle = color; g.fillRect(W * x, H * y, W * w, H * h); };
  const person = (x, y, s, cap = false) => {
    g.fillStyle = dark; g.beginPath(); g.roundRect(W * (x - 0.022 * s), H * y, W * 0.044 * s, H * 0.17 * s, 8); g.fill();
    g.fillRect(W * (x - 0.016 * s), H * (y + 0.15 * s), W * 0.013 * s, H * 0.13 * s); g.fillRect(W * (x + 0.003 * s), H * (y + 0.15 * s), W * 0.013 * s, H * 0.13 * s);
    g.fillStyle = '#c9b48c'; g.beginPath(); g.arc(W * x, H * (y - 0.03 * s), H * 0.032 * s, 0, 7); g.fill();
    if (cap) box(dark, x - 0.028 * s, y - 0.075 * s, 0.056 * s, 0.03 * s);
  };
  box(mid, 0, 0.6, 1, 0.3);
  if (draw === 'staff') {
    box(pale, 0.05, 0.1, 0.9, 0.5); for (let k = 0; k < 6; k++) box(mid, 0.1 + k * 0.14, 0.16, 0.09, 0.22);
    [[0.3, 0.38, 1.1], [0.5, 0.33, 1.3], [0.68, 0.38, 1.1], [0.83, 0.4, 1.05]].forEach(([x, y, s]) => person(x, y, s, true));
  } else {
    // 駅舎。切妻の屋根、入口、時計
    box(pale, 0.22, 0.32, 0.56, 0.3);
    g.fillStyle = dark; g.beginPath(); g.moveTo(W * 0.17, H * 0.33); g.lineTo(W * 0.5, H * 0.12); g.lineTo(W * 0.83, H * 0.33); g.fill();
    box(dark, 0.43, 0.42, 0.14, 0.2); for (const x of [0.27, 0.35, 0.61, 0.69]) box(mid, x, 0.42, 0.05, 0.1);
    g.fillStyle = pale; g.beginPath(); g.arc(W * 0.5, H * 0.25, H * 0.045, 0, 7); g.fill();
    if (draw === 'opening') {
      for (let k = 0; k < 13; k++) { g.fillStyle = k % 2 ? dark : pale; g.beginPath(); g.moveTo(W * (0.05 + k * 0.07), H * 0.08); g.lineTo(W * (0.12 + k * 0.07), H * 0.08); g.lineTo(W * (0.085 + k * 0.07), H * 0.15); g.fill(); }
      for (let k = 0; k < 11; k++) person(0.1 + k * 0.08, 0.52 + (k % 3) * 0.025, 0.72);
    } else {
      g.fillStyle = '#f7f1e0'; g.beginPath(); g.moveTo(W * 0.17, H * 0.31); g.lineTo(W * 0.5, H * 0.1); g.lineTo(W * 0.83, H * 0.31); g.lineTo(W * 0.8, H * 0.33); g.lineTo(W * 0.5, H * 0.16); g.lineTo(W * 0.2, H * 0.33); g.fill();
      box('#f7f1e0', 0, 0.62, 1, 0.3); person(0.36, 0.5, 0.8); person(0.44, 0.51, 0.75);
      g.fillStyle = '#ffffff'; for (let i = 0; i < 160; i++) { g.beginPath(); g.arc((i * 263) % W, (i * 149) % (H * 0.8), 1.5 + i % 4, 0, 7); g.fill(); }
    }
  }
  g.restore();
  g.fillStyle = 'rgba(90,60,20,0.12)'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#3a2c1c'; g.font = `600 ${Math.round(H * 0.075)}px "Yu Mincho", serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, W / 2, H * 0.89);
}

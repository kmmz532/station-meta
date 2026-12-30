// コンコースと、その東西の4部屋（駅員室・機械室・忘れ物取扱所・放送室）。
// 北はホーム、南は切符売場とつながる。東西の部屋は、コンコースの壁を共有して並べる。

function stationBuildConcourse(context, platform) {
  const o = context.objects;
  const { concourseHeight, doorHeight } = STATION_SIZE;
  const concourse = o.addRoom({
    size: [14, 16],
    height: concourseHeight,
    beside: { room: platform, side: 'south', at: 6 },
    floor: 'floorTile',
    wall: 'tile',
    ceiling: 'ceiling',
    openings: {
      south: [{ at: 0, width: 2.4, height: doorHeight }], // 改札（札の扉は後の段階）
      east: [
        { at: 5, width: 1.6, height: 2.2 },  // 駅員室（東・南寄り）
        { at: -5, width: 1.6, height: 2.2 }  // 機械室（東・北寄り）
      ],
      west: [
        { at: 5, width: 1.6, height: 2.2 },  // 忘れ物取扱所（西・南寄り）
        { at: -5, width: 1.6, height: 2.2 }  // 放送室（西・北寄り）
      ]
    }
  });
  // 天井の照明（3列）。光源は中央の列だけに置く。柱と点検表は stationBuildConcourseDecor で付ける
  for (const dx of [-4.5, 4.5]) for (const z of [-23.7, -18.4, -13.1]) stationCeilingLight(context, [dx, concourseHeight, z], { light: false });
  for (const z of [-23.7, -16, -12.7]) stationCeilingLight(context, [0, concourseHeight, z], { intensity: 13, distance: 20, drop: 1 });
  return concourse;
}

// 4つの部屋。6 × 6 m、天井は3.0 m。北と南の列を、コンコースの東西に並べる
function stationBuildSideRooms(context, concourse) {
  const o = context.objects;
  const { sideHeight, doorHeight } = STATION_SIZE;
  const rooms = {};
  const side = (name, sideName, at, depth = 6, lit = true) => {
    const room = o.addRoom({
      size: [6, depth],
      height: sideHeight,
      beside: { room: concourse, side: sideName, at },
      floor: 'floorTile',
      wall: 'plaster',
      ceiling: 'ceiling'
    });
    const [x, , z] = room.position, wall = sideName === 'east' ? -1 : 1; // 部屋から見た、コンコースの側
    if (lit) stationCeilingLight(context, [x - wall * 0.6, sideHeight, z], { size: [1.2, 0.05, 0.32], intensity: 8, distance: 12, drop: 0.85 });
    // 幅木と回り縁。出入口の所は幅木を切る
    const box = { x0: x - 3 , x1: x + 3, z0: z - depth / 2, z1: z + depth / 2 }, [, , doorZ] = concourse.doorways[sideName].reduce((a, b) => (Math.abs(a.position[2] - z) < Math.abs(b.position[2] - z) ? a : b)).position;
    stationTrim(context, { ...box, gaps: { [sideName === 'east' ? 'west' : 'east']: [[doorZ - 0.9, doorZ + 0.9]] } }, [[0, 0.12, 0.018, 'paint', 0x4a4640], [0.12, 0.012, 0.012, 'paint', 0x5d584f]]);
    stationTrim(context, box, [[sideHeight - 0.06, 0.06, 0.04, 'paint', 0xd8d2c4]]);
    rooms[name] = room;
    return room;
  };
  side('staff', 'east', 5);        // 駅員室
  side('machine', 'east', -4.9, 5.8, false); // 機械室（北の壁を、ホームの壁と重ねない）。照明は非常灯だけのため、部屋の側で付ける
  side('lost', 'west', 5);         // 忘れ物取扱所
  side('broadcast', 'west', -4.9, 5.8);   // 放送室（同上）
  return rooms;
}

// ここから下は、機械室に置く設備（謎の分電盤と扉は machine-room.js）

// 天井ぎわの配管。両端は壁へ曲がり、つば・支え・丸ハンドルの弁を付ける。wall は北の壁の面の z
function stationMachinePipes(context, wall) {
  const { THREE } = Metaroom;
  const root = stationGroup(context, [10.2, 0, wall]);
  for (const [y, r, color, out] of [[2.82, 0.055, 0x7d8a86, 0.2], [2.6, 0.07, 0xa8552a, 0.17]]) {
    const path = new THREE.CurvePath(), end = 2.75, bend = 0.12;
    path.add(new THREE.LineCurve3(new THREE.Vector3(-end, y, 0), new THREE.Vector3(-end, y, out - bend)));
    path.add(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-end, y, out - bend), new THREE.Vector3(-end, y, out), new THREE.Vector3(-end + bend, y, out)));
    path.add(new THREE.LineCurve3(new THREE.Vector3(-end + bend, y, out), new THREE.Vector3(end - bend, y, out)));
    path.add(new THREE.QuadraticBezierCurve3(new THREE.Vector3(end - bend, y, out), new THREE.Vector3(end, y, out), new THREE.Vector3(end, y, out - bend)));
    path.add(new THREE.LineCurve3(new THREE.Vector3(end, y, out - bend), new THREE.Vector3(end, y, 0)));
    stationMesh(root, new THREE.TubeGeometry(path, 120, r, 20), [0, 0, 0], 'paint', color);
    for (const x of [-end, end]) stationRod(root, [r + 0.035, r + 0.035, 0.016], [x, y, 0.008], 'paint', color, [Math.PI / 2, 0, 0], 28);
    for (const x of [-1.6, 0.6, 2.1]) for (const s of [0, 0.045]) stationRod(root, [r + 0.026, r + 0.026, 0.018], [x + s, y, out], 'paint', color, [0, 0, Math.PI / 2], 28);
    for (const x of [-2.1, -0.4, 1.7]) {
      stationPart(root, [0.04, 0.014, out], [x, y - r - 0.007, out / 2], 'chrome', 0x8b9294);
      stationPart(root, [0.04, 0.12, 0.012], [x, y - r - 0.05, 0.006], 'chrome', 0x8b9294);
      stationMesh(root, new THREE.TorusGeometry(r + 0.004, 0.006, 8, 28), [x, y, out], 'chrome', 0x8b9294, [0, Math.PI / 2, 0]);
    }
  }
  // 弁。胴・軸・六つ腕の丸ハンドル
  const valve = new THREE.Group();
  valve.position.set(1.4, 2.6, 0.17);
  root.add(valve);
  stationRod(valve, [0.1, 0.1, 0.15], [0, 0, 0], 'paint', 0x7a3d1e, [0, 0, Math.PI / 2], 28);
  stationRod(valve, [0.05, 0.07, 0.12], [0, 0, 0.1], 'paint', 0x7a3d1e, [Math.PI / 2, 0, 0], 24);
  stationRod(valve, [0.012, 0.012, 0.12], [0, 0, 0.2], 'chrome', 0xb9bdb8, [Math.PI / 2, 0, 0], 12);
  stationMesh(valve, new THREE.TorusGeometry(0.115, 0.013, 12, 40), [0, 0, 0.25], 'paint', 0xb3261e);
  for (let k = 0; k < 3; k++) stationPart(valve, [0.22, 0.016, 0.012], [0, 0, 0.25], 'paint', 0xb3261e, [0, 0, k * Math.PI / 3]);
}

// 工具の棚。鋼の柱と4段の棚板。工具箱・缶・巻いた電線・手袋を置く。at は西の壁の面と棚の中央
function stationToolRack(context, [x, y, z]) {
  const { THREE } = Metaroom;
  context.objects.addBox({ size: [0.42, 1.7, 1.1], position: [x + 0.21, 0.85, z], opacity: 0 });
  const root = stationGroup(context, [x, y, z], Math.PI / 2), grey = 0x737c82, w = 1.1, d = 0.4; // +Z が部屋の中
  for (const sx of [-1, 1]) for (const dz of [0.02, d - 0.02]) stationPart(root, [0.035, 1.7, 0.035], [sx * (w / 2 - 0.018), 0.85, dz], 'steel', grey);
  for (const h of [0.12, 0.62, 1.12, 1.62]) {
    stationPart(root, [w - 0.02, 0.02, d], [0, h, d / 2], 'steel', grey);
    stationPart(root, [w - 0.07, 0.04, 0.012], [0, h - 0.02, d - 0.004], 'steel', grey);
  }
  const toolbox = (at, color, turn) => {
    const box = new THREE.Group();
    box.position.set(...at);
    box.rotation.y = turn;
    root.add(box);
    stationPart(box, [0.42, 0.15, 0.2], [0, 0.075, 0], 'paint', color);
    stationPart(box, [0.43, 0.05, 0.21], [0, 0.177, 0], 'paint', color);
    stationPart(box, [0.36, 0.02, 0.1], [0, 0.21, 0], 'paint', color);
    for (const sx of [-0.12, 0.12]) { stationPart(box, [0.035, 0.05, 0.01], [sx, 0.15, 0.107], 'chrome', 0xb9bdb8); stationPart(box, [0.014, 0.04, 0.014], [sx * 0.8, 0.235, 0], 'chrome', 0x9aa0a6); }
    stationRod(box, [0.012, 0.012, 0.22], [0, 0.257, 0], 'paint', 0x24282c, [0, 0, Math.PI / 2], 14);
  };
  toolbox([-0.22, 1.13, 0.2], 0xb3261e, 0.1);
  toolbox([0.2, 0.13, 0.2], 0x2c5a8f, -0.06);
  const can = (px, py, pz, r, h, color) => { stationRod(root, [r, r, h], [px, py + h / 2, pz], 'paint', color, null, 28); for (const s of [0.01, h - 0.01]) stationMesh(root, new THREE.TorusGeometry(r, 0.005, 8, 28), [px, py + s, pz], 'chrome', 0xb9bdb8, [Math.PI / 2, 0, 0]); };
  can(0.2, 1.13, 0.2, 0.07, 0.17, 0xd9a92c); can(0.38, 1.13, 0.17, 0.055, 0.13, 0x5b7d6b); can(-0.36, 0.13, 0.2, 0.12, 0.3, 0x3f4d49);
  for (const [px, color] of [[-0.3, 0x15181a], [0.02, 0xb3261e], [0.34, 0x2c6fbf]]) for (let k = 0; k < 3; k++) stationMesh(root, new THREE.TorusGeometry(0.105 - k * 0.006, 0.012, 8, 32), [px, 0.644 + k * 0.022, 0.2], 'paint', color, [Math.PI / 2, 0, 0]);
  stationPart(root, [0.34, 0.2, 0.26], [-0.28, 1.73, 0.2], 'paper', 0xa98455);
  stationPart(root, [0.342, 0.202, 0.05], [-0.28, 1.73, 0.2], 'paper', 0xc9b083);
  stationRod(root, [0.05, 0.05, 0.3], [0.25, 1.682, 0.18], 'paint', 0xe0b52e, [0, 0.3, Math.PI / 2], 20); // 懐中電灯
  stationRod(root, [0.068, 0.052, 0.06], [0.42, 1.7, 0.235], 'paint', 0x24282c, [0, 0.3, Math.PI / 2], 24);
}

// 高圧盤。同じ形の箱を3面並べる。at は南の壁の面の中央（正面は北）
function stationSwitchgear(context, [x, y, z]) {
  const { THREE } = Metaroom;
  const w = 0.92, h = 2.1, d = 0.52, gray = 0xa9ad9f;
  context.objects.addBox({ size: [w * 3, h, d], position: [x, h / 2, z - d / 2], opacity: 0 });
  const root = stationGroup(context, [x, y, z], Math.PI);
  stationPart(root, [w * 3, 0.1, d - 0.04], [0, 0.05, d / 2 - 0.01], 'paint', 0x24282c);
  stationPart(root, [w * 3 + 0.04, 0.04, d + 0.03], [0, h + 0.02, d / 2], 'paint', 0x737c70);
  ['受電', '電灯', '動力'].forEach((title, k) => {
    const cx = (k - 1) * w;
    stationPart(root, [w - 0.006, h - 0.1, d - 0.02], [cx, 0.1 + (h - 0.1) / 2, d / 2 - 0.01], 'paint', gray);
    stationPart(root, [w - 0.05, h - 0.16, 0.012], [cx, 0.1 + (h - 0.1) / 2, d - 0.016], 'dark', 0x2b2f2c);
    stationPart(root, [w - 0.062, h - 0.172, 0.018], [cx, 0.1 + (h - 0.1) / 2, d - 0.008], 'paint', 0xb7bbac);
    for (let i = 0; i < 9; i++) stationPart(root, [0.5, 0.01, 0.012], [cx, 0.28 + i * 0.03, d + 0.002], 'paint', 0x6b7066);
    stationPart(root, [0.05, 0.2, 0.014], [cx + w / 2 - 0.1, 1.08, d + 0.004], 'chrome', 0x9aa0a6);
    stationPart(root, [0.022, 0.12, 0.028], [cx + w / 2 - 0.1, 1.1, d + 0.018], 'paint', 0x24282c);
    for (const y0 of [0.5, 1.75]) stationRod(root, [0.012, 0.012, 0.1], [cx - w / 2 + 0.035, y0, d + 0.004], 'chrome', 0x9aa0a6, null, 12);
    // 計器の窓・表示灯・銘板
    stationPart(root, [0.2, 0.2, 0.014], [cx - 0.16, 1.62, d + 0.004], 'paint', 0x24282c);
    const map = stationCanvasTexture((g, W, H) => {
      g.fillStyle = '#f4f1e6'; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#24282c'; g.lineWidth = 5; g.beginPath(); g.arc(W / 2, H * 0.72, W * 0.36, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
      for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.15 + i * 0.07); g.lineWidth = i % 5 ? 3 : 6; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * W * 0.36, H * 0.72 + Math.sin(a) * W * 0.36); g.lineTo(W / 2 + Math.cos(a) * W * 0.3, H * 0.72 + Math.sin(a) * W * 0.3); g.stroke(); }
      const a = Math.PI * (1.35 + k * 0.13);
      g.strokeStyle = '#b3261e'; g.lineWidth = 5; g.beginPath(); g.moveTo(W / 2, H * 0.72); g.lineTo(W / 2 + Math.cos(a) * W * 0.33, H * 0.72 + Math.sin(a) * W * 0.33); g.stroke();
      g.fillStyle = '#24282c'; g.textAlign = 'center'; g.font = `700 ${Math.round(H * 0.15)}px sans-serif`; g.fillText(['V', 'A', 'A'][k], W / 2, H * 0.92);
    }, 256, 0.17, 0.17);
    const meter = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), new THREE.MeshStandardMaterial({ map, roughness: 0.3 }));
    meter.position.set(cx - 0.16, 1.62, d + 0.0145);
    root.add(meter);
    [0x2fbf5a, 0xff3b2e].forEach((color, i) => {
      stationRod(root, [0.028, 0.03, 0.014], [cx + 0.06 + i * 0.1, 1.65, d + 0.006], 'chrome', 0xb9bdb8, [Math.PI / 2, 0, 0], 24);
      stationMesh(root, new THREE.SphereGeometry(0.02, 18, 12), [cx + 0.06 + i * 0.1, 1.65, d + 0.012], 'paint', i ? 0x5a1a14 : 0x1f7a3c);
    });
    const label = stationCanvasTexture((g, W, H) => {
      g.fillStyle = '#f1ecdc'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#24282c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(H * 0.62)}px sans-serif`; g.fillText(`${title}盤`, W / 2, H * 0.54);
    }, 320, 0.34, 0.1);
    const name = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.1), new THREE.MeshStandardMaterial({ map: label, roughness: 0.6 }));
    name.position.set(cx, 1.89, d + 0.0025);
    root.add(name);
    stationRod(root, [0.05, 0.05, 3 - h - 0.04], [cx, h + 0.04 + (3 - h - 0.04) / 2, d / 2], 'paint', 0x8b9294, null, 20); // 天井へ入る配線管
  });
}

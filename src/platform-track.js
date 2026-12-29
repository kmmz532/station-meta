// 線路・トンネルの口・ホームの柵・可動柵。線路は床より1.1 m下（道床の上面 -1.1、レールの上面 -0.95）。
// 電車が止まる範囲は x -5.8〜13.8、z -39.3〜-35.9。扉の中心は x -4.2 と 12.2（ホーム側）。

const PLATFORM_TRACK = Object.freeze({
  edge: -35.75,     // ホームの線路側の縁
  trackZ: -37.6,    // 線路の中心
  bed: -1.1,        // 道床の上面
  mouthX: 15,       // トンネルの口（ホームの東西の壁）
  endX: 46,         // 奥の黒い壁
  mouthZ0: -40.2,   // 口の北の縁
  mouthZ1: -35.0,   // 口の南の縁
  mouthTop: 4.4     // 口の上の縁
});

function stationBuildPlatformTrack(context) {
  const o = context.objects;
  const { edge, trackZ, bed, mouthX, endX, mouthZ0, mouthZ1, mouthTop } = PLATFORM_TRACK;
  const span = endX * 2; // 東西 92 m の線路

  // 道床（砂利）。ホームの縁の外、東西とも奥の黒い壁まで
  o.addBox({ size: [span, 1.2, 4.85], position: [0, bed - 0.6, (edge - 40.6) / 2], surface: 'gravel', color: 0x6f6c66 });
  // レールと枕木。レールは床より1.1 m下の道床に乗る
  [-0.75, 0.75].forEach((dz) => {
    o.addBox({ size: [span, 0.15, 0.1], position: [0, -1.025, trackZ + dz], surface: 'plaster', color: 0xe2e4e6, collider: false });
  });
  for (let x = -endX + 0.5; x < endX; x += 1) {
    o.addBox({ size: [0.22, 0.1, 2.6], position: [x, -1.05, trackZ], surface: 'wood', color: 0xa07a52, collider: false });
  }

  // トンネルの口（東西）。床・壁・天井のある通路を、口の外へ 31 m 続ける。ホームの壁（厚み 0.2 m）の外から始め、面を重ねない
  const wallT = 0.2, zIn = mouthZ1 - mouthZ0; // 口の幅 5.2 m
  for (const side of [-1, 1]) {
    const x0 = mouthX + wallT, len = endX - x0, cx = side * (x0 + endX) / 2;
    const wallH = mouthTop + 0.2 - bed; // 壁の上端は天井の上面まで
    // 側壁。内側の面が口の縁と揃う
    [mouthZ0 - 0.1, mouthZ1 + 0.1].forEach((z) => {
      o.addBox({ size: [len, wallH, 0.2], position: [cx, bed + wallH / 2, z], surface: 'concrete', color: 0x8d8b84 });
    });
    // 天井。側壁の内側に収める
    o.addBox({ size: [len, 0.2, zIn], position: [cx, mouthTop + 0.1, trackZ], surface: 'ceiling', color: 0x77756f });
    // 奥の黒い壁。背景が透けないよう、通路を閉じる
    o.addBox({ size: [0.2, wallH, zIn + 0.4], position: [side * (endX + 0.1), bed + wallH / 2, trackZ], surface: 'plaster', color: 0x111113 });
    // 口の枠。壁の口の縁に沿う柱と、上の横木
    const frameX = side * (mouthX + 0.1);
    [mouthZ0 + 0.1, mouthZ1 - 0.1].forEach((z) => {
      o.addBox({ size: [wallT, mouthTop - bed, 0.2], position: [frameX, (bed + mouthTop) / 2, z], surface: 'steel', color: 0x7d8387 });
    });
    o.addBox({ size: [wallT, 0.25, zIn - 0.4], position: [frameX, mouthTop - 0.125, trackZ], surface: 'steel', color: 0x7d8387 });
    // 口の近くの照明（壁と分かる程度の明るさ）
    stationLamp(context, [side * 18, mouthTop, trackZ], { size: [1.0, 0.05, 0.5], color: 0xfff1d6, intensity: 2, distance: 9 });
  }

  stationBuildPlatformFence(context);
}

// 線路側の縁の柵。枠と縦の棒（25 cm おき）。扉の所（ホームの扉 2 つと階段）は空ける
function stationBuildPlatformFence(context) {
  const o = context.objects;
  const { edge } = PLATFORM_TRACK;
  const z = edge + 0.1; // 縁の内側（ホームの上）
  const segments = [[-15, -5.0], [-3.4, 6.5], [9.5, 11.4], [13.0, 15]];
  segments.forEach(([x0, x1]) => {
    const len = x1 - x0, cx = (x0 + x1) / 2;
    o.addBox({ size: [len, 0.06, 0.08], position: [cx, 0.97, z], surface: 'steel', color: 0xb9bcc0 });  // 上の手すり
    o.addBox({ size: [len, 0.06, 0.08], position: [cx, 0.09, z], surface: 'steel', color: 0xb9bcc0 });  // 下の枠
    const n = Math.round(len / 0.25);
    for (let i = 0; i <= n; i += 1) {
      o.addBox({ size: [0.04, 0.94, 0.04], position: [x0 + (len * i) / n, 0.47, z], surface: 'steel', color: 0xb9bcc0 });
    }
  });

  // 可動柵（左右に開く）。閉じている間は通れない
  const { Door, DoorView } = Metaroom;
  const trainOf = (world) => world.object('platform.train')?.state ?? {};
  const view = (door) => new DoorView(door, { style: 'double', surface: 'steel', color: 0xc9ced3, window: true, wall: 0.1 });
  const place = (id, door, position, label) => {
    context.entities.place(id, door, { position, view: view(door), label, prompts: () => !door.state.open });
  };
  // 扉の前（電車の扉の中心）
  const westGate = new Door({ width: 1.6, height: 1.1, thickness: 0.1, locked: (world) => (trainOf(world).arrived ? null : '電車が来るまで開きません') });
  place('platform.gate.west', westGate, [-4.2, 0, z], '可動柵');
  const eastGate = new Door({ width: 1.6, height: 1.1, thickness: 0.1, locked: (world) => (trainOf(world).arrived ? null : '電車が来るまで開きません') });
  place('platform.gate.east', eastGate, [12.2, 0, z], '可動柵');
  // 階段の前。階段の一番下（床より1.1 m下）に立てる
  const stairGate = new Door({ width: 3, height: 1.1, thickness: 0.1, locked: (world) => (trainOf(world).departed ? null : '電車が出るまで、線路には下りられません') });
  place('platform.gate.stairs', stairGate, [8, -1.1, -35.7], '階段の柵');
}

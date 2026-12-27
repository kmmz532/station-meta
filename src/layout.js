// 駅の構造・照明・置物。単位はm。床の高さは0、y は上向き、z は改札から機械室の奥へ向かう（改札側が +z）。
// ホーム: x -8..8, z 0..12 ／ 改札: z -10..0 ／ 駅務室(西)・機械室(東): z -22..-10 ／ 出口の通路: z -30..-22
function stationLayout(context, api) {
  const o = context.objects;
  const H = 3; // 天井の高さ（壁の高さ）
  const THREE = Metaroom.THREE;

  const box = (size, position, surface = 'wall', extra = {}) => o.addBox({ size, position, surface, color: 0xc4cbc2, ...extra });
  // x 方向の壁（z の範囲）
  const wallZ = (x, z1, z2) => box([0.3, H, z2 - z1], [x, H / 2, (z1 + z2) / 2]);
  // z 方向の壁（x の範囲）
  const wallX = (z, x1, x2) => box([x2 - x1, H, 0.3], [(x1 + x2) / 2, H / 2, z]);
  const ceiling = (x1, x2, z1, z2) => box([x2 - x1, 0.2, z2 - z1], [(x1 + x2) / 2, H + 0.1, (z1 + z2) / 2], 'ceiling', { collider: false });
  const floor = (x1, x2, z1, z2, surface) => box([x2 - x1, 0.2, z2 - z1], [(x1 + x2) / 2, -0.1, (z1 + z2) / 2], surface, { collider: false });
  const lintel = (x1, x2, z) => box([x2 - x1, H - 2.1, 0.3], [(x1 + x2) / 2, 2.1 + (H - 2.1) / 2, z]);
  const sign = (text, position, extra = {}) => o.addText(text, { position, wall: true, color: '#f4f1e8', background: 'rgba(20,28,40,0.85)', ...extra });

  // 照明（emergency は赤みのある暗い光。電源が入ると点く）
  api.lights = [];
  const lamp = (position, emergency = true) => {
    const light = o.addLight({ position, color: emergency ? 0xff6b4a : 0xfff1d6, intensity: emergency ? 1.2 : 0, distance: 16 });
    light.emergency = emergency;
    api.lights.push(light);
    // 天井の照明器具（白い板と枠）
    box([1.3, 0.06, 0.45], [position[0], 2.94, position[2]], 'panel', { collider: false, color: 0xd9dcd6 });
    box([1.1, 0.02, 0.28], [position[0], 2.9, position[2]], 'panel', { collider: false, color: emergency ? 0xff8a6a : 0xfff4dc });
    return light;
  };
  o.addLight({ type: 'ambient', intensity: 0.6, color: 0x9aa6c0 });

  // ---- ホーム（x -8..8, z 0..12）----
  o.addBox({ size: [16, 1.3, 12], position: [0, -0.65, 6], surface: 'tile' });
  box([0.6, 0.02, 12], [7.1, 0.01, 6], 'tactileBars', { collider: false }); // 線路側の点字ブロック
  // 線路（床の0より低い。端は見えない柵で止める）
  box([6, 0.2, 80], [11, -1.2, 0], 'gravel', { collider: false });
  box([0.12, 0.12, 80], [10.2, -1.05, 0], 'steel', { collider: false });
  box([0.12, 0.12, 80], [11.8, -1.05, 0], 'steel', { collider: false });
  // 線路側の見えない柵（当たり判定だけ残す）
  const fence = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.5, 12), new THREE.MeshBasicMaterial({ visible: false }));
  fence.position.set(8.1, 1.25, 6);
  o.addCollider(fence);
  wallZ(-8, 0, 12);
  wallX(12, -8, 8);
  ceiling(-8, 8, 0, 12);
  o.addBox({ size: [1.4, 0.45, 0.6], position: [-5, 0.225, 9], surface: 'wood', seat: true });
  o.addBox({ size: [1.4, 0.45, 0.6], position: [5, 0.225, 9], surface: 'wood', seat: true });
  o.addBox({ size: [0.4, 2.6, 0.4], position: [-6.6, 1.3, 3], surface: 'metal', color: 0x2d4a6b });
  sign('米田', [-6.6, 2.8, 3], { width: 0.9, height: 0.4, color: '#ffffff', background: '#1e4f7a' });
  o.addBox({ size: [0.9, 1.8, 0.7], position: [6.6, 0.9, 2.4], surface: 'steel', color: 0x9aa4ad });
  sign('飲料\n停止中', [6.6, 1.5, 2.0], { width: 0.6, height: 0.4, background: 'rgba(0,0,0,0.7)' });
  // 発車案内（終電の時刻がここにある）
  sign('発車案内\n22:52  ゆりヶ丘行き  済\n23:20  若葉行き  済\n最終 23:48  ゆりヶ丘行き', [-7.8, 1.9, 6], {
    width: 2.9, height: 1.3, color: '#ffe9a6', background: 'rgba(12,16,22,0.95)'
  });
  // 駅係員のメモ（ベンチの上）
  o.addBox({ size: [0.3, 0.01, 0.4], position: [5, 0.46, 9], surface: 'paper', color: 0xf3efe0,
    interact: { verb: '読む', name: '係員のメモ', run: () => api.showHint() } });
  lamp([-4, 2.8, 6]);
  lamp([4, 2.8, 6]);

  // ---- 改札階（x -8..8, z -10..0）----
  floor(-8, 8, -10, 0, 'floorTile');
  ceiling(-8, 8, -10, 0);
  wallZ(-8, -10, 0);
  wallZ(8, -10, 0);
  wallX(-10, -8, -5); // 駅務室の出入口（x -5..-3）
  wallX(-10, -3, 3); // 機械室の出入口（x 3..5）の西側
  wallX(-10, 5, 8);
  lintel(-5, -3, -10);
  lintel(3, 5, -10);
  wallX(0, -8, -1.2); // 改札（x -1.2..1.2）の西側
  wallX(0, 1.2, 8);
  lintel(-1.2, 1.2, 0);
  // 券売機（故障中の表示）
  o.addBox({ size: [0.9, 1.9, 0.7], position: [-6.5, 0.95, -3], surface: 'steel', color: 0x7c8794,
    interact: { verb: '操作する', name: '券売機', run: () => api.toast('券売機は停止しています。払い戻しボタンは反応しません。') } });
  sign('券売機\n故障中', [-6.5, 2.1, -3], { width: 0.7, height: 0.4, background: 'rgba(0,0,0,0.7)' });
  // 路線図（終点から数えると米田は4番目）
  sign('米田線 路線図\n\nゆりヶ丘（終点）\n― 若葉 ― 青柳 ― 米田\n― 中野橋 ― 東大橋 ― 駅前（始発）', [7.8, 1.8, -5], {
    width: 2.2, height: 1.6, color: '#eaf6ff', background: 'rgba(12,20,34,0.95)'
  });
  o.addBox({ size: [1.6, 0.45, 0.5], position: [-2, 0.225, -6], surface: 'wood', seat: true });
  o.addBox({ size: [1.6, 0.45, 0.5], position: [2, 0.225, -6], surface: 'wood', seat: true });
  o.addBox({ size: [0.3, 0.9, 0.3], position: [6, 0.45, -8], surface: 'concrete', color: 0xb8b2a6 });
  lamp([-4, 2.8, -5]);
  lamp([4, 2.8, -5]);
  o.addCylinder({ radius: 0.13, height: 0.6, position: [7.7, 0.7, -8.5], surface: 'steel', color: 0xc0242c,
    interact: { verb: '調べる', name: '消火器', run: () => api.toast('消火器。使い方は側面に書いてある。') } });

  // ---- 駅務室（x -8..0, z -22..-10）----
  floor(-8, 0, -22, -10, 'concrete');
  ceiling(-8, 0, -22, -10);
  wallZ(-8, -22, -10);
  wallX(-22, -8, 0);
  o.addBox({ size: [1.6, 0.8, 0.7], position: [-6, 0.4, -14.5], surface: 'wood', color: 0x7a5a3a });
  o.addBox({ size: [0.5, 0.45, 0.5], position: [-6, 0.225, -13.2], surface: 'cloth', color: 0x3b4a5a, seat: true });
  sign('掲示\n金庫の暗証番号は、路線図で米田駅の番号を数え、\n続けて最終列車の分を読みます。', [-7.82, 1.9, -16], {
    width: 2.2, height: 1.2, color: '#f2efe4', background: 'rgba(60,40,20,0.9)'
  });
  lamp([-4, 2.8, -16]);

  // ---- 機械室（x 0..8, z -22..-10）----
  floor(0, 8, -22, -10, 'concrete');
  ceiling(0, 8, -22, -10);
  wallZ(8, -22, -10);
  wallZ(0, -22, -10); // 駅務室と機械室の境
  wallX(-22, 0, 3); // 非常口（x 3..5）の西側
  wallX(-22, 5, 8);
  lintel(3, 5, -22);
  // 配管の柱
  o.addCylinder({ radius: 0.25, height: 3, position: [2, 1.5, -12], surface: 'rust', color: 0x7a5a40 });
  o.addCylinder({ radius: 0.3, height: 3, position: [2.2, 1.5, -20], surface: 'rust', color: 0x5f5a52 });
  sign('点検記録（前回）\n投入順　2 → 3 → 1\n各ブレーカーの番号を確認すること', [0.15, 1.9, -15], {
    width: 1.9, height: 0.9, color: '#f4f0df', background: 'rgba(30,30,30,0.9)'
  });
  lamp([4, 2.8, -16]);

  // ---- 出口の通路（x 2..6, z -30..-22）----
  box([4, 0.2, 8], [4, -0.1, -26], 'concrete', { collider: false });
  wallZ(2, -30, -22);
  wallZ(6, -30, -22);
  wallX(-30, 2, 6);
  sign('出口 ↑', [4, 2.5, -29.8], { width: 0.9, height: 0.35, background: '#1f7a3a', color: '#ffffff' });
  const exitLight = o.addLight({ position: [4, 2.6, -26], color: 0xe8f4ff, intensity: 1.1, distance: 14 });
  exitLight.emergency = false;
}

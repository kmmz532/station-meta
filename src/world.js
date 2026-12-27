// 駅の形と置き物（壁・床・天井・明かり・掲示・装置）。
// 座標の原点はホームの中央。+z が線路と反対側（ホームの奥の壁）、-z が改札・事務室の方向。
window.Station = window.Station || {};
window.Station.buildWorld = function (context, api) {
  const { THREE } = Metaroom;
  const scene = context.render.scene;
  const P = api.P;
  const H = 2.6; // 天井の高さ（m）
  const T_ = window.Station.textures;

  const mats = window.Station.createMaterials(THREE);
  // 線路の奥は暗く沈める（白く飛ばないよう、背景と霧を同じ暗い色にする）
  scene.background = new THREE.Color(0x07090d);
  scene.fog = new THREE.Fog(0x07090d, 16, 42);

  // 面（床・天井）。当たり判定は要らない
  function plane(w, d, mat, x, y, z, rotX = -Math.PI / 2) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = rotX;
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  }

  // 壁：テクスチャつきの箱に当たり判定を付ける。下に巾木を付ける
  function wallBox(x, z, sx, sz, len) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, H, sz), mats.wall(len, H));
    mesh.position.set(x, H / 2, z);
    scene.add(mesh);
    context.objects.addCollider(mesh);
    const base = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.02, 0.12, sz + 0.02), mats.paint(0x4d4f55));
    base.position.set(x, 0.06, z);
    scene.add(base);
    return mesh;
  }
  function wallX(x, z0, z1) {
    const len = Math.abs(z1 - z0);
    wallBox(x, (z0 + z1) / 2, 0.2, len, len);
  }
  function wallZ(z, x0, x1) {
    const len = Math.abs(x1 - x0);
    wallBox((x0 + x1) / 2, z, len, 0.2, len);
  }

  // ---- 床・天井・線路 ----
  plane(14, 26, mats.floor(14, 26), 0, 0, -7);
  plane(14, 26, mats.ceiling(14, 26), 0, H, -7, Math.PI / 2);
  // 線路側（ホームの外）：砕石と枕木、レール
  plane(16, 60, mats.ballast(16, 60), 10, -0.03, 0);
  const rail = (x) => {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 60), mats.metal(0x9aa0a6));
    r.position.set(x, 0.04, 0);
    scene.add(r);
  };
  rail(6.6); rail(8.4);
  for (let z = -29; z <= 29; z += 0.6) {
    const sleeper = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 0.22), mats.wood(0x4a3424));
    sleeper.position.set(7.5, -0.005, z);
    scene.add(sleeper);
  }
  // ホームの縁：点字ブロックと黄色い線（縁の高さは床から 1.1 m を越えないよう、ホームは 0.9 m 程度に抑える）
  const tactile = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.01, 10), mats.tactile(10));
  tactile.position.set(4.75, 0.005, 0);
  scene.add(tactile);

  // ---- 壁（3つのエリアと通路） ----
  // ホーム: x -5..5 / z -5..5。奥の壁は z=5、線路側（x=5）は開いている
  wallZ(5, -5, 5);
  wallX(-5, -5, 5);
  // ホームと改札の境（z=-5）。中央 2.4 m が扉
  wallZ(-5, -5, -1.2);
  wallZ(-5, 1.2, 5);
  // 改札: x -5..5 / z -13..-5
  wallX(-5, -13, -10);  // 事務室との境（z -10..-8 が扉）
  wallX(-5, -8, -5);
  wallX(5, -13, -5);
  wallZ(-13, -5, -1.2); // 出口との境（中央が非常シャッター）
  wallZ(-13, 1.2, 5);
  // 事務室: x -12..-5 / z -13..-5
  wallX(-12, -13, -5);
  wallZ(-5, -12, -5);
  wallZ(-13, -12, -5);
  // 出口の通路: x -2..2 / z -13..-19
  wallX(-2, -19, -13);
  wallX(2, -19, -13);
  wallZ(-19, -2, 2);

  // ---- 明かり（場所ごとに色を変える） ----
  context.objects.addLight({ position: [0, 2.3, 1], color: 0xffe8c0, intensity: 1.2, distance: 9 });
  context.objects.addLight({ position: [-3, 2.3, -2], color: 0xffe8c0, intensity: 0.9, distance: 8 });
  context.objects.addLight({ position: [0, 2.3, -9], color: 0xd9f0ff, intensity: 0.9, distance: 9 });
  context.objects.addLight({ position: [-8.5, 2.2, -9], color: 0xffc070, intensity: 0.5, distance: 6 });
  context.objects.addLight({ position: [0, 2.2, -16.5], color: 0xffffff, intensity: 0.0, distance: 8 }); // 出口（シャッターが開くと点く）
  const exitLight = new THREE.PointLight(0xfff4d0, 0, 9);
  exitLight.position.set(0, 2.2, -16.5);
  scene.add(exitLight);

  // ---- 掲示・看板 ----
  function poster(canvas, x, y, z, w, h, facing, onClick, label) {
    const tex = new THREE.CanvasTexture(canvas);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
    mesh.position.set(x, y, z);
    mesh.rotation.y = facing;
    scene.add(mesh);
    context.objects.addInteractable(mesh, { verb: label, run: onClick });
    return mesh;
  }
  // 見えない当たり用の板（操作の位置をはっきりさせるため）
  function hit(w, h, d, x, y, z, verb, run) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    mesh.position.set(x, y, z);
    scene.add(mesh);
    context.objects.addInteractable(mesh, { verb, run });
    return mesh;
  }
  // 看板（駅名）
  const nameCanvas = T_.sign('米田（めた）駅', '#1d3a5c', '#ffffff');
  poster(nameCanvas, 0, 2.2, 4.9, 2.4, 0.7, Math.PI, () => api.toast('米田（めた）駅。終電のあとの、駅の名前。'), '見る');
  const exitSign = T_.sign('地上 出口', '#0f6b3f', '#ffffff');
  poster(exitSign, 0, 2.2, -12.9, 2.0, 0.6, 0, () => api.toast('出口の表示は、点いていない。'), '見る');

  poster(T_.routeMap(), -4.88, 1.45, 0.4, 1.0, 1.5, Math.PI / 2,
    () => api.toast('路線図。駅には、始発から順に番号がついている。'), '見る');
  poster(T_.timetable(), -4.88, 1.45, -2.2, 1.0, 1.5, Math.PI / 2,
    () => api.toast('時刻表。最終の列車に印がついている。'), '見る');
  poster(T_.notice(), 4.88, 1.5, -7.4, 1.0, 1.0, -Math.PI / 2,
    () => api.toast('非常時のご案内。駅員が戻るまで待つように書いてある。'), '読む');

  // ---- ホームの置き物 ----
  context.objects.addBox({
    size: [1.8, 0.45, 0.5], position: [-3.5, 0.225, 1.8], color: 0x5b4636, seat: true,
  });
  // 忘れ物箱（鍵はこの上に置いてある）
  context.objects.addBox({ size: [0.9, 0.8, 0.5], position: [4.2, 0.4, 2.2], color: 0x8b6b3d, collider: { top: true } });

  // 改札の機械
  context.objects.addBox({
    size: [0.7, 1.8, 0.6], position: [4.3, 0.9, -11], color: 0x3c4a5a,
    interact: { verb: '見る', run: () => api.toast('券売機の画面は消えている。') },
  });
  context.objects.addBox({
    size: [0.5, 0.3, 0.3], position: [-3, 2.3, -12.7], color: 0x222222,
    interact: { verb: '聞く', run: () => api.toast('放送: ただいま、終電は運転を終了しました。') },
  });

  // ---- 謎の装置（すべて駅の中の物。操作は近づいて行う） ----
  const toast = (text) => context.ui.showToast(text);
  // 駅の設備に合わせた表示面（ホログラム調にしない。不透明な金属の盤）
  const screenAt = (position, rotationY, width, height) => Metaroom.createScreen({
    group: scene, hooks: context.hooks, position, rotationY, width, height, sides: 'front',
    background: '#23292f', accent: '#b9b4a6', opacity: 1,
  });

  // 暗証番号の機械（ホーム側の扉の横）。ボタンは画面に並べる
  const keypad = new P.Keypad();
  const keypadScreen = screenAt([2.2, 1.4, -4.84], 0, 0.6, 0.8);
  context.entities.place('keypad', keypad, {
    position: [2.2, 1.2, -4.9], view: new P.KeypadView(keypad), prompts: false,
    onChange: (obj) => api.drawKeypad(keypadScreen, obj.state),
  });
  api.drawKeypad(keypadScreen, keypad.state);

  // 改札の時計（針は状態で回る）と、その下の合わせ画面
  const clock = new P.Clock();
  context.entities.place('clock', clock, {
    position: [-4.82, 1.9, -6.5], yaw: Math.PI / 2, view: new P.ClockView(clock), prompts: false,
    onChange: (obj) => api.drawClock(clockScreen, obj.state),
  });
  const clockScreen = screenAt([-4.84, 1.05, -6.5], Math.PI / 2, 0.7, 0.42);
  api.drawClock(clockScreen, clock.state);

  // 扉（ホーム→改札、改札→事務室、改札→出口）。近づいて E で開閉する
  const door1 = new P.Door();
  context.entities.place('door1', door1, {
    position: [0, 0, -5], state: { open: false, need: 'keypad.solved', axis: 'z' },
    view: new P.DoorView(door1, 0x6b4a2d, 'z'), prompts: false,
  });
  hit(2.4, 2.6, 0.4, 0, 1.3, -5, '開ける', () => api.useDoor('door1', '暗証番号の機械で、まず解錠する。'));

  const door2 = new P.Door();
  context.entities.place('door2', door2, {
    position: [-5, 0, -9], state: { open: false, need: 'clock.solved', axis: 'x' },
    view: new P.DoorView(door2, 0x4f5b66, 'x'), prompts: false,
  });
  hit(0.4, 2.6, 2.4, -5, 1.3, -9, '開ける', () => api.useDoor('door2', '扉に鍵穴はない。改札の時計が止まっている。'));

  // 事務室の棚（鍵を持っていると開く）
  const cabinet = new P.Cabinet();
  context.entities.place('cabinet', cabinet, {
    position: [-11.6, 1.0, -9], yaw: Math.PI / 2, view: new P.CabinetView(cabinet), prompts: false,
  });
  context.objects.addBox({ size: [0.5, 2.0, 0.9], position: [-11.6, 1.0, -9], color: 0x5b6a78, collider: false });
  hit(0.6, 2.0, 1.0, -11.3, 1.0, -9, '開ける', () => api.act('cabinet', 'open', undefined, '棚が開いた。中に日誌がある。', 'open'));

  // 日誌（棚が開くと机の上に現れる。近づいて読める）
  const diaryMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.8), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(T_.diary()), roughness: 0.9 }));
  diaryMesh.rotation.x = -Math.PI / 2;
  diaryMesh.position.set(-8.4, 0.83, -7.1);
  diaryMesh.visible = false;
  scene.add(diaryMesh);
  api.diaryMesh = diaryMesh;

  // 机と電話（駅員室の電話。受話器を取ると案内が流れる）
  context.objects.addBox({ size: [1.6, 0.8, 0.8], position: [-8.4, 0.4, -7.0], color: 0x6b5238 });
  const phone = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.2), new THREE.MeshStandardMaterial({ color: 0x222428, roughness: 0.5 }));
  phone.position.set(-9.1, 0.86, -6.6);
  scene.add(phone);
  const phoneHit = hit(0.5, 0.3, 0.4, -9.1, 0.95, -6.6, '受話器を取る', () => api.callPhone());
  void phoneHit;

  // 分電盤（事務室の奥の壁）。レバーは3本、順番どおりに入れる
  const breakers = new P.Breakers();
  context.entities.place('breakers', breakers, {
    position: [-8, 1.5, -12.86], view: new P.BreakersView(breakers), prompts: false,
    onChange: (obj) => api.onBreakers(obj),
  });
  [0, 1, 2].forEach((i) => {
    hit(0.2, 0.3, 0.2, -8.32 + i * 0.32, 1.37, -12.8, '入れる', () => api.flip(i));
  });

  // 非常シャッター（改札の奥）
  const shutter = new P.Door();
  context.entities.place('shutter', shutter, {
    position: [0, 0, -13], state: { open: false, need: 'breakers.solved', axis: 'z' },
    view: new P.DoorView(shutter, 0x9aa3ad, 'z'), prompts: false,
  });
  hit(2.4, 2.6, 0.4, 0, 1.3, -13, '上げる', () => api.useDoor('shutter', 'シャッターは、分電盤の電源が入るまで上がらない。'));

  // 出口の表示（終わりの場面）。結果は画面に出る
  const endScreen = screenAt([0, 1.5, -18.8], 0, 1.8, 1.0);
  api.endScreen = endScreen;
  api.drawEnd(endScreen, null);

  // 出口（状態を共有する。見た目はない）
  const exit = new P.Exit();
  context.entities.place('exit', exit, {
    position: [0, 0, -16], view: new P.EmptyView(exit), prompts: false,
    onChange: (obj) => api.onExit(obj),
  });

  // 鍵（持てる物）
  const keyItem = new P.KeyItem();
  context.entities.place('keyItem', keyItem, {
    position: [4.2, 0.85, 2.2], view: new P.KeyItemView(keyItem),
  });

  // 特別な場面：通過する列車（ホームの横を走る）
  const train = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.0, 22), new THREE.MeshLambertMaterial({ color: 0x9aa7b6 }));
  body.position.y = 1.9;
  train.add(body);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.5, 22.02), new THREE.MeshLambertMaterial({ color: 0x1d3a5c }));
  stripe.position.y = 1.0;
  train.add(stripe);
  const windows = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.9, 20), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
  windows.position.y = 2.6;
  train.add(windows);
  train.position.set(7.8, 0, 0);
  train.visible = false;
  scene.add(train);

  const props = window.Station.addProps(context, THREE, mats);
  return { train, flash: exitLight, shutter, exitLight, props, diaryMesh, endScreen };
};

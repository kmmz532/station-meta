// 駅の形と置き物（壁・床・天井・明かり・掲示・装置）。
// 座標の原点はホームの中央。+z が線路と反対側（ホームの奥の壁）、-z が改札・事務室の方向。
window.Station = window.Station || {};
window.Station.buildWorld = function (context, api) {
  const { THREE } = Metaroom;
  const scene = context.render.scene;
  const P = api.P;
  const H = 2.6; // 天井の高さ（m）
  const T_ = window.Station.textures;

  // ---- 材質 ----
  const wallTex = new THREE.CanvasTexture(T_.wallTiles('#d9d4c4', '#b9b3a1'));
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  wallTex.repeat.set(2, 1);
  const floorTex = new THREE.CanvasTexture(T_.floorTiles('#5d6068', '#43464d'));
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(6, 6);
  const wallMat = new THREE.MeshLambertMaterial({ map: wallTex, color: 0xffffff });
  const floorMat = new THREE.MeshLambertMaterial({ map: floorTex, color: 0xffffff });
  const ceilMat = new THREE.MeshLambertMaterial({ color: 0x23262d });

  function plane(w, d, mat, x, y, z, rotX = -Math.PI / 2) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = rotX;
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  }

  // 壁は当たり判定つきの箱（壁紙の質感は別の薄い面で重ねる）
  function wallX(x, z0, z1, color = 0xd9d4c4) {
    const len = Math.abs(z1 - z0);
    const z = (z0 + z1) / 2;
    context.objects.addBox({ size: [0.2, H, len], position: [x, H / 2, z], color });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(len, H), wallMat);
    face.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    face.position.set(x + (x < 0 ? 0.11 : -0.11), H / 2, z);
    scene.add(face);
  }
  function wallZ(z, x0, x1, color = 0xd9d4c4) {
    const len = Math.abs(x1 - x0);
    const x = (x0 + x1) / 2;
    context.objects.addBox({ size: [len, H, 0.2], position: [x, H / 2, z], color });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(len, H), wallMat);
    face.rotation.y = z > -6 ? Math.PI : 0; // 面は部屋の内側（点の方向）に向ける
    face.position.set(x, H / 2, z + (z > -6 ? -0.11 : 0.11));
    scene.add(face);
  }

  // ---- 床・天井・線路の下地 ----
  plane(14, 26, floorMat, 0, 0, -7);            // 室内の床（ホーム・改札・事務室・通路）
  plane(14, 26, ceilMat, 0, H, -7, Math.PI / 2); // 天井
  plane(40, 60, new THREE.MeshLambertMaterial({ color: 0x14161b }), 10, -0.02, 0); // 線路の下の暗い地面
  // ホームの縁の黄色い線
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 10), new THREE.MeshLambertMaterial({ color: 0xe0b200 }));
  edge.position.set(4.85, 0.01, 0);
  scene.add(edge);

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
  poster(nameCanvas, 0, 2.2, 4.9, 2.4, 0.7, Math.PI, () => api.toastImage('米田（めた）駅', nameCanvas), '見る');
  const exitSign = T_.sign('地上 出口', '#0f6b3f', '#ffffff');
  poster(exitSign, 0, 2.2, -12.9, 2.0, 0.6, 0, () => api.toast('出口の表示は、点いていない。'), '見る');

  poster(T_.routeMap(), -4.88, 1.45, 0.4, 1.0, 1.5, Math.PI / 2,
    () => api.toastImage('白樺線 路線図', T_.routeMap()), '見る');
  poster(T_.timetable(), -4.88, 1.45, -2.2, 1.0, 1.5, Math.PI / 2,
    () => api.toastImage('米田駅 発車時刻', T_.timetable()), '見る');
  poster(T_.notice(), 4.88, 1.5, -7.4, 1.0, 1.0, -Math.PI / 2,
    () => api.toastImage('非常時のご案内', T_.notice()), '読む');

  // ---- ホームの置き物 ----
  context.objects.addBox({
    size: [1.8, 0.45, 0.5], position: [-3.5, 0.225, 1.8], color: 0x5b4636, seat: true,
  });
  context.objects.addBox({
    size: [0.9, 0.8, 0.5], position: [4.2, 0.4, 2.2], color: 0x8b6b3d,
    interact: { verb: '開ける', run: () => api.act('keyItem', 'take', undefined, '忘れ物箱の中から、鍵を拾った。', 'ok') },
  });
  // 忘れ物箱の鍵（状態で見えたり消えたりする）
  const keyItem = new P.KeyItem();
  context.entities.place('keyItem', keyItem, {
    position: [4.2, 0.9, 2.2], view: new P.KeyItemView(keyItem), label: '鍵', prompts: false,
  });

  // 改札の機械
  context.objects.addBox({
    size: [0.7, 1.8, 0.6], position: [4.3, 0.9, -11], color: 0x3c4a5a,
    interact: { verb: '見る', run: () => api.toast('券売機の画面は消えている。') },
  });
  context.objects.addBox({
    size: [0.5, 0.3, 0.3], position: [-3, 2.3, -12.7], color: 0x222222,
    interact: { verb: '聞く', run: () => api.toast('放送: ただいま、終電は運転を終了しました。') },
  });

  // ---- 謎の装置 ----
  // 改札の時計（壁の右手前）
  const clock = new P.Clock();
  context.entities.place('clock', clock, {
    position: [-4.88, 1.6, -6.5], yaw: Math.PI / 2, view: new P.ClockView(clock), prompts: false,
  });
  hit(0.4, 0.8, 0.8, -4.7, 1.6, -6.5, '合わせる', () => api.openClock());

  // 暗証番号の機械（ホーム側の扉の横）
  const keypad = new P.Keypad();
  context.entities.place('keypad', keypad, {
    position: [2.2, 1.2, -4.9], view: new P.KeypadView(keypad), prompts: false,
    onChange: (obj) => api.onKeypad(obj),
  });
  hit(0.5, 0.6, 0.4, 2.2, 1.2, -4.85, '入力する', () => api.openKeypad());

  // 扉（ホーム→改札、改札→事務室、改札→出口）
  const door1 = new P.Door();
  context.entities.place('door1', door1, {
    position: [0, 0, -5], yaw: 0,
    state: { open: false, need: 'keypad.solved', axis: 'z' },
    view: new P.DoorView(door1, 0x6b4a2d, 'z'), prompts: false,
  });
  hit(2.4, 2.6, 0.4, 0, 1.3, -5, '開ける', () => api.useDoor('door1', '暗証番号の機械で、まず扉を解錠する。'));

  const door2 = new P.Door();
  context.entities.place('door2', door2, {
    position: [-5, 0, -9],
    state: { open: false, need: 'clock.solved', axis: 'x' },
    view: new P.DoorView(door2, 0x4f5b66, 'x'), prompts: false,
  });
  hit(0.4, 2.6, 2.4, -5, 1.3, -9, '開ける', () => api.useDoor('door2', '扉には鍵穴がない。改札の時計が止まっている。'));

  // 事務室の棚（鍵で開く）
  const cabinet = new P.Cabinet();
  context.entities.place('cabinet', cabinet, {
    position: [-11.6, 1.0, -9], yaw: Math.PI / 2, view: new P.CabinetView(cabinet), prompts: false,
  });
  context.objects.addBox({ size: [0.5, 2.0, 0.9], position: [-11.6, 1.0, -9], color: 0x5b6a78, collider: false });
  hit(0.6, 2.0, 1.0, -11.3, 1.0, -9, '開ける', () => api.openCabinet());

  // 分電盤（事務室の奥の壁）
  const breakers = new P.Breakers();
  context.entities.place('breakers', breakers, {
    position: [-8, 1.5, -12.86], view: new P.BreakersView(breakers), prompts: false,
    onChange: (obj) => api.onBreakers(obj),
  });
  [0, 1, 2].forEach((i) => {
    hit(0.14, 0.14, 0.14, -8.32 + i * 0.32, 1.28, -12.8, '入れる', () => api.flip(i));
  });

  // 非常シャッター（改札の奥）
  const shutter = new P.Door();
  context.entities.place('shutter', shutter, {
    position: [0, 0, -13],
    state: { open: false, need: 'breakers.solved', axis: 'z' },
    view: new P.DoorView(shutter, 0x9aa3ad, 'z'), prompts: false,
  });
  hit(2.4, 2.6, 0.4, 0, 1.3, -13, '上げる', () => api.useDoor('shutter', 'シャッターは、分電盤の電源が入るまで上がらない。'));

  // 出口（状態を共有する。見た目はない）
  const exit = new P.Exit();
  context.entities.place('exit', exit, {
    position: [0, 0, -16], view: new P.EmptyView(exit), prompts: false,
    onChange: (obj) => api.onExit(obj),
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

  return { train, flash: exitLight, shutter, exitLight };
};

// 放送室（謎6）。鉄の扉は放送室の鍵で開き、一度開けば鍵はいらない。
// 電気が来ていない間は、扉は開いても鉄琴と録音機は動かない（broadcast-desk.js）。
// 作った順は、扉と内装 → 鉄琴 → 録音機と判定 → 楽譜と完了 → 見た目。ここには部屋と扉と内装を書く。

const STATION_BROADCAST = Object.freeze({ x0: -13.2, x1: -7.2, z0: -26.2, z1: -20.4, cz: -23.6, height: 3.0 }); // 内側の壁面

function stationBroadcastDoorClasses() {
  const { Door, DoorView } = Metaroom;
  // 扉。放送室の鍵を持って開けば、以後は鍵がいらない（一度開いた扉は unlocked）
  class BroadcastDoor extends Door {
    static state = { open: false, unlocked: false };
    tick() {
      if (this.state.open) this.state.unlocked = true;
    }
  }
  return { BroadcastDoor, DoorView };
}

// 扉の鍵。放送室の鍵を持っていれば開く。違う鍵では開かない
function stationBroadcastDoorLock(world) {
  if (world.object('broadcast.door')?.state.unlocked) return null;
  const key = world.object('key.broadcast');
  if (key?.component(Metaroom.Holdable)?.state.heldBy) return null;
  return '鍵がかかっています。放送室の鍵を探してください';
}

function stationBuildBroadcastRoom(context, room, concourse) {
  const o = context.objects;
  const { THREE } = Metaroom;
  const { x0, x1, z0, z1, height, cz } = STATION_BROADCAST;
  const { BroadcastDoor, DoorView } = stationBroadcastDoorClasses();
  const { BroadcastDesk, DeskView } = stationBroadcastDeskClasses();

  // 扉: 出入口（東の壁・南寄り。concourse の開口部と同じ寸法・位置）
  const entry = concourse.doorways.west.find((d) => Math.abs(d.position[2] - cz) < 1);
  const door = new BroadcastDoor({ width: entry.width, height: entry.height, locked: stationBroadcastDoorLock });
  context.entities.place('broadcast.door', door, {
    position: entry.position,
    yaw: entry.yaw,
    view: new DoorView(door, { style: 'swing', surface: 'metal', color: 0x6d7379 }),
    label: '放送室の扉'
  });

  // 吸音板。南と北の壁に、布張りの板を並べる
  // 有孔板。穴の並びは絵で描き、木の細い枠で囲む
  const holes = stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#c9bd9c'; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 500; k++) { g.fillStyle = `rgba(${k % 2 ? '255,250,235' : '90,78,55'},0.06)`; g.fillRect((k * 197) % W, (k * 89) % H, 30 + k % 50, 2); }
    const step = W / 34;
    for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) {
      g.fillStyle = '#efe5c8'; g.beginPath(); g.arc(x, y + 1.5, step * 0.21, 0, 7); g.fill();
      g.fillStyle = '#3a3222'; g.beginPath(); g.arc(x, y, step * 0.2, 0, 7); g.fill();
    }
  }, 1024, 0.88, 0.78);
  const punched = new THREE.MeshStandardMaterial({ map: holes, roughness: 0.85 });
  const board = (x, y, z, yaw) => {
    const root = stationGroup(context, [x, y, z], yaw);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.78), punched);
    face.position.z = 0.04;
    root.add(face);
    stationFrame(null, { at: [0, 0, 0], size: [0.88, 0.78], bar: 0.02, depth: 0.052, kind: 'wood', color: 0x5b3b22, parent: root });
  };
  [-12.6, -11.6, -10.6, -9.6, -8.6].forEach((x) => (x === -8.6 ? [1.65] : [0.75, 1.65]).forEach((y) => board(x, y, z1, Math.PI)));
  [-12.2, -11.2, -10.2, -9.2, -8.2].forEach((x) => board(x, 2.2, z0, 0));

  // 放送卓の机（北の壁）。上の機械は broadcast-desk.js
  o.addBox({ size: [2.4, 0.05, 0.7], position: [-10.2, 0.755, z0 + 0.35], surface: 'wood', color: 0x7a4f2c });
  o.addBox({ size: [2.2, 0.09, 0.02], position: [-10.2, 0.685, z0 + 0.64], surface: 'wood', color: 0x5b3a20, collider: false });
  for (const x of [-11.36, -9.04]) o.addBox({ size: [0.07, 0.05, 0.68], position: [x, 0.03, z0 + 0.35], surface: 'wood', color: 0x3a2616, collider: false });
  [-11.36, -9.04].forEach((x) => o.addBox({ size: [0.05, 0.73, 0.66], position: [x, 0.365, z0 + 0.35], surface: 'wood', color: 0x5b3a20 }));
  o.addBox({ size: [2.27, 0.4, 0.03], position: [-10.2, 0.53, z0 + 0.06], surface: 'wood', color: 0x5b3a20, collider: false });
  // 鉄琴の当たり判定
  o.addBox({ size: [0.7, 0.8, 1.8], position: [-12.6, 0.4, cz], opacity: 0 });

  // 楽譜。鉄琴の上の壁に掛ける
  o.addBox({ size: [0.03, 0.72, 1.46], position: [x0 + 0.015, 1.95, cz], surface: 'wood', color: 0x5b3a20, collider: false });
  stationFrame(context, { at: [x0 + 0.03, 1.95, cz], yaw: Math.PI / 2, size: [1.39, 0.65], bar: 0.04, depth: 0.03, kind: 'wood', color: 0x7a5234 });
  stationPlane(context, { size: [1.38, 0.64], position: [x0 + 0.036, 1.95, cz], rotationY: Math.PI / 2, pixels: 1200, draw: (g, W, H) => stationDrawBroadcastScore(g, W, H) });

  // レコードと資料の棚（南東の隅）
  o.addBox({ size: [1.3, 0.9, 0.4], position: [-8.0, 0.45, z1 - 0.26], opacity: 0 });
  const cabinet = stationGroup(context, [-8.0, 0, z1 - 0.06], Math.PI); // +Z が北（部屋の中）
  stationPart(cabinet, [1.3, 0.03, 0.4], [0, 0.885, 0.2], 'wood', 0x8b5e34);
  stationPart(cabinet, [1.26, 0.78, 0.37], [0, 0.48, 0.19], 'wood', 0x5b3b22);
  stationPart(cabinet, [1.22, 0.09, 0.34], [0, 0.045, 0.18], 'wood', 0x3a2616);
  for (const s of [-1, 1]) {
    stationPart(cabinet, [0.6, 0.72, 0.016], [s * 0.31, 0.48, 0.382], 'wood', 0x7a5234);
    stationPart(cabinet, [0.46, 0.58, 0.01], [s * 0.31, 0.48, 0.39], 'wood', 0x8b5e34);
    stationTurned(cabinet, [[0.006, 0], [0.007, 0.012], [0.016, 0.02], [0.014, 0.03], [0, 0.032]], [s * 0.045, 0.52, 0.39], 'brass', 0xb8934e).rotation.x = Math.PI / 2;
  }
  // レコードと資料。背の高さと厚みを少しずつ変え、右端は倒して立てかける
  let shelfX = 0.6;
  for (let k = 0; k < 20; k++) {
    const thick = 0.02 + ((k * 7) % 4) * 0.008, high = 0.27 + ((k * 5) % 3) * 0.02, lean = k > 17 ? -0.22 : 0;
    stationPart(cabinet, [thick, high, 0.27], [shelfX - thick / 2 - (lean ? 0.035 : 0), 0.9 + high / 2 - (lean ? 0.004 : 0), 0.2], k % 4 ? 'paper' : 'cloth', [0x7a2e2a, 0x2c3f6e, 0xd9cfae, 0x2f6b3a, 0x3a3f43][(k * 3) % 5], [0, 0, lean]);
    shelfX -= thick + 0.004;
  }

  // 椅子（放送卓の右。座れる）
  o.addBox({ size: [0.46, 0.06, 0.46], position: [-8.5, 0.45, -25.3], surface: 'cloth', color: 0x3c4b5e, seat: { yaw: 0 } });
  o.addBox({ size: [0.46, 0.4, 0.05], position: [-8.5, 0.7, -25.52], surface: 'cloth', color: 0x3c4b5e, collider: false });
  o.addCylinder({ radius: 0.03, height: 0.4, position: [-8.5, 0.22, -25.3], surface: 'metal', collider: false });
  o.addCylinder({ radius: 0.22, height: 0.03, position: [-8.5, 0.015, -25.3], surface: 'metal', collider: false });

  // 卓と録音機、鉄琴は1つの物（放送卓）として置く。見た目の位置は broadcast-desk.js
  const desk = new BroadcastDesk();
  context.entities.place('broadcast.desk', desk, {
    position: STATION_BROADCAST_DESK,
    view: new DeskView(desk),
    label: '放送卓'
  });
  return { x0, x1, z0, z1, height, cz };
}

// 楽譜。6音を色の丸で示し、色の名前も添える（音が聞こえない人も解けるように）
function stationDrawBroadcastScore(g, W, H) {
  g.fillStyle = '#f4efe0';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#2d2a24';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${Math.round(H * 0.13)}px sans-serif`;
  g.fillText('発車の旋律（終わりの六音）', W / 2, H * 0.14);
  const colors = { 赤: '#c0392b', 黄: '#e0b020', 緑: '#2e8b57', 青: '#2f6fbf' };
  ['赤', '黄', '緑', '青', '緑', '黄'].forEach((name, k) => {
    const x = W * (0.115 + k * 0.154);
    g.fillStyle = colors[name];
    g.beginPath();
    g.arc(x, H * 0.47, H * 0.13, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2d2a24';
    g.fillText(name, x, H * 0.72);
  });
  g.font = `500 ${Math.round(H * 0.085)}px sans-serif`;
  g.fillText('はじめの三音と四音は、録音機で聞くこと', W / 2, H * 0.91);
  [-11.6, -8.7].forEach((x) => o.addBox({ size: [1.6, 0.9, 0.05], position: [x, 1.6, z1 - 0.025], surface: 'plaster', color: 0x8c8572 }));
const STATION_BROADCAST = Object.freeze({ x0: -13.2, x1: -7.2, z0: -26.2, z1: -20.4, cz: -23.6, height: 3.0 }); // 内側の壁面

function stationBroadcastDoorClasses() {
  const { Door, DoorView } = Metaroom;
  // 扉。放送室の鍵を持って開けば、以後は鍵がいらない（一度開いた扉は unlocked）
  class BroadcastDoor extends Door {
    static state = { open: false, unlocked: false };
    tick() {
      if (this.state.open) this.state.unlocked = true;
    }
  }
  return { BroadcastDoor, DoorView };
}

// 扉の鍵。放送室の鍵を持っていれば開く。違う鍵では開かない
function stationBroadcastDoorLock(world) {
  if (world.object('broadcast.door')?.state.unlocked) return null;
  const key = world.object('key.broadcast');
  if (key?.component(Metaroom.Holdable)?.state.heldBy) return null;
  return '鍵がかかっています。放送室の鍵を探してください';
}

function stationBuildBroadcastRoom(context, room, concourse) {
  const o = context.objects;
  const { THREE } = Metaroom;
  const { x0, x1, z0, z1, height, cz } = STATION_BROADCAST;
  const { BroadcastDoor, DoorView } = stationBroadcastDoorClasses();
  const { BroadcastDesk, DeskView } = stationBroadcastDeskClasses();

  // 扉: 出入口（東の壁・南寄り。concourse の開口部と同じ寸法・位置）
  const entry = concourse.doorways.west.find((d) => Math.abs(d.position[2] - cz) < 1);
  const door = new BroadcastDoor({ width: entry.width, height: entry.height, locked: stationBroadcastDoorLock });
  context.entities.place('broadcast.door', door, {
    position: entry.position,
    yaw: entry.yaw,
    view: new DoorView(door, { style: 'swing', surface: 'metal', color: 0x6d7379 }),
    label: '放送室の扉'
  });

  // 吸音板。南と北の壁に、布張りの板を並べる
  // 有孔板。穴の並びは絵で描き、木の細い枠で囲む
  const holes = stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#c9bd9c'; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 500; k++) { g.fillStyle = `rgba(${k % 2 ? '255,250,235' : '90,78,55'},0.06)`; g.fillRect((k * 197) % W, (k * 89) % H, 30 + k % 50, 2); }
    const step = W / 34;
    for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) {
      g.fillStyle = '#efe5c8'; g.beginPath(); g.arc(x, y + 1.5, step * 0.21, 0, 7); g.fill();
      g.fillStyle = '#3a3222'; g.beginPath(); g.arc(x, y, step * 0.2, 0, 7); g.fill();
    }
  }, 1024, 0.88, 0.78);
  const punched = new THREE.MeshStandardMaterial({ map: holes, roughness: 0.85 });
  const board = (x, y, z, yaw) => {
    const root = stationGroup(context, [x, y, z], yaw);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.78), punched);
    face.position.z = 0.04;
    root.add(face);
    stationFrame(null, { at: [0, 0, 0], size: [0.88, 0.78], bar: 0.02, depth: 0.052, kind: 'wood', color: 0x5b3b22, parent: root });
  };
  [-12.6, -11.6, -10.6, -9.6, -8.6].forEach((x) => (x === -8.6 ? [1.65] : [0.75, 1.65]).forEach((y) => board(x, y, z1, Math.PI)));
  [-12.2, -11.2, -10.2, -9.2, -8.2].forEach((x) => board(x, 2.2, z0, 0));

  // 放送卓の机（北の壁）。上の機械は broadcast-desk.js
  o.addBox({ size: [2.4, 0.05, 0.7], position: [-10.2, 0.755, z0 + 0.35], surface: 'wood', color: 0x7a4f2c });
  o.addBox({ size: [2.2, 0.09, 0.02], position: [-10.2, 0.685, z0 + 0.64], surface: 'wood', color: 0x5b3a20, collider: false });
  for (const x of [-11.36, -9.04]) o.addBox({ size: [0.07, 0.05, 0.68], position: [x, 0.03, z0 + 0.35], surface: 'wood', color: 0x3a2616, collider: false });
  [-11.36, -9.04].forEach((x) => o.addBox({ size: [0.05, 0.73, 0.66], position: [x, 0.365, z0 + 0.35], surface: 'wood', color: 0x5b3a20 }));
  o.addBox({ size: [2.27, 0.4, 0.03], position: [-10.2, 0.53, z0 + 0.06], surface: 'wood', color: 0x5b3a20, collider: false });
  // 鉄琴の当たり判定
  o.addBox({ size: [0.7, 0.8, 1.8], position: [-12.6, 0.4, cz], opacity: 0 });

  // 楽譜。鉄琴の上の壁に掛ける
  o.addBox({ size: [0.03, 0.72, 1.46], position: [x0 + 0.015, 1.95, cz], surface: 'wood', color: 0x5b3a20, collider: false });
  stationFrame(context, { at: [x0 + 0.03, 1.95, cz], yaw: Math.PI / 2, size: [1.39, 0.65], bar: 0.04, depth: 0.03, kind: 'wood', color: 0x7a5234 });
  stationPlane(context, { size: [1.38, 0.64], position: [x0 + 0.036, 1.95, cz], rotationY: Math.PI / 2, pixels: 1200, draw: (g, W, H) => stationDrawBroadcastScore(g, W, H) });

  // レコードと資料の棚（南東の隅）
  o.addBox({ size: [1.3, 0.9, 0.4], position: [-8.0, 0.45, z1 - 0.26], opacity: 0 });
  const cabinet = stationGroup(context, [-8.0, 0, z1 - 0.06], Math.PI); // +Z が北（部屋の中）
  stationPart(cabinet, [1.3, 0.03, 0.4], [0, 0.885, 0.2], 'wood', 0x8b5e34);
  stationPart(cabinet, [1.26, 0.78, 0.37], [0, 0.48, 0.19], 'wood', 0x5b3b22);
  stationPart(cabinet, [1.22, 0.09, 0.34], [0, 0.045, 0.18], 'wood', 0x3a2616);
  for (const s of [-1, 1]) {
    stationPart(cabinet, [0.6, 0.72, 0.016], [s * 0.31, 0.48, 0.382], 'wood', 0x7a5234);
    stationPart(cabinet, [0.46, 0.58, 0.01], [s * 0.31, 0.48, 0.39], 'wood', 0x8b5e34);
    stationTurned(cabinet, [[0.006, 0], [0.007, 0.012], [0.016, 0.02], [0.014, 0.03], [0, 0.032]], [s * 0.045, 0.52, 0.39], 'brass', 0xb8934e).rotation.x = Math.PI / 2;
  }
  // レコードと資料。背の高さと厚みを少しずつ変え、右端は倒して立てかける
  let shelfX = 0.6;
  for (let k = 0; k < 20; k++) {
    const thick = 0.02 + ((k * 7) % 4) * 0.008, high = 0.27 + ((k * 5) % 3) * 0.02, lean = k > 17 ? -0.22 : 0;
    stationPart(cabinet, [thick, high, 0.27], [shelfX - thick / 2 - (lean ? 0.035 : 0), 0.9 + high / 2 - (lean ? 0.004 : 0), 0.2], k % 4 ? 'paper' : 'cloth', [0x7a2e2a, 0x2c3f6e, 0xd9cfae, 0x2f6b3a, 0x3a3f43][(k * 3) % 5], [0, 0, lean]);
    shelfX -= thick + 0.004;
  }

  // 椅子（放送卓の右。座れる）
  o.addBox({ size: [0.46, 0.06, 0.46], position: [-8.5, 0.45, -25.3], surface: 'cloth', color: 0x3c4b5e, seat: { yaw: 0 } });
  o.addBox({ size: [0.46, 0.4, 0.05], position: [-8.5, 0.7, -25.52], surface: 'cloth', color: 0x3c4b5e, collider: false });
  o.addCylinder({ radius: 0.03, height: 0.4, position: [-8.5, 0.22, -25.3], surface: 'metal', collider: false });
  o.addCylinder({ radius: 0.22, height: 0.03, position: [-8.5, 0.015, -25.3], surface: 'metal', collider: false });

  // 卓と録音機、鉄琴は1つの物（放送卓）として置く。見た目の位置は broadcast-desk.js
  const desk = new BroadcastDesk();
  context.entities.place('broadcast.desk', desk, {
    position: STATION_BROADCAST_DESK,
    view: new DeskView(desk),
    label: '放送卓'
  });
  return { x0, x1, z0, z1, height, cz };
}

// 楽譜。6音を色の丸で示し、色の名前も添える（音が聞こえない人も解けるように）
function stationDrawBroadcastScore(g, W, H) {
  g.fillStyle = '#f4efe0';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#2d2a24';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${Math.round(H * 0.13)}px sans-serif`;
  g.fillText('発車の旋律（終わりの六音）', W / 2, H * 0.14);
  const colors = { 赤: '#c0392b', 黄: '#e0b020', 緑: '#2e8b57', 青: '#2f6fbf' };
  ['赤', '黄', '緑', '青', '緑', '黄'].forEach((name, k) => {
    const x = W * (0.115 + k * 0.154);
    g.fillStyle = colors[name];
    g.beginPath();
    g.arc(x, H * 0.47, H * 0.13, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2d2a24';
    g.fillText(name, x, H * 0.72);
  });
  g.font = `500 ${Math.round(H * 0.085)}px sans-serif`;
  g.fillText('はじめの三音と四音は、録音機で聞くこと', W / 2, H * 0.91);
}

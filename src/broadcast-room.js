// 放送室（謎6）。鉄の扉は放送室の鍵で開き、一度開けば鍵はいらない。
// 電気が来ていない間は、扉は開いても鉄琴と録音機は動かない（broadcast-desk.js）。
// 作った順は、扉と内装 → 鉄琴 → 録音機と判定 → 楽譜と完了 → 見た目。ここには部屋と扉と内装を書く。

const STATION_BROADCAST = Object.freeze({ x0: -13.2, x1: -7.2, z0: -26.6, z1: -20.6, cz: -23.6, height: 3.0 }); // 内側の壁面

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

  // 吸音板（北の壁）と、壁の楽譜の紙（北の壁）
  // 吸音板は床から立つ腰壁の高さ（壁に掛けると、当たり判定で浮いた物になるため）
  [-11.6, -8.7].forEach((x) => o.addBox({ size: [1.6, 1.2, 0.05], position: [x, 0.6, z1 - 0.025], surface: 'plaster', color: 0x8c8572 }));
  // 楽譜の紙は、卓の上に寝かせて置く（上に載る物は支えられているため）
  const score = stationPlane(context, {
    size: [0.42, 0.56],
    position: [-9.0, 0.755, -23.9],
    rotationY: 0,
    draw: (g, W, H) => stationDrawBroadcastScore(g, W, H)
  });
  score.rotation.x = -Math.PI / 2;

  // 椅子（背もたれを北の壁に向ける。座れる）
  o.addBox({ size: [0.5, 0.45, 0.5], position: [-10.0, 0.225, -21.0], surface: 'wood', color: 0x3c4b5e, seat: true });
  o.addBox({ size: [0.5, 0.5, 0.06], position: [-10.0, 0.7, -20.8], surface: "wood", color: 0x3c4b5e });

  // 卓と録音機、鉄琴は1つの物（放送卓）として置く。見た目の位置は broadcast-desk.js
  const desk = new BroadcastDesk();
  context.entities.place('broadcast.desk', desk, {
    position: STATION_BROADCAST_DESK,
    view: new DeskView(desk),
    label: '放送卓'
  });
  return { x0, x1, z0, z1, height, cz };
}

// 楽譜の紙。6音を色の丸で示し、色の名前も添える（音が聞こえない人も解けるように）
function stationDrawBroadcastScore(g, W, H) {
  g.fillStyle = '#f4efe0';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#3a3a3a';
  g.lineWidth = 3;
  g.strokeRect(10, 10, W - 20, H - 20);
  g.fillStyle = '#222';
  g.textAlign = 'center';
  g.font = 'bold 40px sans-serif';
  g.fillText('発車の旋律', W / 2, 70);
  const colors = { 赤: '#c0392b', 黄: '#e0b020', 緑: '#2e8b57', 青: '#2f6fbf' };
  const order = ['赤', '黄', '緑', '青', '緑', '黄'];
  g.font = '28px sans-serif';
  order.forEach((name, k) => {
    const cx = 64 + (k % 3) * 96 + 32;
    const cy = 170 + Math.floor(k / 3) * 110;
    g.beginPath();
    g.arc(cx, cy, 34, 0, Math.PI * 2);
    g.fillStyle = colors[name];
    g.fill();
    g.fillStyle = '#222';
    g.fillText(name, cx, cy + 58);
  });
  g.font = '24px sans-serif';
  g.fillStyle = '#444';
  g.fillText('左から順に弾く', W / 2, H - 40);
}

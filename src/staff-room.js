// 駅員室と、謎3（鍵箱）。鍵は7本。釘は横4列・2段で、色の札が見える。
// 正しい鍵は下の段の左端の青（key.bot1）。機械室の扉は、その鍵を持っている間に開き、一度開けば鍵はいらない。
// 鍵は Holdable（持つ・置く）。鍵箱の「戻す」で、手に持った鍵を元の釘に戻す。
// 規則（状態の変更）と見た目は分けて書く。クラスは関数の中に書き、ほかのファイルと名前が重ならないようにする。

// 壁は部屋の中へ 0.2 m 入っている（北の壁は z -16.6〜-16.4）。物は壁の面 z -16.4 から手前に置く
const STATION_KEY_BOX = Object.freeze({ x: 9.5, y: 1.55, z: -16.4 });
// 操作の距離は物の位置で測るため、鍵箱の物は駅員室の床寄りの点に置く（見た目は絶対座標のまま）
const STATION_KEY_BOX_ANCHOR = Object.freeze([9.5, 1.2, -15.9]);
const STATION_KEY_COLORS = Object.freeze({ red: 0xc0392b, blue: 0x2c6fbf, yellow: 0xe0b52e, white: 0xf4f1ea });
const STATION_KEYS = Object.freeze([
  { id: 'key.top1', color: 'red', label: '赤の鍵', nail: [8.8, 1.85] },
  { id: 'key.top2', color: 'blue', label: '青の鍵', nail: [9.2, 1.85] },
  { id: 'key.top4', color: 'yellow', label: '黄の鍵', nail: [10.0, 1.85] },
  { id: 'key.bot1', color: 'blue', label: '青の鍵', nail: [8.8, 1.25], correct: true },
  { id: 'key.bot2', color: 'white', label: '白の鍵', nail: [9.2, 1.25] },
  { id: 'key.bot3', color: 'red', label: '赤の鍵', nail: [9.6, 1.25] },
  { id: 'key.bot4', color: 'blue', label: '青の鍵', nail: [10.0, 1.25] }
]);

function stationStaffClasses() {
  const { THREE, EntityObject, ObjectView, Holdable } = Metaroom;

  // 鍵。持つ・置くは Holdable の部品が受け持つ
  class StationKey extends EntityObject {
    components = { holdable: new Holdable({ offset: { up: -0.055 }, turn: [0.35, 0, Math.PI] }) }; // 持ち手を握り、先を上に向ける
  }

  // 見た目。釘に掛けると下がり、棚や床に置くと寝る。手に持つと先が上を向き、札は手の外へ垂れる
  class StationKeyView extends ObjectView {
    constructor(key, color, name) {
      super(key);
      const { root, tag } = stationKeyModel(color, name);
      Object.assign(this, { body: root, tag, hang: tag.rotation.z });
      this.add(root);
    }
    update() {
      const held = Boolean(this.object.component(Holdable).state.heldBy), lies = !held && this.object.position.y < 1;
      this.body.rotation.x = lies ? -Math.PI / 2 : 0;
      this.body.position.y = lies ? 0.012 : 0;
      this.tag.rotation.z = held ? -Math.PI * 0.6 : this.hang;
    }
  }

  // 鍵箱。手に持った鍵を、元の釘に戻す
  class StationKeyBox extends EntityObject {
    // 鍵を持っているときだけ「戻す」を案内する（鍵を拾う案内と競合しない）
    static actions = {
      putBack: {
        label: '戻す',
        when: (box, player) => STATION_KEYS.some((k) => box.world?.object(k.id)?.component(Metaroom.Holdable)?.state.heldBy === player.id)
      }
    };
    putBack(player) {
      const found = STATION_KEYS
        .map((k) => ({ k, obj: this.world.object(k.id) }))
        .find((x) => x.obj?.component(Holdable)?.state.heldBy === player.id);
      if (!found) return this.refuse('戻す鍵を持っていません');
      found.obj.component(Holdable).putDown(player);
      found.obj.position = { x: found.k.nail[0], y: found.k.nail[1], z: STATION_KEY_BOX.z + 0.115 };
      return undefined;
    }
  }

  class StationKeyBoxView extends ObjectView {
    constructor(box) {
      super(box);
      const { surfaceMesh } = Metaroom;
      const board = surfaceMesh(new THREE.BoxGeometry(1.8, 1.0, 0.1), 'wood', { color: 0x6b4426 });
      board.position.set(STATION_KEY_BOX.x, STATION_KEY_BOX.y, STATION_KEY_BOX.z + 0.06);
      this.add(board);
      this.button(board, 'putBack', undefined, { label: '戻す' });
      // 釘（横4列・2段）
      [1.85, 1.25].forEach((y) => [8.8, 9.2, 9.6, 10.0].forEach((x) => {
        const nail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.09, 8), new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.6, roughness: 0.4 }));
        nail.rotation.x = Math.PI / 2;
        nail.position.set(x, y, STATION_KEY_BOX.z + 0.115);
        this.add(nail);
      }));
      stationAnchorView(this, STATION_KEY_BOX_ANCHOR);
    }
  }

  // 機械室の扉。正しい鍵を持って開け、一度開けば鍵はいらない
  class MachineDoor extends Metaroom.Door {
    static state = { open: false, unlocked: false };
    tick() {
      if (this.state.open) this.state.unlocked = true;
    }
  }

  return { StationKey, StationKeyView, StationKeyBox, StationKeyBoxView, MachineDoor, DoorView: Metaroom.DoorView };
}

// 扉の鍵の判定（機械室の扉の locked）。一度開いた扉は、鍵はいらない
function stationMachineDoorLock(world) {
  if (world.object('machine.door')?.state.unlocked) return null;
  const held = STATION_KEYS.filter((k) => world.object(k.id)?.component(Metaroom.Holdable)?.state.heldBy);
  if (held.some((k) => k.correct)) return null;
  if (held.length) return '鍵が合いません';
  return '鍵がかかっています。駅員室を探してください';
}

function stationBuildStaffRoom(context, room) {
  const o = context.objects;
  const { THREE } = Metaroom;
  const { StationKey, StationKeyView, StationKeyBox, StationKeyBoxView } = stationStaffClasses();
  const [rx, , rz] = room.position; // 駅員室の中心（x 7〜13、z -16.6〜-10.6）

  // 鍵箱（北の壁に付ける）と、鍵7本
  const box = new StationKeyBox();
  context.entities.place('staff.keybox', box, { position: STATION_KEY_BOX_ANCHOR, view: new StationKeyBoxView(box), label: '鍵箱' });
  STATION_KEYS.forEach((k) => {
    const key = new StationKey();
    context.entities.place(k.id, key, {
      position: [k.nail[0], k.nail[1], STATION_KEY_BOX.z + 0.115],
      view: new StationKeyView(key, STATION_KEY_COLORS[k.color], '米田駅'),
      label: k.label
    });
  });

  // 鍵箱の横の3枚の紙（手掛かり。鍵箱の前から読める大きさ）
  const hints = ['機械室の鍵は青い札', '下の段に掛ける', '白い札の隣に掛ける'];
  hints.forEach((text, i) => {
    stationPlane(context, { size: [0.42, 0.3], position: [7.9, 1.95 - i * 0.4, STATION_KEY_BOX.z + 0.005], pixels: 700, draw: (g, W, H) => stationDrawHintSheet(g, W, H, text) });
  });

  // 黒板（最終日の寄せ書き）。南の壁、部屋の中（北）を向く
  // 南の壁の面は z -10.4。黒板は面の少し手前に、北（部屋の中）を向けて置く
  stationPlane(context, { size: [1.6, 0.9], position: [9.5, 1.7, -10.405], rotationY: Math.PI, pixels: 1200, draw: (g, W, H) => stationDrawBlackboard(g, W, H) });

  // 机と椅子（椅子は座れる）
  o.addBox({ size: [1.4, 0.75, 0.7], position: [9.5, 0.375, -12.6], surface: 'wood', color: 0x8b5e34 });
  o.addBox({ size: [0.45, 0.45, 0.45], position: [9.5, 0.225, -11.5], surface: 'wood', color: 0x3c4b5e, seat: true });
  o.addCylinder({ radius: 0.04, height: 0.08, position: [9.2, 0.79, -12.8], color: 0xf1ede4, surface: 'plaster' });

  // 書棚（西の壁の、駅員室の南寄り）
  // 背板・側板・棚板で組み、棚ごとに背表紙を並べる。西の壁の面 x 7.2 から
  const shelf = (size, position) => o.addBox({ size, position, surface: 'wood', color: 0x6b4426, collider: false });
  o.addBox({ size: [0.35, 2, 1.2], position: [7.375, 1, -11.02], opacity: 0 }); // 当たり判定
  shelf([0.02, 1.94, 1.14], [7.212, 1.0, -11.02]);
  for (const z of [-11.605, -10.435]) shelf([0.34, 2, 0.03], [7.372, 1, z]);
  for (const y of [0.05, 0.5, 0.98, 1.46, 1.985]) shelf([0.32, 0.03, 1.14], [7.38, y, -11.02]);
  const spines = [0x7a2e2a, 0x2f6b3a, 0x2c3f6e, 0x8a7a4a, 0x3a3f43];
  [0.065, 0.515, 0.995, 1.475].forEach((y, row) => {
    for (let k = 0, z = -11.56; z < -10.62 + (row % 2) * 0.1; k++) {
      const thick = 0.035 + ((k * 7 + row * 3) % 4) * 0.008, high = 0.26 + ((k * 5 + row) % 4) * 0.025;
      o.addBox({ size: [0.2, high, thick], position: [7.4, y + high / 2, z + thick / 2], surface: 'paper', color: spines[(k * 3 + row) % 5], collider: false });
      z += thick + 0.006;
    }
  });

  // 制服と帽子掛け（東の壁の、2.5 m の空きより南）
  o.addCylinder({ radius: 0.03, height: 1.8, position: [12.4, 0.9, -11.1], color: 0x6d7278, surface: 'steel' });
  o.addBox({ size: [0.42, 0.7, 0.06], position: [12.4, 1.25, -11.04], color: 0x2c3f6e, surface: 'plaster', collider: false });
  o.addCylinder({ radius: 0.09, height: 0.08, position: [12.4, 1.66, -11.1], color: 0x1d2530, surface: 'plaster' });

  // 駅長の写真（後ろ姿。顔は描かない）
  stationFramedPicture(context, { axis: 'z', at: -16.4, dir: 1, u: 11.4, y: 1.6, size: [0.6, 0.8], border: 0.05, depth: 0.1, pixels: 800, draw: (g, W, H) => stationDrawStationPhoto(g, W, H) });
}

// 壁に付けない絵（面の位置を直接指定する）。向きは rotationY で決める
function stationPlane(context, { size, position, rotationY = 0, pixels = 1024, draw }) {
  const { THREE } = Metaroom;
  const texture = stationCanvasTexture(draw, pixels, size[0], size[1]);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7, emissiveMap: texture, emissive: 0xffffff, emissiveIntensity: 0.04 }));
  mesh.position.set(...position);
  mesh.rotation.y = rotationY;
  context.render.scene.add(mesh);
  return mesh;
}

// 手掛かりの紙（白い紙に黒い字）
function stationDrawHintSheet(g, W, H, text) {
  g.fillStyle = '#f7f3e6';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#2d2a24';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let px = Math.round(H * 0.16);
  g.font = `700 ${px}px sans-serif`;
  while (g.measureText(text).width > W * 0.88 && px > 8) { px -= 2; g.font = `700 ${px}px sans-serif`; }
  g.fillText(text, W / 2, H / 2);
}

// 黒板（最終日の寄せ書き。白いチョークの字）
function stationDrawBlackboard(g, W, H) {
  g.fillStyle = '#24402f';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#e8e2d0';
  g.lineWidth = 6;
  g.strokeRect(14, 14, W - 28, H - 28);
  g.fillStyle = '#f3efe2';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${Math.round(H * 0.12)}px sans-serif`;
  g.fillText('最終日 ありがとう', W / 2, H * 0.2);
  g.font = `500 ${Math.round(H * 0.075)}px sans-serif`;
  ['長い間、お世話になりました', 'またどこかの駅で', '米田駅 駅員一同'].forEach((line, i) => g.fillText(line, W / 2, H * (0.45 + i * 0.17)));
}

// 駅長の写真（後ろ姿の制服。顔は描かない）
function stationDrawStationPhoto(g, W, H) {
  g.fillStyle = '#c9c3b2';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#4a5f7a';
  g.fillRect(W * 0.1, H * 0.12, W * 0.8, H * 0.8);
  g.fillStyle = '#2c3f6e';
  g.beginPath(); g.ellipse(W / 2, H * 0.42, W * 0.2, H * 0.3, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#c9a54a';
  g.fillRect(W * 0.25, H * 0.66, W * 0.5, H * 0.03);
  g.fillStyle = '#2d2a24';
  g.font = `500 ${Math.round(H * 0.05)}px sans-serif`;
  g.textAlign = 'center';
  g.fillText('米田駅 駅長', W / 2, H * 0.9);
}

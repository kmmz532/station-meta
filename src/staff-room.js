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
      // 枠・桟・釘を押しても鍵を戻せるよう、鍵箱の全体を1つの操作にする
      const rack = new THREE.Group();
      rack.add(board);
      this.add(rack);
      const frame = new THREE.Group();
      frame.position.set(STATION_KEY_BOX.x, STATION_KEY_BOX.y, STATION_KEY_BOX.z);
      rack.add(frame);
      stationFrame(null, { at: [0, 0, 0], size: [1.8, 1.0], bar: 0.05, depth: 0.15, kind: 'wood', color: 0x4f3019, parent: frame });
      stationPart(frame, [1.96, 0.04, 0.2], [0, 0.565, 0.098], 'wood', 0x4f3019);
      stationPart(frame, [1.8, 0.022, 0.03], [0, -0.02, 0.122], 'wood', 0x4f3019); // 段の仕切り
      const map = stationCanvasTexture((g, W, H) => {
        g.fillStyle = '#e9d9a8'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#2b2118'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(H * 0.66)}px "Yu Mincho", serif`;
        g.fillText('鍵 箱', W / 2, H * 0.54);
      }, 384, 0.3, 0.075);
      stationPart(frame, [0.32, 0.092, 0.008], [0, 0.43, 0.114], 'brass', 0xb8934e);
      const name = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.075), new THREE.MeshStandardMaterial({ map, roughness: 0.5 }));
      name.position.set(0, 0.43, 0.1205);
      frame.add(name);
      // 釘（横4列・2段）。丸い座金と、先の上がった鉤
      const turned = (r1, r0, h) => new THREE.CylinderGeometry(r1, r0, h, 20).rotateX(Math.PI / 2);
      const nails = [1.85, 1.25].flatMap((y) => [8.8, 9.2, 9.6, 10.0].flatMap((x) => {
        const z = STATION_KEY_BOX.z;
        return [turned(0.02, 0.022, 0.008).translate(x, y, z + 0.114), turned(0.006, 0.006, 0.07).translate(x, y, z + 0.145), new THREE.CylinderGeometry(0.006, 0.006, 0.022, 12).translate(x, y + 0.009, z + 0.178)];
      }));
      stationMesh(rack, stationMerge(nails), [0, 0, 0], 'brass', 0xb8934e);
      this.button(rack, 'putBack', undefined, { label: '戻す' });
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
  const hints = ['機械室の鍵は/青い札', '下の段に/掛ける', '白い札の隣に/掛ける'];
  hints.forEach((text, i) => {
    stationPlane(context, { size: [0.42, 0.3], position: [7.9, 1.95 - i * 0.4, STATION_KEY_BOX.z + 0.005], pixels: 700, draw: (g, W, H) => stationDrawHintSheet(g, W, H, text) });
    stationPins(context, { at: [7.9, 1.95 - i * 0.4, STATION_KEY_BOX.z + 0.005], size: [0.42, 0.3], color: 0x2c6fbf });
  });

  // 黒板（最終日の寄せ書き）。南の壁、部屋の中（北）を向く
  // 南の壁の面は z -10.4。黒板は面の少し手前に、北（部屋の中）を向けて置く
  stationPlane(context, { size: [1.6, 0.9], position: [9.5, 1.7, -10.405], rotationY: Math.PI, pixels: 1200, draw: (g, W, H) => stationDrawBlackboard(g, W, H) });

  // 黒板の枠と、粉受け・チョーク・黒板ふき
  const board = stationGroup(context, [9.5, 1.7, -10.4], Math.PI);
  stationFrame(context, { at: [0, 0, 0], size: [1.6, 0.9], bar: 0.045, depth: 0.03, kind: 'wood', color: 0x8b5e34, parent: board });
  stationPart(board, [1.5, 0.018, 0.08], [0, -0.505, 0.04], 'wood', 0x8b5e34);
  [[-0.5, 0xf4f1ea], [-0.42, 0xf4f1ea], [-0.33, 0xe8b7a0], [-0.26, 0xf0dc8a]].forEach(([x, color], k) => stationRod(board, [0.006, 0.006, 0.07 - k * 0.008], [x, -0.49, 0.045], 'plaster', color, [0, 0, Math.PI / 2 + 0.1 * (k % 2)], 10));
  stationPart(board, [0.14, 0.03, 0.05], [0.45, -0.481, 0.045], 'cloth', 0x3c4b5e);
  stationPart(board, [0.14, 0.02, 0.05], [0.45, -0.456, 0.045], 'wood', 0x9a6b3e);

  // 机と椅子（椅子は座れる）。机の上に、下敷き・日誌・湯のみ・筆立て
  const desk = stationDesk(context, [9.5, -12.6], { size: [1.4, 0.75, 0.7] });
  stationChair(context, [9.62, -11.72], Math.PI);
  stationPart(desk, [0.62, 0.004, 0.42], [0.12, 0.752, 0.08], 'velvet', 0x2f5d50);
  stationPart(desk, [0.44, 0.022, 0.3], [0.12, 0.765, 0.06], 'paper', 0xefe6cf, [0, 0.08, 0]);
  stationPart(desk, [0.456, 0.006, 0.316], [0.12, 0.757, 0.06], 'cloth', 0x5a2a26, [0, 0.08, 0]);
  stationPart(desk, [0.004, 0.0235, 0.3], [0.12, 0.7655, 0.06], 'dark', 0x8a7a5a, [0, 0.08, 0]);
  stationRod(desk, [0.004, 0.004, 0.14], [0.26, 0.781, 0.1], 'paint', 0x1d2530, [Math.PI / 2, 0, 0.5], 8);
  stationTurned(desk, [[0, 0], [0.055, 0.002], [0.062, 0.01], [0.03, 0.012], [0, 0.012]].reverse(), [-0.36, 0.75, -0.16], 'wood', 0x5b3b22);
  stationTurned(desk, [[0.02, 0], [0.026, 0.004], [0.033, 0.02], [0.036, 0.085], [0.0335, 0.086], [0.031, 0.03], [0, 0.026]], [-0.36, 0.76, -0.16], 'paint', 0xdfe3da);
  stationRod(desk, [0.0333, 0.0333, 0.002], [-0.36, 0.826, -0.16], 'paint', 0x7d8a3a);
  stationRod(desk, [0.0364, 0.0358, 0.012], [-0.36, 0.822, -0.16], 'paint', 0x2c4f8f);
  stationTurned(desk, [[0.035, 0], [0.036, 0.1], [0.032, 0.1], [0.031, 0.01], [0, 0.01]], [-0.52, 0.75, -0.2], 'paint', 0x3a3f43);
  [[0x2c6fbf, 0.12], [0xb3261e, -0.1], [0xe0b52e, 0.02]].forEach(([color, lean], k) => stationRod(desk, [0.004, 0.004, 0.17], [-0.53 + k * 0.012, 0.85, -0.2], 'paint', color, [lean, 0, -lean], 8));
  stationDeskLamp(desk, [0.5, 0.75, -0.18]);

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
  stationUniformStand(context, [12.45, -11.1]);

  // 駅長の写真（後ろ姿。顔は描かない）
  stationFramedPicture(context, { axis: 'z', at: -16.4, dir: 1, u: 11.4, y: 1.6, size: [0.6, 0.8], border: 0.05, depth: 0.1, pixels: 800, draw: (g, W, H) => stationDrawStationPhoto(g, W, H) });
}

// 卓上の灯。笠の内側だけが光って見える
function stationDeskLamp(parent, [x, y, z]) {
  const { THREE } = Metaroom;
  const root = new THREE.Group();
  root.position.set(x, y, z);
  parent.add(root);
  stationTurned(root, [[0.085, 0], [0.085, 0.012], [0.03, 0.022], [0.012, 0.03], [0, 0.03]], [0, 0, 0], 'brass', 0xb8934e);
  stationRod(root, [0.007, 0.007, 0.3], [0, 0.17, 0], 'brass', 0xb8934e, null, 14);
  const shade = new THREE.Shape([[-0.075, 0], [0.075, 0], [0.05, 0.06], [0.02, 0.08], [-0.02, 0.08], [-0.05, 0.06]].map(([a, b]) => new THREE.Vector2(a, b)));
  const cover = new THREE.Mesh(new THREE.ExtrudeGeometry(shade, { depth: 0.26, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 }).translate(0, 0, -0.13).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1f6b4a, roughness: 0.18, metalness: 0.1, emissive: 0x0f5a38, emissiveIntensity: 0.1, envMap: stationReflection(), envMapIntensity: 0.5 }));
  cover.position.set(0, 0.31, 0.02);
  root.add(cover);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.006, 0.13), new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffe2a8, emissiveIntensity: 1 }));
  glow.position.set(0, 0.305, 0.02);
  root.add(glow);
}

// 制服掛け。上着は、身頃・袖・襟・ボタンに分けて作る。正面は西（部屋の中）を向く
function stationUniformStand(context, [x, z]) {
  const { THREE } = Metaroom;
  context.objects.addCylinder({ radius: 0.2, height: 1.8, position: [x, 0.9, z], opacity: 0 });
  const root = stationGroup(context, [x, 0, z], -Math.PI / 2 - 0.35), wood = 0x5b3b22, navy = 0x26364f;
  stationTurned(root, [[0.2, 0], [0.2, 0.02], [0.06, 0.05], [0.03, 0.09], [0.022, 0.14], [0.02, 1.66], [0.03, 1.69], [0.02, 1.73], [0, 1.75]], [0, 0, 0], 'wood', wood);
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4;
    stationRod(root, [0.009, 0.011, 0.17], [Math.sin(a) * 0.075, 1.6, Math.cos(a) * 0.075], 'wood', wood, [Math.cos(a) * 1.0, 0, -Math.sin(a) * 1.0], 12);
  }
  const cloth = (points, depth, at, turn) => {
    const shape = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)));
    return stationMesh(root, new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.016, bevelSegments: 4 }).translate(0, 0, -depth / 2), at, 'paint', navy, turn);
  };
  cloth([[-0.2, -0.72], [0.2, -0.72], [0.185, -0.4], [0.21, -0.12], [0.195, -0.045], [0.07, 0], [-0.07, 0], [-0.195, -0.045], [-0.21, -0.12], [-0.185, -0.4]], 0.12, [0, 1.5, 0.07]);
  for (const s of [-1, 1]) {
    cloth([[-0.055, -0.58], [0.05, -0.58], [0.06, -0.3], [0.05, 0], [-0.03, 0.02], [-0.06, -0.06]], 0.08, [s * 0.245, 1.44, 0.075], [0, s > 0 ? 0 : Math.PI, 0.06 * s]);
    stationPart(root, [0.1, 0.012, 0.115], [s * 0.255, 0.95, 0.075], 'brass', 0xc9a24a, [0, 0, 0.06 * s]); // 袖の線
    cloth([[0, 0], [s * 0.075, 0.01], [s * 0.1, -0.1], [s * 0.065, -0.13], [s * 0.004, -0.3]], 0.006, [0, 1.485, 0.152]); // 襟
    stationPart(root, [0.1, 0.045, 0.012], [s * 0.115, 1.0, 0.152], 'paint', 0x202e44); // 胸と腰の物入れ
  }
  stationPart(root, [0.085, 0.045, 0.012], [0.115, 1.27, 0.152], 'paint', 0x202e44);
  cloth([[-0.045, 0], [0.045, 0], [0, -0.26]], 0.002, [0, 1.49, 0.142]).material = stationMaterial('paint', 0xf0ede4); // 白い襟元
  stationPart(root, [0.024, 0.2, 0.006], [0, 1.39, 0.163], 'paint', 0x5a2a26); // ネクタイ
  for (let k = 0; k < 4; k++) stationRod(root, [0.011, 0.011, 0.008], [0.012, 1.17 - k * 0.09, 0.157], 'brass', 0xd2a94c, [Math.PI / 2, 0, 0], 18);
  // 帽子。柱の頭に載せる
  const cap = new THREE.Group();
  cap.position.set(0, 1.7, 0);
  cap.rotation.x = 0.12;
  root.add(cap);
  stationRod(cap, [0.1, 0.095, 0.055], [0, 0.02, 0], 'paint', 0x15181d, null, 36);
  stationTurned(cap, [[0.1, 0.045], [0.142, 0.085], [0.14, 0.1], [0.09, 0.112], [0, 0.118]], [0, 0, 0], 'paint', navy);
  stationRod(cap, [0.102, 0.102, 0.012], [0, 0.012, 0], 'brass', 0xc9a24a, null, 36);
  const peak = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.008, 36, 1, false, -1.05, 2.1), stationMaterial('paint', 0x101318));
  peak.position.set(0, 0, 0.012);
  peak.rotation.x = 0.12;
  cap.add(peak);
  stationRod(cap, [0.02, 0.02, 0.008], [0, 0.056, 0.112], 'brass', 0xd2a94c, [Math.PI / 2 - 0.4, 0, 0], 20);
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
  const lines = text.split('/');
  let px = Math.round(H * 0.26);
  g.font = `700 ${px}px sans-serif`;
  while (lines.some((line) => g.measureText(line).width > W * 0.86) && px > 8) { px -= 2; g.font = `700 ${px}px sans-serif`; }
  lines.forEach((line, i) => g.fillText(line, W / 2, H * (0.53 + (i - (lines.length - 1) / 2) * 0.34)));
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

// 駅長の写真（ホームで電車を見送る後ろ姿。顔は描かない）
function stationDrawStationPhoto(g, W, H) {
  g.fillStyle = '#efe8d6'; g.fillRect(0, 0, W, H);
  g.save();
  g.beginPath(); g.rect(W * 0.08, H * 0.07, W * 0.84, H * 0.76); g.clip();
  const sky = g.createLinearGradient(0, 0, 0, H * 0.6);
  sky.addColorStop(0, '#6d6250'); sky.addColorStop(1, '#cdbd9a');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  // 上屋・ホーム・去っていく電車
  g.fillStyle = '#4a4030'; g.beginPath(); g.moveTo(W, 0); g.lineTo(W, H * 0.24); g.lineTo(W * 0.42, H * 0.4); g.lineTo(0, H * 0.02); g.lineTo(0, 0); g.fill();
  g.fillStyle = '#8f8165'; g.beginPath(); g.moveTo(W * 0.44, H * 0.5); g.lineTo(W, H * 0.6); g.lineTo(W, H); g.lineTo(0, H); g.lineTo(W * 0.3, H * 0.62); g.fill();
  g.fillStyle = '#e8ddc0'; g.beginPath(); g.moveTo(W * 0.43, H * 0.51); g.lineTo(W * 0.445, H * 0.51); g.lineTo(W * 0.24, H); g.lineTo(W * 0.14, H); g.fill();
  g.fillStyle = '#5c5140'; g.fillRect(W * 0.2, H * 0.36, W * 0.19, H * 0.17); g.fillStyle = '#e6dab9'; g.fillRect(W * 0.225, H * 0.385, W * 0.06, H * 0.055); g.fillRect(W * 0.305, H * 0.385, W * 0.06, H * 0.055);
  g.fillStyle = '#d8b48a'; for (const x of [0.225, 0.365]) { g.beginPath(); g.arc(W * x, H * 0.49, W * 0.011, 0, 7); g.fill(); }
  for (const [x, w] of [[0.8, 0.045], [0.62, 0.028], [0.53, 0.018]]) { g.fillStyle = '#5a4f3c'; g.fillRect(W * x, H * 0.2, W * w, H * 0.38); }
  // 後ろ姿。右手を帽子に当てる
  const x = W * 0.6, coat = '#28241d';
  g.fillStyle = coat;
  g.beginPath(); g.moveTo(x - W * 0.05, H * 0.36); g.lineTo(x + W * 0.05, H * 0.36); g.lineTo(x + W * 0.115, H * 0.4); g.lineTo(x + W * 0.1, H * 0.62); g.lineTo(x - W * 0.1, H * 0.62); g.lineTo(x - W * 0.115, H * 0.4); g.fill();
  g.fillRect(x - W * 0.085, H * 0.6, W * 0.075, H * 0.22); g.fillRect(x + W * 0.01, H * 0.6, W * 0.075, H * 0.22);
  g.strokeStyle = coat; g.lineWidth = W * 0.045; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x - W * 0.1, H * 0.415); g.lineTo(x - W * 0.125, H * 0.59); g.stroke();
  g.beginPath(); g.moveTo(x + W * 0.1, H * 0.415); g.lineTo(x + W * 0.185, H * 0.4); g.lineTo(x + W * 0.07, H * 0.305); g.stroke();
  g.fillStyle = '#b79a76'; g.fillRect(x - W * 0.025, H * 0.33, W * 0.05, H * 0.04); g.beginPath(); g.ellipse(x, H * 0.305, W * 0.043, H * 0.038, 0, 0, 7); g.fill();
  g.fillStyle = '#1d1a15'; g.beginPath(); g.ellipse(x, H * 0.268, W * 0.075, H * 0.022, 0, 0, 7); g.fill(); g.fillRect(x - W * 0.052, H * 0.27, W * 0.104, H * 0.024);
  g.strokeStyle = '#17140f'; g.lineWidth = W * 0.004; g.beginPath(); g.moveTo(x, H * 0.4); g.lineTo(x, H * 0.61); g.stroke();
  g.restore();
  g.fillStyle = 'rgba(90,60,20,0.1)'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#2d2a24'; g.font = `600 ${Math.round(H * 0.052)}px "Yu Mincho", serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('米田駅 駅長', W / 2, H * 0.915);
}

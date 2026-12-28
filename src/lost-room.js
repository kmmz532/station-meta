// 忘れ物取扱所と、謎5（忘れ物の仕事）。品は5つ（人形・傘・写真機・帽子・楽譜帳）。
// 品は Holdable。区画棚の前で「納める」と、持っている品を区画に入れる。取り出しは、区画から手で拾えばよい。
// 4区画が正しくそろうと引き出しが開き、放送室の鍵が入っている。違う場合は、合っている数だけ上の灯が点く（4つ入れるまでは点かない）。
// 規則（状態の変更）と見た目は分けて書く。クラスは関数の中に書き、ほかのファイルと名前が重ならないようにする。

const STATION_LOST_ITEMS = Object.freeze([
  { id: 'lost.doll', kind: 'doll', label: '人形', at: [-13.0, 1.0, -15.2] },
  { id: 'lost.umbrella', kind: 'umbrella', label: '傘', at: [-13.0, 1.0, -14.6] },
  { id: 'lost.camera', kind: 'camera', label: '写真機', at: [-13.0, 1.0, -14.0] },
  { id: 'lost.hat', kind: 'hat', label: '帽子', at: [-13.0, 1.0, -13.4] },
  { id: 'lost.score', kind: 'score', label: '楽譜帳', at: [-13.0, 1.0, -12.8] }
]);
const STATION_LOST_SLOTS = Object.freeze([
  { day: 'mon', label: '月', x: -11.2, answer: 'lost.doll' },
  { day: 'tue', label: '火', x: -10.4, answer: 'lost.umbrella' },
  { day: 'wed', label: '水', x: -9.6, answer: 'lost.camera' },
  { day: 'thu', label: '木', x: -8.8, answer: 'lost.hat' }
]);
// 区画棚。北の壁の面（z -16.4）に付け、奥行き0.4 m。上に区画4つ、下に引き出し
const STATION_LOST_CUBBY = Object.freeze({ x: -10, wall: -16.4, front: -16, width: 3.3, shelf: 0.95, head: 1.65, top: 2 });
const STATION_LOST_CUBBY_ANCHOR = Object.freeze([-10.0, 1.0, -14.6]); // 操作の距離は実体の位置から測るため、客が立つ側に置く
const STATION_LOST_PULL = 0.36; // 引き出しが手前に出る長さ
const STATION_LOST_KEY = Object.freeze([-10, 0.35, -16.24]); // 引き出しの中の、放送室の鍵

function stationLostClasses() {
  const { THREE, EntityObject, ObjectView, Holdable } = Metaroom;

  // 品。持つ・置くは Holdable が受け持つ
  class LostItem extends EntityObject {
    components = { holdable: new Holdable() };
  }

  // 品の形（2 m 離れて何か分かるように、それぞれ形と色を変える）
  function lostMesh(kind) {
    const group = new THREE.Group();
    const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
    const add = (geo, color, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat(color));
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      group.add(m);
      return m;
    };
    // どの品も、底の高さを0にする
    if (kind === 'doll') {
      add(new THREE.ConeGeometry(0.12, 0.24, 20), 0xd94f70, 0, 0.12, 0);
      add(new THREE.SphereGeometry(0.075, 20, 14), 0xf2d3b0, 0, 0.28, 0);
      add(new THREE.SphereGeometry(0.08, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), 0x5a3420, 0, 0.29, -0.008, -0.25, 0, 0);
      [-1, 1].forEach((side) => {
        add(new THREE.SphereGeometry(0.03, 12, 8), 0x5a3420, side * 0.085, 0.27, 0);
        add(new THREE.SphereGeometry(0.009, 8, 6), 0x1d1d1f, side * 0.026, 0.285, 0.072);
        add(new THREE.CylinderGeometry(0.016, 0.016, 0.12, 10), 0xf2d3b0, side * 0.085, 0.16, 0.02, 0, 0, side * 0.8);
      });
    } else if (kind === 'umbrella') {
      // 畳んで横に寝かせた傘。先が -X、持ち手が +X
      add(new THREE.CylinderGeometry(0.02, 0.048, 0.4, 8), 0xc0392b, -0.08, 0.05, 0, 0, 0, Math.PI / 2);
      add(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 12), 0x8e2a20, 0.02, 0.05, 0, 0, 0, Math.PI / 2);
      add(new THREE.CylinderGeometry(0.008, 0.008, 0.62, 10), 0xb9bec4, -0.03, 0.05, 0, 0, 0, Math.PI / 2);
      add(new THREE.TorusGeometry(0.04, 0.012, 10, 20, Math.PI), 0x6b4426, 0.28, 0.05, 0.04, Math.PI / 2, 0, -Math.PI / 2);
    } else if (kind === 'camera') {
      add(new THREE.BoxGeometry(0.26, 0.16, 0.1), 0x2d2a24, 0, 0.08, 0);
      add(new THREE.BoxGeometry(0.262, 0.035, 0.102), 0xb9bec4, 0, 0.145, 0);
      add(new THREE.BoxGeometry(0.09, 0.045, 0.08), 0xb9bec4, 0, 0.18, 0);
      add(new THREE.CylinderGeometry(0.055, 0.06, 0.08, 24), 0x1d1d1f, 0, 0.075, 0.08, Math.PI / 2, 0, 0);
      add(new THREE.CylinderGeometry(0.038, 0.038, 0.005, 24), 0x4a6f9a, 0, 0.075, 0.122, Math.PI / 2, 0, 0);
      add(new THREE.CylinderGeometry(0.015, 0.015, 0.02, 12), 0xc0392b, 0.09, 0.17, 0);
    } else if (kind === 'hat') {
      add(new THREE.CylinderGeometry(0.22, 0.22, 0.015, 32), 0xd9b36a, 0, 0.0075, 0);
      add(new THREE.CylinderGeometry(0.105, 0.125, 0.12, 28), 0xd9b36a, 0, 0.07, 0);
      add(new THREE.CylinderGeometry(0.122, 0.128, 0.035, 28), 0xb3261e, 0, 0.03, 0);
    } else {
      // 楽譜帳。表は題、裏は次の仕事の手掛かり
      add(new THREE.BoxGeometry(0.24, 0.32, 0.025), 0x2c4f8f, 0, 0.16, 0);
      [['構内放送', '楽譜帳', 0.0175, 0], ['放送室の', '棚へ', -0.0175, Math.PI]].forEach(([top, bottom, z, turn]) => {
        const map = stationCanvasTexture((g, W, H) => {
          g.fillStyle = '#f6f2e6'; g.fillRect(0, 0, W, H);
          g.fillStyle = '#2d2a24'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.font = `700 ${Math.round(W * 0.2)}px sans-serif`;
          g.fillText(top, W / 2, H * 0.36); g.fillText(bottom, W / 2, H * 0.66);
        }, 400, 0.18, 0.16);
        const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.16), new THREE.MeshStandardMaterial({ map, roughness: 0.8 }));
        paper.position.set(0, 0.18, z);
        paper.rotation.y = turn;
        group.add(paper);
      });
    }
    return group;
  }

  class LostItemView extends ObjectView {
    constructor(item, kind) {
      super(item);
      this.add(lostMesh(kind));
    }
  }

  // 区画棚。納めるは持っている品を区画に入れる。拾い出されたら区画から外す（tick）
  class LostCubby extends EntityObject {
    static state = { mon: null, tue: null, wed: null, thu: null, solved: false };
    static actions = {
      put: {
        label: '納める', reach: 2.4,
        // 品を持っている人にだけ案内する
        when: (cubby, player) => STATION_LOST_ITEMS.some((it) => cubby.world?.object(it.id)?.component(Holdable)?.state.heldBy === player.id),
        accepts: (day) => STATION_LOST_SLOTS.some((s) => s.day === day) }
    };

    put(player, day) {
      if (this.state[day]) return this.refuse('その区画には、もう品があります');
      const held = STATION_LOST_ITEMS.find((it) => this.world.object(it.id)?.component(Holdable)?.state.heldBy === player.id);
      if (!held) return this.refuse('品物を持っていません');
      const slot = STATION_LOST_SLOTS.find((s) => s.day === day);
      const comp = this.world.object(held.id).component(Holdable);
      comp.putDown(player);
      const item = this.world.object(held.id);
      item.position = { x: slot.x, y: STATION_LOST_CUBBY.shelf, z: STATION_LOST_CUBBY.front - 0.17 };
      item.yaw = 0; // 正面を向ける
      this.state[day] = held.id;
      return undefined;
    }

    tick() {
      if (this.state.solved) return;
      STATION_LOST_SLOTS.forEach((s) => {
        const id = this.state[s.day];
        if (id && this.world.object(id)?.component(Holdable)?.state.heldBy) this.state[s.day] = null; // 手で拾い出された
      });
      const matched = STATION_LOST_SLOTS.filter((s) => this.state[s.day] === s.answer).length;
      const filled = STATION_LOST_SLOTS.every((s) => this.state[s.day]);
      if (filled && matched === STATION_LOST_SLOTS.length) {
        this.state.solved = true;
        const key = this.world.object('key.broadcast');
        const [x, y, z] = STATION_LOST_KEY;
        if (key) key.position = { x, y, z: z + STATION_LOST_PULL };
      }
    }
  }

  class LostCubbyView extends ObjectView {
    constructor(cubby) {
      super(cubby);
      const { surfaceMesh } = Metaroom;
      const { x, wall, front, width, shelf, head, top } = STATION_LOST_CUBBY;
      const depth = front - wall, middle = (front + wall) / 2;
      const wood = (parent, size, at, color = 0x7a4f2c) => {
        const mesh = surfaceMesh(new THREE.BoxGeometry(...size), 'wood', { color });
        mesh.position.set(...at);
        parent.add(mesh);
        return mesh;
      };
      // 枠: 背板・側板・仕切り・幕板・天板。棚板は部屋の側で当たり判定とともに置く
      wood(this, [width, top, 0.03], [x, top / 2, wall + 0.015], 0x4a2f1b);
      [-1, 1].forEach((side) => wood(this, [0.05, top, depth], [x + side * (width / 2 + 0.025), top / 2, middle]));
      [-0.8, 0, 0.8].forEach((dx) => wood(this, [0.04, head - shelf, depth - 0.03], [x + dx, (head + shelf) / 2, middle + 0.015]));
      wood(this, [width, top - head, 0.04], [x, (head + top) / 2, front - 0.02]);
      wood(this, [width + 0.2, 0.05, depth + 0.06], [x, top + 0.025, middle + 0.03]);
      // 下の段: 引き出しの左右をふさぐ板と、台輪
      [-1, 1].forEach((side) => wood(this, [0.6, shelf - 0.05, 0.04], [x + side * (width / 2 - 0.3), (shelf - 0.05) / 2, front - 0.02]));
      wood(this, [width - 1.2, 0.25, 0.04], [x, 0.125, front - 0.02], 0x5b3a20);
      wood(this, [width - 1.2, 0.25, 0.04], [x, 0.775, front - 0.02]);

      this.lamps = STATION_LOST_SLOTS.map((slot) => {
        // 区画の奥の板が、押す部品
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.74, head - shelf - 0.02, 0.02), new THREE.MeshStandardMaterial({ color: 0x3a2616, roughness: 0.9 }));
        back.position.set(slot.x, (head + shelf) / 2, wall + 0.045);
        this.add(back);
        this.button(back, 'put', slot.day, { label: slot.label });
        const map = stationCanvasTexture((g, W, H) => {
          g.fillStyle = '#f4efdf'; g.fillRect(0, 0, W, H);
          g.fillStyle = '#2d2a24'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.font = `700 ${Math.round(H * 0.8)}px sans-serif`;
          g.fillText(slot.label, W / 2, H * 0.54);
        }, 256, 0.22, 0.2);
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.2), new THREE.MeshStandardMaterial({ map, roughness: 0.7 }));
        plate.position.set(slot.x - 0.08, (head + top) / 2, front + 0.002);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 10), new THREE.MeshStandardMaterial({ color: 0x5a4a30, emissive: 0xffc24a, emissiveIntensity: 0, roughness: 0.3 }));
        lamp.position.set(slot.x + 0.14, (head + top) / 2, front);
        this.add(plate, lamp);
        return lamp;
      });

      // 引き出し。前板・底・側板・取っ手。手前へ出ると、中の鍵が見える
      this.drawer = new THREE.Group();
      this.drawer.position.set(x, 0, 0);
      const inner = width - 1.24;
      wood(this.drawer, [inner, 0.38, 0.04], [0, 0.45, front], 0x8b5e34);
      wood(this.drawer, [inner - 0.04, 0.02, depth - 0.06], [0, 0.31, middle], 0xb08a5a);
      [-1, 1].forEach((side) => wood(this.drawer, [0.02, 0.26, depth - 0.06], [side * (inner / 2 - 0.03), 0.43, middle], 0xb08a5a));
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.04), new THREE.MeshStandardMaterial({ color: 0xc9a54a, metalness: 0.6, roughness: 0.35 }));
      handle.position.set(0, 0.47, front + 0.04);
      this.drawer.add(handle);
      this.add(this.drawer);
      this.opened = cubby.state.solved;
      stationAnchorView(this, STATION_LOST_CUBBY_ANCHOR);
    }

    update(dt) {
      const { state } = this.object;
      const filled = STATION_LOST_SLOTS.every((s) => state[s.day]);
      const matched = filled ? STATION_LOST_SLOTS.filter((s) => state[s.day] === s.answer).length : 0;
      this.lamps.forEach((lamp, i) => { lamp.material.emissiveIntensity = i < matched ? 1.4 : 0; });
      const { position } = this.drawer;
      position.z += ((state.solved ? STATION_LOST_PULL : 0) - position.z) * Math.min(1, dt * 5);
      if (state.solved && !this.opened) { this.opened = true; this.playSound('audio/success', { range: 8 }); }
    }

    animating() {
      return this.object.state.solved && STATION_LOST_PULL - this.drawer.position.z > 0.002;
    }
  }

  // 引き出しの中の鍵。手に持つまでは寝かせておく
  class DrawerKeyView extends stationStaffClasses().StationKeyView {
    constructor(key, color) {
      super(key, color);
      this.body = new THREE.Group();
      this.body.add(...this.children);
      this.add(this.body);
    }
    update() {
      this.body.rotation.x = this.object.component(Holdable).state.heldBy ? 0 : -Math.PI / 2;
    }
  }

  return { LostItem, LostItemView, LostCubby, LostCubbyView, DrawerKeyView };
}

function stationBuildLostRoom(context, room) {
  const o = context.objects;
  const { THREE } = Metaroom;
  const { LostItem, LostItemView, LostCubby, LostCubbyView, DrawerKeyView } = stationLostClasses();
  const { StationKey } = stationStaffClasses();

  // 品（棚の上に5つ）
  STATION_LOST_ITEMS.forEach((it) => {
    const item = new LostItem();
    context.entities.place(it.id, item, { position: it.at, yaw: Math.PI / 2, view: new LostItemView(item, it.kind), label: it.label });
  });

  // 区画棚と引き出し（中に放送室の鍵）
  const cubby = new LostCubby();
  context.entities.place('lost.cubby', cubby, { position: STATION_LOST_CUBBY_ANCHOR, view: new LostCubbyView(cubby), label: '区画棚' });
  const key = new StationKey();
  context.entities.place('key.broadcast', key, {
    position: STATION_LOST_KEY,
    view: new DrawerKeyView(key, 0x2f9a4e),
    label: '放送室の鍵',
    prompts: () => cubby.state.solved // 引き出しが閉じている間は、案内を出さない
  });
  const { x, wall, front, width, shelf } = STATION_LOST_CUBBY;
  o.addBox({ size: [width, 0.05, front - wall], position: [x, shelf - 0.025, (front + wall) / 2], surface: 'wood', color: 0x7a4f2c });

  // 棚（西の壁の面 x -13.2 から手前）
  o.addBox({ size: [0.4, 1.0, 3.0], position: [-13.0, 0.5, -13.95], surface: 'wood', color: 0x6b4426 });

  // 台帳（東の壁に、区画棚の南寄り。北の壁の方を向けない）
  stationPlane(context, { size: [0.95, 1.2], position: [-7.205, 1.6, -11.5], rotationY: -Math.PI / 2, pixels: 1000, draw: (g, W, H) => stationDrawLedger(g, W, H) });

  // 壁の棚と、荷札の付いた預かり箱（西の壁）
  o.addBox({ size: [0.36, 0.04, 3.0], position: [-13.02, 1.95, -13.95], surface: 'wood', color: 0x6b4426, collider: false });
  [[-15.1, 0.3, 0.26], [-14.55, 0.42, 0.34], [-13.9, 0.36, 0.22], [-13.2, 0.44, 0.3], [-12.75, 0.28, 0.38]].forEach(([z, w, h]) => {
    o.addBox({ size: [0.28, h, w], position: [-13.03, 1.97 + h / 2, z], surface: 'plaster', color: 0xa98455, collider: false });
    o.addBox({ size: [0.004, 0.09, 0.13], position: [-12.888, 1.97 + h * 0.55, z], surface: 'plaster', color: 0xf4efdf, collider: false });
  });
  // 案内の札（南の壁）
  stationPlane(context, { size: [1.7, 0.5], position: [-10, 1.9, -10.405], rotationY: Math.PI, pixels: 1200, draw: (g, W, H) => {
    g.fillStyle = '#2c3f6e'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f4efdf'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${Math.round(H * 0.22)}px sans-serif`;
    g.fillText('お忘れ物は、持ち主が', W / 2, H * 0.33);
    g.fillText('来る日までお預かりします', W / 2, H * 0.67);
  } });

  // 机と椅子（椅子は座れる）
  o.addBox({ size: [1.2, 0.75, 0.6], position: [-10.0, 0.375, -11.4], surface: 'wood', color: 0x8b5e34 });
  o.addBox({ size: [0.45, 0.45, 0.45], position: [-9.0, 0.225, -11.4], surface: 'wood', color: 0x3c4b5e, seat: true });
  // 傘立て（入口の横）
  o.addCylinder({ radius: 0.14, height: 0.6, position: [-8.2, 0.3, -15.2], color: 0x4b5057, surface: 'steel' });
}

// 台帳（読める大きさ。4つの曜日の手掛かり）
function stationDrawLedger(g, W, H) {
  g.fillStyle = '#f4efdf';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#2c3f6e';
  g.fillRect(0, 0, W, H * 0.12);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${Math.round(H * 0.07)}px sans-serif`;
  g.fillText('忘れ物の台帳', W / 2, H * 0.06);
  g.fillStyle = '#2d2a24';
  g.textAlign = 'left';
  const lines = [
    '月　小さなお客様。抱いて寝ないと',
    '　　眠れないそうです。',
    '火　着く前に空が晴れて、すっかり',
    '　　忘れたとのこと。',
    '水　お孫さんの運動会が写っている',
    '　　ので、必ず返してほしい。',
    '木　ホームの風にさらわれました。',
    '　　髪が乱れて困っていました。'
  ];
  g.font = `500 ${Math.round(H * 0.043)}px sans-serif`;
  lines.forEach((line, i) => g.fillText(line, W * 0.07, H * (0.2 + i * 0.09)));
}

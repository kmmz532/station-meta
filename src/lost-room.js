// 忘れ物取扱所と、謎5（忘れ物の仕事）。品は5つ（人形・傘・写真機・帽子・楽譜帳）。
// 品は Holdable。区画棚の前で「納める」と、持っている品を区画に入れる。取り出しは、区画から手で拾えばよい。
// 4区画が正しくそろうと引き出しが開き、放送室の鍵が入っている。違う場合は、合っている数だけ上の灯が点く。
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
const STATION_LOST_CUBBY = Object.freeze([-10.0, 1.0, -16.2]); // 区画棚の中心（北の壁に付ける。操作の距離はここから測る）
const STATION_LOST_CUBBY_ANCHOR = Object.freeze([-10.0, 1.0, -14.6]); // 操作の距離は実体の位置から測るため、客が立つ側に置く
const STATION_LOST_KEY_HIDE = Object.freeze([-8.4, 0.13, -11.0]); // 放送室の鍵。引き出しが開くまでは区画棚から離れた床に置く
const STATION_LOST_KEY_OPEN = Object.freeze([-10.0, 0.13, -15.4]);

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
    if (kind === 'doll') {
      add(new THREE.SphereGeometry(0.07, 16, 12), 0xf2d3b0, 0, 0.23, 0);
      add(new THREE.ConeGeometry(0.1, 0.2, 16), 0xd94f70, 0, 0.1, 0);
      add(new THREE.SphereGeometry(0.035, 10, 8), 0xe8b25a, 0.0, 0.31, 0.02);
    } else if (kind === 'umbrella') {
      add(new THREE.SphereGeometry(0.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0xc0392b, 0, 0.1, 0, Math.PI, 0, 0);
      add(new THREE.CylinderGeometry(0.008, 0.008, 0.6, 8), 0x3c4147, 0, -0.1, 0);
      add(new THREE.TorusGeometry(0.03, 0.007, 8, 14, Math.PI), 0x3c4147, 0, -0.4, 0, 0, 0, Math.PI / 2);
    } else if (kind === 'camera') {
      add(new THREE.BoxGeometry(0.26, 0.18, 0.14), 0x2d2a24, 0, 0, 0);
      add(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 20), 0x1d1d1f, 0, 0, 0.1, Math.PI / 2, 0, 0);
      add(new THREE.BoxGeometry(0.1, 0.04, 0.08), 0xb9bec4, 0, 0.11, -0.02);
    } else if (kind === 'hat') {
      add(new THREE.CylinderGeometry(0.15, 0.16, 0.14, 24), 0x1f2b3d, 0, 0.07, 0);
      add(new THREE.CylinderGeometry(0.25, 0.25, 0.025, 28), 0x1f2b3d, 0, 0.01, 0);
      add(new THREE.BoxGeometry(0.31, 0.03, 0.02), 0xc9a54a, 0, 0.06, 0.15);
    } else {
      add(new THREE.BoxGeometry(0.22, 0.3, 0.03), 0x2c6fbf, 0, 0, 0);
      const page = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.26), mat(0xf6f2e6));
      page.position.set(0, 0, 0.018);
      group.add(page);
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
      put: { label: '納める', reach: 2.4, accepts: (day) => STATION_LOST_SLOTS.some((s) => s.day === day) }
    };

    put(player, day) {
      if (this.state[day]) return this.refuse('その区画には、もう品があります');
      const held = STATION_LOST_ITEMS.find((it) => this.world.object(it.id)?.component(Holdable)?.state.heldBy === player.id);
      if (!held) return this.refuse('品物を持っていません');
      const slot = STATION_LOST_SLOTS.find((s) => s.day === day);
      const comp = this.world.object(held.id).component(Holdable);
      comp.putDown(player);
      this.world.object(held.id).position = { x: slot.x, y: 1.2, z: STATION_LOST_CUBBY[2] + 0.22 };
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
        if (key) key.position = { x: STATION_LOST_KEY_OPEN[0], y: STATION_LOST_KEY_OPEN[1], z: STATION_LOST_KEY_OPEN[2] };
      }
    }
  }

  class LostCubbyView extends ObjectView {
    constructor(cubby) {
      super(cubby);
      this.lamps = [];
      this.drawer = null;
      const { surfaceMesh } = Metaroom;
      const body = surfaceMesh(new THREE.BoxGeometry(2.4, 2.0, 0.4), 'wood', { color: 0x6b4426 });
      body.position.set(STATION_LOST_CUBBY[0], STATION_LOST_CUBBY[1], STATION_LOST_CUBBY[2]);
      this.add(body);
      STATION_LOST_SLOTS.forEach((s) => {
        const hole = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.02), new THREE.MeshStandardMaterial({ color: 0x2b1d12 }));
        hole.position.set(s.x, 1.2, STATION_LOST_CUBBY[2] + 0.21);
        this.add(hole);
        this.button(hole, 'put', s.day, { label: s.label });
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshStandardMaterial({ color: 0x3a2e1e, emissive: 0xffc24a, emissiveIntensity: 0 }));
        lamp.position.set(s.x, 1.8, STATION_LOST_CUBBY[2] + 0.22);
        this.add(lamp);
        this.lamps.push(lamp);
      });
      // 引き出し（下の段）。開くと、中に放送室の鍵が見える
      this.drawer = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.36, 0.04), new THREE.MeshStandardMaterial({ color: 0x8b5e34 }));
      this.drawer.position.set(STATION_LOST_CUBBY[0], 0.4, STATION_LOST_CUBBY[2] + 0.22);
      this.add(this.drawer);
      stationAnchorView(this, STATION_LOST_CUBBY_ANCHOR);
    }

    update(dt) {
      const state = this.object.state;
      const matched = STATION_LOST_SLOTS.filter((s) => state[s.day] === s.answer).length;
      this.lamps.forEach((lamp, i) => { lamp.material.emissiveIntensity = i < matched ? 1.4 : 0; });
      const target = state.solved ? STATION_LOST_CUBBY[2] + 0.22 - 0.45 : STATION_LOST_CUBBY[2] + 0.22;
      const step = (dt || 0) * 2;
      this.drawer.position.z += (target - this.drawer.position.z) * Math.min(1, step || 1);
      if (state.solved && !this.opened) { this.opened = true; this.playSound('audio/success', { range: 8 }); }
    }
  }

  return { LostItem, LostItemView, LostCubby, LostCubbyView };
}

function stationBuildLostRoom(context, room) {
  const o = context.objects;
  const { THREE } = Metaroom;
  const { LostItem, LostItemView, LostCubby, LostCubbyView } = stationLostClasses();
  const { StationKey, StationKeyView } = stationStaffClasses();

  // 品（棚の上に5つ）
  STATION_LOST_ITEMS.forEach((it) => {
    const item = new LostItem();
    context.entities.place(it.id, item, { position: it.at, view: new LostItemView(item, it.kind), label: it.label });
  });

  // 区画棚と引き出し（中に放送室の鍵）
  const cubby = new LostCubby();
  context.entities.place('lost.cubby', cubby, { position: STATION_LOST_CUBBY_ANCHOR, view: new LostCubbyView(cubby), label: '区画棚' });
  const key = new StationKey();
  context.entities.place('key.broadcast', key, { position: STATION_LOST_KEY_HIDE, view: new StationKeyView(key, 0x2f9a4e), label: '放送室の鍵' });

  // 棚（西の壁の面 x -13.2 から手前）
  o.addBox({ size: [0.4, 1.0, 3.0], position: [-13.0, 0.5, -13.95], surface: 'wood', color: 0x6b4426 });

  // 台帳（東の壁に、区画棚の南寄り。北の壁の方を向けない）
  stationPlane(context, { size: [0.7, 0.9], position: [-7.205, 1.6, -11.2], rotationY: -Math.PI / 2, pixels: 1000, draw: (g, W, H) => stationDrawLedger(g, W, H) });

  // 机と椅子（椅子は座れる）
  o.addBox({ size: [1.2, 0.75, 0.6], position: [-10.0, 0.375, -11.4], surface: 'wood', color: 0x8b5e34 });
  o.addBox({ size: [0.45, 0.45, 0.45], position: [-10.0, 0.225, -10.5], surface: 'wood', color: 0x3c4b5e, seat: true });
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
  g.font = `500 ${Math.round(H * 0.052)}px sans-serif`;
  lines.forEach((line, i) => g.fillText(line, W * 0.07, H * (0.2 + i * 0.09)));
}

// 最後の行先（謎9）。終電の車内の操作台（回す取っ手・決定・書き置き・表示板）と、岬公園駅の備品箱にある合図灯。
// 台は、電車と一緒に動く。操作できるのは、電車が止まっている間とする。chosen が 2 になると、車内のLCD（train-lcd.js）が「岬公園 行き」に変わる。
// 合図灯は手に持つ物。電車が出ても、持っている間は見える。

const STATION_DEST = Object.freeze({
  at: [12.8, 0, -37.6],   // 台の原点（台の中央、床の高さ）。東の端の壁の内側
  correct: 2,             // 正しい取っ手の向き（M03 のとき pointed が 2）
  note: ['最後の行先は、', '待合室で お客様を見守ってきた', '絵の場所。', '駅の番号は、', '車内の案内が知っている。'],
  marks: ['M01', 'M02', 'M03', 'M04', '米田'], // 取っ手の向き。上から右回り
  wrong: (name) => `${name}ではないようです。\n書き置きを確かめてください。`,
  colors: [0xff3b2f, 0xffd23f, 0x3ddc84, 0xffffff] // 0 赤・1 黄・2 緑・3 白
});

const STATION_DEST_STEP = Math.PI * 2 / STATION_DEST.marks.length;

// 米田駅に止まっているか
function trainStopped(world) {
  return world?.object('platform.train')?.state.phase === 'stopped';
}

// 電車が見えていて、乗っていられる間
function trainHere(world) {
  return ['stopped', 'testing', 'visiting'].includes(world?.object('platform.train')?.state.phase);
}

function stationDestinationClasses() {
  const { THREE, EntityObject, Holdable, ObjectView, surfaceMesh } = Metaroom;

  class TrainDestination extends EntityObject {
    static state = { pointed: 0, sign: null, chosen: null, message: '', local: false }; // sign は行先幕に出す行先。取っ手を回すと、すぐに変わる。local は、種別が各停か
    static actions = {
      turn: { label: '回す', reach: 2.4 },
      turnBy: { reach: 2.4, accepts: (step) => step === 1 || step === -1 }, // ホイール
      swap: { label: '種別を変える', reach: 2.4 },
      decide: { label: '決定', reach: 2.4 }
    };

    // 地上に出た後は、どの駅でも、何度でも行先を変えられる
    get free() { return stationCleared(this.world); }
    get ready() {
      const { phase } = this.world.object('platform.train').state;
      return phase === 'stopped' || (phase === 'visiting' && this.free);
    }

    // 操作できない理由。電車が止まっている間で、行先が決まる前だけ操作できる
    blocked() {
      if (!this.ready) return '電車が止まってから操作できます';
      if (this.free) return null;
      if (this.state.chosen !== null) return '行先は決まっています';
      return null;
    }
    turn() { return this.turnBy(null, 1); }
    turnBy(_player, step) {
      const why = this.blocked();
      if (why) return this.refuse(why);
      const { state } = this;
      state.pointed = state.sign = (state.pointed + step + STATION_DEST.marks.length) % STATION_DEST.marks.length;
      if (this.free) state.chosen = state.pointed;
    }
    swap() {
      if (!this.free) return this.refuse('今日の終電は、急行です');
      const why = this.blocked();
      if (why) return this.refuse(why);
      this.state.local = !this.state.local;
    }
    decide() {
      const why = this.blocked();
      if (why) return this.refuse(why);
      this.state.sign = this.state.pointed;
      if (this.free) return this.world.object('train.trial').go(); // 自由運転では、そのまま出発する
      if (this.state.pointed === STATION_DEST.correct) {
        this.state.chosen = STATION_DEST.correct;
        this.state.message = '';
      } else {
        this.state.message = STATION_DEST.wrong(stationStopName(this.state.pointed));
      }
    }
  }

  // 合図灯。持っている間だけ色を変えられる
  class TrainLantern extends EntityObject {
    components = { holdable: new Holdable({ offset: { up: -0.07 } }) }; // 下の握りを持つ。灯は手の上に出る
    static state = { color: 0 };
    static actions = {
      recolor: { label: '色を変える', when: (lantern, player) => lantern.component(Holdable)?.state.heldBy === player.id }
    };

    recolor(player) {
      if (this.component(Holdable).state.heldBy !== player.id) return this.refuse('手に持ってから色を変えられます');
      this.state.color = (this.state.color + 1) % STATION_DEST.colors.length;
    }
  }

  const matte = (color, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const add = (parent, geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const box = (parent, w, h, d, material, x, y, z) => add(parent, new THREE.BoxGeometry(w, h, d), material, x, y, z);
  // 文字の板。lines は [文, 高さの割合] の並び
  const plate = (parent, [w, h], [x, y, z], pixels, draw) => {
    const map = stationCanvasTexture(draw, pixels, w, h);
    return add(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.22, roughness: 0.7 }), x, y, z);
  };

  // 運転台の形の操作台。向きは、+Z が立つ人の側、+X が立つ人から見て右。原点は台の中央の床
  // 下は左右の袖と物入れ、上は手前へ傾けた操作盤（左から、書き置き・取っ手・表示板と決定）
  class DestinationView extends ObjectView {
    constructor(dest) {
      super(dest);
      const steel = { color: 0x55625c };
      const shell = (w, h, d, x, y, z) => {
        const mesh = surfaceMesh(new THREE.BoxGeometry(w, h, d), 'steel', steel);
        mesh.position.set(x, y, z);
        this.add(mesh);
      };
      for (const side of [-1, 1]) shell(0.5, 0.78, 0.42, side * 0.7, 0.39, -0.02);
      shell(0.9, 0.1, 0.4, 0, 0.05, -0.03);
      shell(0.9, 0.68, 0.03, 0, 0.44, -0.215);
      // 中央の下の、機器箱の扉
      for (const side of [-1, 1]) {
        const leaf = surfaceMesh(new THREE.BoxGeometry(0.44, 0.66, 0.022), 'steel', { color: 0x6d7a73 });
        leaf.position.set(side * 0.223, 0.44, 0.185);
        this.add(leaf);
        box(this, 0.016, 0.12, 0.022, matte(0xc6cacd, 0.3, 0.7), side * 0.055, 0.44, 0.207);
      }
      // 操作盤の胴。横から見た形を、台の幅だけ押し出す
      const side = new THREE.Shape([[-0.23, 0.78], [0.24, 0.78], [0.24, 0.86], [-0.02, 1.5], [-0.23, 1.5]].map(([z, y]) => new THREE.Vector2(-z, y)));
      const hood = add(this, new THREE.ExtrudeGeometry(side, { depth: 1.9, bevelEnabled: false }), matte(0x4a5650, 0.5, 0.3), -0.95, 0, 0);
      hood.rotation.y = Math.PI / 2;
      // 盤の面。ここから先は、面の上の位置（x・y）と、面からの高さ（z）で置く
      const face = new THREE.Group();
      face.position.set(0, 1.18, 0.11);
      face.rotation.x = -Math.atan2(0.26, 0.64);
      this.add(face);
      box(face, 1.8, 0.6, 0.012, matte(0x22282a, 0.45, 0.2), 0, 0, 0.004);
      const trim = matte(0xb9bdb8, 0.3, 0.7);
      for (const y of [-0.305, 0.305]) box(face, 1.84, 0.014, 0.024, trim, 0, y, 0.006);
      for (const x of [-0.913, 0.913]) box(face, 0.014, 0.624, 0.024, trim, x, 0, 0.006);

      // 書き置き
      plate(face, [0.56, 0.46], [-0.58, 0, 0.013], 1024, (g, W, H) => {
        g.fillStyle = '#f7f3e6'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#1d1d1f'; g.textBaseline = 'middle';
        g.font = `${Math.round(W * 0.06)}px "Yu Mincho", serif`;
        STATION_DEST.note.forEach((line, i) => g.fillText(line, W * 0.05, H * (0.15 + i * 0.175)));
      });
      for (const x of [-0.82, -0.34]) add(face, new THREE.SphereGeometry(0.011, 16, 10), matte(0xb5342a, 0.35), x, 0.205, 0.016);

      // 取っ手と、向きの先の番号（上から右回りに M01〜M04・米田）
      add(face, new THREE.CylinderGeometry(0.15, 0.155, 0.018, 48), trim, 0, 0, 0.018).rotation.x = Math.PI / 2;
      this.dial = new THREE.Group();
      this.dial.position.set(0, 0, 0.027);
      add(this.dial, new THREE.CylinderGeometry(0.105, 0.115, 0.03, 48), matte(0x15181a, 0.4), 0, 0, 0.015).rotation.x = Math.PI / 2;
      box(this.dial, 0.045, 0.19, 0.045, matte(0x8f2b22, 0.35), 0, 0, 0.05);
      box(this.dial, 0.012, 0.075, 0.004, matte(0xf4f1e8), 0, 0.055, 0.0745); // 向きの印
      face.add(this.dial);
      STATION_DEST.marks.forEach((name, k) => plate(face, [0.13, 0.07], [Math.sin(k * STATION_DEST_STEP) * 0.228, Math.cos(k * STATION_DEST_STEP) * 0.222, 0.013], 256, (g, W, H) => {
        g.fillStyle = name === '米田' ? '#2f6b54' : '#1d4e79'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#ffffff'; g.font = `bold ${Math.round(H * 0.68)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(name, W / 2, H * 0.54);
      }));

      // 表示板と、決定のボタン
      box(face, 0.54, 0.24, 0.02, matte(0x101312, 0.4), 0.6, 0.14, 0.012);
      this.board = plate(face, [0.5, 0.2], [0.6, 0.14, 0.0235], 768, () => {});
      add(face, new THREE.CylinderGeometry(0.075, 0.08, 0.016, 40), trim, 0.73, -0.12, 0.016).rotation.x = Math.PI / 2;
      this.key = new THREE.Group();
      this.key.position.set(0.73, -0.12, 0.024);
      add(this.key, new THREE.CylinderGeometry(0.055, 0.058, 0.03, 40), matte(0xc0392b, 0.35), 0, 0, 0.012).rotation.x = Math.PI / 2;
      face.add(this.key);
      for (const [value, x] of [['種別', 0.47], ['決定', 0.73]]) plate(face, [0.14, 0.055], [x, -0.245, 0.013], 256, (g, W, H) => {
        g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#1d1d1f'; g.font = `bold ${Math.round(H * 0.72)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(value, W / 2, H * 0.55);
      });
      // 種別。押すと、急行と各停が入れ替わる
      box(face, 0.2, 0.12, 0.02, trim, 0.47, -0.12, 0.012);
      this.kind = plate(face, [0.18, 0.1], [0.47, -0.12, 0.0235], 360, () => {});
      this.kind.material.emissiveIntensity = 0.7;

      this.pointed = dest.state.pointed;
      this.target = this.angle = dest.state.pointed;
      stationSolid(this, [1.9, 0.78, 0.4], [0, 0.39, -0.03]);
      stationSolid(this, [1.9, 0.72, 0.4], [0, 1.14, -0.03]);

      this.button(this.dial, 'turn', null, { label: '行先の取っ手', sound: 'audio/switch', wheel: 'turnBy' });
      this.button(this.kind, 'swap', null, { label: '種別', sound: 'audio/switch', wheel: true });
      this.button(this.key, 'decide', null, { label: '行先' });
    }

    paintBoard(text) {
      const { map } = this.board.material;
      const { width: W, height: H } = map.image;
      const g = map.image.getContext('2d');
      g.fillStyle = '#10201a'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#ffb347'; g.font = `bold ${Math.round(H * 0.17)}px sans-serif`; g.textBaseline = 'middle';
      const lines = text.split('\n');
      lines.forEach((line, i) => g.fillText(line, W * 0.05, H * (0.5 + (i - (lines.length - 1) / 2) * 0.27)));
      map.needsUpdate = true;
    }

    update(dt = 0) {
      const { world, state: { pointed, message, chosen, local } } = this.object;
      this.visible = trainHere(world);
      // 取っ手は1回に1つずつ回る（米田から M01 へは、続けて回す）
      if (pointed !== this.pointed) {
        const { length } = STATION_DEST.marks, step = (pointed - this.pointed + length) % length;
        this.target += step > length / 2 ? step - length : step; // 近いほうへ回す
        this.pointed = pointed;
      }
      this.angle += (this.target - this.angle) * Math.min(1, dt * 10);
      if (Math.abs(this.target - this.angle) < 1e-3) this.angle = this.target;
      this.dial.rotation.z = -this.angle * STATION_DEST_STEP;
      if (local !== this.local) {
        this.local = local;
        const { map } = this.kind.material, { width: W, height: H } = map.image, g = map.image.getContext('2d'), { name, color } = stationKind(local);
        g.fillStyle = color; g.fillRect(0, 0, W, H);
        g.fillStyle = '#ffffff'; g.font = `bold ${Math.round(H * 0.62)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(name, W / 2, H * 0.54);
        map.needsUpdate = true;
      }
      const { passed, phase } = world?.object('platform.train')?.state ?? {};
      const text = world && this.object.free ? `${stationKind(local).name}  ${stationStopName(pointed)}\n${phase === 'testing' ? '運転中です。' : '「決定」で出発します。'}` : chosen !== null ? passed ? '行先  岬公園\n点検は済んでいます。' : '行先  岬公園\n後ろの点検盤で、試運転へ。' : message || '行先を合わせて\n決定を押してください。';
      if (text === this.text) return;
      if (this.text !== undefined && chosen !== null && !this.object.free) this.playSound('audio/complete');
      this.text = text;
      this.paintBoard(text);
    }

    animating() {
      return this.angle !== this.target;
    }
  }

  // 合図灯。ガラスと光は、state.color の色になる。備品箱が開いてから見える
  class LanternView extends ObjectView {
    constructor(lantern) {
      super(lantern);
      const metal = matte(0x2f3a36, 0.4, 0.6);
      const brass = matte(0xb8924a, 0.3, 0.8);
      const ring = (r0, r1, h, y, material) => add(this, new THREE.CylinderGeometry(r0, r1, h, 32), material, 0, y, 0);
      // 下から、足・握り・受け皿・灯室・笠
      ring(0.03, 0.036, 0.014, 0.007, metal);
      ring(0.015, 0.018, 0.112, 0.07, matte(0x3a2417, 0.6));
      ring(0.034, 0.018, 0.018, 0.135, brass);
      this.glass = new THREE.MeshStandardMaterial({ emissiveIntensity: 1.1, transparent: true, opacity: 0.85, roughness: 0.15 });
      ring(0.028, 0.028, 0.08, 0.184, this.glass);
      for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 + k * Math.PI / 2;
        add(this, new THREE.CylinderGeometry(0.0025, 0.0025, 0.082, 8), metal, Math.cos(a) * 0.032, 0.184, Math.sin(a) * 0.032);
      }
      ring(0.034, 0.034, 0.006, 0.227, brass);
      ring(0.013, 0.04, 0.028, 0.244, metal);
      ring(0.01, 0.01, 0.012, 0.264, brass);
      this.light = new THREE.PointLight(0xffffff, 0.3, 5, 1.2);
      this.light.position.set(0, 0.184, 0);
      this.add(this.light);
    }

    update() {
      const { world, state } = this.object;
      this.visible = Boolean(world?.object('misaki.beacon')?.state.accepted);
      for (const color of [this.glass.color, this.glass.emissive, this.light.color]) color.setHex(STATION_DEST.colors[state.color]);
    }
  }

  return { TrainDestination, TrainLantern, DestinationView, LanternView };
}

function stationBuildTrainDestination(context) {
  const { TrainDestination, TrainLantern, DestinationView, LanternView } = stationDestinationClasses();
  const yaw = -Math.PI / 2; // 立つ人は台の西側

  const dest = new TrainDestination();
  const desk = new DestinationView(dest);
  context.entities.place('train.destination', dest, {
    position: STATION_DEST.at, yaw, room: 'station',
    view: desk,
    label: '操作台',
    prompts: () => dest.ready && (dest.free || dest.state.chosen === null) // 決まった後は、地上に出るまで操作を出さない
  });
  const lantern = new TrainLantern();
  context.entities.place('train.lantern', lantern, { position: STATION_MISAKI.lantern, view: new LanternView(lantern), label: '合図灯', prompts: () => lantern.world.object('misaki.beacon').state.accepted });

  // 3人称のカメラが車体の外（台の裏）にある間は、人を隠さないよう台を消す
  context.hooks.on('player:render', (camera) => { // 台が動いた後の、描画に使うカメラで判定する
    const front = camera.position.x < desk.position.x + 0.25;
    for (const child of desk.children) if (!desk.solids.has(child)) child.visible = front;
  });
}

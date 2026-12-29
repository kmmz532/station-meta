// 最後の行先（謎9）。終電の車内の操作台（回す取っ手・決定・書き置き・表示板）と、物入れの合図灯。
// 台と物入れは、電車が止まっている間だけ見えて操作できる。chosen が 2 になると、車内のLCD（train-lcd.js）が「岬公園 行き」に変わる。
// 合図灯は手に持つ物。電車が出ても、持っている間は見える。

const STATION_DEST = Object.freeze({
  at: [13.05, 0, -37.6],  // 台の原点（台の中央、床の高さ）。東の端の壁の内側
  correct: 2,             // 正しい取っ手の向き（M03 のとき pointed が 2）
  note: ['最後の行先は、', '待合室で お客様を見守ってきた', '絵の場所。', '駅の番号は、', '車内の案内が知っている。'],
  wrong: 'この行先ではないようです。\n書き置きを確かめてください。',
  colors: [0xff3b2f, 0xffd23f, 0x3ddc84, 0xffffff] // 0 赤・1 黄・2 緑・3 白
});

function trainStopped(world) {
  return world?.object('platform.train')?.state.phase === 'stopped';
}

function stationDestinationClasses() {
  const { EntityObject, Holdable, DoorView, ObjectView } = Metaroom;
  const { THREE } = Metaroom;

  class TrainDestination extends EntityObject {
    static state = { pointed: 0, chosen: null, message: '' };
    static actions = {
      turn: { label: '回す', reach: 2.4 },
      decide: { label: '決定', reach: 2.4 }
    };

    // 操作できない理由。電車が止まっている間で、行先が決まる前だけ操作できる
    blocked() {
      if (!trainStopped(this.world)) return '電車が止まってから操作できます';
      if (this.state.chosen !== null) return '行先は決まっています';
      return null;
    }
    turn() {
      const why = this.blocked();
      if (why) return this.refuse(why);
      this.state.pointed = (this.state.pointed + 1) % 4;
    }
    decide() {
      const why = this.blocked();
      if (why) return this.refuse(why);
      if (this.state.pointed === STATION_DEST.correct) {
        this.state.chosen = STATION_DEST.correct;
        this.state.message = '';
      } else {
        this.state.message = STATION_DEST.wrong;
      }
    }
  }

  // 物入れの戸。行先が決まると、自分で開く（操作はしない）。戸は当たり判定を持たず、台の当たり判定が前を塞ぐ
  class TrainLocker extends EntityObject {
    static state = { open: false };
    constructor() {
      super();
      Object.assign(this, { width: 1.6, height: 0.7, thickness: 0.1 }); // DoorView が寸法を読む
    }

    awake() {
      return !this.state.open;
    }

    tick() {
      if (!this.state.open && this.world.object("train.destination")?.state.chosen === STATION_DEST.correct) this.state.open = true;
    }
  }

  // 合図灯。持っている間だけ色を変えられる
  class TrainLantern extends EntityObject {
    components = { holdable: new Holdable() };
    static state = { color: 0 };
    static actions = {
      recolor: { label: '色を変える', when: (lantern, player) => lantern.component(Holdable)?.state.heldBy === player.id }
    };

    recolor(player) {
      if (this.component(Holdable).state.heldBy !== player.id) return this.refuse('手に持ってから色を変えられます');
      this.state.color = (this.state.color + 1) % STATION_DEST.colors.length;
    }
  }

  const matte = (color, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness });
  const add = (parent, geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const box = (parent, w, h, d, material, x, y, z) => add(parent, new THREE.BoxGeometry(w, h, d), material, x, y, z);

  // 台。原点は台の中央の床。台の上は y 0.92、x は -0.25〜0.25（東の壁へ）、z は -1〜1（南北）
  class DestinationView extends ObjectView {
    constructor(dest) {
      super(dest);
      const body = matte(0x3f4650, 0.5);
      const top = matte(0x8a8f96, 0.4);
      // 物入れ（前の面は x -0.18。物入れの戸が付く）
      box(this, 0.43, 0.88, 0.03, body, 0.035, 0.44, -0.985);
      box(this, 0.43, 0.88, 0.03, body, 0.035, 0.44, 0.985);
      box(this, 0.03, 0.88, 1.94, body, 0.235, 0.44, 0);
      box(this, 0.38, 0.02, 1.94, body, 0.06, 0.01, 0);
      box(this, 0.04, 0.18, 1.94, body, -0.18, 0.79, 0);
      // 天板
      box(this, 0.5, 0.04, 2.0, top, 0, 0.9, 0);
      // 取っ手。台の座（円柱）と、回す棒（台座の上で、向きを変える）
      this.base = add(this, new THREE.CylinderGeometry(0.05, 0.05, 0.03, 28), matte(0x2b2f35, 0.4), 0, 0.935, -0.35);
      this.arm = new THREE.Group();
      this.arm.position.set(0, 0.95, -0.35);
      box(this.arm, 0.03, 0.03, 0.2, matte(0xc0392b, 0.35), 0, 0.015, 0.1);
      this.add(this.arm);
      // 取っ手の周りの札（M01〜M04）。取っ手の向きの先に来る
      const pos = (k) => [Math.sin((k * Math.PI) / 2) * 0.2, -0.35 + Math.cos((k * Math.PI) / 2) * 0.2];
      [0, 1, 2, 3].forEach((k) => {
        const [px, pz] = pos(k);
        const tex = stationCanvasTexture((g, W, H) => {
          g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, W, H);
          g.fillStyle = '#1d1d1f'; g.font = `bold ${Math.round(H * 0.6)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(`M0${k + 1}`, W / 2, H / 2);
        }, 256, 0.12, 0.07);
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.07), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
        plate.rotation.x = -Math.PI / 2;
        plate.position.set(px, 0.9201, pz);
        this.add(plate);
      });
      // 決定のボタン（手前の側）
      this.decideButton = add(this, new THREE.CylinderGeometry(0.035, 0.035, 0.02, 24), matte(0xb83232, 0.4), -0.12, 0.93, 0.5);
      // 書き置き（左＝北の側に、立てて置く）。字は大きく、立ったまま読める大きさ
      const noteTex = stationCanvasTexture((g, W, H) => {
        g.fillStyle = '#f7f3e6'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#1d1d1f'; g.font = `${Math.round(H * 0.075)}px sans-serif`; g.textBaseline = 'top';
        STATION_DEST.note.forEach((line, i) => g.fillText(line, W * 0.08, H * 0.1 + i * H * 0.15));
      }, 1024, 0.4, 0.3);
      const note = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), new THREE.MeshStandardMaterial({ map: noteTex, roughness: 0.8 }));
      note.rotation.y = -Math.PI / 2;
      note.position.set(0, 1.07, -0.8);
      this.add(note);
      // 表示板（小さく、決定のすぐ奥）。文は state.message から描く
      this.boardTex = stationCanvasTexture(() => {}, 512, 0.22, 0.1);
      const board = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.1), new THREE.MeshStandardMaterial({ map: this.boardTex, emissiveMap: this.boardTex, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.7 }));
      board.rotation.y = -Math.PI / 2;
      board.position.set(0.1, 0.97, 0.5);
      this.add(board);
      this.board = board;
      this.pointed = dest.state.pointed;
      this.target = this.angle = dest.state.pointed * (Math.PI / 2);
      this.message = null;
      this.button(this.base, 'turn', null, { label: '回す', sound: 'audio/switch' });
      this.button(this.decideButton, 'decide', null, { label: '決定', sound: 'audio/switch' });
      this.paintBoard('');
    }

    paintBoard(text) {
      const tex = this.boardTex;
      const g = tex.image.getContext('2d');
      const W = tex.image.width, H = tex.image.height;
      g.fillStyle = '#17241c'; g.fillRect(0, 0, W, H);
      if (text) {
        g.fillStyle = '#ffb347'; g.font = `${Math.round(H * 0.2)}px sans-serif`; g.textBaseline = 'middle';
        text.split('\n').forEach((line, i) => g.fillText(line, W * 0.06, H * (0.35 + i * 0.3)));
      }
      tex.needsUpdate = true;
    }

    update(dt = 0) {
      const dest = this.object;
      this.visible = trainStopped(dest.world);
      const { pointed, message } = dest.state;
      // 取っ手は、1段ごとに90度ずつ、なめらかに回る（3から0へは続けて回す）
      if (pointed !== this.pointed) {
        this.target += (((pointed - this.pointed) % 4) + 4) % 4 * (Math.PI / 2);
        this.pointed = pointed;
      }
      this.angle += (this.target - this.angle) * Math.min(1, dt * 10);
      if (Math.abs(this.target - this.angle) < 1e-3) this.angle = this.target;
      this.arm.rotation.y = this.angle;
      if (message !== this.message) {
        this.message = message;
        this.paintBoard(message);
      }
    }

    animating() {
      return this.angle !== this.target;
    }
  }

  // 物入れの戸の見た目。電車が止まっている間だけ見える
  class LockerView extends DoorView {
    update(dt = 0) {
      this.visible = trainStopped(this.object.world);
      super.update(dt);
    }
  }

  // 合図灯。ガラスと光は、state.color の色になる。持っている間か、物入れを開けて停車している間だけ見える
  class LanternView extends ObjectView {
    constructor(lantern) {
      super(lantern);
      const metal = matte(0x9aa0a6, 0.3);
      box(this, 0.1, 0.02, 0.1, metal, 0, 0.01, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(this, 0.012, 0.2, 0.012, metal, sx * 0.044, 0.12, sz * 0.044);
      this.glass = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.2, transparent: true, opacity: 0.55, roughness: 0.1 });
      box(this, 0.064, 0.2, 0.004, this.glass, 0, 0.12, 0.044);
      box(this, 0.064, 0.2, 0.004, this.glass, 0, 0.12, -0.044);
      box(this, 0.004, 0.2, 0.064, this.glass, 0.044, 0.12, 0);
      box(this, 0.004, 0.2, 0.064, this.glass, -0.044, 0.12, 0);
      box(this, 0.1, 0.02, 0.1, metal, 0, 0.23, 0);
      add(this, new THREE.TorusGeometry(0.03, 0.005, 10, 24), metal, 0, 0.26, 0).rotation.x = Math.PI / 2;
      this.light = new THREE.PointLight(0xffffff, 3, 5, 2);
      this.light.position.set(0, 0.12, 0);
      this.add(this.light);
    }

    update() {
      const lantern = this.object;
      const world = lantern.world;
      const held = Boolean(lantern.component(Holdable)?.state.heldBy);
      const locker = world?.object('train.locker');
      this.visible = held || Boolean(locker?.state.open && trainStopped(world));
      const color = STATION_DEST.colors[lantern.state.color];
      this.glass.color.setHex(color);
      this.glass.emissive.setHex(color);
      this.light.color.setHex(color);
    }
  }

  return { TrainDestination, TrainLocker, TrainLantern, DestinationView, LockerView, LanternView };
}

function stationBuildTrainDestination(context) {
  const { colliderFromObject } = Metaroom;
  const { THREE } = Metaroom;
  const { TrainDestination, TrainLocker, TrainLantern, DestinationView, LockerView, LanternView } = stationDestinationClasses();
  const at = STATION_DEST.at;

  const dest = new TrainDestination();
  context.entities.place('train.destination', dest, {
    position: at,
    view: new DestinationView(dest),
    label: '操作台',
    prompts: () => trainStopped(dest.world) && dest.state.chosen === null // 決まった後は、操作を出さない
  });
  const locker = new TrainLocker();
  context.entities.place('train.locker', locker, {
    position: [at[0] - 0.18, 0, at[2]],
    yaw: Math.PI / 2,
    view: new LockerView(locker, { style: 'swing', surface: 'steel', color: 0x4a525b, wall: 0.08 }),
    label: '物入れ',
    prompts: false
  });
  const lantern = new TrainLantern();
  context.entities.place('train.lantern', lantern, {
    position: [at[0] - 0.05, 0.02, at[2]],
    view: new LanternView(lantern),
    label: '合図灯',
    prompts: () => locker.state.open
  });

  // 止まっている間の当たり判定（台の前・後・両端）。取っ手をふさがないよう、前は当たり判定を置かない（物入れの前は歩いて入れる）
  const { x: ax, z: az } = { x: at[0], z: at[2] };
  const piece = (x0, x1, y0, y1, z0, z1) => colliderFromObject(new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new THREE.MeshBasicMaterial())
    .translateX((x0 + x1) / 2 + 0).translateY((y0 + y1) / 2).translateZ(az + (z0 + z1) / 2), { top: false });
  const desks = [piece(ax + 0.22, ax + 0.25, 0, 0.92, -1, 1), piece(ax - 0.25, ax + 0.25, 0, 0.92, -1, -0.97), piece(ax - 0.25, ax + 0.25, 0, 0.92, 0.97, 1)];
  context.hooks.filter("player:colliders", (list) => (trainStopped(dest.world) ? [...list, ...desks] : list));
}

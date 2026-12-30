// 終電（謎8）。シャッターが開いた後、最初の1人がホームの中ほどまで進むと、西のトンネルから入ってきて止まり、扉が開く。
// 規則（進みと位置）は StationTrain、見た目（モデル・扉・車内・灯）と音は StationTrainView に分ける。
// 行先が決まると、人を乗せて試運転に出る（train-trial.js）。
// 位置は進み（phase・leg・t）だけから求めるため、後から参加しても、保存から始めても、同じ所に見える。

const STATION_TRAIN = Object.freeze({
  x: 4, z: -37.6,     // 止まる位置（車体の中央）
  base: -0.84,        // 車輪の下の高さ（レールの上面）。出入口の床がホームと同じ高さになる
  lcd: 2.45,          // 扉の上の案内表示の高さ
  floor: 0.29,        // 客室の床。出入口から3段で上がる（1段で上れるのは0.12 mまで）
  steps: [[7.45, 1 / 3], [7.2, 2 / 3], [6.95, 1]], // 段の始まり（車体の中央から）と、高さの割合
  height: 4.9,
  from: -34, to: 42,  // 待っている所と、去るときに見えなくなる所（どちらもトンネルの中）
  doors: [-8.06, 8.06], // 扉の中心（車体の中央から）
  near: -28.2,        // ホームのここまで人が来ると始まる
  lead: 3.5,          // 灯が見えてから動き出すまで（秒）
  arrive: 9,          // 動き出してから止まるまで（秒）
  leave: 9,           // 合図から見えなくなるまで（秒）
  chime: 1.1,         // 扉が閉まる合図を鳴らしてから、閉まり始めるまで（秒）
  start: 2.6,         // 合図を鳴らしてから、動き出すまで（秒）
  after: 0.9,         // 止まってから、ホームの柵に続いて扉が開くまで（秒）
  chimes: { open: 'audio/notes@0.3:G5 D#5 - G5 D#5', close: 'audio/notes@0.17:A5 F5 A5 F5 A5 F5' }
});

// 進みの段階。away（来ていない）→ arriving（入ってくる）→ stopped（米田駅に停車）⇄ testing（人を乗せて走る）⇄ visiting（岬公園駅に停車）
// stopped → leaving（合図で出る）→ gone（去った。呼び直すと arriving）
function stationTrainX(state) {
  const { phase, t } = state;
  if (phase === 'testing') return stationTrialX(state);
  if (phase === 'visiting') return STATION_MISAKI.x;
  const { x, from, to, lead, arrive, leave, start } = STATION_TRAIN;
  if (phase === 'away') return from;
  if (phase === 'arriving') {
    const left = 1 - Math.min(1, Math.max(0, t - lead) / arrive);
    return x - (x - from) * left ** 2; // 一定の強さで減速する
  }
  if (phase === 'leaving') return x + (to - x) * Math.min(1, Math.max(0, t - start) / (leave - start)) ** 2; // 扉が閉まった後に動く
  return phase === 'gone' ? from : x; // 去った後は、次に来るときの所で待つ
}

function stationTrainClasses() {
  const { THREE, Carrier, EntityObject, Holdable, ObjectView, detachParts, surfaceMesh } = Metaroom;
  const { x: stopX, doors, z, base, floor, steps, height, near, lead, arrive, leave } = STATION_TRAIN;

  class StationTrain extends EntityObject {
    components = { cargo: new Carrier({ size: [18.6, 2.4, 3], at: [0, -0.05, 0] }) }; // 車内に置いた物も、一緒に走る
    // leg・from・empty は走っている間（testing）の進み。passed は点検が済んだか、tested は合図灯を持ち帰ったか
    static state = { phase: 'away', t: 0, leg: null, from: 0, passed: false, empty: 0, tested: false };

    get moving() {
      const { phase, leg } = this.state;
      return phase === 'arriving' || phase === 'leaving' || (phase === 'testing' && leg !== 'halt');
    }

    awake() {
      if (this.moving || ['testing', 'visiting'].includes(this.state.phase)) return true;
      if (this.state.phase === 'away') return Boolean(this.world.object('concourse.shutter')?.state.open);
      return this.state.phase === 'stopped' && Boolean(this.world.object('platform.signal')?.state.given);
    }

    tick(dt) {
      const { state } = this;
      if (state.phase === 'away') {
        if (this.world.object('concourse.shutter')?.state.open && this.world.players.some(({ position }) => position && position.z < near)) this.begin('arriving');
      } else if (state.phase === 'stopped') {
        if (this.world.object('platform.signal')?.state.given) this.begin('leaving');
      } else if (state.phase === 'testing') {
        this.trial(dt);
      } else if (state.phase === 'visiting') {
        // 岬公園駅に誰もいなくなったら、米田駅へ戻す
        if (this.idle(dt, this.world.players.some(({ position: p }) => p && p.x > STATION_MISAKI.border))) this.depart('home');
      } else if (this.moving) {
        state.t += dt;
        if (state.phase === 'arriving' && state.t >= lead + arrive) this.begin('stopped');
        else if (state.phase === 'leaving' && state.t >= leave) this.begin('gone');
      }
      const x = stationTrainX(state);
      if (this.position.x !== x) this.position.x = x;
      // トンネルの中で部屋を切り替える。車内の物と、乗っている人も一緒に移る
      const room = stationRoomAt(x);
      if (this.room !== room) this.room = room;
    }

    begin(phase) {
      this.state.phase = phase;
      this.state.t = 0;
      this.position.x = stationTrainX(this.state);
      this.state.empty = 0;
      if (phase === 'stopped' || phase === 'visiting') this.board();
      if (phase === 'leaving') this.returnBelongings();
    }

    // 車内の操作台・点検盤と、置いてある持ち物を、電車と一緒に動くようにする
    board() {
      for (const id of ['train.destination', 'train.trial']) {
        const object = this.world.object(id);
        if (object && !object.parent && !object.following) object.attachTo(this);
      }
      for (const { object, state } of this.world.components(Holdable)) if (!state.heldBy && !object.parent) Carrier.load(object);
    }

    // 人を乗せて走り出す。着くまで扉は開かない
    depart(leg) {
      this.board();
      Object.assign(this.state, { phase: 'testing', t: -STATION_TRAIN.start, leg, from: this.position.x, empty: 0 }); // 扉が閉まった後に動く
    }

    go(leg) {
      Object.assign(this.state, { leg, t: -1, from: this.position.x });
    }

    // 誰もいない状態が続いたか
    idle(dt, occupied) {
      this.state.empty = occupied ? 0 : this.state.empty + dt;
      return this.state.empty > STATION_TRIAL.empty;
    }

    trial(dt) {
      const { state } = this;
      if (state.leg === 'halt') {
        // 乗っていた人が全員いなくなったら、駅へ戻す（ホームの人が続きをできるように）
        if (this.idle(dt, this.riders.length > 0)) this.go('home');
        return;
      }
      state.t += dt;
      if (state.t < stationTrialSeconds(state)) return;
      if (state.leg === 'out') { state.leg = 'halt'; state.empty = 0; }
      else if (state.leg === 'again') this.go('out');
      else if (state.leg === 'onward') this.begin('visiting');
      else {
        const lantern = this.world.object('train.lantern');
        if (state.passed && lantern && stationRoomAt(lantern.position.x) === 'station') state.tested = true;
        this.begin('stopped');
      }
    }

    // 車内に置いたままの持ち物を、東の扉の前のホームへ移す（電車が去った後に、宙に残らないようにする）
    returnBelongings() {
      const left = this.world.components(Holdable).filter((part) => !part.state.heldBy).map((part) => part.object)
        .filter(({ position }) => Math.abs(position.x - stopX) < 9.4 && Math.abs(position.z - z) < 1.8);
      left.forEach((object, k) => { object.attachTo(null); object.position = { x: stopX + doors[1] - 0.8 + k * 0.4, y: 0, z: -34.4 }; });
    }
  }

  const paint = (color, roughness = 0.5) => new THREE.MeshStandardMaterial({ color, roughness });
  const steel = () => new THREE.MeshStandardMaterial({ color: 0xc6cacd, metalness: 0.65, roughness: 0.3 });
  const part = (parent, geometry, material, x, y, zz) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, zz);
    parent.add(mesh);
    return mesh;
  };

  // 原点は、車体の中央の、車内の床の高さ。+X が進む向き、+Z がホーム側
  class StationTrainView extends ObjectView {
    constructor(train, objects) {
      super(train);
      this.objects = objects;
      this.open = Number(this.doorsOpen); // 途中から参加した人には、開いた扉を見せる
      this.last = { phase: train.state.phase, x: stationTrainX(train.state) };
      this.leaves = [];
      this.model = objects.addModel('models/train', { height, rotationY: Math.PI / 2, position: [0, base, 0], collider: false, parent: this });
      this.model.ready.then(() => { this.cutDoors(); this.clearWindows(); }).catch((error) => console.error(error));
      this.buildInside();
      this.buildLamps();
      this.sign = stationTrainSign();
      this.add(this.sign.group);
      this.buildSolids();
      this.interior({ size: [17.7, 2.2, 2.7], at: [0.15, floor, 0] }); // 3人称でも、カメラを車内に収める
    }

    // 窓ガラスの面（車体の側面の、窓の高さにある平らな面）を、車体から分けて透明にする
    clearWindows() {
      const toView = new THREE.Matrix4(), at = new THREE.Vector3(), glass = new THREE.MeshStandardMaterial({ color: 0x9fb3ad, transparent: true, opacity: 0.16, roughness: 0.12, side: THREE.DoubleSide, depthWrite: false });
      this.updateWorldMatrix(true, true);
      const meshes = [];
      this.model.traverse((node) => { if (node.isMesh) meshes.push(node); });
      for (const mesh of meshes) {
        const { geometry } = mesh, { position } = geometry.attributes;
        const index = geometry.index ? [...geometry.index.array] : Array.from({ length: position.count }, (_, k) => k);
        toView.copy(this.matrixWorld).invert().multiply(mesh.matrixWorld);
        const pane = (vertex) => {
          at.fromBufferAttribute(position, vertex).applyMatrix4(toView);
          return Math.abs(Math.abs(at.z) - 1.63) < 0.012 && ((at.y > 1.31 && at.y < 1.83) || (at.y > 1.87 && at.y < 2.19));
        };
        const kept = [], panes = [];
        for (let k = 0; k < index.length; k += 3) {
          const face = index.slice(k, k + 3);
          (face.every(pane) ? panes : kept).push(...face);
        }
        if (!panes.length) continue;
        const windows = geometry.clone();
        windows.setIndex(panes);
        mesh.geometry = geometry.clone().setIndex(kept);
        const sheet = new THREE.Mesh(windows, glass);
        sheet.renderOrder = 1;
        mesh.add(sheet);
      }
    }

    // 体を止める所と、立てる所（床・壁・座席）。車体と一緒に動く。扉の所は、開いている間だけ通れる
    buildSolids() {
      const wall = (x0, x1, z0, z1, y0, y1, top = false) => stationSolid(this, [x1 - x0, y1 - y0, z1 - z0], [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], top);
      const half = 0.58; // 扉の幅の半分
      wall(-9.3, 9.3, -1.6, 1.86, -0.2, 0, true); // 出入口の床。ホームの縁まで届く
      for (const [end, rate] of steps) wall(-end, end, -1.6, 1.6, 0, floor * rate, true); // 段と、客室の床
      [[-9.3, doors[0] - half], [doors[0] + half, doors[1] - half], [doors[1] + half, 9.3]].forEach(([a, b]) => wall(a, b, 1.5, 1.62, 0, 2.6));
      this.shut = doors.map((at) => wall(at - half, at + half, 1.5, 1.62, 0, 2.6));
      wall(-9.3, 9.3, -1.62, -1.5, 0, 2.6);
      for (const end of [-9.4, 9.3]) wall(end, end + 0.1, -1.6, 1.6, 0, 2.6);
      for (const side of [-1, 1]) for (const cx of [-4.3, 0, 4.3]) wall(cx - 1.9, cx + 1.9, side > 0 ? 0.98 : -1.5, side > 0 ? 1.5 : -0.98, floor, floor + 0.46, true);
    }

    // 車体と一体の扉4枚（ホーム側の2か所）を切り離す。モデルから見て -X がホーム側、+Z が進む向き
    cutDoors() {
      const parts = detachParts(this.model, (center, size) => {
        if (center.x > -1.35 || size.z > 0.7 || center.y < 0.7 || center.y > 3.3) return null;
        const door = doors.findIndex((at) => Math.abs(center.z - at) < 0.6);
        return door < 0 ? null : `${door}:${center.z < doors[door] ? -1 : 1}`;
      });
      this.leaves = Object.entries(parts).map(([name, leaf]) => ({ leaf, side: Number(name.split(':')[1]) }));
      this.slideDoors();
    }

    slideDoors() {
      for (const { leaf, side } of this.leaves) leaf.position.set(this.open > 0 ? -0.05 : 0, 0, side * 0.56 * this.open);
    }

    // 車内。長い座席・仕切りの棒・つり革・灯
    buildInside() {
      const room = new THREE.Group();
      room.position.y = floor;
      this.add(room);
      const makeSeat = stationTrainSeats();
      for (const side of [-1, 1]) {
        for (const x of [-4.3, 0, 4.3]) {
          const { root, cushion } = makeSeat();
          root.position.set(x, 0, side * 1.5);
          root.rotation.y = side > 0 ? Math.PI : 0;
          room.add(root);
          this.seat(cushion, { yaw: side > 0 ? Math.PI : 0 });
        }
        part(room, new THREE.CylinderGeometry(0.014, 0.014, 12.8, 12), steel(), 0, 2.1, side * 0.75).rotation.z = Math.PI / 2;
        for (let k = 0; k < 16; k++) {
          const x = -6 + k * 0.8;
          part(room, new THREE.BoxGeometry(0.025, 0.24, 0.008), paint(0x3b2f28, 0.8), x, 1.98, side * 0.75);
          part(room, new THREE.TorusGeometry(0.05, 0.009, 10, 24), paint(0xe9e4d6, 0.4), x, 1.81, side * 0.75).rotation.y = Math.PI / 2;
        }
      }
      // 出入口から客室へ上がる段
      for (const end of [-1, 1]) for (const [from, rate, to] of [[7.45, 1 / 3, 7.2], [7.2, 2 / 3, 6.9]]) {
        const step = surfaceMesh(new THREE.BoxGeometry(from - to, floor * rate, 2.9), 'steel', { color: 0x6f6a62 });
        step.position.set(end * (from + to) / 2, floor * rate / 2, 0);
        this.add(step);
      }
      // LCD。4つの扉の上に、車内へ向けて付ける
      this.lcd = stationTrainLcd();
      this.lcdTime = 0;
      for (const x of doors) for (const side of [-1, 1]) {
        const screen = this.lcd.panel();
        screen.position.set(x, STATION_TRAIN.lcd, side * 1.37);
        screen.rotation.set(0.32, side > 0 ? Math.PI : 0, 0, 'YXZ'); // 見上げて読めるよう、下へ傾ける
        this.add(screen);
      }
      this.tubes = new THREE.MeshStandardMaterial({ color: 0xf4efe0, emissive: 0xfff0cf, emissiveIntensity: 1.2 });
      for (const x of [-4.5, -1.5, 1.5, 4.5]) part(room, new THREE.BoxGeometry(1.2, 0.05, 0.16), this.tubes, x, 2.5, 0);
      this.inside = new THREE.PointLight(0xfff0cf, 0, 13, 1.4);
      this.inside.position.set(0, 2.0, 0);
      room.add(this.inside);
    }

    // 前照灯（東の端）と尾灯（西の端）
    buildLamps() {
      const glow = (color) => new THREE.MeshStandardMaterial({ color: 0x55534c, emissive: color, emissiveIntensity: 0, roughness: 0.3 });
      this.head = glow(0xfff3d0);
      this.tail = glow(0xff2a1c);
      for (const side of [-1, 1]) {
        part(this, new THREE.CircleGeometry(0.11, 28), this.head, 9.37, 0.35, side * 1.0).rotation.y = Math.PI / 2;
        part(this, new THREE.CircleGeometry(0.08, 24), this.tail, -9.37, 0.35, side * 1.1).rotation.y = -Math.PI / 2;
      }
      this.beam = new THREE.PointLight(0xfff3d0, 0, 26, 1.2);
      this.beam.position.set(10.5, 0.8, 0);
      this.add(this.beam);
    }

    get doorsOpen() {
      return ['stopped', 'visiting'].includes(this.object.state.phase);
    }

    // 扉が閉まる合図を鳴らしている間。通れないが、扉はまだ開いて見える
    get closing() {
      const { phase, t } = this.object.state, { start, chime } = STATION_TRAIN;
      return (phase === 'testing' && t < chime - start) || (phase === 'leaving' && t < chime);
    }

    animating() {
      return this.object.moving || this.loops.size > 0 || this.doorsOpen || this.open !== Number(this.doorsOpen); // 停車中はLCDが流れる
    }

    update(dt = 0) {
      const { phase, leg, t } = this.object.state;
      const here = phase !== 'away' && phase !== 'gone';
      this.visible = here;
      this.head.emissiveIntensity = phase === 'arriving' ? Math.min(1, t / 2) * 3 : here ? 1.2 : 0;
      this.beam.intensity = phase === 'arriving' ? Math.min(1, t / 2) * 22 : here ? 5 : 0;
      this.tail.emissiveIntensity = here ? 1.6 : 0;
      this.inside.intensity = here ? 9 : 0;
      if (this.doorsOpen || phase === 'testing' || this.lcdTime === 0) this.lcd.show(this.lcdTime += dt, this.object.world?.object('train.destination')?.state.chosen ?? null, this.object.state, stationTrainX(this.object.state));
      const returning = phase === 'visiting' || (phase === 'testing' && leg === 'home');
      if (this.sign.show(returning ? STATION_LINE_STOPS.length : this.object.world?.object('train.destination')?.state.sign ?? null, dt)) this.playSound('audio/switch', { range: 20 });
      // 扉
      if (this.doorsOpen && phase !== this.last.phase) this.wait = STATION_TRAIN.after;
      this.wait = Math.max(0, (this.wait ?? 0) - dt);
      const goal = Number((this.doorsOpen && !this.wait) || this.closing);
      if (goal !== (this.goal ?? goal)) {
        this.playSound('audio/door', { range: 25 });
        this.playSound('audio/hiss', { range: 30 });
        if (goal) this.playSound(STATION_TRAIN.chimes.open, { range: 25 });
      }
      this.goal = goal;
      for (const door of this.shut) door.visible = !(this.doorsOpen && goal);
      if (this.open !== goal) {
        const step = Math.min(dt, 0.1) / 1.4;
        this.open = goal > this.open ? Math.min(goal, this.open + step) : Math.max(goal, this.open - step);
        this.slideDoors();
      }
      // 音。走る間は、3.2 m 進むごとにレールの継ぎ目が鳴る（遅くなるほど間が空く）
      const x = stationTrainX(this.object.state);
      if (this.object.moving && Math.floor(x / 3.2) !== Math.floor(this.last.x / 3.2)) this.playSound('audio/clack', { range: 45 });
      stationTrainSound(this, this.object.state);
      if (phase !== this.last.phase) {
        if (phase === 'testing' || phase === 'leaving') this.playSound(STATION_TRAIN.chimes.close, { range: 25 }); // 扉はこの後に閉まる
        else if (phase === 'arriving') this.playSound('audio/chime', { range: 60 });
      }
      this.last = { phase, x };
    }
  }

  return { StationTrain, StationTrainView };
}

function stationBuildTrain(context) {
  const { StationTrain, StationTrainView } = stationTrainClasses();
  const { z, from } = STATION_TRAIN;
  const train = new StationTrain();
  const view = new StationTrainView(train, context.objects);
  context.entities.place('platform.train', train, { position: [from, 0, z], room: 'station', view, prompts: false });
}

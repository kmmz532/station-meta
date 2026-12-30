// 終電（謎8）。シャッターが開いた後、最初の1人がホームの中ほどまで進むと、西のトンネルから入ってきて止まり、扉が開く。
// 規則（進みと位置）は StationTrain、見た目（モデル・扉・車内・灯）と音は StationTrainView に分ける。
// 行先が決まると、人を乗せて試運転に出る（train-trial.js）。
// 2両編成の急行。車両の作りは train-car.js。x は東の1両目の中央で、西の2両目へは貫通路を歩いて移れる。
// 岬公園駅だけはホームが短く、2両目の扉は開かない。
// 位置は進み（phase・leg・t）だけから求めるため、後から参加しても、保存から始めても、同じ所に見える。

const STATION_TRAIN = Object.freeze({
  x: 4, z: -37.6,     // 止まる位置（車体の中央）
  base: -0.84,        // 車輪の下の高さ（レールの上面）。出入口の床がホームと同じ高さになる
  lcd: 2.45,          // 扉の上の案内表示の高さ
  floor: 0.29,        // 客室の床。出入口から3段で上がる（1段で上れるのは0.12 mまで）
  steps: [[7.45, 1 / 3], [7.2, 2 / 3], [6.95, 1]], // 段の始まり（車体の中央から）と、高さの割合
  height: 4.9,
  from: -46, to: 64,  // 待っている所と、去るときに見えなくなる所（どちらもトンネルの中）
  doors: [-8.06, 8.06], // 扉の中心（車体の中央から）
  near: -28.2,        // ホームのここまで人が来ると始まる
  lead: 3.5,          // 灯が見えてから動き出すまで（秒）
  arrive: 9,          // 動き出してから止まるまで（秒）
  leave: 11,          // 合図から見えなくなるまで（秒）
  dwell: 14,          // 各停が、途中の駅で止まっている時間（秒）
  chime: 1.1,         // 扉が閉まる合図を鳴らしてから、閉まり始めるまで（秒）
  start: 2.6,         // 合図を鳴らしてから、動き出すまで（秒）
  glow: [24, 24, 0, 4], // 止まった駅のホームを照らす灯の強さ。岬公園は屋外、市役所前は駅が明るい
  after: 0.9,         // 止まってから、ホームの柵に続いて扉が開くまで（秒）
  chimes: { open: 'audio/notes@0.3:G5 D#5 - G5 D#5', close: 'audio/notes@0.17:A5 F5 A5 F5 A5 F5' }
});

// 進みの段階。away（来ていない）→ arriving（入ってくる）→ stopped（米田駅に停車）⇄ testing（人を乗せて走る）⇄ visiting（岬公園駅に停車）
// 自由運転では、stop の駅へ leg 'tour' で走り、visiting（その駅に停車）になる。米田駅なら stopped
// stopped → leaving（合図で出る）→ gone（去った。呼び直すと arriving）
function stationTrainX(state) {
  const { phase, t } = state;
  if (phase === 'testing') return stationTrialX(state);
  if (phase === 'visiting') return stationStopX(state.stop);
  const { x, from, to, lead, arrive, leave, start } = STATION_TRAIN;
  if (phase === 'away') return from;
  if (phase === 'arriving') {
    const left = 1 - Math.min(1, Math.max(0, t - lead) / arrive);
    return x - (x - from) * left ** 2; // 一定の強さで減速する
  }
  if (phase === 'leaving') return x + (to - x) * Math.min(1, Math.max(0, t - start) / (leave - start)) ** 2; // 扉が閉まった後に動く
  return phase === 'gone' ? from : x; // 去った後は、次に来るときの所で待つ
}

// 床の高さ。勾配では、編成の中央の線路に合わせる
const stationTrainY = (x) => stationTrackY(x - STATION_TRAIN_CAR.pitch / 2);

function stationTrainClasses() {
  const { THREE, Carrier, EntityObject, Holdable, ObjectView, detachParts, surfaceMesh } = Metaroom;
  const { x: stopX, doors, z, base, floor, steps, height, near, lead, arrive, leave } = STATION_TRAIN;

  class StationTrain extends EntityObject {
    components = { cargo: new Carrier({ size: [18.6, 2.4, 3], at: [0, -0.05, 0] }) }; // 車内に置いた物も、一緒に走る
    // leg・from・empty は走っている間（testing）の進み。passed は点検が済んだか、tested は合図灯を持ち帰ったか
    static state = { phase: 'away', t: 0, leg: null, from: 0, passed: false, empty: 0, tested: false, stop: 2, through: false }; // stop は、向かう駅か、止まっている駅。through は、各停が途中の駅に止まるか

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
      this.advance(dt);
      // 位置は、いつも進みから求める。駅の位置を変える前の保存から始めても、正しい所に止まる
      const x = stationTrainX(this.state);
      if (this.position.x !== x) this.position.x = x;
      const y = stationTrainY(x);
      if (this.position.y !== y) this.position.y = y;
      // トンネルの中で部屋を切り替える。車内の物と、乗っている人も一緒に移る
      const room = stationRoomAt(x);
      if (this.room !== room) this.room = room;
    }

    advance(dt) {
      const { state } = this;
      if (state.phase === 'away') {
        if (this.world.object('concourse.shutter')?.state.open && this.world.players.some(({ position }) => position && position.z < near)) this.begin('arriving');
      } else if (state.phase === 'stopped') {
        if (this.world.object('platform.signal')?.state.given) this.begin('leaving');
      } else if (state.phase === 'testing') {
        this.trial(dt);
      } else if (state.phase === 'visiting') {
        // 止まっている駅に誰もいなくなったら、米田駅へ戻す。米田駅の線路に人がいる間は待つ
        if (this.idle(dt, this.visitors.length > 0 || stationOnTrack(this.world))) return this.depart('home');
        // 各停は、途中の駅でしばらく扉を開け、全員が車内にいれば次の駅へ進む
        if (!state.through) return;
        state.t += dt;
        if (state.t > STATION_TRAIN.dwell && this.riders.length) {
          state.t = STATION_TRAIN.dwell - 2; // 進めないときは、2秒後にもう一度試す
          this.world.object('train.trial').go();
        }
      } else if (this.moving) {
        state.t += dt;
        if (state.phase === 'arriving' && state.t >= lead + arrive) this.begin('stopped');
        else if (state.phase === 'leaving' && state.t >= leave) this.begin('gone');
      }
    }

    // 電車と、電車が止まっている駅にいる人。東は、岬公園駅のホームの端（電車から 18 m）まで含める。市役所前は、地上の広場にいる人も含める
    get visitors() {
      if (this.room === STATION_CITY.room) return this.world.players.filter(({ position: p }) => p && p.x > STATION_CITY.border);
      return this.world.players.filter(({ position: p }) => p && p.x > this.position.x - 32 && p.x < this.position.x + 20);
    }

    // 自由運転で、駅へ向かう。through なら、着いた後にまた次の駅へ進む
    tour(stop, through) {
      Object.assign(this.state, { stop, through });
      this.depart('tour');
    }

    begin(phase) {
      this.state.phase = phase;
      this.state.t = 0;
      this.position.x = stationTrainX(this.state);
      this.position.y = stationTrainY(this.position.x);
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
      else if (state.leg === 'onward') { state.stop = 2; this.begin('visiting'); }
      else if (state.leg === 'tour') this.begin(state.stop === STATION_HOME_STOP ? 'stopped' : 'visiting');
      else {
        const lantern = this.world.object('train.lantern');
        if (state.passed && lantern && stationRoomAt(lantern.position.x) === 'station') state.tested = true;
        this.begin('stopped');
      }
    }

    // 車内に置いたままの持ち物を、東の扉の前のホームへ移す（電車が去った後に、宙に残らないようにする）
    returnBelongings() {
      const left = this.world.components(Holdable).filter((part) => !part.state.heldBy).map((part) => part.object)
        .filter(({ position }) => position.x > stopX - STATION_TRAIN_CAR.pitch - 9.4 && position.x < stopX + 9.4 && Math.abs(position.z - z) < 1.8);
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
      // 1両目（東）と2両目（西）。root は車両の中央の、車内の床の高さが原点
      this.cars = [0, -STATION_TRAIN_CAR.pitch].map((x, k) => {
        const root = new THREE.Group();
        root.position.x = x;
        this.add(root);
        const model = objects.addModel('models/train', { height, rotationY: Math.PI / 2, position: [0, base, 0], collider: false, parent: root });
        const car = { x, root, model, leaves: [], shut: [], open: this.open };
        model.ready.then(() => { this.cutDoors(car); stationClearTrainWindows(model, root); stationCutGangway(model, root, k ? 1 : -1); }).catch((error) => console.error(error));
        return car;
      });
      this.buildInside();
      stationTrainGangway(this);
      this.buildLamps();
      this.sign = stationTrainSign();
      this.add(this.sign.front);
      this.cars[1].root.add(this.sign.rear);
      this.buildSolids();
      // 3人称でも、カメラを車内に収める
      for (const { x } of this.cars) this.interior({ size: [17.7, 2.2, 2.7], at: [x, floor, 0] });
      this.interior({ size: [2.6, 2, 0.8], at: [-STATION_TRAIN_CAR.pitch / 2, 0, 0] });
    }

    // 体を止める所と、立てる所（床・壁・座席）。車体と一緒に動く。扉の所は、開いている間だけ通れる
    buildSolids() {
      const half = 0.58, pass = 0.45; // 扉と、貫通路の幅の半分
      this.cars.forEach((car, k) => {
        const wall = (x0, x1, z0, z1, y0, y1, top = false) => stationSolid(this, [x1 - x0, y1 - y0, z1 - z0], [car.x + (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], top);
        wall(-9.3, 9.3, -1.6, 1.86, -0.2, 0, true); // 出入口の床。ホームの縁まで届く
        for (const [end, rate] of steps) wall(-end, end, -1.6, 1.6, 0, floor * rate, true); // 段と、客室の床
        [[-9.3, doors[0] - half], [doors[0] + half, doors[1] - half], [doors[1] + half, 9.3]].forEach(([a, b]) => wall(a, b, 1.5, 1.62, 0, 2.6));
        car.shut = doors.map((at) => wall(at - half, at + half, 1.5, 1.62, 0, 2.6));
        wall(-9.3, 9.3, -1.62, -1.5, 0, 2.6);
        for (const side of [-1, 1]) {
          const x = side > 0 ? 9.3 : -9.4;
          if ((side < 0) === (k === 0)) for (const [a, b] of [[-1.6, -pass], [pass, 1.6]]) wall(x, x + 0.1, a, b, 0, 2.6);
          else wall(x, x + 0.1, -1.6, 1.6, 0, 2.6);
          for (const cx of [-4.3, 0, 4.3]) wall(cx - 1.9, cx + 1.9, side > 0 ? 0.98 : -1.5, side > 0 ? 1.5 : -0.98, floor, floor + 0.46, true);
        }
      });
      // 貫通路
      const x0 = 9.3 - STATION_TRAIN_CAR.pitch, w = -9.3 - x0, cx = x0 + w / 2;
      stationSolid(this, [w, 0.2, pass * 2 + 0.2], [cx, -0.1, 0], true);
      for (const side of [-1, 1]) stationSolid(this, [w, 2.4, 0.1], [cx, 1.2, side * (pass + 0.05)]);
    }

    // 車体と一体の扉4枚（ホーム側の2か所）を切り離す。モデルから見て -X がホーム側、+Z が進む向き
    cutDoors(car) {
      const parts = detachParts(car.model, (center, size) => {
        if (center.x > -1.35 || size.z > 0.7 || center.y < 0.7 || center.y > 3.3) return null;
        const door = doors.findIndex((at) => Math.abs(center.z - at) < 0.6);
        return door < 0 ? null : `${door}:${center.z < doors[door] ? -1 : 1}`;
      });
      car.leaves = Object.entries(parts).map(([name, leaf]) => ({ leaf, side: Number(name.split(':')[1]) }));
      this.slideDoors(car);
    }

    slideDoors({ leaves, open }) {
      for (const { leaf, side } of leaves) leaf.position.set(open > 0 ? -0.05 : 0, 0, side * 0.56 * open);
    }

    // 車内。両方の車両に同じ物を付ける
    buildInside() {
      this.lcd = stationTrainLcd();
      this.lcdTime = 0;
      this.tubes = new THREE.MeshStandardMaterial({ color: 0xf4efe0, emissive: 0xfff0cf, emissiveIntensity: 1.2 });
      for (const car of this.cars) Object.assign(car, stationTrainInside(this, car.root));
      this.straps = stationStrapMotion(this.cars.map(({ sway }) => sway));
    }

    // 前照灯と尾灯。編成の両端に両方あり、進む向きの端に前照灯がつく
    buildLamps() {
      const rim = new THREE.MeshStandardMaterial({ color: 0x3a3634, roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide });
      const glow = (color) => new THREE.MeshStandardMaterial({ color: 0x55534c, emissive: color, emissiveIntensity: 0, roughness: 0.3 });
      this.lamps = [1, -1].map((way) => {
        const car = this.cars[way > 0 ? 0 : 1].root, x = way * (way > 0 ? 9.44 : 9.66); // 2両目の端には、モデルの灯具がある
        const head = glow(0xfff3d0), tail = glow(0xff2a1c);
        for (const side of [-1, 1]) {
          part(car, new THREE.CircleGeometry(0.085, 28), head, x, 0.66, side * 0.96).rotation.y = way * Math.PI / 2;
          part(car, new THREE.CircleGeometry(0.085, 28), tail, x, 0.66, side * 1.36).rotation.y = way * Math.PI / 2;
          if (way > 0) for (const z of [0.96, 1.36]) part(car, new THREE.CylinderGeometry(0.105, 0.12, 0.1, 28, 1, true).rotateZ(-Math.PI / 2), rim, 9.4, 0.66, side * z);
        }
        return { x: car.position.x * (way < 0) + x, way, head, tail };
      });
      this.beam = new THREE.PointLight(0xfff3d0, 0, 26, 1.2);
      this.beam.position.set(10.5, 0.8, 0);
      this.add(this.beam);
      // 地下駅のホームに降りた人を照らす灯。止まっている間だけともる
      this.platformLight = new THREE.PointLight(0xfff1d6, 0, 30, 1.2);
      this.platformLight.position.set(-STATION_TRAIN_CAR.pitch / 2, 2.9, 4.4);
      this.add(this.platformLight);
    }

    get doorsOpen() {
      return ['stopped', 'visiting'].includes(this.object.state.phase);
    }

    // 扉が閉まる合図を鳴らしている間。通れないが、扉はまだ開いて見える
    get closing() {
      const { phase, t } = this.object.state, { start, chime } = STATION_TRAIN;
      return (phase === 'testing' && t < chime - start) || (phase === 'leaving' && t < chime);
    }

    // 岬公園駅では、2両目がホームから外れる
    get short() {
      const { phase, stop } = this.object.state;
      return phase === 'visiting' && stop === 2;
    }

    animating() {
      return this.object.moving || this.loops.size > 0 || this.talking || this.doorsOpen || this.cars.some(({ open }) => open > 0); // 停車中はLCDが流れる
    }

    update(dt = 0) {
      const { phase, leg, t } = this.object.state;
      const here = phase !== 'away' && phase !== 'gone';
      this.visible = here;
      const target = this.object.world?.object('train.destination')?.state, cleared = this.object.world && stationCleared(this.object.world);
      const returning = (phase === 'visiting' && !cleared) || (phase === 'testing' && leg === 'home');
      const back = phase === 'testing' ? stationTrialWay(this.object.state) < 0 : phase === 'visiting' && (!cleared || stationStopX(target.pointed) < this.object.position.x);
      for (const { x, way, head, tail } of this.lamps) {
        const front = here && (way < 0) === back;
        head.emissiveIntensity = !front ? 0 : phase === 'arriving' ? Math.min(1, t / 2) * 3 : 1.2;
        tail.emissiveIntensity = here && !front ? 1.6 : 0;
        if (front) this.beam.position.x = x + way * 1.1;
      }
      this.platformLight.intensity = phase === 'visiting' ? STATION_TRAIN.glow[this.object.state.stop] ?? 0 : 0;
      // 前方を照らす光は走る間だけ。車内にも届くため、止まっている間に向きを変えても明るさが変わらないようにする
      const { intensity } = this.beam, want = phase === 'testing' ? 5 : 0;
      this.beam.intensity = phase === 'arriving' ? Math.min(1, t / 2) * 22 : intensity + Math.max(-dt * 6, Math.min(dt * 6, want - intensity));
      for (const { inside } of this.cars) inside.intensity = here ? 9 : 0;
      if (here) this.straps(this.object.state, dt);
      if (this.doorsOpen || phase === 'testing' || this.lcdTime === 0) this.lcd.show(this.lcdTime += dt, target?.chosen ?? null, { ...this.object.state, free: cleared }, stationTrainX(this.object.state), target?.local);
      if (this.sign.show(returning ? STATION_HOME_STOP : target?.sign ?? null, target?.local, dt)) this.playSound('audio/switch', { range: 20 });
      // 扉
      if (this.doorsOpen && phase !== this.last.phase) this.wait = STATION_TRAIN.after;
      this.wait = Math.max(0, (this.wait ?? 0) - dt);
      const goal = Number((this.doorsOpen && !this.wait) || this.closing);
      if (goal !== (this.goal ?? goal)) {
        this.playSound(goal ? 'sounds/train-door-open' : 'sounds/train-door-close', { range: 30 });
        if (goal) this.playSound(STATION_TRAIN.chimes.open, { range: 25 });
      }
      this.goal = goal;
      this.open = goal;
      if (this.doorsOpen) this.partial = this.short;
      this.cars.forEach((car, k) => {
        const want = k && this.partial ? 0 : goal;
        for (const door of car.shut) door.visible = !(this.doorsOpen && want);
        if (car.open === want) return;
        const step = Math.min(dt, 0.1) / 1.4;
        car.open = want > car.open ? Math.min(want, car.open + step) : Math.max(want, car.open - step);
        this.slideDoors(car);
      });
      const x = stationTrainX(this.object.state);
      stationTrainSound(this, this.object.state);
      this.talking = stationTrainVoice(this, this.object.state, dt, { cleared, target });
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
  stationBuildTrainTilt(context, view);
}

// 終電（謎8）。シャッターが開いた後、最初の1人がホームの中ほどまで進むと、西のトンネルから入ってきて止まり、扉が開く。
// 規則（進みと位置）は StationTrain、見た目（モデル・扉・車内・灯）と音は StationTrainView に分ける。
// 位置は進み（phase と t）だけから求めるため、後から参加しても、保存から始めても、同じ所に見える。

const STATION_TRAIN = Object.freeze({
  x: 4, z: -37.6,     // 止まる位置（車体の中央）
  base: -0.84,        // 車輪の下の高さ（レールの上面）。出入口の床がホームと同じ高さになる
  lcd: 2.45,          // 扉の上の案内表示の高さ
  floor: 0.29,        // 客室の床。出入口から3段で上がる（1段で上れるのは0.12 mまで）
  steps: [[7.45, 1 / 3], [7.2, 2 / 3], [6.95, 1]], // 段の始まり（車体の中央から）と、高さの割合
  height: 4.9,
  from: -34, to: 42,  // 待っている所と、去った後の所（どちらもトンネルの中）
  doors: [-8.06, 8.06], // 扉の中心（車体の中央から）
  near: -28.2,        // ホームのここまで人が来ると始まる
  lead: 3.5,          // 灯が見えてから動き出すまで（秒）
  arrive: 9,          // 動き出してから止まるまで（秒）
  leave: 9            // 扉が閉まってから見えなくなるまで（秒）
});

// 進みの段階。away（来ていない）→ arriving（入ってくる）→ stopped（停車。扉が開く）→ leaving（出る）→ gone（去った）
function stationTrainX({ phase, t }) {
  const { x, from, to, lead, arrive, leave } = STATION_TRAIN;
  if (phase === 'away') return from;
  if (phase === 'arriving') {
    const left = 1 - Math.min(1, Math.max(0, t - lead) / arrive);
    return x - (x - from) * left ** 2; // 一定の強さで減速する
  }
  if (phase === 'leaving') return x + (to - x) * Math.min(1, Math.max(0, t - 2) / (leave - 2)) ** 2; // 扉が閉まる2秒の後に動く
  return phase === 'gone' ? to : x;
}

function stationTrainClasses() {
  const { THREE, EntityObject, Holdable, ObjectView, detachParts, surfaceMesh } = Metaroom;
  const { x: stopX, doors, z, base, floor, steps, height, near, lead, arrive, leave } = STATION_TRAIN;

  class StationTrain extends EntityObject {
    static state = { phase: 'away', t: 0 };

    get moving() {
      return this.state.phase === 'arriving' || this.state.phase === 'leaving';
    }

    awake() {
      if (this.moving) return true;
      if (this.state.phase === 'away') return Boolean(this.world.object('concourse.shutter')?.state.open);
      return this.state.phase === 'stopped' && Boolean(this.world.object('platform.signal')?.state.given);
    }

    tick(dt) {
      const { state } = this;
      if (state.phase === 'away') {
        if (this.world.object('concourse.shutter')?.state.open && this.world.players.some(({ position }) => position && position.z < near)) this.begin('arriving');
      } else if (state.phase === 'stopped') {
        if (this.world.object('platform.signal')?.state.given) this.begin('leaving');
      } else if (this.moving) {
        state.t += dt;
        if (state.phase === 'arriving' && state.t >= lead + arrive) this.begin('stopped');
        else if (state.phase === 'leaving' && state.t >= leave) this.begin('gone');
      }
      const x = stationTrainX(state);
      if (this.position.x !== x) this.position.x = x;
    }

    begin(phase) {
      this.state.phase = phase;
      this.state.t = 0;
      if (phase === 'leaving') this.returnBelongings();
    }

    // 車内に置いたままの持ち物を、東の扉の前のホームへ移す（電車が去った後に、宙に残らないようにする）
    returnBelongings() {
      const left = this.world.components(Holdable).filter((part) => !part.state.heldBy).map((part) => part.object)
        .filter(({ position }) => Math.abs(position.x - stopX) < 9.4 && Math.abs(position.z - z) < 1.8);
      left.forEach((object, k) => { object.position = { x: stopX + doors[1] - 0.8 + k * 0.4, y: 0, z: -34.4 }; });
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
      this.open = train.state.phase === 'stopped' ? 1 : 0; // 途中から参加した人には、開いた扉を見せる
      this.last = { phase: train.state.phase, x: stationTrainX(train.state) };
      this.leaves = [];
      this.model = objects.addModel('models/train', { height, rotationY: Math.PI / 2, position: [0, base, 0], collider: false, parent: this });
      this.model.ready.then(() => this.cutDoors()).catch((error) => console.error(error));
      this.buildInside();
      this.buildLamps();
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
      this.benches = [];
      const room = new THREE.Group();
      room.position.y = floor;
      this.add(room);
      for (const side of [-1, 1]) {
        for (const x of [-4.3, 0, 4.3]) {
          const wall = side * 1.5;
          const seat = surfaceMesh(new THREE.BoxGeometry(3.8, 0.12, 0.5), 'velvet', { color: 0x7a2430 });
          seat.position.set(x, 0.4, wall - side * 0.27);
          room.add(seat);
          this.benches.push({ seat, yaw: side > 0 ? Math.PI : 0 });
          const back = surfaceMesh(new THREE.BoxGeometry(3.8, 0.46, 0.08), 'velvet', { color: 0x7a2430 });
          back.position.set(x, 0.72, wall - side * 0.06);
          back.rotation.x = side * 0.12;
          room.add(back);
          part(room, new THREE.BoxGeometry(3.7, 0.33, 0.36), paint(0x5c6468), x, 0.17, wall - side * 0.2);
          for (const end of [-1.95, 1.95]) part(room, new THREE.CylinderGeometry(0.018, 0.018, 2.6, 16), steel(), x + end, 1.3, wall - side * 0.5);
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
        screen.position.set(x, STATION_TRAIN.lcd, side * 1.42);
        screen.rotation.set(0, side > 0 ? Math.PI : 0, 0);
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
      return this.object.state.phase === 'stopped';
    }

    animating() {
      return this.object.moving || this.doorsOpen || this.open !== Number(this.doorsOpen); // 停車中はLCDが流れる
    }

    update(dt = 0) {
      const { phase, t } = this.object.state;
      const here = phase !== 'away' && phase !== 'gone';
      this.visible = here;
      this.head.emissiveIntensity = phase === 'arriving' ? Math.min(1, t / 2) * 3 : here ? 1.2 : 0;
      this.beam.intensity = phase === 'arriving' ? Math.min(1, t / 2) * 22 : here ? 5 : 0;
      this.tail.emissiveIntensity = here ? 1.6 : 0;
      this.inside.intensity = here ? 9 : 0;
      if (this.doorsOpen) this.lcd.show(this.lcdTime += dt, this.object.world?.object('train.destination')?.state.chosen ?? null);
      // 扉
      const goal = Number(this.doorsOpen);
      if (this.open !== goal) {
        const step = Math.min(dt, 0.1) / 1.4;
        this.open = goal > this.open ? Math.min(goal, this.open + step) : Math.max(goal, this.open - step);
        this.slideDoors();
      }
      // 音。走る間は、3.2 m 進むごとにレールの継ぎ目が鳴る（遅くなるほど間が空く）
      const x = stationTrainX(this.object.state);
      if (this.object.moving && Math.floor(x / 3.2) !== Math.floor(this.last.x / 3.2)) this.playSound('audio/door', { range: 45 });
      if (phase !== this.last.phase) {
        if (phase === 'stopped' || phase === 'leaving') this.playSound('audio/door', { range: 25 });
        if (phase === 'arriving') this.playSound('audio/chime', { range: 60 });
      }
      this.last = { phase, x };
      // 座席は、止まっている間だけ座れる
      if (this.doorsOpen && !this.seats) this.seats = this.benches.map(({ seat, yaw }) => this.objects.addSeat(seat, { yaw }));
      else if (!this.doorsOpen && this.seats) {
        this.seats.forEach((seat) => seat.remove());
        this.seats = null;
      }
    }
  }

  return { StationTrain, StationTrainView };
}

function stationBuildTrain(context) {
  const { THREE, colliderFromObject } = Metaroom;
  const { StationTrain, StationTrainView } = stationTrainClasses();
  const { x, z, from, doors, floor, steps } = STATION_TRAIN;
  const train = new StationTrain();
  const view = new StationTrainView(train, context.objects);
  context.entities.place('platform.train', train, { position: [from, 0, z], view, prompts: false });

  // 3人称のとき、車内にいる人が車体に隠れないよう、カメラが車体の外にある間は車体を隠す（座席と灯は残る）
  const within = (p) => Math.abs(p.x - x) < 9.3 && Math.abs(p.z - z) < 1.5 && p.y < 3.2;
  context.hooks.on('frame', (dt, camera) => {
    const me = train.state.phase === 'stopped' && train.world.player(context.entities.selfId)?.position;
    view.model.visible = !(me && within(me) && !within(camera.position));
  });

  // 止まっている間の当たり判定（床・壁・座席）。扉の所だけ空ける。走っている間は、柵が線路への立ち入りを防ぐ
  const boxes = [];
  const wall = (x0, x1, z0, z1, y0, y1, top = false) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0));
    mesh.position.set(x + (x0 + x1) / 2, (y0 + y1) / 2, z + (z0 + z1) / 2);
    boxes.push(colliderFromObject(mesh, { top }));
  };
  const half = 0.58; // 扉の幅の半分
  wall(-9.3, 9.3, -1.6, 1.86, -0.2, 0, true); // 出入口の床。ホームの縁まで届く
  for (const [end, rate] of steps) wall(-end, end, -1.6, 1.6, 0, floor * rate, true); // 段と、客室の床
  [[-9.3, doors[0] - half], [doors[0] + half, doors[1] - half], [doors[1] + half, 9.3]].forEach(([a, b]) => wall(a, b, 1.5, 1.62, 0, 2.6));
  wall(-9.3, 9.3, -1.62, -1.5, 0, 2.6);
  for (const end of [-9.4, 9.3]) wall(end, end + 0.1, -1.6, 1.6, 0, 2.6);
  for (const side of [-1, 1]) for (const cx of [-4.3, 0, 4.3]) wall(cx - 1.9, cx + 1.9, side > 0 ? 0.98 : -1.5, side > 0 ? 1.5 : -0.98, floor, floor + 0.46, true);
  context.hooks.filter('player:colliders', (list) => (train.state.phase === 'stopped' ? [...list, ...boxes] : list));
}

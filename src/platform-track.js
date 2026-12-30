// 線路・トンネルの口・ホームの柵・可動柵。線路は床より1.1 m下（道床の上面 -1.1、レールの上面 -0.84）。
// 電車が止まる範囲は x -25.2〜13.8、z -39.3〜-35.9。扉の中心は x -4.2 と 12.2（ホーム側）。

const PLATFORM_TRACK = Object.freeze({
  edge: -35.75,     // ホームの線路側の縁
  trackZ: -37.6,    // 線路の中心
  bed: -1.1,        // 道床の上面
  mouthX: { west: 27, east: 15 }, // トンネルの口（ホームの東西の壁）の、原点からの距離
  westX: 78,        // 西の奥の黒い壁
  eastX: STATION_MISAKI.mouth, // 東の口。岬公園駅へ続く
  mouthZ0: -40.2,   // 口の北の縁
  mouthZ1: -35.0,   // 口の南の縁
  mouthTop: 4.4     // 口の上の縁
});

function stationBuildPlatformTrack(context) {
  const o = context.objects;
  const { edge, trackZ, bed, mouthX, westX, eastX, mouthZ0, mouthZ1, mouthTop } = PLATFORM_TRACK;
  const span = westX + eastX, middle = (eastX - westX) / 2;

  // 道床（砂利）。ホームの縁の外、東西とも奥の黒い壁まで
  o.addBox({ size: [span, 1.2, 4.85], position: [middle, bed - 0.6, (edge - 40.6) / 2], surface: 'gravel', color: 0x6f6c66 });
  // レールと枕木。レールの上面は、電車の車輪の下（src/train.js の base）に合わせる
  [-0.75, 0.75].forEach((dz) => {
    o.addBox({ size: [span, 0.15, 0.1], position: [middle, -0.915, trackZ + dz], surface: 'steel', color: 0xb8bcc0, collider: false });
  });
  // 枕木は1 mごと。数が多いため、まとめて描く
  const { THREE, surfaceMesh } = Metaroom;
  const tie = surfaceMesh(new THREE.BoxGeometry(0.22, 0.12, 2.6), 'wood', { color: 0xa07a52 });
  const ties = new THREE.InstancedMesh(tie.geometry, tie.material, span);
  for (let k = 0; k < span; k += 1) ties.setMatrixAt(k, new THREE.Matrix4().setPosition(-westX + 0.5 + k, -1.05, trackZ));
  context.render.scene.add(ties);

  // トンネルの口（東西）。床・壁・天井のある通路を、口の外へ続ける。ホームの壁（厚み 0.2 m）の外から始め、面を重ねない
  const wallT = 0.2, zIn = mouthZ1 - mouthZ0; // 口の幅 5.2 m
  for (const side of [-1, 1]) {
    const endX = side < 0 ? westX : eastX, mouth = side < 0 ? mouthX.west : mouthX.east;
    const x0 = mouth + wallT, len = endX - x0, cx = side * (x0 + endX) / 2;
    const wallH = mouthTop + 0.2 - bed; // 壁の上端は天井の上面まで
    // 側壁。内側の面が口の縁と揃う
    // 東の南側は、通過する駅のホームの所を空ける（passing-stations.js）
    const wall = (from, to, z) => o.addBox({ size: [to - from, wallH, 0.2], position: [(from + to) / 2, bed + wallH / 2, z], surface: 'concrete', color: 0x8d8b84 });
    wall(cx - len / 2, cx + len / 2, mouthZ0 - 0.1);
    const gaps = side > 0 ? stationPassingGaps() : [];
    [cx - len / 2, ...gaps.flat(), cx + len / 2].forEach((from, k, line) => { if (k % 2 === 0) wall(from, line[k + 1], mouthZ1 + 0.1); });
    // 道床と南の側壁の間。ホームの床がなくなる口の外で、道床を側壁まで広げる
    o.addBox({ size: [endX - mouth, 1.2, mouthZ1 - edge], position: [side * (mouth + endX) / 2, bed - 0.6, (edge + mouthZ1) / 2], surface: 'gravel', color: 0x6f6c66 });
    // 口の北の縁の下。ホームの壁は床の高さから始まるため、道床までを埋める
    o.addBox({ size: [wallT, -bed, 0.4], position: [side * (mouth + 0.1), bed / 2, mouthZ0 - 0.2], surface: 'concrete', color: 0x8d8b84 });
    // 天井。側壁の内側に収める
    o.addBox({ size: [len, 0.2, zIn], position: [cx, mouthTop + 0.1, trackZ], surface: 'ceiling', color: 0x77756f });
    // 奥の黒い壁。背景が透けないよう、通路を閉じる
    if (side < 0) o.addBox({ size: [0.2, wallH, zIn + 0.4], position: [side * (endX + 0.1), bed + wallH / 2, trackZ], surface: 'plaster', color: 0x111113 });
    // 口の枠。壁の口の縁に沿う柱と、上の横木
    const frameX = side * (mouth + 0.1);
    [mouthZ0 + 0.1, mouthZ1 - 0.1].forEach((z) => {
      o.addBox({ size: [wallT, mouthTop - bed, 0.2], position: [frameX, (bed + mouthTop) / 2, z], surface: 'steel', color: 0x7d8387 });
    });
    o.addBox({ size: [wallT, 0.25, zIn - 0.4], position: [frameX, mouthTop - 0.125, trackZ], surface: 'steel', color: 0x7d8387 });
    // 口の近くの照明（壁と分かる程度の明るさ）
    stationLamp(context, [side * (mouth + 3), mouthTop, trackZ], { size: [1.0, 0.05, 0.5], color: 0xfff1d6, intensity: 2, distance: 9 });
  }

  stationBuildPlatformFence(context);
}

// 線路側の縁の柵。枠と縦の棒（25 cm おき）。扉の所（ホームの扉 2 つと階段）は空ける
function stationBuildPlatformFence(context) {
  const o = context.objects;
  const { edge } = PLATFORM_TRACK;
  const z = edge + 0.1; // 縁の内側（ホームの上）
  const segments = [[-25.6, -24.22], [-22.62, -8.1], [-6.5, -5.0], [-3.4, 6.5], [9.5, 11.4], [13.0, 15]];
  segments.forEach(([x0, x1]) => {
    const len = x1 - x0, cx = (x0 + x1) / 2;
    o.addBox({ size: [len, 0.06, 0.08], position: [cx, 0.97, z], surface: 'steel', color: 0xb9bcc0 });  // 上の手すり
    o.addBox({ size: [len, 0.06, 0.08], position: [cx, 0.09, z], surface: 'steel', color: 0xb9bcc0 });  // 下の枠
    const n = Math.round(len / 0.25);
    for (let i = 0; i <= n; i += 1) {
      o.addBox({ size: [0.04, 0.94, 0.04], position: [x0 + (len * i) / n, 0.47, z], surface: 'steel', color: 0xb9bcc0 });
    }
  });

  // 階段の両脇の手すり（ホームの床から、階段の穴へ落ちないようにする）
  [-25.52, 6.42, 9.58].forEach((x) => {
    o.addBox({ size: [0.08, 0.06, 2.0], position: [x, 0.97, -34.6], surface: 'steel', color: 0xb9bcc0 });
    o.addBox({ size: [0.08, 0.06, 2.0], position: [x, 0.09, -34.6], surface: 'steel', color: 0xb9bcc0 });
    for (let k = 0; k <= 8; k += 1) o.addBox({ size: [0.04, 0.94, 0.04], position: [x, 0.47, -35.58 + k * 0.245], surface: 'steel', color: 0xb9bcc0 });
  });

  // 可動柵。電車の動きに合わせて自動で開閉する。閉じている間は通れない。hold を付けた柵は、電車がいないときも手で開く
  const place = stationGatePlacer(context);
  for (const [name, x] of [['west', -4.2], ['east', 12.2], ['rear.west', -23.42], ['rear.east', -7.3]])
    place(`platform.gate.${name}`, { width: 1.6, position: [x, 0, z], ...stationTrainGate(STATION_HOME_STOP) });
  // 階段の柵。電車が去った後と、ほかの駅へ行っていて、戻ってくるところではない間に開く
  const clear = (world) => {
    const train = world?.object('platform.train'), { phase, leg, stop } = train?.state ?? {};
    if (phase === 'gone' || phase === 'visiting') return true;
    return phase === 'testing' && train.position.x > 90 && (leg === 'onward' || (leg === 'tour' && stop !== STATION_HOME_STOP));
  };
  place('platform.gate.stairs', { width: 3, position: [8, 0, -33.5], opens: clear, locked: '電車がホームを離れるまで、線路には下りられません', label: '階段の柵' });
  // 西の端の柵。線路に取り残された人が、電車がいる間もホームへ上がれる。ホームの側からは開かない
  place('platform.gate.end', { width: 1.2, position: [-26.3, 0, -33.5], opens: () => false, hold: 6, below: true, locked: '電車が動いています', label: '係員用の柵' });
}

// 柵を置く関数を作る。どの駅も、同じ柵を使う
function stationGatePlacer(context) {
  const { PlatformGate, PlatformGateView } = stationPlatformGateClasses();
  return (id, { width, position, opens, hold = 0, below = false, locked, label }) => {
    const gate = new PlatformGate({ width, height: 1.1, thickness: 0.1, locked: () => locked });
    Object.assign(gate, { opens, hold, below });
    context.entities.place(id, gate, { position, room: stationRoomAt(position[0]), view: new PlatformGateView(gate), label, prompts: () => !gate.state.open });
  };
}

// 電車の扉の前の柵。stop の駅に電車が止まっている間だけ、自動で開く。電車の扉が閉まり始めてから、柵が閉まる
function stationTrainGate(stop) {
  const opens = (world) => {
    const { phase, t, from, stop: at } = world?.object('platform.train')?.state ?? {}, { start, chime } = STATION_TRAIN, after = chime + 0.8;
    if (phase === 'testing') return t < after - start && Math.abs(from - stationStopX(stop)) < 1;
    return stop === STATION_HOME_STOP ? phase === 'stopped' || (phase === 'leaving' && t < after) : phase === 'visiting' && at === stop;
  };
  return { opens, hold: 6, locked: '電車が動いています。下がってお待ちください', label: '可動柵' };
}

// 川端・米田温泉・市役所前の、電車の扉の前の柵
function stationBuildStopGates(context) {
  const place = stationGatePlacer(context);
  for (const { stop, x, name, z } of [...STATION_PASSING.stops.map((at) => ({ ...at, z: 0.14 })), { ...STATION_PASSING.city, z: 0.2 }].map((at) => ({ ...at, name: STATION_LINE_STOPS[at.stop].no })))
    stationDoorSpots(x).forEach((at, k) => place(`gate.${name}.${k + 1}`, { width: 1.5, position: [at, stationTrackY(x), PLATFORM_TRACK.edge + z], ...stationTrainGate(stop) }));
}

function stationPlatformGateClasses() {
  const { THREE, Door, ObjectView, surfaceMesh } = Metaroom;

  // opens(world) は、自動で開いている間か。hold は、手で開けたときに閉まるまでの秒数（0 なら手では開かない）。
  // below なら、線路の側にいる人だけが、いつでも開けられる
  class PlatformGate extends Door {
    static state = { left: 0 };

    get train() { return this.world?.object('platform.train')?.state.phase; }

    toggle(player) {
      if (this.below) {
        if (this.world.player(player.id).position.y > -0.2) return this.refuse('線路の側からだけ開きます');
        this.state.left = this.hold;
        return;
      }
      if (!this.hold || !['away', 'gone', 'testing', 'visiting'].includes(this.train)) return super.toggle();
      this.state.left = this.hold;
    }

    tick(dt) {
      if (this.state.left > 0) this.state.left = !this.below && ['arriving', 'leaving'].includes(this.train) ? 0 : Math.max(0, this.state.left - dt);
      const open = this.opens(this.world) || this.state.left > 0;
      if (this.state.open !== open) this.state.open = open;
    }
  }

  // 両脇の戸袋に、ガラスの板が左右へ入る。通路の上を横切る枠は付けない
  class PlatformGateView extends ObjectView {
    constructor(gate) {
      super(gate);
      const { width } = gate;
      const leaf = width / 2;
      this.amount = null;
      const box = (parent, size, at, color, surface = 'steel') => {
        const mesh = surfaceMesh(new THREE.BoxGeometry(...size), surface, { color });
        mesh.position.set(...at);
        parent.add(mesh);
        return mesh;
      };
      this.lamps = [-1, 1].map((side) => {
        box(this, [0.12, 1.12, 0.2], [side * (leaf + 0.02), 0.56, 0], 0x8b9297);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.14), new THREE.MeshStandardMaterial({ color: 0x55534c, emissive: 0xff9a2e, emissiveIntensity: 0.9 }));
        lamp.position.set(side * (leaf + 0.02), 1.135, 0);
        this.add(lamp);
        return lamp.material;
      });
      // 電車がいない間は、柵が開いていても、ホームの縁で体を止める
      if (gate.hold && !gate.below) {
        this.edge = new THREE.Mesh(new THREE.BoxGeometry(width, 1.1, 0.04), new THREE.MeshBasicMaterial({ visible: false }));
        this.edge.position.set(0, 0.55, -0.12);
        this.add(this.solid(this.edge, { top: false }));
      }
      this.leaves = [-1, 1].map((side) => {
        const root = new THREE.Group();
        const w = leaf - 0.05;
        [[0.1, 0.1], [0.98, 0.06]].forEach(([y, h]) => box(root, [w, h, 0.05], [0, y, 0], 0xc9ced3));
        [-1, 1].forEach((end) => box(root, [0.05, 0.94, 0.05], [end * (w / 2 - 0.025), 0.54, 0], 0xc9ced3));
        const glass = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.8, 0.012), new THREE.MeshStandardMaterial({ color: 0xbfd6da, transparent: true, opacity: 0.35, roughness: 0.12 }));
        glass.position.y = 0.55;
        root.add(glass);
        this.add(root);
        return { root, side, w };
      });
    }

    animating() {
      return this.amount !== null && this.amount !== Number(this.object.state.open);
    }

    update(dt = 0) {
      const goal = Number(this.object.state.open);
      if (this.edge) this.edge.visible = !this.object.opens(this.object.world);
      if (this.amount === null) this.amount = goal;
      else if (this.amount !== goal) {
        if (this.amount === 1 - goal) {
          this.playSound('sounds/platform-gate', { range: 9 });
          // 柵の合図。電車のドアチャイム（train.js の chimes）とは、高さも節も変える
          this.playSound(goal ? 'audio/notes@0.1:G6 C7 E7' : 'audio/notes@0.13:C7 - - C7 - - C7', { range: 16 });
        }
        const step = Math.min(dt, 0.1) / 1.2;
        this.amount = goal > this.amount ? Math.min(goal, this.amount + step) : Math.max(goal, this.amount - step);
      }
      for (const { root, side, w } of this.leaves) root.position.x = side * (w / 2 + 0.01 + this.amount * (w - 0.04));
      for (const lamp of this.lamps) lamp.emissive.set(goal ? 0x2fbf5a : 0xff9a2e);
    }
  }

  return { PlatformGate, PlatformGateView };
}

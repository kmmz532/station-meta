// 試運転（謎9の後半）。行先が決まった後、点検盤の「出発」で、人を乗せたまま東のトンネルを走る。
// 壁の点検灯（1〜6番）のうち、消えている2つを車窓から見つけ、赤信号で止まった車内の点検盤で報告する。
// 合うと灯がともり、そのまま岬公園駅へ向かう。合図灯を受け取ると、点検盤の「出発」で米田駅へ戻る。
// 走り方は train.js の trial、位置はこのファイルの stationTrialX で決まる。

const STATION_TRIAL = Object.freeze({
  halt: 128,        // 赤信号で止まる位置（車体の中央）
  again: 22,        // もう一度見るときに、下がる位置
  accel: 1,         // 加速・減速の強さ（m/s²）
  empty: 8,         // 誰も乗っていないとき、駅へ戻るまで（秒）
  lamps: [40, 53, 66, 79, 92, 105], // 点検灯の位置（x）。1・3・5は北（進む向きの左）、2・4・6は南の壁
  dark: [2, 5],     // 消えている灯
  board: [-4.06, 0, -38.83] // 点検盤の位置（停車中）。1両目の西の端の、扉の向かいの壁
});

// 区間（leg）の終わりの位置と、最高の速さ（m/s）。out は赤信号まで、again は後退、onward は岬公園駅まで、home は米田駅まで
const STATION_LEGS = Object.freeze({
  out: { to: STATION_TRIAL.halt, speed: 5 },
  halt: { to: STATION_TRIAL.halt, speed: 5 },
  again: { to: STATION_TRIAL.again, speed: 5 },
  onward: { to: STATION_MISAKI.x, speed: 9 },
  home: { to: STATION_TRAIN.x, speed: 9 },
  tour: { to: null, speed: 14 } // 自由運転。行先は state.stop の駅
});
const stationLegEnd = ({ leg, stop }) => STATION_LEGS[leg].to ?? stationStopX(stop);
// 進む向き（東が 1、西が -1）
const stationTrialWay = (state) => Math.sign(stationLegEnd(state) - state.from) || 1;
// 一定の強さで加速し、最高の速さで走り、同じ強さで減速する
function stationTrialRun(state) {
  const { from, leg } = state, to = stationLegEnd(state), { speed } = STATION_LEGS[leg], { accel } = STATION_TRIAL, length = Math.abs(to - from);
  const top = Math.min(speed, Math.sqrt(accel * length)), ramp = top / accel;
  return { length, top, ramp, seconds: ramp + length / (top || 1) };
}
const stationTrialSeconds = (state) => stationTrialRun(state).seconds;
function stationTrialX(state) {
  const end = stationLegEnd(state);
  if (state.leg === 'halt') return end;
  const { length, top, ramp, seconds } = stationTrialRun(state), { accel } = STATION_TRIAL;
  const t = Math.min(seconds, Math.max(0, state.t)), left = seconds - t;
  const gone = t < ramp ? accel * t * t / 2 : left < ramp ? length - accel * left * left / 2 : top * (t - ramp / 2);
  return state.from + Math.sign(end - state.from) * gone;
}

function stationTrialClasses() {
  const { THREE, EntityObject, ObjectView, surfaceMesh } = Metaroom;

  class TrainTrial extends EntityObject {
    static state = { off: [false, false, false, false, false, false], message: '' };
    static actions = {
      mark: { label: '点灯・消灯を切り替える', reach: 2.4, accepts: (no) => Number.isInteger(no) && no >= 1 && no <= 6 },
      go: { label: '出発', reach: 2.4 },
      report: { label: '報告', reach: 2.4 }
    };

    get train() { return this.world.object('platform.train'); }

    mark(_player, no) {
      if (this.train.state.passed) return this.refuse('点検は済んでいます');
      this.state.off[no - 1] = !this.state.off[no - 1];
      this.state.message = '';
    }

    go() {
      const { train } = this, { phase, leg, tested, passed } = train.state;
      if (phase === 'testing') {
        if (leg !== 'halt' || passed) return this.refuse('走っている間は操作できません');
        this.state.message = '';
        train.go('again');
        return;
      }
      if (phase !== 'stopped' && phase !== 'visiting') return this.refuse('電車が止まってから操作できます');
      const free = stationCleared(this.world), target = this.world.object('train.destination').state.pointed;
      if (tested && phase === 'stopped' && !free) return this.refuse('試運転は済んでいます。ホームで出発の合図を出してください');
      if (this.world.object('train.destination').state.chosen === null) return this.refuse('先に、運転台で行先を決めてください');
      // 閉まる扉に挟まれる所に人がいないか
      const inDoorway = ({ position: p }) => p && [0, STATION_TRAIN_CAR.pitch].some((back) => STATION_TRAIN.doors.some((at) => Math.abs(p.x - train.position.x + back - at) < 0.8)) && Math.abs(p.z - train.position.z - 1.6) < 0.36;
      if (this.world.players.some(inDoorway)) return this.refuse('扉の前に人がいます。奥へ進んでください');
      if (free && Math.abs(stationStopX(target) - train.position.x) < 1) return this.refuse(`ここは ${stationStopName(target)}駅です。運転台で、ほかの行先を選んでください`);
      if (free && !this.world.object('train.destination').state.local && STATION_LINE_STOPS[target]?.pass) return this.refuse(`急行は、${stationStopName(target)}駅に止まりません。種別を「各停」にしてください`);
      const why = phase === 'visiting' && this.stay();
      if (why) return this.refuse(why);
      this.state.message = '';
      if (free) {
        const next = stationNextStop(train.position.x, target, this.world.object('train.destination').state.local);
        train.tour(next, next !== target);
      }
      else train.depart(phase === 'visiting' ? 'home' : passed ? 'onward' : 'out');
    }

    // 米田駅のほかの駅から、まだ出発できない理由
    stay() {
      const { world, train } = this, aboard = new Set(train.riders.map(({ id }) => id));
      if (!train.state.tested) {
        if (!world.object('misaki.beacon')?.state.accepted) return '合図灯を、まだ受け取っていません';
        const lantern = world.object('train.lantern'), holder = lantern.component(Metaroom.Holdable).state.heldBy;
        if (holder ? !aboard.has(holder) : lantern.parent !== train) return '合図灯が車内にありません';
      }
      if (train.visitors.some(({ id }) => !aboard.has(id))) return 'ホームに人がいます。全員が乗ってから出発してください';
      if (stationOnTrack(world)) return '米田駅の線路に人がいます';
      return null;
    }

    report() {
      const { train } = this, { phase, leg, passed } = train.state;
      if (passed) return this.refuse('点検は済んでいます');
      if (phase !== 'testing' || leg !== 'halt') return this.refuse('赤信号で止まってから報告してください');
      const right = this.state.off.every((off, k) => off === STATION_TRIAL.dark.includes(k + 1));
      this.state.message = right ? '' : this.state.off.some(Boolean) ? 'wrong' : 'none';
      if (!right) return;
      train.state.passed = true;
      train.go('onward');
    }
  }

  const matte = (color, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const add = (parent, geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const drawn = (parent, [w, h], [x, y, z], pixels, draw, glow = 0.25) => {
    const map = stationCanvasTexture(draw, pixels, w, h);
    return add(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: glow, roughness: 0.7 }), x, y, z);
  };
  const label = (value, back, ink, size = 0.7) => (g, W, H) => {
    g.fillStyle = back; g.fillRect(0, 0, W, H);
    g.fillStyle = ink; g.font = `bold ${Math.round(H * size)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(value, W / 2, H * 0.54);
  };

  // 点検盤。原点は壁際の床で、+Z が立つ人の側。上から、表示・灯の切り替え6つ・出発と報告
  class TrainTrialView extends ObjectView {
    constructor(trial) {
      super(trial);
      const shell = surfaceMesh(new THREE.BoxGeometry(1.5, 1.0, 0.32), 'steel', { color: 0x55625c });
      shell.position.set(0, 1.4, -0.1);
      this.add(shell);
      for (const x of [-0.6, 0.6]) {
        const leg = surfaceMesh(new THREE.BoxGeometry(0.09, 0.92, 0.2), 'steel', { color: 0x48534e });
        leg.position.set(x, 0.46, -0.05);
        this.add(leg);
      }
      const trim = matte(0xb9bdb8, 0.3, 0.7);
      add(this, new THREE.BoxGeometry(1.42, 0.92, 0.012), matte(0x22282a, 0.45, 0.2), 0, 1.4, 0.064);
      for (const y of [0.935, 1.865]) add(this, new THREE.BoxGeometry(1.46, 0.014, 0.024), trim, 0, y, 0.066);
      for (const x of [-0.723, 0.723]) add(this, new THREE.BoxGeometry(0.014, 0.944, 0.024), trim, x, 1.4, 0.066);
      for (const x of [-0.68, 0.68]) for (const y of [0.98, 1.82]) add(this, new THREE.SphereGeometry(0.011, 14, 8), trim, x, y, 0.071);

      this.screen = drawn(this, [1.3, 0.3], [0, 1.66, 0.073], 1300, () => {}, 0.55);
      const on = 0xffd56a;
      this.lamps = [1, 2, 3, 4, 5, 6].map((no) => {
        const x = (no - 3.5) * 0.215;
        const key = new THREE.Group();
        key.position.set(x, 1.33, 0.07);
        this.add(key);
        add(key, new THREE.CylinderGeometry(0.066, 0.07, 0.014, 40).rotateX(Math.PI / 2), trim, 0, 0, 0.006);
        const glass = matte(0x3a3426, 0.25);
        glass.emissive.setHex(on);
        add(key, new THREE.CylinderGeometry(0.052, 0.056, 0.03, 40).rotateX(Math.PI / 2), glass, 0, 0, 0.02);
        drawn(this, [0.1, 0.07], [x, 1.442, 0.073], 200, label(String(no), '#22282a', '#f4f1e8', 0.95));
        const tag = drawn(this, [0.13, 0.05], [x, 1.225, 0.073], 260, () => {}, 0.35);
        this.button(key, 'mark', no, { label: `${no}番の点検灯`, sound: 'audio/switch' });
        return { glass, tag };
      });
      for (const [name, text, x, color] of [['go', '出発', -0.33, 0x2e8b57], ['report', '報告', 0.33, 0xc0392b]]) {
        const key = new THREE.Group();
        key.position.set(x, 1.055, 0.07);
        this.add(key);
        add(key, new THREE.CylinderGeometry(0.068, 0.072, 0.014, 40).rotateX(Math.PI / 2), trim, 0, 0, 0.006);
        add(key, new THREE.CylinderGeometry(0.052, 0.055, 0.036, 40).rotateX(Math.PI / 2), matte(color, 0.35), 0, 0, 0.024);
        drawn(this, [0.2, 0.09], [x + 0.2, 1.055, 0.073], 400, label(text, '#e9e4d6', '#1d1d1f'));
        this.button(key, name, null, { label: text, sound: 'audio/switch' });
      }
      stationSolid(this, [1.5, 1.9, 0.32], [0, 0.95, -0.1]);
    }

    get text() {
      const { world, state: { message } } = this.object;
      const { phase, leg, tested, passed, stop } = world.object('platform.train').state;
      if (stationCleared(world)) {
        if (phase === 'testing') return [`${stationStopName(leg === 'tour' ? stop : STATION_HOME_STOP)}駅へ向かいます`, '扉が開くまで、お待ちください。'];
        return [`${stationKind(world.object('train.destination').state.local).name}  ${stationStopName(world.object('train.destination').state.pointed)}`, '全員が乗ったら、「出発」を押してください。'];
      }
      if (passed) {
        if (phase === 'visiting') return tested ? ['岬公園', '全員が乗ったら、「出発」で米田駅へ戻ります。'] : ['岬公園に着きました', '合図灯を受け取り、「出発」で米田駅へ戻ります。'];
        if (phase === 'testing') return leg === 'home' ? ['米田駅へ戻ります', '扉が開くまで、お待ちください。'] : ['点検完了', '岬公園駅へ向かいます。'];
        if (tested && !stationCleared(world)) return ['試運転が終わりました', '合図灯を持って、ホームへ降りてください。'];
        return ['行先  岬公園', '全員が乗ったら、「出発」を押してください。'];
      }
      if (phase !== 'testing') return world.object('train.destination').state.chosen === null
        ? ['点検盤', '運転台で行先を決めると、試運転に出られます。'] : ['試運転の準備ができました', '全員が乗ったら、「出発」を押してください。'];
      if (leg === 'home') return ['点検中止', '米田駅へ戻ります。'];
      if (leg !== 'halt') return ['左右の窓から、点検灯を見てください', '消えている灯の番号を、下で消灯にします。'];
      if (message === 'wrong') return ['灯の様子と合いません', '「出発」を押すと、もう一度通って確かめられます。'];
      if (message === 'none') return ['消灯が選ばれていません', '消えていた灯の番号を押してください。'];
      return ['消えていた灯を消灯にして「報告」', '「出発」を押すと、もう一度通ります。'];
    }

    update() {
      const { world, state: { off, message } } = this.object;
      this.visible = trainHere(world);
      const lines = this.text, key = lines.join('\n');
      if (key !== this.painted) {
        this.painted = key;
        const { map } = this.screen.material, { width: W, height: H } = map.image, g = map.image.getContext('2d');
        g.fillStyle = '#10201a'; g.fillRect(0, 0, W, H);
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffb347';
        g.font = `bold ${Math.round(H * 0.235)}px sans-serif`; g.fillText(lines[0], W / 2, H * 0.32);
        g.font = `${Math.round(H * 0.17)}px sans-serif`; g.fillText(lines[1], W / 2, H * 0.72);
        map.needsUpdate = true;
      }
      if (message && message !== this.message) this.playSound('audio/error');
      this.message = message;
      const { passed: done } = world.object('platform.train').state;
      if (done && this.done === false) this.playSound('audio/complete');
      this.done = done;
      this.lamps.forEach(({ glass, tag }, k) => {
        const lit = done || !off[k];
        glass.emissiveIntensity = lit ? 0.9 : 0;
        if (tag.lit === lit) return;
        tag.lit = lit;
        const { map } = tag.material;
        label(lit ? '点灯' : '消灯', lit ? '#4a3f1c' : '#e9e4d6', lit ? '#ffe39a' : '#a3231a')(map.image.getContext('2d'), map.image.width, map.image.height);
        map.needsUpdate = true;
      });
    }
  }

  // トンネルの壁の点検灯。番号の札の下に、丸い灯が付く。点検が済むと、すべてともる
  class TunnelLampsView extends ObjectView {
    constructor(object) {
      super(object);
      const metal = matte(0x3a4340, 0.45, 0.5);
      this.broken = [];
      STATION_TRIAL.lamps.forEach((x, k) => {
        const no = k + 1, north = no % 2 === 1;
        const root = new THREE.Group();
        root.position.set(x, 1.72, north ? PLATFORM_TRACK.mouthZ0 : PLATFORM_TRACK.mouthZ1);
        root.rotation.y = north ? 0 : Math.PI;
        this.add(root);
        add(root, new THREE.BoxGeometry(1.5, 0.82, 0.07), metal, 0, 0, 0.035);
        drawn(root, [0.66, 0.7], [-0.36, 0, 0.073], 500, label(String(no), '#f2efe4', '#14181a', 0.98), 0.75);
        add(root, new THREE.CylinderGeometry(0.31, 0.33, 0.05, 44).rotateX(Math.PI / 2), matte(0xb9bdb8, 0.3, 0.7), 0.37, 0, 0.09);
        const glass = matte(0x2b2a26, 0.25);
        glass.emissive.setHex(0xffc94d);
        add(root, new THREE.SphereGeometry(0.27, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.4), glass, 0.37, 0, 0.112);
        if (STATION_TRIAL.dark.includes(no)) this.broken.push(glass);
        else glass.emissiveIntensity = 1.6;
      });
      // 赤信号。止まった電車の正面に見える。点検が済むと緑に変わる
      const post = new THREE.Group();
      post.position.set(STATION_TRIAL.halt + 13, 0, PLATFORM_TRACK.trackZ - 1.75);
      add(post, new THREE.CylinderGeometry(0.05, 0.06, 2.3, 18), metal, 0, 0.05, 0);
      add(post, new THREE.BoxGeometry(0.2, 0.95, 0.42), metal, 0, 1.65, 0);
      [this.red, this.green] = [[0xff2a1c, 1.87], [0x35e07a, 1.43]].map(([color, y]) => {
        const glass = matte(0x1c1f20, 0.25);
        glass.emissive.setHex(color);
        add(post, new THREE.SphereGeometry(0.13, 28, 16), glass, -0.09, y, 0).scale.x = 0.4;
        return glass;
      });
      this.add(post);
      stationAnchorView(this, [STATION_TRIAL.halt / 2, 0, PLATFORM_TRACK.trackZ]);
    }

    update() {
      const { passed: done } = this.object.world.object('platform.train').state;
      for (const glass of this.broken) glass.emissiveIntensity = done ? 1.6 : 0;
      this.red.emissiveIntensity = done ? 0 : 2.4;
      this.green.emissiveIntensity = done ? 2.4 : 0;
    }
  }

  class TunnelLamps extends EntityObject {}
  return { TrainTrial, TrainTrialView, TunnelLamps, TunnelLampsView };
}

function stationBuildTrainTrial(context) {
  const { TrainTrial, TrainTrialView, TunnelLamps, TunnelLampsView } = stationTrialClasses();
  const trial = new TrainTrial(), board = new TrainTrialView(trial);
  context.entities.place('train.trial', trial, { position: STATION_TRIAL.board, yaw: 0, room: 'station', view: board, label: '点検盤', prompts: false });
  const lamps = new TunnelLamps();
  context.entities.place('tunnel.lamps', lamps, { position: [STATION_TRIAL.halt / 2, 0, PLATFORM_TRACK.trackZ], view: new TunnelLampsView(lamps), prompts: false });
  // 3人称のカメラが車体の外（盤の裏）にある間は、人を隠さないよう盤を消す
  context.hooks.on('frame', (dt, camera) => {
    const front = camera.position.z > board.position.z - 0.1;
    for (const child of board.children) if (!board.solids.has(child)) child.visible = front;
  });
  // 天井の蛍光灯。光源は置かず、車内の灯で壁を照らす
  for (let x = 30; x < PLATFORM_TRACK.eastX; x += 13) stationLamp(context, [x + 3, PLATFORM_TRACK.mouthTop, PLATFORM_TRACK.trackZ], { size: [1.4, 0.05, 0.14], color: 0xdfe9e4, light: false });
}

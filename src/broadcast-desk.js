// 放送室の卓（鉄琴の4枚の板と録音機）。3段階の旋律を弾いて答える。
// 規則（状態と判定）は DeskObject、見た目と音は DeskView に分ける。どちらも関数の中に書く。
// 段階の答えがそろうまで判定しない。合わなければ、その段階の最初から。電気が来ていなければ動かない。

const STATION_BROADCAST_ANSWERS = Object.freeze([
  Object.freeze([2, 1, 0]),
  Object.freeze([2, 1, 0, 3]),
  Object.freeze([0, 1, 2, 3, 2, 1])
]);
// 弾く人から見て、左から長い順。x は中央からの位置
const STATION_BROADCAST_BARS = Object.freeze([
  { name: '赤板', sign: '赤 ド', note: 'C4', color: 0xc0392b, x: -0.6, length: 0.66 },
  { name: '黄板', sign: '黄 ミ', note: 'E4', color: 0xe0b020, x: -0.2, length: 0.57 },
  { name: '緑板', sign: '緑 ソ', note: 'G4', color: 0x2e8b57, x: 0.2, length: 0.48 },
  { name: '青板', sign: '青 ド', note: 'C5', color: 0x2f6fbf, x: 0.6, length: 0.39 }
]);
const STATION_BROADCAST_DESK = Object.freeze([-11.2, 1.0, -24.5]); // 鉄琴と録音機の間。操作の距離はここから測る
const STATION_BROADCAST_STEP = 0.5; // 旋律の1音の長さ（秒）

function stationBroadcastDeskClasses() {
  const { THREE, EntityObject, ObjectView, surfaceMesh } = Metaroom;

  // 放送卓の状態。hit・judge・playing は、見た目が変化を見つけるための回数
  class BroadcastDesk extends EntityObject {
    static state = { stage: 1, input: [], hit: 0, hitBar: -1, judge: 0, judgeOk: false, playing: 0, done: false };
    static actions = {
      strike: { label: '弾く', reach: 2.4, accepts: (i) => Number.isInteger(i) && i >= 0 && i < STATION_BROADCAST_BARS.length },
      play: { label: '再生', reach: 2.4 }
    };

    powered() {
      return Boolean(this.world.object('machine.panel')?.state.power);
    }

    strike(player, i) {
      if (!this.powered()) return this.refuse('電気が来ていません。先に、機械室で送電してください');
      if (this.state.done) return this.refuse('放送は終わっています');
      this.state.hit += 1;
      this.state.hitBar = i;
      const next = [...this.state.input, i];
      const answer = STATION_BROADCAST_ANSWERS[this.state.stage - 1];
      if (next.length < answer.length) {
        this.state.input = next;
        return undefined;
      }
      // 段階の答えがそろった時だけ判定する
      const ok = next.every((v, k) => v === answer[k]);
      this.state.input = [];
      this.state.judge += 1;
      this.state.judgeOk = ok;
      if (ok && this.state.stage === STATION_BROADCAST_ANSWERS.length) this.state.done = true;
      else if (ok) this.state.stage += 1;
      return undefined;
    }

    play(player) {
      if (!this.powered()) return this.refuse('電気が来ていません。先に、機械室で送電してください');
      this.state.playing += 1; // 今の段階の旋律を、録音機から流す
      return undefined;
    }
  }

  const steel = (color = 0xb5b9bd, roughness = 0.3) => new THREE.MeshStandardMaterial({ color, metalness: 0.65, roughness });
  const paint = (color, roughness = 0.5) => new THREE.MeshStandardMaterial({ color, roughness });
  const part = (parent, geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const wood = (parent, size, at, color = 0x5b3a20) => {
    const mesh = surfaceMesh(new THREE.BoxGeometry(...size), 'wood', { color });
    mesh.position.set(...at);
    parent.add(mesh);
    return mesh;
  };
  // 文字の札。面は +Z を向く
  const plate = (parent, text, [w, h], at, { ink = '#2d2a24', back = '#f4efdf', scale = 0.62 } = {}) => {
    const map = stationCanvasTexture((g, W, H) => {
      g.fillStyle = back; g.fillRect(0, 0, W, H);
      g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `700 ${Math.round(H * scale)}px sans-serif`;
      g.fillText(text, W / 2, H * 0.54);
    }, 256, w, h);
    return part(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.7 }), ...at);
  };

  // 見た目。板の光・録音機のリール・表示・放送中の札は、状態の変化を update で見つけて出す
  class DeskView extends ObjectView {
    constructor(desk) {
      super(desk);
      const { state } = desk;
      this.flash = STATION_BROADCAST_BARS.map(() => 0);
      this.seq = [];
      this.t = 0;
      this.last = { hit: state.hit, judge: state.judge, playing: state.playing, done: state.done }; // 途中から参加した人には鳴らさない
      this.buildBars();
      this.buildRecorder();
      this.buildSigns();
      stationAnchorView(this, STATION_BROADCAST_DESK);
    }

    // 鉄琴。西の壁の前に置き、板を弾く人（東）の側へ傾ける
    buildBars() {
      const body = new THREE.Group();
      body.position.set(-12.55, 0, -23.6);
      body.rotation.y = Math.PI / 2; // +Z が東、+X が弾く人の右
      this.add(body);
      [-0.88, 0.88].forEach((x) => {
        wood(body, [0.06, 0.86, 0.1], [x, 0.43, -0.2]);
        wood(body, [0.06, 0.86, 0.1], [x, 0.43, 0.2]);
        wood(body, [0.08, 0.06, 0.62], [x, 0.03, 0]);
      });
      wood(body, [1.72, 0.08, 0.05], [0, 0.22, 0]);
      // 共鳴管を通して支える棒と、その受け
      wood(body, [1.72, 0.03, 0.03], [0, 0.72, 0]);
      [-0.88, 0.88].forEach((x) => wood(body, [0.05, 0.05, 0.3], [x, 0.72, 0]));
      const top = new THREE.Group();
      top.position.set(0, 0.95, 0);
      top.rotation.x = 0.42;
      body.add(top);
      // 枠と、板を受ける2本の桟
      [-0.88, 0.88].forEach((x) => wood(top, [0.06, 0.12, 0.84], [x, 0, 0]));
      wood(top, [1.7, 0.12, 0.05], [0, 0, 0.4]);
      wood(top, [1.7, 0.12, 0.05], [0, 0, -0.4]);
      [-0.13, 0.13].forEach((z) => part(top, new THREE.BoxGeometry(1.7, 0.03, 0.035), paint(0x8e2a20, 0.9), 0, 0.02, z));
      this.bars = STATION_BROADCAST_BARS.map((bar, index) => {
        const root = new THREE.Group();
        root.position.set(bar.x, 0.055, 0);
        const mesh = part(root, new THREE.BoxGeometry(0.28, 0.035, bar.length), new THREE.MeshStandardMaterial({ color: bar.color, metalness: 0.35, roughness: 0.3, emissive: bar.color, emissiveIntensity: 0 }), 0, 0, 0);
        [-1, 1].forEach((side) => part(root, new THREE.CylinderGeometry(0.016, 0.016, 0.02, 14), steel(0xd8dce0), 0, 0.026, side * bar.length * 0.4));
        top.add(root);
        this.button(root, 'strike', index, { label: bar.name, sound: false });
        // 共鳴管。長い板ほど長い
        part(body, new THREE.CylinderGeometry(0.06, 0.06, bar.length * 0.85, 20), steel(0xc9a54a), bar.x, 0.83 - bar.length * 0.425, 0);
        plate(top, bar.sign, [0.26, 0.09], [bar.x, 0, 0.43]);
        return mesh;
      });
      // ばち2本（枠の右に置く）
      [0.02, 0.07].forEach((z) => {
        const stick = part(top, new THREE.CylinderGeometry(0.007, 0.007, 0.36, 10), paint(0xd9b98a), 0.88, 0.068, z);
        stick.rotation.x = Math.PI / 2;
        part(top, new THREE.SphereGeometry(0.022, 16, 12), paint(0xb3261e), 0.88, 0.075, z - 0.18);
      });
    }

    // 放送卓。北の壁に付ける。録音機・段階の灯・つまみ・マイク
    buildRecorder() {
      const body = new THREE.Group();
      body.position.set(-10.2, 0, -25.86);
      this.add(body);
      const deck = new THREE.Group();
      deck.position.set(-0.5, 0.78, -0.12);
      body.add(deck);
      part(deck, new THREE.BoxGeometry(1.0, 0.82, 0.3), paint(0x4b5157, 0.55), 0, 0.41, 0);
      part(deck, new THREE.BoxGeometry(0.94, 0.76, 0.02), steel(0xa4abb0, 0.45), 0, 0.41, 0.155);
      this.reels = [-0.24, 0.24].map((x) => {
        const reel = new THREE.Group();
        reel.position.set(x, 0.55, 0.18);
        const disc = (r, depth, material, z) => { part(reel, new THREE.CylinderGeometry(r, r, depth, 36), material, 0, 0, z).rotation.x = Math.PI / 2; };
        disc(0.17, 0.012, paint(0x3a2a20, 0.8), 0); // 巻いたテープ
        disc(0.05, 0.03, steel(0xe2e5e8), 0.006);
        for (let k = 0; k < 3; k++) {
          const arm = part(reel, new THREE.BoxGeometry(0.05, 0.4, 0.01), steel(0xe2e5e8), 0, 0, 0.012);
          arm.rotation.z = k * Math.PI / 3;
        }
        const rim = part(reel, new THREE.TorusGeometry(0.195, 0.01, 8, 40), steel(0xe2e5e8), 0, 0, 0.008);
        rim.castShadow = false;
        deck.add(reel);
        return reel;
      });
      part(deck, new THREE.BoxGeometry(0.2, 0.09, 0.05), paint(0x24282c), 0, 0.3, 0.18); // ヘッドの覆い
      const play = new THREE.Group();
      play.position.set(-0.28, 0.13, 0.18);
      part(play, new THREE.BoxGeometry(0.3, 0.13, 0.03), paint(0x24282c), 0, 0, 0);
      part(play, new THREE.BoxGeometry(0.26, 0.09, 0.03), paint(0x2e8b57), 0, 0, 0.02);
      plate(play, '▶ 再生', [0.22, 0.07], [0, 0, 0.04], { ink: '#ffffff', back: '#2e8b57' });
      deck.add(play);
      this.button(play, 'play', undefined, { label: '再生', sound: 'audio/switch' });
      // 段階の灯（終わった段階は緑、今の段階は橙）
      this.stages = [1, 2, 3].map((n) => {
        const x = 0.06 + (n - 1) * 0.15;
        plate(deck, String(n), [0.06, 0.06], [x, 0.09, 0.17]);
        return part(deck, new THREE.SphereGeometry(0.03, 18, 12), new THREE.MeshStandardMaterial({ color: 0x3a3f43, roughness: 0.3, emissive: 0x000000 }), x, 0.165, 0.17);
      });

      // 調整卓。手前へ傾いた面に、上下のつまみと針の計器
      const mixer = new THREE.Group();
      mixer.position.set(0.66, 0.86, 0.02);
      mixer.rotation.x = 0.3;
      body.add(mixer);
      part(mixer, new THREE.BoxGeometry(0.95, 0.12, 0.52), paint(0x4b5157, 0.55), 0, 0, 0);
      for (let k = 0; k < 6; k++) {
        const x = -0.36 + k * 0.12;
        part(mixer, new THREE.BoxGeometry(0.012, 0.004, 0.22), paint(0x15181a), x, 0.062, 0.1);
        part(mixer, new THREE.BoxGeometry(0.045, 0.03, 0.03), paint(k === 5 ? 0xc0392b : 0xe8e4d8), x, 0.076, 0.04 + ((k * 7) % 5) * 0.035);
        part(mixer, new THREE.CylinderGeometry(0.018, 0.02, 0.03, 18), paint(0x15181a), x, 0.075, -0.1);
      }
      // マイク
      part(body, new THREE.CylinderGeometry(0.07, 0.08, 0.025, 24), paint(0x24282c), 0.12, 0.792, 0.2);
      part(body, new THREE.CylinderGeometry(0.008, 0.008, 0.26, 10), steel(), 0.12, 0.93, 0.2);
      part(body, new THREE.CylinderGeometry(0.035, 0.03, 0.11, 20), steel(0x8d949a, 0.45), 0.12, 1.1, 0.2).rotation.x = 0.35;
    }

    // 放送中の札。放送室の中（扉の上）と、コンコースの側（扉の横。上には部屋の札がある）
    buildSigns() {
      this.signs = [[-7.225, 2.5, -23.6, -Math.PI / 2], [-6.975, 1.9, -22.0, Math.PI / 2]].map(([x, y, z, turn]) => {
        const root = new THREE.Group();
        root.position.set(x, y, z);
        root.rotation.y = turn;
        part(root, new THREE.BoxGeometry(0.8, 0.28, 0.05), paint(0x24282c), 0, 0, 0);
        const sign = plate(root, '放送中', [0.74, 0.22], [0, 0, 0.03], { ink: '#fff6e8', back: '#8e1610' });
        Object.assign(sign.material, { emissiveMap: sign.material.map, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0 });
        this.add(root);
        return sign.material;
      });
    }

    startSeq(notes, range) {
      this.seq = notes.map((bar, k) => ({ at: this.t + 0.3 + k * STATION_BROADCAST_STEP, bar, range }));
      this.seqEnd = this.t + 0.3 + notes.length * STATION_BROADCAST_STEP;
    }

    ring(bar, range) {
      this.flash[bar] = 0.38;
      this.playSound(`audio/notes:${STATION_BROADCAST_BARS[bar].note}`, { range });
    }

    // 旋律が流れる間と、板が光っている間は、毎フレーム進める
    animating() {
      return this.t < (this.seqEnd ?? 0) || this.flash.some((left) => left > 0);
    }

    update(dt = 0) {
      const step = Math.min(dt, 0.1);
      this.t += step;
      this.flash = this.flash.map((left) => Math.max(0, left - step));
      const { state } = this.object;
      const { last } = this;
      if (state.hit !== last.hit) this.ring(state.hitBar, 12);
      if (state.judge !== last.judge && !state.done) this.playSound(state.judgeOk ? 'audio/success' : 'audio/error', { range: 8 });
      if (state.playing !== last.playing) this.startSeq(STATION_BROADCAST_ANSWERS[state.stage - 1], 12);
      if (state.done && !last.done) this.startSeq(STATION_BROADCAST_ANSWERS.at(-1), Infinity); // 構内放送
      this.last = { hit: state.hit, judge: state.judge, playing: state.playing, done: state.done };
      while (this.seq.length && this.seq[0].at <= this.t) {
        const { bar, range } = this.seq.shift();
        this.ring(bar, range);
      }
      const playing = this.t < (this.seqEnd ?? 0);
      this.bars.forEach((bar, k) => { bar.material.emissiveIntensity = this.flash[k] > 0 ? 1.1 : 0; });
      this.stages.forEach((lamp, k) => lamp.material.emissive.set(state.done || k + 1 < state.stage ? 0x2fbf5a : k + 1 === state.stage ? 0xff9a2e : 0x000000));
      if (playing) this.reels.forEach((reel) => { reel.rotation.z -= step * 3; });
      this.signs.forEach((material) => { material.emissiveIntensity = playing && state.done ? 1.3 : 0; });
    }
  }

  return { BroadcastDesk, DeskView };
}

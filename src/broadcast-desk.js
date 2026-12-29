// 放送室の卓（鉄琴の4枚の板と録音機）。3段階の旋律を弾いて答える。
// 規則（状態と判定）は DeskObject、見た目と音は DeskView に分ける。どちらも関数の中に書く。
// 段階の答えがそろうまで判定しない。合わなければ、その段階の最初から。電気が来ていなければ動かない。

const STATION_BROADCAST_ANSWERS = Object.freeze([
  Object.freeze([2, 1, 0]),
  Object.freeze([2, 1, 0, 3]),
  Object.freeze([0, 1, 2, 3, 2, 1])
]);
const STATION_BROADCAST_BARS = Object.freeze([
  { name: '赤板', note: 'c4', color: 0xc0392b, z: -25.0, length: 0.9 },
  { name: '黄板', note: 'e4', color: 0xe0b020, z: -24.5, length: 0.8 },
  { name: '緑板', note: 'g4', color: 0x2e8b57, z: -24.0, length: 0.7 },
  { name: '青板', note: 'c5', color: 0x2f6fbf, z: -23.5, length: 0.6 }
]);
const STATION_BROADCAST_NOTE_FILE = Object.freeze({ c4: 'assets/audio/note-c4.wav', e4: 'assets/audio/note-e4.wav', g4: 'assets/audio/note-g4.wav', c5: 'assets/audio/note-c5.wav' });
const STATION_BROADCAST_DESK = Object.freeze([-11.0, 1.0, -23.2]); // 立つ位置。操作の距離はここから測る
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

  // 見た目。板の光・録音機のリール・表示・放送中の札は、状態の変化を update で見つけて出す
  class DeskView extends ObjectView {
    constructor(desk) {
      super(desk);
      this.bars = [];
      this.flash = [0, 0, 0, 0];
      this.seq = [];
      this.t = 0;
      this.last = { hit: 0, judge: 0, playing: 0, done: false, stage: 0 };
      const frame = (size, pos, color = 0x4a2f1b) => {
        const mesh = surfaceMesh(new THREE.BoxGeometry(...size), 'wood', { color });
        mesh.position.set(...pos);
        this.add(mesh);
        return mesh;
      };
      // 台と脚
      frame([1.4, 0.08, 2.4], [-12.45, 0.92, -24.25]);
      [[-13.0, -25.4], [-11.9, -25.4], [-13.0, -23.1], [-11.9, -23.1]].forEach(([x, z]) => frame([0.08, 0.92, 0.08], [x + 0.0, 0.46, z]));
      // 板（長い順に、赤・黄・緑・青）と、その下の共鳴管
      STATION_BROADCAST_BARS.forEach((bar, i) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(bar.length, 0.05, 0.16), new THREE.MeshStandardMaterial({ color: bar.color, metalness: 0.35, roughness: 0.35, emissive: bar.color, emissiveIntensity: 0 }));
        mesh.position.set(-12.45, 1.0, bar.z);
        this.add(mesh);
        this.bars.push(mesh);
        this.button(mesh, 'strike', i, { label: bar.name });
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 12), new THREE.MeshStandardMaterial({ color: 0xb5b9bd, metalness: 0.7, roughness: 0.3 }));
        tube.position.set(-12.45, 0.95, bar.z);
        this.add(tube);
      });
      // ばち（台の上）
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.32, 10), new THREE.MeshStandardMaterial({ color: 0xd9b98a, roughness: 0.7 }));
      stick.rotation.x = Math.PI / 2;
      stick.position.set(-12.95, 0.99, -23.7); // 板の列の西（視線をさえぎらない）
      this.add(stick);

      // 放送卓（録音機を載せる台）と、録音機
      frame([1.6, 0.75, 0.7], [-9.6, 0.375, -23.6], 0x3b3f45);
      frame([0.5, 0.12, 0.36], [-9.8, 0.81, -23.6], 0x2a2e33);
      [-10.05, -9.55].forEach((x) => {
        const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 20), new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.5 }));
        reel.position.set(x, 0.885, -23.7);
        this.add(reel);
        this.reels = (this.reels || []).concat(reel);
      });
      this.button(frame([0.1, 0.03, 0.1], [-9.8, 0.885, -23.45], 0xc23b22), 'play', undefined, { label: '再生' });
      // 段階の表示（録音機の前面）
      this.canvas = document.createElement('canvas');
      this.canvas.width = 256;
      this.canvas.height = 96;
      this.texture = new THREE.CanvasTexture(this.canvas);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.14), new THREE.MeshStandardMaterial({ map: this.texture, emissiveMap: this.texture, emissive: 0xffffff, emissiveIntensity: 0.5 }));
      screen.position.set(-9.8, 0.6, -23.24);
      this.add(screen);

      // マイク（台の脇）
      frame([0.04, 1.3, 0.04], [-8.4, 0.65, -22.6], 0x9aa0a6);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), new THREE.MeshStandardMaterial({ color: 0x5b6066, metalness: 0.5, roughness: 0.4 }));
      head.position.set(-8.4, 1.36, -22.6);
      this.add(head);

      // 放送中の札（扉の上・東の壁）。旋律が流れる間だけ点く
      // 面は、部屋の側（-x）に「放送中」の字を描く。ほかの面は赤い地
      const signCanvas = document.createElement('canvas');
      signCanvas.width = 256;
      signCanvas.height = 88;
      const sg = signCanvas.getContext('2d');
      sg.fillStyle = '#a3160f';
      sg.fillRect(0, 0, 256, 88);
      sg.fillStyle = '#fff6e8';
      sg.textAlign = 'center';
      sg.font = 'bold 52px sans-serif';
      sg.fillText('放送中', 128, 64);
      const signTexture = new THREE.CanvasTexture(signCanvas);
      signTexture.colorSpace = THREE.SRGBColorSpace;
      const plain = new THREE.MeshStandardMaterial({ color: 0xa3160f, emissive: 0xff2a1a, emissiveIntensity: 0 });
      const lettered = new THREE.MeshStandardMaterial({ map: signTexture, emissiveMap: signTexture, emissive: 0xff2a1a, emissiveIntensity: 0 });
      this.signMaterials = [plain, lettered, plain, plain, plain, plain];
      this.sign = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.72), this.signMaterials);
      this.sign.position.set(-7.22, 2.45, -23.6); // 東の壁の内側
      this.add(this.sign);

      this.drawScreen(1, false);
      stationAnchorView(this, STATION_BROADCAST_DESK);
    }

    // 段階の表示（「段階 n／3」と、終わった所は「放送完了」）
    drawScreen(stage, done) {
      const g = this.canvas.getContext('2d');
      g.fillStyle = '#10261c';
      g.fillRect(0, 0, 256, 96);
      g.fillStyle = '#7dffb0';
      g.textAlign = 'center';
      g.font = 'bold 34px sans-serif';
      g.fillText(done ? '放送完了' : `段階 ${stage}／3`, 128, 56);
      this.texture.needsUpdate = true;
    }

    // 旋律を予約する。range は聞こえる距離（構内放送は Infinity）
    startSeq(notes, range) {
      this.seq = notes.map((bar, k) => ({ at: this.t + 0.2 + k * STATION_BROADCAST_STEP, bar, range }));
      this.seqEnd = this.t + 0.2 + notes.length * STATION_BROADCAST_STEP;
    }

    update(dt) {
      const step = dt || 0.016;
      this.t += step;
      const s = this.object.state;
      if (s.hit !== this.last.hit) {
        this.last.hit = s.hit;
        this.flash[s.hitBar] = 0.5;
        this.playSound(STATION_BROADCAST_NOTE_FILE[STATION_BROADCAST_BARS[s.hitBar].note], { range: 8 });
      }
      if (s.judge !== this.last.judge) {
        this.last.judge = s.judge;
        this.playSound(s.judgeOk ? 'audio/success' : 'audio/error', { range: 8 });
      }
      if (s.playing !== this.last.playing) {
        this.last.playing = s.playing;
        this.startSeq(STATION_BROADCAST_ANSWERS[s.stage - 1], 8);
      }
      if (s.done !== this.last.done && s.done) {
        this.last.done = true;
        this.startSeq(STATION_BROADCAST_ANSWERS[STATION_BROADCAST_ANSWERS.length - 1], Infinity);
      }
      const screen = `${s.stage}-${s.done}`;
      if (this.last.screen !== screen) {
        this.last.screen = screen;
        this.drawScreen(s.stage, s.done);
      }
      // 予約した旋律を、時刻になったら鳴らし、その板を光らせる
      while (this.seq.length && this.seq[0].at <= this.t) {
        const e = this.seq.shift();
        this.flash[e.bar] = 0.4;
        this.playSound(STATION_BROADCAST_NOTE_FILE[STATION_BROADCAST_BARS[e.bar].note], { range: e.range });
      }
      const playing = this.t < (this.seqEnd || 0);
      this.bars.forEach((bar, i) => {
        this.flash[i] = Math.max(0, this.flash[i] - step);
        bar.material.emissiveIntensity = this.flash[i] > 0 ? 0.9 : 0;
      });
      (this.reels || []).forEach((reel) => { if (playing) reel.rotation.y += step * 4; });
      this.signMaterials.forEach((m) => { m.emissiveIntensity = playing || s.done ? 1.2 : 0; });
    }
  }

  return { BroadcastDesk, DeskView };
}

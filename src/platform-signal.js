// 出発の合図（謎10）。白い丸の中に立ち、緑の合図灯を持って「合図を出す」。
// 合うと given が true になり、電車が扉を閉めて発車する（train.js）。去った後に階段の柵が開く（platform-track.js）。
// 断る理由は、白い丸・色・車内の順に判定し、表示板に出す。
// 地上に出た後は、合図灯なしで、いつでも電車を呼び、送り出せる。

const STATION_SIGNAL = Object.freeze({
  circle: [-24.6, -30],    // 白い丸の中心（床）
  circleR: 0.6,              // 丸の中（中心から水平 0.6 m 以内）
  sign: [-26.7, -30],      // 合図の表の中心（x, z）。表の中心の高さは 1.45
  car: { x0: -24.8, x1: 13.4, z0: -39.2, z1: -36.0 }, // 車内の範囲
  melody: 'C4 E4 G4 C5 G4 E4', // 赤黄緑青緑黄（放送室で弾いた、終わりの六音）
  lines: ['止まれ', '待て', '発車'],
  colors: [0xc0392b, 0xe0b020, 0x2e8b57], // 赤・黄・緑（表の丸）
  idle: 'お客様がすべて降りたことを確かめてください。',
  notGreen: { 0: 'その色は、発車の合図ではありません', 3: 'その色は、発車の合図ではありません', 1: '黄は「待て」の合図です' }
});

function stationPlatformSignalInCar(p) {
  const { x0, x1, z0, z1 } = STATION_SIGNAL.car;
  return Boolean(p) && p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1;
}

function stationPlatformSignalClasses() {
  const { EntityObject, Holdable, ObjectView } = Metaroom;
  const { THREE } = Metaroom;

  // 合図を出す。判定は上から順に。通ったときだけ given にする
  class PlatformSignal extends EntityObject {
    static state = { given: false, message: '' };
    static actions = {
      give: { label: '合図を出す', reach: 3.5, when: (signal, player) => signal.free || signal.holdsLantern(player) }
    };

    holdsLantern(player) {
      return this.world.object('train.lantern')?.component(Holdable)?.state.heldBy === player.id;
    }

    get free() { return stationCleared(this.world); }

    // 電車が止まり、合図灯を持つ人がいる間だけ操作を出す
    get available() {
      if (this.free) return true;
      return trainStopped(this.world) && !this.state.given && Boolean(this.world.object('train.lantern')?.component(Holdable)?.state.heldBy);
    }

    // 自由運転。止まっていれば送り出し、ほかの所にいれば呼ぶ。誰も乗っていない電車は、どこにいても呼び戻せる
    dispatch() {
      const train = this.world.object('platform.train');
      const { phase, leg, stop } = train.state;
      if (trainStopped(this.world)) {
        if (this.world.players.some((p) => stationPlatformSignalInCar(p.position))) return this.refuse('車内にお客様がいます');
        this.state.given = true;
        return;
      }
      const coming = phase === 'testing' && (leg === 'home' || stop === STATION_HOME_STOP) && train.position.x < STATION_MISAKI.border;
      if (coming || phase === 'arriving') return this.refuse('電車は、まもなく到着します');
      if (phase === 'leaving') return this.refuse('電車が出るまで、お待ちください');
      if (stationOnTrack(this.world)) return this.refuse('線路に人がいます');
      if (train.riders.length) return this.refuse('電車に、お客様が乗っています');
      if (phase === 'visiting' && train.visitors.length) return this.refuse(`${stationStopName(stop)}駅に、お客様がいます`);
      this.state.given = false;
      train.begin('arriving');
    }

    // 表の下の表示
    get notice() {
      if (!this.free) return this.state.message || STATION_SIGNAL.idle;
      const { phase } = this.world.object('platform.train').state;
      return { stopped: '合図を出すと、電車が発車します。', arriving: '電車が来ます。', leaving: '電車が出ます。' }[phase] ?? '合図を出すと、電車が来ます。';
    }

    give(player) {
      if (this.free) return this.dispatch();
      const at = this.world.player(player.id)?.position;
      const [cx, cz] = STATION_SIGNAL.circle;
      if (!at || Math.hypot(at.x - cx, at.z - cz) > STATION_SIGNAL.circleR) {
        this.state.message = '白い丸の中に立ってください';
        return;
      }
      const color = this.world.object('train.lantern')?.state.color;
      if (color !== 2) {
        this.state.message = STATION_SIGNAL.notGreen[color] ?? STATION_SIGNAL.notGreen[0];
        return;
      }
      if (this.world.players.some((p) => stationPlatformSignalInCar(p.position))) {
        this.state.message = '車内にお客様がいます。全員降りてから合図してください';
        return;
      }
      this.state.given = true;
      this.state.message = '';
    }
  }

  // 白い丸と、合図の表（表・板・支え）。輪は、電車が止まって合図灯を持つ人がいる間だけ淡く光る
  class SignalView extends ObjectView {
    constructor(signal) {
      super(signal);
      const [cx, cz] = STATION_SIGNAL.circle;
      const ringMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, emissive: 0x2e8b57, emissiveIntensity: 0 });
      this.ring = new THREE.Mesh(new THREE.RingGeometry(STATION_SIGNAL.circleR - 0.07, STATION_SIGNAL.circleR, 72), ringMat);
      this.ring.rotation.x = -Math.PI / 2;
      this.ring.position.set(cx, 0.012, cz);
      this.add(this.ring);
      this.ringMat = ringMat;
      // 足形（薄い灰色の楕円を2つ）
      const footMat = new THREE.MeshStandardMaterial({ color: 0xa9adb2, roughness: 0.8 });
      for (const sx of [-0.14, 0.14]) {
        const foot = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), footMat);
        foot.rotation.x = -Math.PI / 2;
        foot.scale.set(0.8, 1.6, 1);
        foot.position.set(cx + sx, 0.013, cz);
        this.add(foot);
      }
      this.buildSign();
      stationAnchorView(this, [STATION_SIGNAL.sign[0], 0, STATION_SIGNAL.sign[1]]); // 子は絶対座標のまま、原点を表の位置に置く
    }

    buildSign() {
      const [sx, sz] = STATION_SIGNAL.sign;
      const metal = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.5, roughness: 0.4 });
      const box = (w, h, d, x, y, z, mat = metal) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z);
        this.add(m);
        return m;
      };
      // 支え（床から表の下まで。板の端を受ける）
      for (const dz of [-0.625, 0.625]) box(0.05, 1.0, 0.05, sx, 0.5, sz + dz);
      // 表の板（厚さ 0.05、幅 1.3、高さ 0.9。床から 1.0 m 上から）
      const face = stationCanvasTexture((g, W, H) => {
        g.fillStyle = '#26323a'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#f5f1e4'; g.font = `bold ${Math.round(H * 0.12)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('出発の合図', W / 2, H * 0.13);
        STATION_SIGNAL.lines.forEach((line, i) => {
          const y = H * (0.34 + i * 0.2);
          g.fillStyle = ['#c0392b', '#e0b020', '#2e8b57'][i];
          g.beginPath(); g.arc(W * 0.2, y, H * 0.07, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#f5f1e4'; g.font = `${Math.round(H * 0.09)}px sans-serif`; g.textAlign = 'left';
          g.fillText(line, W * 0.34, y);
          g.textAlign = 'center';
        });
        g.font = `${Math.round(H * 0.05)}px sans-serif`; g.fillStyle = '#cfd6d8';
        g.fillText('合図は、白い丸の中に立ち、灯を持って出すこと', W / 2, H * 0.9);
      }, 1024, 1.3, 0.9);
      const panel = box(0.05, 0.9, 1.3, sx, 1.45, sz, new THREE.MeshStandardMaterial({ color: 0x26323a, roughness: 0.6 }));
      const front = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.9), new THREE.MeshStandardMaterial({ map: face, roughness: 0.7 }));
      front.rotation.y = Math.PI / 2;
      front.position.set(sx + 0.031, 1.45, sz);
      this.add(front);
      // 金属の枠（表の縁。板の前に付ける）
      for (const dz of [-0.66, 0.66]) box(0.04, 0.96, 0.06, sx + 0.05, 1.45, sz + dz);
      for (const dy of [-0.48, 0.48]) box(0.04, 0.06, 1.38, sx + 0.05, 1.45 + dy, sz);
      // 表の下の表示板（幅 1.2、高さ 0.22）。表の下の縁に付き、支えに挟まれる
      this.boardTex = stationCanvasTexture(() => {}, 512, 1.2, 0.22);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 1.2), new THREE.MeshStandardMaterial({ color: 0x1c2a22, roughness: 0.6 }));
      board.position.set(sx, 0.89, sz);
      this.add(board);
      const boardFace = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.22), new THREE.MeshStandardMaterial({ map: this.boardTex, emissiveMap: this.boardTex, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.7 }));
      boardFace.rotation.y = Math.PI / 2;
      boardFace.position.set(sx + 0.026, 0.89, sz);
      this.add(boardFace);
      this.button(board, 'give', null, { label: '合図を出す', sound: 'audio/switch' });
      this.given = this.object.state.given;
    }

    paintBoard(line) {
      const tex = this.boardTex;
      const g = tex.image.getContext('2d');
      const W = tex.image.width, H = tex.image.height;
      g.fillStyle = '#1c2a22'; g.fillRect(0, 0, W, H);
      g.fillStyle = "#ffa43a"; g.font = `${Math.round(Math.min(H * 0.32, (W * 0.92) / line.length))}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(line, W / 2, H / 2);
      tex.needsUpdate = true;
    }

    update() {
      const { given } = this.object.state, message = this.object.notice;
      this.visible = true;
      if (message !== this.message) {
        this.message = message;
        this.paintBoard(message);
      }
      // 合図灯を持つ人がいる間、輪が淡く光る
      this.ringMat.emissiveIntensity = this.object.available ? 0.6 : 0;
      if (given !== this.given) {
        this.given = given;
        if (given) this.playSound('audio/notes:' + STATION_SIGNAL.melody, { range: 60 });
      }
    }
  }

  return { PlatformSignal, SignalView };
}

function stationBuildPlatformSignal(context) {
  const { PlatformSignal, SignalView } = stationPlatformSignalClasses();
  const signal = new PlatformSignal();
  context.entities.place('platform.signal', signal, {
    position: [STATION_SIGNAL.sign[0], 0, STATION_SIGNAL.sign[1]],
    view: new SignalView(signal),
    label: '合図の表',
    prompts: () => signal.available
  });
  // 表はすり抜けられない。支柱2本に分けるのは、表の中心を塞ぐと、操作の見通しが遮られるため
  const { THREE, colliderFromObject } = Metaroom;
  const posts = [-0.45, 0.45].map((along) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.9, 0.5));
    post.position.set(STATION_SIGNAL.sign[0], 0.95, STATION_SIGNAL.sign[1] + along);
    return colliderFromObject(post, { top: false });
  });
  context.hooks.filter('player:colliders', (list) => [...list, ...posts]);
}

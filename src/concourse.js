// コンコースの内装と点検表。点検表は「進行」（STATION_PROGRESS）の4つの欄（照明・忘れ物・放送・信号）を読む。
// 欄が終わると赤い判子が押され、音が鳴る。4つそろうとホームとの間のシャッターが開く。
// 4つの仕事（謎4・謎5・謎6・謎7）はまだないため、今は状態を直接変えて確かめる。
// 規則（状態の変更）と見た目は分けて書く。クラスは関数の中に書き、ほかのファイルと名前が重ならないようにする。

const STATION_PROGRESS_ROWS = Object.freeze([
  { key: 'lighting', label: '照明', stamp: 'light' },
  { key: 'lost', label: '忘れ物', stamp: 'umbrella' },
  { key: 'broadcast', label: '放送', stamp: 'note' },
  { key: 'signal', label: '信号', stamp: 'signal' }
]);

function stationProgressClasses() {
  const { THREE, EntityObject, ObjectView, Door, DoorView, surfaceMesh } = Metaroom;

  // 進行。4つの仕事の状態を持つ。仕事の操作は謎ごとに別の物が変える
  class StationProgress extends EntityObject {
    static state = { lighting: false, lost: false, broadcast: false, signal: false };
    tick() {
      if (!this.state.lighting && this.world.object('machine.panel')?.state.power) this.state.lighting = true;
      if (!this.state.lost && this.world.object('lost.cubby')?.state.solved) this.state.lost = true;
      if (!this.state.broadcast && this.world.object('broadcast.desk')?.state.done) this.state.broadcast = true;
      if (!this.state.signal && this.world.object('signal.board')?.state.solved) this.state.signal = true;
    }
    done() {
      return STATION_PROGRESS_ROWS.filter((row) => this.state[row.key]).length;
    }
  }

  // 点検表の見た目。終わった欄に判子を押し、押した瞬間に音を鳴らす
  class StationProgressView extends ObjectView {
    constructor(progress) {
      super(progress);
      this.stamped = new Set();
      this.canvas = document.createElement('canvas');
      this.canvas.width = 1024; this.canvas.height = 820;
      this.texture = new THREE.CanvasTexture(this.canvas);
      this.texture.colorSpace = THREE.SRGBColorSpace;
      this.texture.anisotropy = 8;
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.12), new THREE.MeshStandardMaterial({ map: this.texture, roughness: 0.7, emissiveMap: this.texture, emissive: 0xffffff, emissiveIntensity: 0.04 }));
      plane.position.set(0, 2.0, 0.41); // 掲示柱の南の面（entity の位置から +z へ 0.41 m）
      this.plane = plane;
      this.add(plane);
      this.paint();
    }

    paint() {
      const g = this.canvas.getContext('2d');
      const W = this.canvas.width, H = this.canvas.height;
      g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#2c3f6e'; g.fillRect(0, 0, W, H * 0.16);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `700 ${Math.round(H * 0.08)}px sans-serif`;
      g.fillText('点 検 表', W / 2, H * 0.08);
      STATION_PROGRESS_ROWS.forEach((row, i) => {
        const y0 = H * (0.2 + i * 0.19);
        g.fillStyle = i % 2 ? '#e9e2cf' : '#fbf9f2';
        g.fillRect(24, y0, W - 48, H * 0.17);
        g.strokeStyle = '#8a8170'; g.lineWidth = 3;
        g.strokeRect(24, y0, W - 48, H * 0.17);
        g.fillStyle = '#2d2a24'; g.textAlign = 'left';
        g.font = `600 ${Math.round(H * 0.065)}px sans-serif`;
        g.fillText(row.label, 60, y0 + H * 0.085);
        g.strokeStyle = '#8a8170';
        g.strokeRect(W * 0.7, y0 + H * 0.02, H * 0.13, H * 0.13);
        if (this.object.state[row.key]) stationDrawStamp(g, row.stamp, W * 0.7 + H * 0.065, y0 + H * 0.085, H * 0.055);
      });
      this.texture.needsUpdate = true;
    }

    update() {
      let changed = false;
      STATION_PROGRESS_ROWS.forEach((row) => {
        if (this.object.state[row.key] && !this.stamped.has(row.key)) {
          this.stamped.add(row.key);
          changed = true;
          this.playSound('audio/success', { range: 9 });
        }
      });
      if (changed) this.paint();
    }
  }

  // ホームとの間のシャッター。4つの仕事が終わると開き、そのまま開いたままになる
  class ConcourseShutter extends Door {
    awake() {
      return !this.state.open;
    }

    tick() {
      const progress = this.world.object('concourse.progress');
      if (!this.state.open && progress && STATION_PROGRESS_ROWS.every((row) => progress.state[row.key])) this.state.open = true;
    }
  }

  return { StationProgress, StationProgressView, ConcourseShutter, DoorView, surfaceMesh };
}

function stationBuildConcourseDecor(context, concourse) {
  const o = context.objects;
  const { THREE } = Metaroom;
  const { StationProgress, StationProgressView, ConcourseShutter, DoorView, surfaceMesh } = stationProgressClasses();
  const cx = concourse.position[0], cz = concourse.position[2];

  // 4本の丸柱（既存の2本は置き換える）
  [[-4.5, cz - 4], [4.5, cz - 4], [-4.5, cz + 4], [4.5, cz + 4]].forEach(([x, z]) => {
    o.addCylinder({ radius: 0.28, height: 4.0, position: [x, 2.0, z], color: 0xe4e1d8, surface: 'plaster' });
  });

  // 掲示柱（中央）。南の面（改札から見える側）に点検表を付ける
  o.addBox({ size: [1.6, 4.0, 0.8], position: [0, 2.0, cz], surface: 'plaster', color: 0xe4e1d8 });
  const progress = new StationProgress();
  context.entities.place('concourse.progress', progress, { position: [0, 0, cz], view: new StationProgressView(progress), label: '点検表' });

  // ホームとの間のシャッター（ホームの南の開口。幅 3 m）
  const shutter = new ConcourseShutter({ width: 3, height: 2.4, locked: (world) => (STATION_PROGRESS_ROWS.every((row) => world.object('concourse.progress').state[row.key]) ? null : '終業の仕事が残っています。点検表を見てください') });
  context.entities.place('concourse.shutter', shutter, {
    position: [0, 0, cz - 8.1],
    view: new DoorView(shutter, { style: 'shutter', surface: 'metal', color: 0x9aa0a6 }),
    label: 'シャッター',
    prompts: () => !shutter.state.open // 判子がそろうと自動で開き、以後は開いたまま
  });

  // 床の行き先の線（改札からシャッターへ）
  o.addBox({ size: [0.3, 0.01, 14], position: [0, 0.006, cz + 1], color: 0xe0b52e, surface: 'floorTile', collider: false });

  // 壁の色の帯（床から 1 m の高さ）。東西の壁の内側
  // 部屋の扉（中央から ±5 m）の前は空ける
  [-6.96, 6.96].forEach((x) => [[-6.7, 1.6], [0, 8.2], [6.7, 1.6]].forEach(([dz, length]) =>
    o.addBox({ size: [0.04, 0.2, length], position: [x, 1.0, cz + dz], color: 0x2c6e8f, surface: 'plaster', collider: false })));

  // ベンチ（東西の壁沿い）と広告（西の壁。ベンチの上）
  o.addModel('models/bench', { width: 1.6, position: [-5.9, 0, cz + 1.2], rotationY: Math.PI / 2, seat: true });
  o.addModel('models/bench', { width: 1.6, position: [5.9, 0, cz - 1.2], rotationY: -Math.PI / 2, seat: true });
  const ad = stationCanvasPanel(context, { size: [2.2, 1.1], position: [-6.97, 2.2, cz + 1.2], pixels: 900, draw: (g, W, H) => stationDrawAd(g, W, H) });
  ad.rotation.y = Math.PI / 2;
  ad.position.x = -6.97;

  // 4つの部屋の入口の札（東西の壁の、開口の上）
  const sign = (text, x, z, rotY) => {
    const mesh = stationCanvasPanel(context, { size: [1.3, 0.3], position: [x, 2.7, z], pixels: 900, draw: (g, W, H) => stationDrawRoomSign(g, W, H, text) });
    mesh.rotation.y = rotY;
    mesh.position.x = x;
    return mesh;
  };
  sign('駅員室', 6.97, cz + 5, -Math.PI / 2);
  sign('機械室', 6.97, cz - 5, -Math.PI / 2);
  sign('忘れ物取扱所', -6.97, cz + 5, Math.PI / 2);
  sign('放送室', -6.97, cz - 5, Math.PI / 2);
}

// 部屋の入口の札（白い地に黒い字）
function stationDrawRoomSign(g, W, H, text) {
  g.fillStyle = '#f4f1e8';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#2d2a24';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let px = Math.round(H * 0.5);
  g.font = `700 ${px}px sans-serif`;
  while (g.measureText(text).width > W * 0.88 && px > 10) { px -= 2; g.font = `700 ${px}px sans-serif`; }
  g.fillText(text, W / 2, H * 0.5);
}

// 広告（架空の店。電車の旅の案内）
function stationDrawAd(g, W, H) {
  g.fillStyle = '#e9f2e4';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#2f6b3a';
  g.fillRect(0, 0, W, H * 0.3);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${Math.round(H * 0.16)}px sans-serif`;
  g.fillText('米田温泉 ひのき湯', W / 2, H * 0.15);
  g.fillStyle = '#2d2a24';
  g.font = `600 ${Math.round(H * 0.12)}px sans-serif`;
  g.fillText('電車で行く、川沿いの湯です', W / 2, H * 0.52);
  g.font = `500 ${Math.round(H * 0.1)}px sans-serif`;
  g.fillText('米田温泉駅から徒歩3分', W / 2, H * 0.78);
}

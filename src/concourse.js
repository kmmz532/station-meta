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
      // 掲示の枠。上に、つり金具の付いた笠を張り出す
      stationFrame(null, { at: [0, 2.0, 0.4], size: [1.4, 1.12], bar: 0.045, depth: 0.045, color: 0x8b9294, parent: this });
      stationPart(this, [1.5, 0.03, 0.12], [0, 2.63, 0.458], 'paint', 0x2c3f6e);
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
  const cz = concourse.position[2], north = cz - 8, south = cz + 8;

  // 4本の丸柱（既存の2本は置き換える）
  [[-4.5, cz - 4], [4.5, cz - 4], [-4.5, cz + 4], [4.5, cz + 4]].forEach(([x, z]) => {
    o.addCylinder({ radius: 0.28, height: 4.0, position: [x, 2.0, z], color: 0xe4e1d8, surface: 'plaster' });
  });

  // 掲示柱（中央）。タイル張りで、南の面（改札から見える側）に点検表を、北の面に消火栓の箱を付ける
  o.addBox({ size: [1.6, 4.0, 0.8], position: [0, 2.0, cz], surface: 'tile', color: 0xe4e1d8 });
  const pillar = stationGroup(context, [0, 0, cz]);
  stationPart(pillar, [1.66, 0.22, 0.86], [0, 0.11, 0], 'concrete', 0x55554f);
  stationPart(pillar, [1.62, 0.2, 0.82], [0, 1.0, 0], 'plaster', 0x2c6e8f);
  stationPart(pillar, [1.7, 0.14, 0.9], [0, 3.93, 0], 'plaster', 0xd8d2c4);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) stationPart(pillar, [0.045, 1.9, 0.045], [sx * 0.7855, 1.17, sz * 0.3855], 'chrome', 0xb9bdb8);
  stationHydrant(context, [0, 0, cz - 0.4]);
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

  // 点字ブロック（改札からシャッターへ）。掲示柱は東へよけて通り、曲がる所と戸口の前は点の板にする
  const guide = (size, x, z, kind = 'tactileBars') => o.addBox({ size: [size[0], 0.012, size[1]], position: [x, 0.006, z], surface: kind, collider: false });
  const turn = 1.35, near = cz + 1.5, far = cz - 1.5;
  guide([0.3, -10.7 - near - 0.15], 0, (-10.7 + near + 0.15) / 2);
  guide([0.3, near - far - 0.3], turn, cz);
  guide([0.3, far - 0.15 + 25.8], 0, (far - 0.15 - 25.8) / 2);
  for (const z of [near, far]) {
    guide([turn - 0.3, 0.3], turn / 2, z);
    for (const x of [0, turn]) guide([0.3, 0.3], x, z, 'tactileDots');
  }
  guide([2.7, 0.3], 0, -25.95, 'tactileDots');

  // 東西の壁の青い帯と幅木。部屋の扉（中央から ±5 m）の前は空ける
  const gaps = [[cz - 5.9, cz - 4.1], [cz + 4.1, cz + 5.9]];
  stationTrim(context, { x0: -7, x1: 7, z0: north, z1: south, gaps: { west: gaps, east: gaps }, sides: ['west', 'east'] }, [[0.9, 0.2, 0.03, 'plaster', 0x2c6e8f], [0, 0.2, 0.06, 'concrete', 0x4a4a46]]);
  stationTrim(context, { x0: -7, x1: 7, z0: north, z1: south }, [[3.86, 0.14, 0.05, 'plaster', 0xd8d2c4], [3.94, 0.06, 0.1, 'plaster', 0xd8d2c4]]);
  for (const side of ['east', 'west']) for (const { position, yaw, width, height } of concourse.doorways[side]) if (position[2] > cz) stationOpeningFrame(context, position, yaw, [width, height]);

  // ベンチ（東西の壁沿い）と広告（西の壁。ベンチの上）
  o.addModel('models/bench', { width: 1.6, position: [-5.9, 0, cz + 1.2], rotationY: Math.PI / 2, seat: true });
  o.addModel('models/bench', { width: 1.6, position: [5.9, 0, cz - 1.2], rotationY: -Math.PI / 2, seat: true });
  const ad = stationCanvasPanel(context, { size: [2.2, 1.1], position: [-6.97, 2.2, cz + 1.2], pixels: 900, draw: (g, W, H) => stationDrawAd(g, W, H) });
  ad.rotation.y = Math.PI / 2;
  ad.position.x = -6.97;
  stationFrame(context, { at: [-7, 2.2, cz + 1.2], yaw: Math.PI / 2, size: [2.2, 1.1], bar: 0.05, depth: 0.05 });

  // 4つの部屋の入口の札（東西の壁の、開口の上）
  const sign = (text, x, z, rotY) => {
    const mesh = stationCanvasPanel(context, { size: [1.3, 0.3], position: [x, 2.7, z], pixels: 900, draw: (g, W, H) => stationDrawRoomSign(g, W, H, text) });
    // 箱形の表札。中の灯で面が光る
    const out = -Math.sign(x);
    o.addBox({ size: [0.09, 0.36, 1.36], position: [x + out * 0.01, 2.7, z], surface: 'steel', color: 0x2b3134, collider: false });
    mesh.rotation.y = rotY;
    mesh.position.x = x + out * 0.057;
    mesh.material.emissiveIntensity = 0.4;
    return mesh;
  };
  sign('駅員室', 6.97, cz + 5, -Math.PI / 2);
  sign('機械室', 6.97, cz - 5, -Math.PI / 2);
  sign('忘れ物取扱所', -6.97, cz + 5, Math.PI / 2);
  sign('放送室', -6.97, cz - 5, Math.PI / 2);
}

// 消火栓の箱。柱の北の面に埋め込んだ扉と、赤い表示灯。at は面の下の中央
function stationHydrant(context, at) {
  const { THREE } = Metaroom;
  const root = stationGroup(context, at, Math.PI), steel = 0xb9bdb8, w = 0.86, h = 1.3, y = 0.9;
  stationFrame(context, { at: [0, y, 0], size: [w, h], bar: 0.05, depth: 0.05, color: 0x9aa0a6, parent: root });
  stationPart(root, [w, h, 0.02], [0, y, 0.008], 'paint', 0xd9dcdb);
  stationPart(root, [w - 0.03, h - 0.03, 0.02], [0, y, 0.022], 'paint', 0xc9322a);
  stationPart(root, [w - 0.03, 0.006, 0.004], [0, y - 0.16, 0.033], 'dark', 0x5a120e);
  for (const dy of [-0.45, 0.28]) stationPart(root, [0.022, 0.12, 0.022], [-w / 2 + 0.03, y + dy, 0.034], 'chrome', steel);
  stationPart(root, [0.07, 0.15, 0.012], [w / 2 - 0.1, y - 0.02, 0.037], 'chrome', steel);
  stationPart(root, [0.022, 0.1, 0.02], [w / 2 - 0.1, y - 0.02, 0.05], 'paint', 0x24282c);
  const map = stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#c9322a'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${Math.round(H * 0.5)}px sans-serif`; g.fillText('消 火 栓', W / 2, H * 0.4);
    g.font = `600 ${Math.round(H * 0.17)}px sans-serif`; g.fillText('FIRE HYDRANT', W / 2, H * 0.82);
  }, 700, 0.62, 0.24);
  const name = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.24), new THREE.MeshStandardMaterial({ map, roughness: 0.45 }));
  name.position.set(-0.02, y + 0.36, 0.0335);
  root.add(name);
  // 表示灯と、押しボタン
  stationRod(root, [0.075, 0.08, 0.02], [-0.16, 1.74, 0.01], 'chrome', steel, [Math.PI / 2, 0, 0], 36);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.062, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc02018, emissive: 0xff2a18, emissiveIntensity: 0.9, roughness: 0.25 }));
  lamp.position.set(-0.16, 1.74, 0.018);
  root.add(lamp);
  stationPart(root, [0.14, 0.14, 0.03], [0.16, 1.74, 0.013], 'paint', 0xc9322a);
  stationRod(root, [0.036, 0.036, 0.008], [0.16, 1.74, 0.032], 'paint', 0xe8e6de, [Math.PI / 2, 0, 0], 28);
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

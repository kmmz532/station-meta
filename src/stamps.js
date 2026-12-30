// 駅スタンプ。5つの駅に台があり、押すと、どの台の台紙にも印が付く。5駅分がそろうと、市役所前駅のくす玉を割れる。
// 地下の3駅へは、自由運転の各停で行く。本編の謎とは関係しない。

const STATION_STAMPS = Object.freeze({
  // 台の位置。stop は行先の番号（印の並びの順ではない）
  stands: [
    { id: 'meta', stop: 4, room: 'station', at: [1.93, 0, -26.89], color: '#2f6b54' },
    { id: 'kawabata', stop: 0, room: 'station', at: [173.3, 0, -30.62], color: '#2f6f8f' },
    { id: 'onsen', stop: 1, room: 'station', at: [236.3, 0, -30.62], color: '#b5532c' },
    { id: 'misaki', stop: 2, room: 'misaki', at: [334.6, 0, -29.1], color: '#1f5fa8' },
    { id: 'city', stop: 3, room: 'city', at: [631.3, -STATION_CITY.depth, -30.62], color: '#6b4a94' }
  ],
  ball: [637, -STATION_CITY.depth, -32.6], // くす玉の真下の床
  height: 2.75,                            // くす玉の中心の高さ
  paper: ['#e04b3c', '#f2c230', '#3f9b6b', '#3a7fc4', '#e88aa8', '#f7f4ea']
});
const stationStampObjects = (world) => STATION_STAMPS.stands.map(({ id }) => world.object(`stamp.${id}`)).filter(Boolean);

// 印の絵。中心 (x, y)、半径 r
function stationStampMark(g, { stop, color }, x, y, r) {
  g.save();
  g.translate(x, y);
  g.rotate(((stop * 7) % 5 - 2) * 0.07); // 手で押したように、少し傾ける
  g.strokeStyle = color; g.fillStyle = color;
  g.lineWidth = r * 0.07; g.beginPath(); g.arc(0, 0, r * 0.95, 0, Math.PI * 2); g.stroke();
  g.lineWidth = r * 0.025; g.beginPath(); g.arc(0, 0, r * 0.86, 0, Math.PI * 2); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${r * 0.3}px ${STATION_LCD.font}`;
  g.fillText(stationStopName(stop), 0, r * 0.52, r * 1.2);
  g.font = `700 ${r * 0.14}px ${STATION_LCD.font}`;
  g.fillText('米 田 線', 0, -r * 0.7);
  g.lineWidth = r * 0.045; g.lineCap = 'round'; g.lineJoin = 'round';
  const line = (...points) => { g.beginPath(); points.forEach(([px, py], k) => g[k ? 'lineTo' : 'moveTo'](px * r, py * r)); g.stroke(); };
  const pictures = [
    () => { line([-0.65, 0.1], [0.65, 0.1]); line([-0.65, 0.1], [-0.45, -0.35], [0.45, -0.35], [0.65, 0.1]); line([-0.45, -0.35], [-0.22, 0.1], [0, -0.35], [0.22, 0.1], [0.45, -0.35]); line([-0.5, 0.25], [-0.25, 0.2], [0, 0.25], [0.25, 0.2], [0.5, 0.25]); },
    () => { for (const d of [-0.3, 0, 0.3]) { g.beginPath(); g.moveTo(d * r, 0.02 * r); g.bezierCurveTo((d - 0.16) * r, -0.16 * r, (d + 0.16) * r, -0.28 * r, d * r, -0.48 * r); g.stroke(); } g.beginPath(); g.ellipse(0, 0.12 * r, 0.52 * r, 0.16 * r, 0, -0.5, Math.PI + 0.5); g.stroke(); },
    () => { line([-0.14, 0.26], [-0.08, -0.24], [0.08, -0.24], [0.14, 0.26], [-0.14, 0.26]); line([-0.1, -0.24], [0, -0.42], [0.1, -0.24]); line([0.16, -0.3], [0.62, -0.42]); line([0.16, -0.24], [0.62, -0.12]); line([-0.6, 0.28], [0.6, 0.28]); },
    () => { line([-0.16, 0.28], [-0.16, -0.3], [0, -0.52], [0.16, -0.3], [0.16, 0.28]); line([-0.6, 0.28], [-0.6, 0], [-0.16, 0]); line([0.6, 0.28], [0.6, 0], [0.16, 0]); line([-0.68, 0.28], [0.68, 0.28]); g.beginPath(); g.arc(0, -0.16 * r, 0.1 * r, 0, Math.PI * 2); g.stroke(); },
    () => { g.beginPath(); g.roundRect(-0.36 * r, -0.48 * r, 0.72 * r, 0.7 * r, 0.12 * r); g.stroke(); line([-0.26, -0.3], [0.26, -0.3], [0.26, -0.06], [-0.26, -0.06], [-0.26, -0.3]); for (const d of [-0.22, 0.22]) { g.beginPath(); g.arc(d * r, 0.09 * r, 0.05 * r, 0, Math.PI * 2); g.fill(); } line([-0.5, 0.3], [0.5, 0.3]); }
  ];
  pictures[stop]();
  g.restore();
}

function stationStampClasses() {
  const { THREE, EntityObject, ObjectView, surfaceMesh } = Metaroom;
  const matte = (color, roughness = 0.6, metalness = 0, glow = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive: color, emissiveIntensity: glow });
  const add = (parent, geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  class StationStamp extends EntityObject {
    static state = { count: 0 }; // 押した回数
    static actions = { stamp: { label: '押す', reach: 2.4 } };
    stamp() { this.state.count += 1; }
  }

  // 原点は床で、+Z が立つ人の側。台の上にスタンプ、その奥に台紙を立てる
  class StationStampView extends ObjectView {
    constructor(object, place) {
      super(object);
      this.place = place;
      this.push = 0;
      const wood = (size, [x, y, z], color = 0x7a5230) => {
        const mesh = surfaceMesh(new THREE.BoxGeometry(...size), 'wood', { color });
        mesh.position.set(x, y, z);
        this.add(mesh);
      };
      wood([0.96, 0.05, 0.46], [0, 0.86, 0]);
      for (const x of [-0.42, 0.42]) for (const z of [-0.17, 0.17]) wood([0.06, 0.84, 0.06], [x, 0.42, z], 0x5b3b22);
      wood([0.86, 0.03, 0.36], [0, 0.22, 0], 0x5b3b22);
      wood([0.96, 0.66, 0.03], [0, 1.21, -0.2], 0x5b3b22);
      // スタンプと、朱肉の缶
      this.tool = new THREE.Group();
      this.tool.position.set(0.24, 0.885, 0.06);
      this.add(this.tool);
      const grip = [[0, 0.14], [0.026, 0.138], [0.034, 0.118], [0.028, 0.092], [0.018, 0.068], [0.022, 0.045], [0.05, 0.036], [0.052, 0]].map(([r, y]) => new THREE.Vector2(r, y));
      add(this.tool, new THREE.LatheGeometry(grip.toReversed(), 36), matte(0x9a5b2e, 0.35, 0, 0.06), 0, 0.012, 0);
      add(this.tool, new THREE.CylinderGeometry(0.05, 0.05, 0.012, 36), matte(0x2b2b2d, 0.8), 0, 0.006, 0);
      this.button(this.tool, 'stamp', null, { label: 'スタンプ' });
      add(this, new THREE.CylinderGeometry(0.075, 0.075, 0.024, 40), matte(0xb9bdb8, 0.3, 0.7), 0.39, 0.897, 0.06);
      add(this, new THREE.CylinderGeometry(0.064, 0.064, 0.004, 40), matte(place.color, 0.85, 0, 0.15), 0.39, 0.911, 0.06);
      add(this, new THREE.BoxGeometry(0.3, 0.004, 0.22), matte(0xf4f0e2, 0.9, 0, 0.2), -0.05, 0.887, 0.06); // 試し押しの紙
      const map = stationCanvasTexture(() => {}, 1024, 0.88, 0.58);
      this.card = add(this, new THREE.PlaneGeometry(0.88, 0.58), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.8 }), 0, 1.21, -0.184);
      stationSolid(this, [0.96, 1.5, 0.46], [0, 0.75, 0]);
    }

    animating() { return this.push > 0; }

    update(dt = 0) {
      const { count } = this.object.state;
      if (count > (this.count ?? count)) { this.push = 1; this.playSound('audio/clack', { range: 8 }); }
      this.count = count;
      this.push = Math.max(0, this.push - dt * 1.8);
      // 紙の上へ運んで押し、元へ戻す
      const go = Math.sin(Math.min(1, (1 - this.push) * 1.0) * Math.PI);
      this.tool.position.set(0.24 - 0.29 * go, 0.885 + 0.12 * Math.sin(go * Math.PI), 0.06);
      const marks = this.object.world ? STATION_STAMPS.stands.map(({ id }) => this.object.world.object(`stamp.${id}`)?.state.count > 0) : [];
      const key = marks.map(Number).join('');
      if (key === this.shown) return;
      this.shown = key;
      const { map } = this.card.material, { width: W, height: H } = map.image, g = map.image.getContext('2d');
      g.fillStyle = '#f7f2e2'; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#2f6b54'; g.lineWidth = 10; g.strokeRect(16, 16, W - 32, H - 32);
      g.fillStyle = '#23302b'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `700 58px ${STATION_LCD.font}`; g.fillText('米田線  駅スタンプ', W / 2, 78);
      STATION_STAMPS.stands.forEach((stand, k) => {
        const x = k < 3 ? 190 + k * 322 : 351 + (k - 3) * 322, y = k < 3 ? 242 : 478, r = 112;
        if (marks[k]) return stationStampMark(g, stand, x, y, r);
        g.strokeStyle = '#a9a48f'; g.lineWidth = 4; g.setLineDash([12, 12]); g.beginPath(); g.arc(x, y, r * 0.9, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
        g.fillStyle = '#8b8672'; g.font = `700 36px ${STATION_LCD.font}`; g.fillText(stationStopName(stand.stop), x, y, r * 1.6);
      });
      g.fillStyle = '#23302b'; g.font = `700 27px ${STATION_LCD.font}`;
      const all = marks.every(Boolean);
      ['五つそろったら', all ? 'くす玉を' : '市役所前の', all ? 'どうぞ' : 'くす玉へ'].forEach((row, k) => g.fillText(row, W - 112, 440 + k * 42, 190));
      map.needsUpdate = true;
    }
  }

  class StationStampBall extends EntityObject {
    static state = { open: false, pulls: 0 };
    static actions = { pull: { label: '紐を引く', reach: 2.6, when: (ball) => !ball.state.open } };
    pull() {
      this.state.pulls += 1;
      if (this.state.open) return;
      const left = stationStampObjects(this.world).filter(({ state }) => !state.count).length;
      if (left) return this.refuse(`駅スタンプが、あと${left}駅分そろうと割れます`);
      this.state.open = true;
    }
  }

  // くす玉。原点は真下の床。+Z が正面
  class StationStampBallView extends ObjectView {
    constructor(object) {
      super(object);
      const top = STATION_PASSING.top, { height } = STATION_STAMPS, gold = () => matte(0xd9a520, 0.35, 0.55, 0.25);
      add(this, new THREE.CylinderGeometry(0.012, 0.012, top - height - 0.34, 12), matte(0xf2f0e6, 0.8), 0, (top + height + 0.34) / 2, 0);
      this.halves = [-1, 1].map((side) => {
        const half = new THREE.Group();
        half.position.set(0, height + 0.34, 0);
        this.add(half);
        const shell = gold();
        shell.side = THREE.DoubleSide;
        add(half, new THREE.SphereGeometry(0.34, 48, 32, side > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI), shell, 0, -0.34, 0);
        const edge = add(half, new THREE.TorusGeometry(0.34, 0.009, 12, 64), matte(0xc0392b, 0.5, 0, 0.25), side * 0.004, -0.34, 0);
        edge.rotation.y = Math.PI / 2;
        return { half, side };
      });
      // 紐と、房
      this.cord = new THREE.Group();
      this.cord.position.set(0, height - 0.34, -0.05); // 垂れ幕の後ろ
      this.add(this.cord);
      add(this.cord, new THREE.CylinderGeometry(0.008, 0.008, 0.78, 12), matte(0xc0392b, 0.7, 0, 0.3), 0, -0.39, 0);
      add(this.cord, new THREE.SphereGeometry(0.035, 24, 16), matte(0xc0392b, 0.6, 0, 0.3), 0, -0.8, 0);
      add(this.cord, new THREE.CylinderGeometry(0.02, 0.045, 0.16, 24), matte(0xe0b020, 0.7, 0, 0.3), 0, -0.9, 0);
      const grip = add(this.cord, new THREE.CylinderGeometry(0.09, 0.09, 0.6, 12), new THREE.MeshBasicMaterial({ visible: false }), 0, -0.72, 0); // 細い紐を狙いやすくする
      this.button(grip, 'pull', null, { label: 'くす玉' });
      // 垂れ幕
      const map = stationCanvasTexture((g, W, H) => {
        g.fillStyle = '#f7f4ea'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#c0392b'; g.fillRect(0, 0, W, H * 0.03); g.fillRect(0, H * 0.97, W, H * 0.03);
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${W * 0.56}px ${STATION_LCD.font}`;
        [...'祝完乗'].forEach((letter, k) => g.fillText(letter, W / 2, H * (0.15 + k * 0.205)));
        g.fillStyle = '#23302b'; g.font = `700 ${W * 0.27}px ${STATION_LCD.font}`;
        [...'米田線'].forEach((letter, k) => g.fillText(letter, W / 2, H * (0.73 + k * 0.095)));
      }, 512, 0.42, 1.3);
      this.banner = new THREE.Group();
      this.banner.position.set(0, height + 0.3, 0.03);
      this.add(this.banner);
      const cloth = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.9 });
      for (const yaw of [0, Math.PI]) add(this.banner, new THREE.PlaneGeometry(0.42, 1.3), cloth, 0, -0.65, yaw ? -0.002 : 0.002).rotation.y = yaw;
      // 紙吹雪
      const count = 260, random = (k, n) => { const v = Math.sin(k * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
      this.bits = Array.from({ length: count }, (_, k) => ({ angle: random(k, 1) * Math.PI * 2, far: 0.2 + random(k, 2) ** 0.7 * 1.7, late: random(k, 3) * 1.1, fall: 0.55 + random(k, 4) * 0.45, spin: 3 + random(k, 5) * 6 }));
      this.confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.035, 0.05), new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.8, emissive: 0xffffff, emissiveIntensity: 0.12 }), count);
      this.confetti.frustumCulled = false;
      this.bits.forEach((_, k) => this.confetti.setColorAt(k, new THREE.Color(STATION_STAMPS.paper[k % STATION_STAMPS.paper.length])));
      this.add(this.confetti);
      this.time = 0;
      this.sway = 0;
    }

    animating() { return this.sway > 0 || (this.object.state.open && this.time < 9); }

    update(dt = 0) {
      const { open, pulls } = this.object.state, first = this.pulls === undefined;
      if (first && open) this.time = 9;
      if (!first && pulls !== this.pulls) { this.sway = 1; this.playSound('audio/switch', { range: 12 }); }
      if (!first && open && !this.opened) { this.playSound('audio/complete', { range: 40 }); this.playSound('audio/notes@0.16:C5 E5 G5 C6 - G5 C6 - E6', { range: 40 }); }
      this.pulls = pulls;
      this.opened = open;
      this.sway = Math.max(0, this.sway - dt * 0.7);
      if (open) this.time = Math.min(9, this.time + dt);
      const { height } = STATION_STAMPS, { MathUtils: { smoothstep } } = THREE, t = this.time;
      this.cord.rotation.z = Math.sin(this.sway * 14) * 0.12 * this.sway;
      this.cord.position.y = height - 0.34 - Math.max(0, this.sway - 0.8) * 0.5;
      const swing = smoothstep(t, 0, 0.45) * (1 + 0.12 * Math.sin(t * 9) * Math.exp(-t * 1.6));
      for (const { half, side } of this.halves) half.rotation.z = side * swing * 1.25;
      this.banner.visible = open;
      this.banner.scale.y = Math.max(0.02, smoothstep(t, 0.15, 0.8));
      this.confetti.visible = open;
      if (!open) return;
      const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler(), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
      this.bits.forEach(({ angle, far, late, fall, spin }, k) => {
        const since = Math.max(0, t - 0.15 - late), y = height - fall * since, landed = y < 0.012, air = Math.min(since, height / fall);
        const out = far * (1 - Math.exp(-air * 0.9)), wave = landed ? 0 : Math.sin(air * spin * 0.6) * 0.08;
        at.set(Math.cos(angle) * out + wave, landed ? 0.008 + k * 0.00002 : y, Math.sin(angle) * out + wave);
        turn.setFromEuler(landed ? euler.set(-Math.PI / 2, 0, angle * 3) : euler.set(air * spin, angle, air * spin * 0.7));
        this.confetti.setMatrixAt(k, matrix.compose(at, turn, one));
      });
      this.confetti.instanceMatrix.needsUpdate = true;
    }
  }

  return { StationStamp, StationStampView, StationStampBall, StationStampBallView };
}

function stationBuildStamps(context) {
  const { StationStamp, StationStampView, StationStampBall, StationStampBallView } = stationStampClasses();
  for (const place of STATION_STAMPS.stands) {
    const stamp = new StationStamp();
    context.entities.place(`stamp.${place.id}`, stamp, { position: place.at, yaw: Math.PI, room: place.room, view: new StationStampView(stamp, place), label: '駅スタンプ', prompts: false });
  }
  const ball = new StationStampBall();
  context.entities.place('stamp.ball', ball, { position: STATION_STAMPS.ball, yaw: Math.PI, room: STATION_CITY.room, view: new StationStampBallView(ball), label: 'くす玉', prompts: false });
}

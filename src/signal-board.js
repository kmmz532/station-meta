// 信号の仕事（謎7）。駅員室の東の壁の配線盤。分岐A〜Dのてこを上下に切り替え、「進路を開く」で電車の模型が道をたどる。
// 答えは A下・C上・D下（B は問わない）。Bを通る道は禁止の札のため受け付けない。
// 状態（てこ・走行・結果）は SignalBoard、見た目（線路の図・電車・てこ・作業札）は SignalBoardView。
// 判定は走行の終わり（tick）で行い、模型が着くまで示さない。線路の図と理由は盤の上の表示で示す。

const STATION_SIGNAL_NODES = Object.freeze({
  G: { u: 0.03, v: 0.42, name: '車庫' },
  A: { u: 0.2, v: 0.42 },
  B: { u: 0.42, v: 0.2 },
  C: { u: 0.42, v: 0.66 },
  D: { u: 0.72, v: 0.42 },
  STOP_B: { u: 0.62, v: 0.08, name: '車止め' },
  WORK: { u: 0.62, v: 0.86, name: '工事区間' },
  T1: { u: 0.95, v: 0.22, name: '1番線' },
  T2: { u: 0.95, v: 0.66, name: '2番線' }
});
const STATION_SIGNAL_EDGES = Object.freeze([['G', 'A'], ['A', 'B'], ['A', 'C'], ['B', 'STOP_B'], ['B', 'D'], ['C', 'D'], ['C', 'WORK'], ['D', 'T1'], ['D', 'T2']]);
const STATION_SIGNAL_ANCHOR = Object.freeze([11.4, 1.0, -14.6]); // 立つ位置（盤の正面から約1.2 m）
const STATION_SIGNAL_STEP = 1.1; // 区間1つにかかる秒数
// x は盤の中央からの位置（向かって右が正）
const STATION_SIGNAL_LEVERS = Object.freeze([
  { id: 'a', label: '分岐A', x: -0.85 },
  { id: 'b', label: '分岐B', x: -0.45 },
  { id: 'c', label: '分岐C', x: -0.05 },
  { id: 'd', label: '分岐D', x: 0.35 }
]);

// てこの向きから、電車が通る道を求める。下（true）と上（false）。A下→C、A上→B。
// 返すのは、てこの向きで通じている道（path）、電車が通る節（nodes）、理由。Bを通る道は禁止の札のため、Bで止める。
function stationSignalRoute(levers) {
  const nodes = ['G', 'A'];
  let next = levers.a ? 'C' : 'B';
  if (next === 'B') {
    nodes.push('B');
    next = levers.b ? 'D' : 'STOP_B';
  } else {
    nodes.push('C');
    next = levers.c ? 'WORK' : 'D';
  }
  if (next === 'D') {
    nodes.push('D');
    next = levers.d ? 'T2' : 'T1';
  }
  nodes.push(next);
  if (nodes.includes('B')) return { path: nodes, nodes: nodes.slice(0, nodes.indexOf('B') + 1), ok: false, reason: 'Bの渡り線は使用禁止です' };
  if (next === 'WORK') return { path: nodes, nodes, ok: false, reason: '工事区間のため先へ進めません' };
  if (next === 'T1') return { path: nodes, nodes, ok: false, reason: '1番線は台車が止まっています' };
  return { path: nodes, nodes, ok: true, reason: '2番線に着きました' };
}

function stationSignalClasses() {
  const { THREE, EntityObject, ObjectView } = Metaroom;

  // 規則。てこの切り替えと、進路を開く。走行は tick で進め、着いたら判定する
  class SignalBoard extends EntityObject {
    static state = { levers: { a: false, b: false, c: false, d: false }, running: false, progress: 0, nodes: [], reason: '', stopped: false, ok: false, solved: false, runs: 0, pulls: 0 };
    static actions = {
      pull: { label: '切り替える', reach: 2.4, accepts: (id) => STATION_SIGNAL_LEVERS.some((l) => l.id === id) },
      open: { label: '進路を開く', reach: 2.4 }
    };

    powered() {
      return Boolean(this.world.object('machine.panel')?.state.power);
    }

    pull(player, id) {
      if (!this.powered()) return this.refuse('電気が来ていません。先に、機械室で送電してください');
      if (this.state.running) return this.refuse('電車が走っています。止まるまで、てこは動かせません');
      this.state.levers = { ...this.state.levers, [id]: !this.state.levers[id] };
      this.state.pulls += 1;
      return undefined;
    }

    open(player) {
      if (!this.powered()) return this.refuse('電気が来ていません。先に、機械室で送電してください');
      if (this.state.running) return this.refuse('電車が走っています。止まるまで待ってください');
      const route = stationSignalRoute(this.state.levers);
      this.state.nodes = route.nodes;
      this.state.reason = route.reason;
      this.state.ok = route.ok;
      this.state.running = true;
      this.state.progress = 0;
      this.state.stopped = false;
      this.state.runs += 1;
      return undefined;
    }

    awake() {
      return this.state.running;
    }

    tick(dt) {
      if (!this.state.running) return;
      this.state.progress += dt || 0;
      if (this.state.progress < (this.state.nodes.length - 1) * STATION_SIGNAL_STEP) return;
      // 着いたので判定する。正しい進路は、以後も同じ結果
      this.state.running = false;
      this.state.stopped = true;
      if (this.state.ok) this.state.solved = true;
    }
  }

  const steel = (color = 0xb5b9bd, roughness = 0.3) => new THREE.MeshStandardMaterial({ color, metalness: 0.65, roughness });
  const paint = (color, roughness = 0.5) => new THREE.MeshStandardMaterial({ color, roughness });
  const lamp = (color) => new THREE.MeshStandardMaterial({ color: 0x4a5560, roughness: 0.4, emissive: color, emissiveIntensity: 0 });
  const part = (parent, geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const box = (parent, size, material, at) => part(parent, new THREE.BoxGeometry(...size), material, ...at);
  // 文字の札。面は +Z を向く。lines は [文字, 高さの割合, 字の大きさの割合]
  const plate = (parent, lines, [w, h], at, { ink = '#2d2a24', back = '#f4efdf' } = {}) => {
    const map = stationCanvasTexture((g, W, H) => {
      g.fillStyle = back; g.fillRect(0, 0, W, H);
      g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
      lines.forEach(([text, y, size]) => { g.font = `700 ${Math.round(H * size)}px sans-serif`; g.fillText(text, W / 2, H * y); });
    }, w > 0.4 ? 768 : 256, w, h);
    return part(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.7 }), ...at);
  };
  // 節の、盤の上の位置
  const at = (name) => {
    const { u, v } = STATION_SIGNAL_NODES[name];
    return { x: -1.08 + u * 1.55, y: 1.92 - v * 0.62 };
  };
  const FACE = 0.14; // 盤の面（壁から）

  // 見た目。壁に付いた制御盤。線路の線・電車の模型・てこ・表示は、状態の変化を update で見つけて動かす
  class SignalBoardView extends ObjectView {
    constructor(board) {
      super(board);
      this.last = { runs: board.state.runs, stopped: board.state.stopped }; // 途中から参加した人には鳴らさない
      const body = new THREE.Group();
      body.position.set(13.2, 0, -14.6); // 東の壁の内側の面
      body.rotation.y = -Math.PI / 2; // +Z が手前（西）、+X が向かって右
      this.add(body);
      this.buildCabinet(body);
      this.buildTracks(body);
      this.buildLevers(body);
      stationAnchorView(this, STATION_SIGNAL_ANCHOR);
    }

    // 鉄の箱（点検扉と通気口つき）と、立った盤
    buildCabinet(body) {
      const green = paint(0x53675c, 0.55), dark = paint(0x24282c, 0.6), trim = steel(0x9aa0a4, 0.4);
      box(body, [2.2, 0.08, 0.5], dark, [0, 0.04, 0.27]);
      box(body, [2.3, 0.76, 0.58], green, [0, 0.46, 0.3]);
      [-0.76, 0, 0.76].forEach((x) => {
        box(body, [0.7, 0.6, 0.02], paint(0x5d7367, 0.5), [x, 0.44, 0.595]);
        box(body, [0.02, 0.12, 0.03], trim, [x + 0.28, 0.5, 0.615]);
        for (let k = 0; k < 5; k++) box(body, [0.36, 0.012, 0.012], dark, [x - 0.05, 0.22 + k * 0.03, 0.608]);
      });
      box(body, [2.34, 1.3, FACE - 0.02], green, [0, 1.4, (FACE - 0.02) / 2]);
      box(body, [2.24, 0.98, 0.02], paint(0x1d2422, 0.7), [0, 1.52, FACE - 0.01]);
      [2.035, 1.01].forEach((y) => box(body, [2.34, 0.04, 0.05], trim, [0, y, FACE]));
      [-1.15, 1.15].forEach((x) => box(body, [0.04, 1.06, 0.05], trim, [x, 1.52, FACE]));
      // 作業札。盤の右に、留め具で掛ける
      box(body, [0.52, 0.46, 0.012], paint(0xf4efdf, 0.8), [0.83, 1.7, FACE + 0.004]);
      plate(body, [['作 業 札', 0.15, 0.13], ['Bの渡り線は使用禁止', 0.4, 0.098], ['1番線は、花束を積んだ', 0.64, 0.098], ['台車が止まっている', 0.82, 0.098]], [0.5, 0.44], [0.83, 1.7, FACE + 0.015], { ink: '#7a1712' });
      box(body, [0.12, 0.04, 0.03], trim, [0.83, 1.925, FACE + 0.012]);
    }

    // 線路の図。線は浮き出しの光る棒、分岐は丸い札、電車は小さな模型
    buildTracks(body) {
      this.edges = STATION_SIGNAL_EDGES.map(([a, b]) => {
        const p = at(a), q = at(b);
        const mesh = box(body, [Math.hypot(q.x - p.x, q.y - p.y), 0.022, 0.014], lamp(0xffb52e), [(p.x + q.x) / 2, (p.y + q.y) / 2, FACE + 0.005]);
        mesh.rotation.z = Math.atan2(q.y - p.y, q.x - p.x);
        return { a, b, material: mesh.material };
      });
      const caption = { G: [0, 0.075], STOP_B: [0.12, 0], WORK: [0.14, 0], T1: [0, 0.075], T2: [0, -0.075] };
      Object.entries(STATION_SIGNAL_NODES).forEach(([key, node]) => {
        const p = at(key);
        const disc = part(body, new THREE.CylinderGeometry(node.name ? 0.022 : 0.042, node.name ? 0.022 : 0.042, 0.024, 28), node.name ? steel() : paint(0xf4efdf), p.x, p.y, FACE + 0.01);
        disc.rotation.x = Math.PI / 2;
        if (node.name) plate(body, [[node.name, 0.54, 0.72]], [node.name.length * 0.052, 0.062], [p.x + caption[key][0], p.y + caption[key][1], FACE + 0.006], { ink: '#f4efdf', back: '#1d2422' });
        else plate(body, [[key, 0.54, 1]], [0.05, 0.05], [p.x, p.y, FACE + 0.026]);
      });
      // 電車の模型（裏の軸で盤につながる）
      this.train = new THREE.Group();
      box(this.train, [0.13, 0.05, 0.04], paint(0xf0ead8, 0.4), [0, 0, 0]);
      box(this.train, [0.132, 0.012, 0.042], paint(0x2c6e8f, 0.4), [0, -0.012, 0]);
      [-0.045, -0.015, 0.015, 0.045].forEach((x) => box(this.train, [0.02, 0.016, 0.043], paint(0x15181a, 0.2), [x, 0.01, 0]));
      box(this.train, [0.02, 0.02, 0.04], steel(), [0, 0, -0.03]);
      body.add(this.train);
      // 理由の表示窓
      box(body, [1.62, 0.13, 0.03], paint(0x24282c), [-0.28, 1.265, FACE + 0.005]);
      this.canvas = Object.assign(document.createElement('canvas'), { width: 1024, height: 64 });
      this.texture = new THREE.CanvasTexture(this.canvas);
      this.texture.colorSpace = THREE.SRGBColorSpace;
      part(body, new THREE.PlaneGeometry(1.56, 0.0975), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: this.texture, roughness: 0.3 }), -0.28, 1.265, FACE + 0.025);
    }

    // 手前へ傾いた操作台。てこ4本と「進路を開く」
    buildLevers(body) {
      const top = new THREE.Group();
      top.position.set(0, 0.88, 0.42);
      top.rotation.x = 0.22;
      body.add(top);
      box(top, [2.34, 0.1, 0.54], steel(0x8b9297, 0.45), [0, 0, 0]);
      const flat = (lines, size, x, z, style) => { plate(top, lines, size, [x, 0.054, z], style).rotation.x = -Math.PI / 2; };
      this.levers = {};
      STATION_SIGNAL_LEVERS.forEach(({ id, label, x }) => {
        box(top, [0.13, 0.012, 0.3], steel(0xc9ced2, 0.35), [x, 0.052, -0.03]);
        box(top, [0.03, 0.006, 0.26], paint(0x101214), [x, 0.057, -0.03]);
        const lever = new THREE.Group();
        lever.position.set(x, 0.04, -0.03);
        part(lever, new THREE.CylinderGeometry(0.011, 0.014, 0.2, 14), steel(0xd8dce0), 0, 0.1, 0);
        part(lever, new THREE.CylinderGeometry(0.024, 0.02, 0.1, 20), paint(0xb3261e, 0.35), 0, 0.22, 0);
        part(lever, new THREE.SphereGeometry(0.024, 20, 12), paint(0xb3261e, 0.35), 0, 0.27, 0);
        top.add(lever);
        this.levers[id] = lever;
        this.button(lever, 'pull', id, { label, sound: 'audio/switch' });
        flat([['上', 0.54, 0.8]], [0.05, 0.05], x + 0.1, -0.14);
        flat([['下', 0.54, 0.8]], [0.05, 0.05], x + 0.1, 0.08);
        flat([[label, 0.54, 0.7]], [0.2, 0.065], x, 0.19);
      });
      const open = new THREE.Group();
      open.position.set(0.83, 0.05, -0.04);
      part(open, new THREE.CylinderGeometry(0.085, 0.09, 0.03, 32), steel(0xd8dce0), 0, 0.01, 0);
      this.openButton = part(open, new THREE.CylinderGeometry(0.06, 0.062, 0.05, 32), new THREE.MeshStandardMaterial({ color: 0x2e8b57, roughness: 0.35, emissive: 0x2fbf5a, emissiveIntensity: 0 }), 0, 0.035, 0).material;
      top.add(open);
      this.button(open, 'open', undefined, { label: '進路を開く', sound: 'audio/switch' });
      flat([['進路を開く', 0.54, 0.7]], [0.3, 0.065], 0.83, 0.19);
    }

    drawMessage(text, color) {
      const g = this.canvas.getContext('2d');
      g.fillStyle = '#080b0a';
      g.fillRect(0, 0, 1024, 64);
      g.fillStyle = color;
      g.font = '700 42px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 512, 34);
      this.texture.needsUpdate = true;
    }

    animating() {
      return this.object.state.running;
    }

    update() {
      const { state } = this.object;
      const power = this.object.powered();
      const { path } = stationSignalRoute(state.levers);
      STATION_SIGNAL_LEVERS.forEach(({ id }) => { this.levers[id].rotation.x = state.levers[id] ? 0.45 : -0.45; });
      this.edges.forEach(({ a, b, material }) => {
        const k = path.indexOf(a);
        material.emissiveIntensity = power && k >= 0 && path[k + 1] === b ? 1.1 : 0;
      });
      this.openButton.emissiveIntensity = power && !state.running ? 0.5 : 0;
      // 電車の位置。走る前は車庫、止まった後は止まった所
      const nodes = state.nodes.length > 1 ? state.nodes : ['G', 'A'];
      const along = Math.min(nodes.length - 1, state.progress / STATION_SIGNAL_STEP);
      const i = Math.min(Math.floor(along), nodes.length - 2);
      const p = at(nodes[i]), q = at(nodes[i + 1]);
      this.train.position.set(p.x + (q.x - p.x) * (along - i), p.y + (q.y - p.y) * (along - i), FACE + 0.055);
      this.train.rotation.z = Math.atan2(q.y - p.y, q.x - p.x);
      // 表示窓
      const [text, color] = !power ? ['', '#000000'] : state.running ? ['走行中', '#ffb52e'] : state.stopped ? [state.reason, state.ok ? '#5fe08a' : '#ff7a5c'] : ['てこで進路を作り、2番線へ', '#ffb52e'];
      if (text !== this.message) this.drawMessage(this.message = text, color);
      if (state.runs !== this.last.runs) this.playSound('audio/click', { range: 8 });
      if (state.stopped && !this.last.stopped) this.playSound(state.ok ? 'audio/success' : 'audio/error', { range: 8 });
      this.last = { runs: state.runs, stopped: state.stopped };
    }
  }

  return { SignalBoard, SignalBoardView };
}

// 信号の盤を駅員室の東の壁に置く。東の壁の内側の面は x 13.2（壁は x 13.3 の中心）
function stationBuildSignalBoard(context) {
  const { SignalBoard, SignalBoardView } = stationSignalClasses();
  // 当たり判定（見た目は SignalBoardView）
  context.objects.addBox({ size: [0.6, 0.8, 2.3], position: [12.9, 0.4, -14.6], opacity: 0 });
  const board = new SignalBoard();
  context.entities.place('signal.board', board, { position: STATION_SIGNAL_ANCHOR, view: new SignalBoardView(board), label: '信号の盤' });
}

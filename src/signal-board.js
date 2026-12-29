// 信号の仕事（謎7）。駅員室の東の壁の配線盤。分岐A〜Dのてこを上下に切り替え、「進路を開く」で電車の模型が道をたどる。
// 答えは A下・C上・D下（B は問わない）。Bを通る道は禁止の札のため受け付けない。
// 状態（てこ・走行・結果）は SignalBoard、見た目（線路の図・電車・てこ・作業札）は SignalBoardView。
// 判定は走行の終わり（tick）で行い、模型が着くまで示さない。線路の図と理由は盤の上の表示で示す。

const STATION_SIGNAL_NODES = Object.freeze({
  G: { u: 0.06, v: 0.42, name: '車庫' },
  A: { u: 0.2, v: 0.42 },
  B: { u: 0.4, v: 0.14 },
  C: { u: 0.4, v: 0.6 },
  D: { u: 0.72, v: 0.4 },
  STOP_B: { u: 0.6, v: 0.1, name: '車止め' },
  WORK: { u: 0.6, v: 0.7, name: '工事区間' },
  T1: { u: 0.94, v: 0.2, name: '1番線' },
  T2: { u: 0.94, v: 0.6, name: '2番線' }
});
const STATION_SIGNAL_ANCHOR = Object.freeze([11.4, 1.0, -14.6]); // 立つ位置（盤の正面から約1.2 m）
const STATION_SIGNAL_STEP = 1.1; // 区間1つにかかる秒数
const STATION_SIGNAL_LEVERS = Object.freeze([
  { id: 'a', label: '分岐A', z: -15.4 },
  { id: 'b', label: '分岐B', z: -14.8 },
  { id: 'c', label: '分岐C', z: -14.2 },
  { id: 'd', label: '分岐D', z: -13.6 }
]);

// てこの向きから、電車が通る道を求める。下（true）と上（false）。A下→C、A上→B。
// 返すのは、通る節の列と、止まる節と理由。Bを通る道は禁止の札のため、Bで止める。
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
  if (nodes.includes('B')) return { nodes: nodes.slice(0, nodes.indexOf('B') + 1), ok: false, reason: 'Bの渡り線は使用禁止です' };
  if (next === 'WORK') return { nodes, ok: false, reason: '工事区間のため先へ進めません' };
  if (next === 'T1') return { nodes, ok: false, reason: '1番線は台車が止まっています' };
  return { nodes, ok: true, reason: '2番線に着きました' };
}

function stationSignalClasses() {
  const { THREE, EntityObject, ObjectView, surfaceMesh } = Metaroom;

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

  // 見た目。線路の図は、てこの向きで光る線を描き直す。電車は走行中、節の間を動く
  class SignalBoardView extends ObjectView {
    constructor(board) {
      super(board);
      this.levers = {};
      this.lastKey = '';
      this.lastStopped = false;
      this.canvas = document.createElement('canvas');
      this.canvas.width = 1024;
      this.canvas.height = 384;
      this.texture = new THREE.CanvasTexture(this.canvas);
      this.texture.colorSpace = THREE.SRGBColorSpace;
      const frame = (size, pos, color = 0x4a4f57, surface = 'steel') => {
        const mesh = surfaceMesh(new THREE.BoxGeometry(...size), surface, { color });
        mesh.position.set(...pos);
        this.add(mesh);
        return mesh;
      };
      // 台（床から立つ）と、脚（四隅）
      frame([0.6, 0.95, 2.4], [12.9, 0.475, -14.6], 0x6b5b44, 'wood');
      [[12.7, -15.7], [13.05, -15.7], [12.7, -13.5], [13.05, -13.5]].forEach(([x, z]) => frame([0.1, 0.06, 0.1], [x, 0.03, z], 0x2a2a2a));
      // 盤面（台の上に立つ）と、枠
      const panelMaterials = [0, 1, 2, 3, 4, 5].map((i) => (i === 1 ? new THREE.MeshStandardMaterial({ map: this.texture, emissiveMap: this.texture, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.6 }) : new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.5 })));
      this.panel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 2.4), panelMaterials);
      this.panel.position.set(12.53, 1.4, -14.6);
      this.add(this.panel);
      frame([0.08, 0.04, 2.5], [12.52, 1.87, -14.6], 0x3a3f46);
      frame([0.08, 0.04, 2.5], [12.52, 0.97, -14.6], 0x3a3f46);
      [-15.9, -13.3].forEach((z) => frame([0.08, 0.94, 0.04], [12.52, 1.42, z], 0x3a3f46));
      // てこ（軸・握り）。下は手前に倒れ、上は起きる
      STATION_SIGNAL_LEVERS.forEach((lever) => {
        const pivot = new THREE.Group();
        pivot.position.set(12.5, 1.1, lever.z);
        const rod = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.035, 0.035), new THREE.MeshStandardMaterial({ color: 0xb9bec4, metalness: 0.7, roughness: 0.3 }));
        rod.position.set(-0.13, 0, 0);
        pivot.add(rod);
        const grip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), new THREE.MeshStandardMaterial({ color: 0xc23b22, roughness: 0.4 }));
        grip.position.set(-0.28, 0, 0);
        pivot.add(grip);
        this.add(pivot);
        this.levers[lever.id] = pivot;
        this.button(grip, 'pull', lever.id, { label: lever.label });
      });
      // 進路を開く（台の正面の押しボタン）
      const open = frame([0.05, 0.07, 0.14], [12.57, 0.72, -14.0], 0x2e7d32, 'plaster');
      this.button(open, 'open', undefined, { label: '進路を開く' });
      // 作業札（台の上、北寄り）
      this.cardCanvas = document.createElement('canvas');
      this.cardCanvas.width = 512;
      this.cardCanvas.height = 300;
      this.drawCard();
      const card = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.5), [new THREE.MeshStandardMaterial({ color: 0xf1ede4 }), new THREE.MeshStandardMaterial({ color: 0xf1ede4 }), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(this.cardCanvas), roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: 0xf1ede4 }), new THREE.MeshStandardMaterial({ color: 0xf1ede4 }), new THREE.MeshStandardMaterial({ color: 0xf1ede4 })]);
      card.position.set(12.85, 0.96, -15.2);
      this.add(card);
      this.drawBoard(board.state);
      stationAnchorView(this, STATION_SIGNAL_ANCHOR);
    }

    // 作業札の文面（立った位置から読める大きさ）
    drawCard() {
      const g = this.cardCanvas.getContext('2d');
      g.fillStyle = '#f1ede4';
      g.fillRect(0, 0, 512, 300);
      g.strokeStyle = '#3a3a3a';
      g.lineWidth = 6;
      g.strokeRect(10, 10, 492, 280);
      g.fillStyle = '#222';
      g.textAlign = 'center';
      g.font = 'bold 44px sans-serif';
      g.fillText('作業札', 256, 70);
      g.font = '38px sans-serif';
      g.fillText('Bの渡り線は使用禁止。', 256, 150);
      g.fillText('1番線は、花束を積んだ台車が', 256, 205);
      g.fillText('止まっている', 256, 255);
    }

    // 線路の図。光る線は、いまてこの向きで通じている所。電車と理由は走行の状態で描く
    drawBoard(s) {
      const g = this.canvas.getContext('2d');
      const W = 1024;
      const H = 384;
      const px = (n) => ({ x: 60 + STATION_SIGNAL_NODES[n].u * (W - 120), y: 40 + STATION_SIGNAL_NODES[n].v * (H - 100) });
      g.fillStyle = '#20262e';
      g.fillRect(0, 0, W, H);
      const route = stationSignalRoute(s.levers).nodes;
    
      const litEdges = [];
      for (let i = 0; i < route.length - 1; i += 1) litEdges.push([route[i], route[i + 1]]);
      // 全部の線（暗い）
      const edges = [['G', 'A'], ['A', 'B'], ['A', 'C'], ['B', 'STOP_B'], ['B', 'D'], ['C', 'D'], ['C', 'WORK'], ['D', 'T1'], ['D', 'T2']];
      const drawLine = (a, b, color, width) => {
        const p = px(a);
        const q = px(b);
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(q.x, q.y);
        g.strokeStyle = color;
        g.lineWidth = width;
        g.lineCap = 'round';
        g.stroke();
      };
      edges.forEach(([a, b]) => drawLine(a, b, '#4a5560', 10));
      litEdges.forEach(([a, b]) => drawLine(a, b, "#ffd166", 14));
      // 節の名前と分岐の記号
      g.font = 'bold 34px sans-serif';
      g.textAlign = 'center';
      Object.keys(STATION_SIGNAL_NODES).forEach((n) => {
        const p = px(n);
        const node = STATION_SIGNAL_NODES[n];
        if (node.name) {
          g.fillStyle = '#e8ecf0';
          g.fillText(node.name, p.x, p.y - 26);
        }
      });
      ['A', 'B', 'C', 'D'].forEach((n) => {
        const p = px(n);
        g.beginPath();
        g.arc(p.x, p.y, 22, 0, Math.PI * 2);
        g.fillStyle = s.levers[n.toLowerCase()] ? '#8e9aa6' : '#e0e6ec';
        g.fill();
        g.fillStyle = '#20262e';
        g.fillText(n, p.x, p.y + 12);
      });
      // 電車（走行中は節の間を動く。止まった後は止まった節に残る）
      const count = Math.max(1, s.nodes.length - 1);
      const along = Math.min(count, s.progress / STATION_SIGNAL_STEP);
      const i = Math.min(Math.floor(along), count - 1);
      const f = s.nodes.length > 1 ? along - i : 0;
      if (s.nodes.length > 1) {
        const from = px(s.nodes[i]);
        const to = px(s.nodes[Math.min(i + 1, s.nodes.length - 1)]);
        const x = from.x + (to.x - from.x) * f;
        const y = from.y + (to.y - from.y) * f;
        g.fillStyle = s.running ? '#ff6b3d' : '#2fbf71';
        g.fillRect(x - 30, y - 14, 60, 28);
        g.fillStyle = '#20262e';
        g.fillRect(x - 22, y - 8, 14, 10);
        g.fillRect(x + 6, y - 8, 14, 10);
      }
      // 止まった理由（盤の上の表示）
      if (s.stopped && s.reason) {
        const stop = px(s.nodes[s.nodes.length - 1]);
        g.fillStyle = s.ok ? '#2fbf71' : '#ff6b3d';
        g.fillRect(W / 2 - 330, H - 66, 660, 54);
        g.fillStyle = '#10141a';
        g.font = "bold 34px sans-serif";
        g.fillText(s.reason, W / 2, H - 28);
      }
      this.texture.needsUpdate = true;
    }

    animating() {
      return this.object.state.running;
    }

    update() {
      const s = this.object.state;
      Object.entries(this.levers).forEach(([id, pivot]) => { pivot.rotation.z = s.levers[id] ? -0.5 : 0.5; });
      const key = `${JSON.stringify(s.levers)}|${s.running ? Math.floor(s.progress * 10) : 'x'}|${s.stopped}|${s.runs}`;
      if (key !== this.lastKey) {
        this.lastKey = key;
        this.drawBoard(s);
      }
      if (s.stopped !== this.lastStopped) {
        this.lastStopped = s.stopped;
        if (s.stopped) this.playSound(s.ok ? 'audio/success' : 'audio/error', { range: 8 });
      }
    }
  }

  return { SignalBoard, SignalBoardView };
}

// 信号の盤を駅員室の東の壁に置く。東の壁の内側の面は x 13.2（壁は x 13.3 の中心）
function stationBuildSignalBoard(context) {
  const { SignalBoard, SignalBoardView } = stationSignalClasses();
  const board = new SignalBoard();
  context.entities.place('signal.board', board, { position: STATION_SIGNAL_ANCHOR, view: new SignalBoardView(board), label: '信号の盤' });
}

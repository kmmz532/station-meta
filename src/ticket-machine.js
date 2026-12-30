// 謎2（最後の切符）。硬貨を拾うと、券売機の表示に合計が出る。運賃を押し、250円と合えば切符が出る。
// 切符を取ると改札の扉が開き、そのまま開いたままになる。
// 硬貨は3つ。待合室のベンチの下（100円）、券売機の返却口（100円）、電話台の上（50円）。
// 規則（状態の変更）と見た目は分けて書く。クラスは関数の中に書き、ほかのファイルと名前が重ならないようにする。

const STATION_FARES = Object.freeze([150, 200, 250, 300]);
const STATION_COINS = Object.freeze([
  { id: 'ticket.coin.bench', value: 100, at: [-4.25, 0.002, 0.62] },
  { id: 'ticket.coin.slot', value: 100, at: [3.97, 0.312, -8.5] },
  { id: 'ticket.coin.phone', value: 50, at: [-3.4, 0.702, -9.0] }
]);
const STATION_MACHINE_AT = Object.freeze([4.3, 0, -8.5]); // 使える券売機。もう1台（故障中）は z -7.3
const STATION_MACHINE_YAW = -Math.PI / 2; // 正面は西（-X）

function stationTicketClasses() {
  const { THREE, EntityObject, ObjectView, Door, DoorView, surfaceMesh } = Metaroom;

  class TicketCoin extends EntityObject {
    static state = { taken: false };
    static actions = { take: { label: '拾う', when: (coin) => !coin.state.taken } };
    take() {
      if (this.state.taken) return this.refuse('もう拾われています');
      this.state.taken = true;
      return undefined;
    }
  }

  // 券売機の規則。合計は、拾われた硬貨から求める（硬貨は減らさない）
  class TicketMachine extends EntityObject {
    static state = { total: 0, message: '運賃を選んでください', issued: false };
    static actions = { fare: { label: '運賃を押す', accepts: (v) => STATION_FARES.includes(v) } };

    coinsTotal() {
      return STATION_COINS.reduce((sum, c) => (this.world.object(c.id)?.state.taken ? sum + c.value : sum), 0);
    }

    tick() {
      this.state.total = this.coinsTotal();
    }

    awake() {
      return true;
    }

    fare(_player, fare) {
      if (this.state.issued) return this.refuse('切符を取ってください');
      const total = this.coinsTotal();
      if (total < fare) {
        this.state.message = `硬貨が足りません（${total}円）`;
      } else if (fare !== 250) {
        this.state.message = `運賃が違います（${fare}円）`;
      } else {
        this.state.issued = true;
        this.state.message = '切符が出ました';
      }
      return undefined;
    }
  }

  // 切符。券売機が出した後に取れる
  class TicketCard extends EntityObject {
    static state = { taken: false };
    static actions = { take: { label: '取る', when: (card) => !card.state.taken && Boolean(card.world?.object('ticket.machine')?.state.issued) } };
    take() {
      if (this.state.taken) return this.refuse('もう取られています');
      if (!this.world.object('ticket.machine')?.state.issued) return this.refuse('切符はまだ出ていません');
      this.state.taken = true;
      return undefined;
    }
  }

  // 改札の扉。切符が取られると開き、そのまま開いたままになる
  class TicketGate extends Door {
    awake() {
      return !this.state.open;
    }

    tick() {
      if (!this.state.open && this.world.object('ticket.card')?.state.taken) this.state.open = true;
    }
  }

  // 硬貨（金色。光って見える）
  class CoinView extends ObjectView {
    constructor(coin) {
      super(coin);
      this.mesh = surfaceMesh(new THREE.CylinderGeometry(0.02, 0.02, 0.004, 24), 'brass', { color: 0xd9b24c });
      this.mesh.material.emissive = new THREE.Color(0xffc75a);
      this.mesh.material.emissiveIntensity = 0.55;
      this.add(this.mesh);
      this.button(this.mesh, 'take', undefined, { label: '拾う' });
      this.update();
    }

    update() {
      this.mesh.visible = !this.object.state.taken;
    }
  }

  // 切符（乗車券。上面に文字）
  class CardView extends ObjectView {
    constructor(card, machine) {
      super(card);
      this.machine = machine;
      const canvas = document.createElement('canvas');
      canvas.width = 256; canvas.height = 128;
      const g = canvas.getContext('2d');
      g.fillStyle = '#f2e6c4'; g.fillRect(0, 0, 256, 128);
      g.fillStyle = '#2c3f6e'; g.fillRect(0, 0, 256, 30);
      g.fillStyle = '#2d2a24'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 32px sans-serif'; g.fillText('乗車券 250円', 128, 72);
      g.font = '500 22px sans-serif'; g.fillText('米田 → 岬公園', 128, 106);
      const top = new THREE.MeshStandardMaterial({ map: Object.assign(new THREE.CanvasTexture(canvas), { colorSpace: THREE.SRGBColorSpace }) });
      const plain = new THREE.MeshStandardMaterial({ color: 0xf2e6c4 });
      this.mesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.004, 0.05), [plain, plain, top, plain, plain, plain]);
      this.add(this.mesh);
      this.button(this.mesh, 'take', undefined, { label: '取る' });
      this.update();
    }

    update() {
      this.mesh.visible = !!this.machine.state.issued && !this.object.state.taken;
    }
  }

  // 券売機の見た目。正面（ローカルの +Z）に画面・運賃のボタン・帯・硬貨の投入口と返却口。
  // 故障中の機は、画面に「故障中」の貼り紙を出し、ボタンは付けない
  class TicketMachineView extends ObjectView {
    constructor(machine, broken) {
      super(machine);
      this.broken = broken;
      const { THREE } = Metaroom;
      this.buildCabinet();
      // 画面（中身は paint か、故障の貼り紙）
      if (broken) {
        this.plane([0.46, 0.29], [0, 1.3, 0.262], 900, stationDrawBrokenSticker);
      } else {
        this.canvas = document.createElement('canvas');
        this.canvas.width = 512; this.canvas.height = 320;
        this.texture = new THREE.CanvasTexture(this.canvas);
        this.texture.colorSpace = THREE.SRGBColorSpace;
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.29), new THREE.MeshStandardMaterial({ map: this.texture, emissiveMap: this.texture, emissive: 0xffffff, emissiveIntensity: 0.3 }));
        screen.position.set(0, 1.3, 0.262);
        this.add(screen);
        [150, 200, 250, 300].forEach((fare, i) => {
          const x = -0.18 + i * 0.12;
          stationRod(this, [0.041, 0.044, 0.012], [x, 0.98, 0.262], 'chrome', 0xb9bdb8, [Math.PI / 2, 0, 0], 32);
          const key = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.034, 0.022, 32), new THREE.MeshStandardMaterial({ color: 0xf4efdf, emissive: 0xffe2a8, emissiveIntensity: 0.28, roughness: 0.4 }));
          key.rotation.x = Math.PI / 2;
          key.position.set(x, 0.98, 0.274);
          this.plane([0.105, 0.046], [x, 1.052, 0.2605], 256, (g, W, H) => {
            g.fillStyle = '#23324f'; g.fillRect(0, 0, W, H);
            g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(H * 0.66)}px sans-serif`;
            g.fillText(`${fare}円`, W / 2, H * 0.55);
          });
          this.add(key);
          this.button(key, 'fare', fare, { label: `${fare}円` });
        });
        this.paint();
      }
      // 帯（切符の絵と文字）と、口の名前
      this.plane([0.54, 0.1], [0, 1.6, 0.2615], 900, stationDrawTicketBand);
      const name = (text, x, y, w) => this.plane([w, 0.035], [x, y, 0.2605], 256, (g, W, H) => {
        g.fillStyle = '#e8e6de'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#23262a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(H * 0.72)}px sans-serif`;
        g.fillText(text, W / 2, H * 0.55);
      });
      name('硬貨', 0.13, 0.862, 0.08);
      name('切符', 0, 0.672, 0.08);
      name('おつり・返却', 0, 0.452, 0.16);
    }

    // 箱。台輪・本体・前扉と、投入口・切符の口・返却口。前扉の面はローカルの z 0.258
    buildCabinet() {
      const { THREE } = Metaroom;
      const body = 0xaab0b4, dark = 0x23272b;
      const put = (size, at, kind, color, turn) => stationPart(this, size, at, kind, color, turn);
      put([0.58, 0.08, 0.44], [0, 0.04, 0], 'paint', dark);
      put([0.64, 1.66, 0.48], [0, 0.91, -0.01], 'paint', body);
      put([0.66, 0.06, 0.52], [0, 1.77, 0], 'paint', 0x4d555c);
      put([0.6, 1.6, 0.012], [0, 0.91, 0.234], 'dark', 0x15181a); // 扉の周りの隙間
      put([0.585, 1.585, 0.016], [0, 0.91, 0.25], 'paint', 0xc3c8ca);
      put([0.585, 0.012, 0.004], [0, 0.93, 0.259], 'chrome', 0x9aa0a6);
      put([0.02, 0.09, 0.012], [0.265, 0.7, 0.262], 'chrome', 0xb9bdb8);
      stationRod(this, [0.012, 0.012, 0.01], [0.265, 0.61, 0.262], 'chrome', 0xb9bdb8, [Math.PI / 2, 0, 0]); // 鍵穴
      // 画面の枠とひさし
      for (const side of [-1, 1]) {
        put([0.51, 0.02, 0.03], [0, 1.3 + side * 0.157, 0.268], 'paint', dark);
        put([0.02, 0.29, 0.03], [side * 0.243, 1.3, 0.268], 'paint', dark);
      }
      put([0.53, 0.012, 0.075], [0, 1.473, 0.295], 'paint', dark, [0.12, 0, 0]);
      // 硬貨の投入口（縦の溝）
      put([0.09, 0.085, 0.012], [0.13, 0.79, 0.262], 'chrome', 0xb9bdb8);
      put([0.008, 0.045, 0.004], [0.13, 0.79, 0.2685], 'dark', 0x0c0d0e);
      stationRod(this, [0.022, 0.024, 0.02], [-0.02, 0.79, 0.266], 'paint', 0xb3261e, [Math.PI / 2, 0, 0]);
      // 切符の口と返却口。底の皿は y 0.53 と 0.31（切符と硬貨の置き場所）
      for (const [y, w, h, depth] of [[0.53, 0.24, 0.11, 0.17], [0.31, 0.26, 0.11, 0.16]]) {
        put([w, h, 0.006], [0, y + h / 2 - 0.004, 0.26], 'dark', 0x0c0d0e);
        put([w + 0.03, 0.02, 0.05], [0, y + h, 0.28], 'chrome', 0xb9bdb8);
        put([w + 0.03, 0.02, depth], [0, y - 0.01, 0.258 + depth / 2], 'chrome', 0x9aa0a6);
        put([w + 0.03, 0.035, 0.012], [0, y + 0.006, 0.258 + depth], 'chrome', 0xb9bdb8);
        for (const side of [-1, 1]) put([0.014, h, 0.06], [side * (w / 2 + 0.008), y + h / 2 - 0.01, 0.285], 'chrome', 0xb9bdb8);
      }
      // 側面の点検扉と通気口
      for (const side of [-1, 1]) for (let k = 0; k < 6; k++) put([0.004, 0.008, 0.2], [side * 0.321, 0.3 + k * 0.024, 0], 'dark', 0x15181a);
    }

    // 機の正面に貼る絵（ローカル座標）。視点の子として付ける
    plane(size, position, pixels, draw) {
      const { THREE } = Metaroom;
      const texture = stationCanvasTexture(draw, pixels, size[0], size[1]);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7, emissiveMap: texture, emissive: 0xffffff, emissiveIntensity: 0.04 }));
      mesh.position.set(...position);
      this.add(mesh);
      return mesh;
    }

    paint() {
      const g = this.canvas.getContext('2d');
      const { total, message } = this.object.state;
      g.fillStyle = '#10261f'; g.fillRect(0, 0, 512, 320);
      g.fillStyle = '#9ff0b8'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.font = '600 46px sans-serif';
      g.fillText('投入金額', 30, 56);
      g.textAlign = 'right';
      g.font = '700 96px sans-serif';
      g.fillText(`${total}円`, 482, 150);
      g.textAlign = 'left';
      g.font = '500 36px sans-serif';
      g.fillStyle = '#ffd38a';
      g.fillText(message, 30, 250);
      this.texture.needsUpdate = true;
    }

    update() {
      if (!this.broken) this.paint();
    }
  }

  return { TicketCoin, TicketMachine, TicketCard, TicketGate, CoinView, CardView, TicketMachineView, DoorView };
}

function stationBuildTicketMachines(context) {
  const { TicketCoin, TicketMachine, TicketCard, TicketGate, CoinView, CardView, TicketMachineView, DoorView } = stationTicketClasses();
  const [mx, , mz] = STATION_MACHINE_AT;
  // 機の正面（ローカルの +Z）の先の点を、世界の座標にする（yaw は -π/2）
  const toWorld = (lx, ly, lz) => [mx + lz * Math.sin(STATION_MACHINE_YAW) + lx * Math.cos(STATION_MACHINE_YAW), ly, mz + lz * Math.cos(STATION_MACHINE_YAW) - lx * Math.sin(STATION_MACHINE_YAW)];

  const machine = new TicketMachine();
  context.entities.place('ticket.machine', machine, { position: STATION_MACHINE_AT, yaw: STATION_MACHINE_YAW, view: new TicketMachineView(machine, false), label: '券売機' });
  const broken = new TicketMachine();
  context.entities.place('ticket.broken', broken, { position: [mx, 0, mz + 1.2], yaw: STATION_MACHINE_YAW, view: new TicketMachineView(broken, true), label: '故障中の券売機' });

  STATION_COINS.forEach((c, i) => {
    const coin = new TicketCoin();
    context.entities.place(c.id, coin, { position: c.at, view: new CoinView(coin), label: '硬貨' });
    return i;
  });

  const card = new TicketCard();
  context.entities.place('ticket.card', card, { position: toWorld(-0.0, 0.532, 0.35), view: new CardView(card, machine), label: '切符' });

  const gate = new TicketGate({ width: 2.4, height: STATION_SIZE.doorHeight });
  context.entities.place('ticket.gate', gate, {
    position: [0, 0, -10.3], // 開いた扉は壁の中へ収まる
    view: new DoorView(gate, { style: 'double', surface: 'metal', color: 0x8a9096 }),
    label: '改札の扉',
    prompts: () => !gate.state.open // 切符で開き、以後は開いたまま
  });
}

// 故障中の貼り紙（赤い帯に白い字）
function stationDrawBrokenSticker(g, W, H) {
  g.fillStyle = '#f4f1ea';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#c0392b';
  g.fillRect(W * 0.06, H * 0.2, W * 0.88, H * 0.6);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 ${Math.round(H * 0.4)}px sans-serif`;
  g.fillText('故障中', W / 2, H * 0.5);
  g.fillStyle = '#2d2a24';
  g.font = `500 ${Math.round(H * 0.1)}px sans-serif`;
  g.fillText('ご迷惑をおかけします', W / 2, H * 0.9);
}

// 券売機の上の帯（青い地に切符の絵と「きっぷ」）
function stationDrawTicketBand(g, W, H) {
  g.fillStyle = '#2c3f6e';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#f2e6c4';
  g.fillRect(W * 0.06, H * 0.22, W * 0.2, H * 0.56);
  g.fillStyle = '#c0392b';
  g.fillRect(W * 0.08, H * 0.36, W * 0.16, H * 0.08);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${Math.round(H * 0.5)}px sans-serif`;
  g.fillText('きっぷ', W * 0.62, H * 0.5);
}

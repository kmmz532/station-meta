// 車内のLCD（4つの扉の上）。路線図と沿線の名所を順に流す。謎9の手掛かり（名所の絵と駅番号）になる。
// 行先が決まると、行先の案内に変わる。画面は1枚を全部の面で共有し、内容が変わるときだけ描き直す。

const STATION_LINE_STOPS = Object.freeze([
  { no: 'M01', name: '川端', spot: '鉄橋と柳の土手', draw: 'bridge' },
  { no: 'M02', name: '米田温泉', spot: '湯けむりの街', draw: 'spring' },
  { no: 'M03', name: '岬公園', spot: '海を照らす灯台', draw: 'lighthouse' },
  { no: 'M04', name: '市役所前', spot: '時計塔の広場', draw: 'tower' }
]);
const STATION_LCD_SECONDS = 5; // 1画面を出す時間

function stationTrainLcd() {
  const { THREE } = Metaroom;
  const W = 1024, H = 320;
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const text = (value, x, y, size, color = '#10212b', align = 'center') => {
    g.font = `700 ${size}px sans-serif`;
    g.fillStyle = color;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillText(value, x, y);
  };
  const header = (left, right) => {
    g.fillStyle = '#f5f8f9'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#12486b'; g.fillRect(0, 0, W, 62);
    text(left, 28, 33, 34, '#ffffff', 'left');
    text(right, W - 28, 33, 28, '#cfe3ef', 'right');
  };

  // 名所の絵（左に置く。幅 330、高さ 226）
  const pictures = {
    bridge() {
      g.fillStyle = '#9fd0e6'; g.fillRect(0, 150, 330, 76);
      g.strokeStyle = '#b5482f'; g.lineWidth = 8;
      g.strokeRect(20, 86, 290, 48);
      for (let x = 20; x < 300; x += 58) { g.beginPath(); g.moveTo(x, 134); g.lineTo(x + 29, 86); g.lineTo(x + 58, 134); g.stroke(); }
      g.fillStyle = '#7d8a90'; [90, 225].forEach((x) => g.fillRect(x, 134, 18, 60));
    },
    spring() {
      g.fillStyle = '#c9a27a'; g.fillRect(0, 176, 330, 50);
      g.fillStyle = '#58a9c0'; g.beginPath(); g.ellipse(165, 176, 110, 26, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#d9534a'; g.lineWidth = 12; g.lineCap = 'round';
      [110, 165, 220].forEach((x) => { g.beginPath(); g.moveTo(x, 140); g.bezierCurveTo(x - 26, 108, x + 26, 84, x, 48); g.stroke(); });
    },
    lighthouse() {
      g.fillStyle = '#3f86b5'; g.fillRect(0, 166, 330, 60);
      g.fillStyle = '#ffe9a0'; g.beginPath(); g.moveTo(206, 58); g.lineTo(0, 16); g.lineTo(0, 92); g.fill();
      g.fillStyle = '#6c7a52'; g.beginPath(); g.moveTo(130, 184); g.lineTo(180, 140); g.lineTo(330, 140); g.lineTo(330, 226); g.lineTo(130, 226); g.fill();
      g.fillStyle = '#f7f7f4'; g.beginPath(); g.moveTo(186, 146); g.lineTo(194, 74); g.lineTo(226, 74); g.lineTo(234, 146); g.fill();
      g.fillStyle = '#c8402f'; g.fillRect(190, 100, 40, 18); g.fillRect(188, 40, 44, 10); g.fillStyle = '#ffd766'; g.fillRect(196, 50, 28, 24);
    },
    tower() {
      g.fillStyle = '#c7b299'; g.fillRect(40, 130, 250, 96); g.fillStyle = '#a98d6e'; g.fillRect(135, 40, 60, 186);
      g.fillStyle = '#6a4a35'; g.beginPath(); g.moveTo(127, 40); g.lineTo(165, 4); g.lineTo(203, 40); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(165, 74, 22, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#222'; g.lineWidth = 4; g.beginPath(); g.moveTo(165, 58); g.lineTo(165, 74); g.lineTo(177, 80); g.stroke();
    }
  };

  const drawLine = (chosen) => {
    header('米田線　路線図', '終電');
    g.fillStyle = '#2c8fbf'; g.fillRect(110, 168, W - 220, 14);
    ['米田', ...STATION_LINE_STOPS.map(({ name }) => name)].forEach((name, k) => {
      const x = 110 + k * ((W - 220) / 4);
      g.beginPath(); g.arc(x, 175, 24, 0, Math.PI * 2);
      g.fillStyle = k === 0 || k - 1 === chosen ? '#e2572b' : '#ffffff'; g.fill();
      g.lineWidth = 7; g.strokeStyle = '#12486b'; g.stroke();
      text(name, x, 118, 34);
      text(k === 0 ? 'いまここ' : '', x, 232, 26, '#e2572b');
    });
    text('沿線のご案内を、順にお知らせします', W / 2, 282, 26, '#476272');
  };
  const drawSpot = ({ no, spot, draw }) => {
    header('沿線のご案内', '米田線');
    g.save(); g.translate(28, 78); g.beginPath(); g.rect(0, 0, 330, 226); g.clip();
    g.fillStyle = '#d6ecf5'; g.fillRect(0, 0, 330, 226);
    pictures[draw]();
    g.restore();
    text(spot, 400, 134, 54, '#10212b', 'left');
    text('駅番号', 400, 236, 34, '#476272', 'left');
    g.fillStyle = '#12486b'; g.fillRect(530, 196, 190, 80);
    text(no, 625, 238, 56, '#ffffff');
  };
  // 試運転の案内。大きい文と、その下の小さい文
  const drawTrial = ([title, large, small], { name }) => {
    header(title, `試運転　${name} 行き`);
    text(large, W / 2, 156, 64, '#c33d1b');
    text(small, W / 2, 252, 38, '#10212b');
  };
  const drawBound = ({ no, name, spot }) => {
    header('この電車の行先', '終電');
    text(`${name} 行き`, W / 2, 166, 96, '#c33d1b');
    text(`${no}　${spot}`, W / 2, 268, 38, '#476272');
  };

  let shown = null;
  // time は流し始めてからの秒数、chosen は決まった行先の番号（決まっていなければ null）、train は電車の状態
  const show = (time, chosen = null, train = {}) => {
    const { phase, leg, passed } = train;
    const trial = chosen !== null && (phase === 'testing' ? (leg === 'home' && !passed ? 'back' : leg) : phase === 'visiting' ? 'visiting' : !passed && 'ready');
    const page = trial ? `trial/${trial}` : chosen === null ? Math.floor(time / STATION_LCD_SECONDS) % (STATION_LINE_STOPS.length + 1) : `bound${chosen}`;
    if (page === shown) return;
    shown = page;
    if (trial) drawTrial(STATION_TRIAL.lcd[trial], STATION_LINE_STOPS[chosen]);
    else if (chosen !== null) drawBound(STATION_LINE_STOPS[chosen]);
    else if (page === 0) drawLine();
    else drawSpot(STATION_LINE_STOPS[page - 1]);
    texture.needsUpdate = true;
  };
  // 画面1面。面は +Z を向く
  const panel = () => {
    const root = new THREE.Group();
    const add = (geometry, material, zz) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.z = zz; root.add(mesh); };
    add(new THREE.BoxGeometry(1.1, 0.37, 0.05), new THREE.MeshStandardMaterial({ color: 0x15181a, roughness: 0.4 }), 0);
    add(new THREE.PlaneGeometry(1.04, 0.325), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.95, roughness: 0.25 }), 0.029);
    return root;
  };
  show(0);
  return { panel, show };
}

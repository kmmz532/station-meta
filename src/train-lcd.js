// 車内のLCD（4つの扉の上）。左の画面に広告、右の画面に次の駅と路線図を流す。操作の指示は出さない（操作台と点検盤の表示板が受け持つ）。
// 広告の絵と駅番号が、謎9の手掛かりになる。
// 画面は左右それぞれ1枚を全部の面で共有し、内容が変わるときだけ描き直す。

// pass は、急行が通過する駅
const STATION_LINE_STOPS = Object.freeze([
  { no: 'M01', name: '川端', spot: '鉄橋と柳の土手', walk: 3, draw: 'bridge', pass: true },
  { no: 'M02', name: '米田温泉', spot: '湯けむりの街', walk: 1, draw: 'spring', pass: true },
  { no: 'M03', name: '岬公園', spot: '海を照らす灯台', walk: 7, draw: 'lighthouse' },
  { no: 'M04', name: '市役所前', spot: '時計塔の広場', walk: 2, draw: 'tower' }
]);
const STATION_LCD = Object.freeze({
  seconds: 5,   // 1画面を出す時間
  near: 70,     // 「まもなく」に変わる、駅までの距離（m）
  font: '"BIZ UDPGothic", "Yu Gothic", "Hiragino Sans", sans-serif',
  ink: '#14212b', faint: '#5b6b77', line: STATION_LINE.color, mark: STATION_LINE.mark
});

// 路線の全駅。西の端の米田から東へ並ぶ
const stationLineAll = () => [{ no: '', name: '米田', roman: 'Meta', x: STATION_TRAIN.x },
  ...STATION_LINE_STOPS.map(({ no, name, pass }, k) => ({ no, name, pass, roman: STATION_SIGN.roman[k], x: stationStopX(k) }))];

// 名所の絵（幅 330、高さ 226）。LCDの広告と、地下駅の壁の絵に使う
function stationSpotPicture(g, name) {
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
  pictures[name]();
}

function stationTrainLcd() {
  const { THREE } = Metaroom;
  const W = 1024, H = 580, { font, ink, faint, line, mark } = STATION_LCD;
  const makeScreen = () => {
    const texture = stationCanvasTexture(() => {}, W, W, H);
    return { texture, g: texture.image.getContext('2d'), shown: null, group: null, since: 0 };
  };
  const adverts = makeScreen(), guide = makeScreen();
  let g = guide.g, kind = STATION_KINDS.express; // 描いている画面と、電車の種別
  const text = (value, x, y, size, color = ink, align = 'left', most = undefined) => {
    g.font = `700 ${size}px ${font}`;
    g.fillStyle = color;
    g.textAlign = align;
    g.textBaseline = 'alphabetic';
    g.fillText(value, x, y, most);
    return Math.min(g.measureText(value).width, most ?? Infinity);
  };
  const round = (x, y, w, h, r, color) => { g.fillStyle = color; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const badge = (no, x, y, size) => { // 駅番号。駅名標と同じ、色の付いた四角
    round(x, y, size, size, size * 0.14, mark);
    text(no.slice(0, 1), x + size / 2, y + size * 0.4, size * 0.36, '#ffffff', 'center');
    text(no.slice(1), x + size / 2, y + size * 0.86, size * 0.46, '#ffffff', 'center');
  };
  // 上の帯。左に行先、右に線の名前
  const header = (goal) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1b2730'; g.fillRect(0, 0, W, 96);
    g.fillStyle = line; g.fillRect(0, 96, W, 10);
    if (goal) {
      round(28, 16, 154, 64, 8, kind.color);
      text(kind.name, 105, 68, 52, '#ffffff', 'center');
      const wide = text(goal.name, 206, 68, 54, '#ffffff');
      text('行き', 220 + wide, 68, 34, '#ffffff');
      text(`for ${goal.roman}`, 306 + wide, 68, 30, '#b9c6cf', 'left', 250);
    } else text('終電', 36, 67, 54, '#ffc55c');
    text('米田線', W - 36, 65, 36, '#ffffff', 'right');
  };

  // 駅を大きく出す画面。lead は「つぎは」など
  const drawStop = (goal, [lead, english], { no, name, roman }, exit) => {
    header(goal);
    const wide = text(lead, 44, 186, 54);
    text(english, 64 + wide, 186, 32, faint);
    if (no) badge(no, 44, 232, 164);
    const at = no ? 250 : 44;
    text(name.length === 2 ? [...name].join(' ') : name, at, 368, 158, ink, 'left', W - at - 36);
    text(roman, at + 6, 438, 48, faint);
    // 下の帯。着く前は、扉の開く側（exit が 1 なら右、-1 なら左）を出す
    g.fillStyle = exit ? '#f2c230' : line; g.fillRect(0, exit ? 474 : 562, W, H);
    if (!exit) return;
    text('出口', W / 2 - 96, 546, 56, ink, 'center');
    text(exit > 0 ? '右側' : '左側', W / 2 + 62, 546, 56, ink, 'center');
    const tip = W / 2 + exit * 400;
    g.fillStyle = ink;
    for (const k of [0, 1, 2]) { const x = tip - exit * k * 56; g.beginPath(); g.moveTo(x, 527); g.lineTo(x - exit * 36, 499); g.lineTo(x - exit * 36, 555); g.closePath(); g.fill(); }
  };
  // 路線図。at は電車の位置（駅の番号。途中は小数）、ahead は進む向き（止まっていれば0）
  const drawLine = (goal, at, ahead, local) => {
    header(goal);
    const all = stationLineAll(), px = (k) => 112 + k * ((W - 224) / (all.length - 1)), y = 344;
    g.lineWidth = 26; g.lineCap = 'round';
    g.strokeStyle = line; g.beginPath(); g.moveTo(px(0), y); g.lineTo(px(all.length - 1), y); g.stroke();
    all.forEach(({ no, name, pass }, k) => {
      const isGoal = goal?.name === name, skipped = goal && !local && pass && !isGoal; // 急行が通過する駅は小さく描く
      g.beginPath(); g.arc(px(k), y, isGoal ? 30 : skipped ? 11 : 23, 0, Math.PI * 2);
      g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 9; g.strokeStyle = isGoal ? mark : line; g.stroke();
      text(name, px(k), 262, isGoal ? 47 : skipped ? 36 : 42, isGoal ? mark : skipped ? faint : ink, 'center', 192);
      text(skipped ? '通過' : no || '終点', px(k), 432, 38, faint, 'center');
    });
    const x = px(at);
    g.fillStyle = mark; g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.beginPath();
    if (ahead) { g.moveTo(x + ahead * 36, y); g.lineTo(x - ahead * 24, y - 30); g.lineTo(x - ahead * 24, y + 30); g.closePath(); } else g.arc(x, y, 17, 0, Math.PI * 2);
    g.stroke(); g.fill();
    g.fillStyle = line; g.fillRect(0, 562, W, 18);
  };
  const drawNotice = (goal, value, english) => {
    header(goal);
    g.fillStyle = '#f2c230'; g.fillRect(0, 106, W, H);
    text(value, W / 2, 378, 150, ink, 'center', W - 80);
    text(english, W / 2, 470, 48, '#5a4a14', 'center', W - 80);
  };
  // 沿線の広告
  const drawSpot = ({ no, name, spot, walk, draw }) => {
    g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, W, H);
    g.save(); g.beginPath(); g.rect(0, 0, 526, 360); g.clip(); g.scale(526 / 330, 526 / 330);
    g.fillStyle = '#d6ecf5'; g.fillRect(0, 0, 330, 226);
    stationSpotPicture(g, draw);
    g.restore();
    text(name, 562, 130, 44, faint, 'left', 430);
    text(spot, 562, 226, 66, ink, 'left', 430);
    g.fillStyle = line; g.fillRect(0, 360, W, 8);
    badge(no, 60, 398, 152);
    text(`${name}駅`, 250, 482, 76);
    text(`徒歩${walk}分`, 252, 540, 42, faint);
  };
  // 文字の広告
  const drawCard = (lines, small, back) => {
    g.fillStyle = back; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255, 255, 255, 0.55)'; g.lineWidth = 4; g.strokeRect(34, 34, W - 68, H - 68);
    lines.forEach((value, k) => text(value, W / 2, 238 + k * 104, 78, '#ffffff', 'center', W - 140));
    text(small, W / 2, 470, 38, '#e6ece8', 'center', W - 140);
  };

  const spots = STATION_LINE_STOPS.map((stop) => [stop.no, () => drawSpot(stop)]);
  const cards = [
    ['farewell', () => drawCard(['さよなら', '米田線'], '本日 最終運転日', '#274d40')],
    ['manner', () => drawCard(['忘れ物', '取扱所'], '米田駅 改札内', '#24425e')]
  ];

  // 右の画面に、今の状態で流す並び [名前, 描き方]
  const guidePages = (chosen, train, x, local) => {
    const { phase, leg, stop: visited } = train, free = leg === 'tour' || train.free;
    const all = stationLineAll(), returning = (phase === 'visiting' && !free) || (phase === 'testing' && leg === 'home');
    const target = chosen, nextStop = leg === 'tour' ? all[visited === STATION_HOME_STOP ? 0 : visited + 1] : null;
    const goal = chosen === null ? null : returning || target === STATION_HOME_STOP ? all[0] : all[target + 1];
    const moving = phase === 'testing' && leg !== 'halt';
    const after = all.findIndex((stop) => stop.x > x); // 次に通る、東の駅
    const at = after < 0 ? all.length - 1 : after === 0 ? 0 : after - 1 + (x - all[after - 1].x) / (all[after].x - all[after - 1].x);
    const ahead = moving ? stationTrialWay(train) : 0;
    const map = [`line/${goal?.name}/${ahead}/${at.toFixed(2)}`, () => drawLine(goal, at, ahead, local)];
    if (!goal) return [map];
    if (phase === 'testing' && leg === 'halt') return [['halt', () => drawNotice(goal, '信号待ち', 'Waiting for signal')], map];
    if (moving && leg === 'again') return [['again', () => drawNotice(goal, '後退中', 'Reversing')], map];
    if (moving) {
      const to = nextStop ?? goal, near = Math.abs(to.x - x) < STATION_LCD.near;
      const next = [`next/${goal.name}/${to.name}/${near}`, () => drawStop(goal, near ? ['まもなく', 'Arriving at'] : ['つぎは', 'Next'], to, near ? ahead : 0)];
      return near ? [next] : [next, map];
    }
    const here = all[phase === 'visiting' ? (visited ?? 2) + 1 : 0];
    return [[`here/${here.name}/${goal.name}`, () => drawStop(goal, ['ただいま', 'Now at'], here, 0)], map];
  };

  // 状況（group）が変わったら、最初の画面から流す
  const play = (screen, time, group, pages) => {
    if (group !== screen.group) Object.assign(screen, { group, since: time });
    const [name, draw] = pages[Math.floor(Math.max(0, time - screen.since) / STATION_LCD.seconds) % pages.length];
    if (name === screen.shown) return;
    screen.shown = name;
    g = screen.g;
    draw();
    screen.texture.needsUpdate = true;
  };
  // time は流し始めてからの秒数、chosen は決まった行先の番号（決まっていなければ null）、train は電車の状態、x は電車の位置
  const show = (time, chosen, train, x, local = false) => {
    kind = stationKind(local);
    play(adverts, time, chosen === null, chosen === null ? spots : [cards[0], ...spots, cards[1]]);
    play(guide, time, `${chosen}/${train.phase}/${train.leg}/${local}`, guidePages(chosen, train, x, local).map(([name, draw]) => [`${name}/${local}`, draw]));
  };
  // 扉の上の1台。1つの枠に、左右2つの画面が並ぶ。面は +Z を向く
  const panel = () => {
    const root = new THREE.Group(), w = 0.61, h = w * H / W;
    const add = (geometry, material, x, z) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, 0, z); root.add(mesh); };
    add(new THREE.BoxGeometry(w * 2 + 0.08, h + 0.05, 0.05), new THREE.MeshStandardMaterial({ color: 0x15181a, roughness: 0.4 }), 0, 0);
    for (const [side, { texture }] of [[-1, adverts], [1, guide]])
      add(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.95, roughness: 0.25 }), side * (w / 2 + 0.01), 0.029);
    return root;
  };
  return { panel, show };
}

// 切符売場の内装。待合室と同じ腰壁・回り縁を使い、窓口・路線図・運賃表・改札・電話台などを置く。
// 切符売場: x -5〜5、z -10.2（北、改札）〜 -4.2（南、待合室）。床の高さは0、天井は 3.4 m。

const STATION_TICKET_ROOM = Object.freeze({ x0: -5, x1: 5, z0: -10.2, z1: -4.2, height: 3.4 });

function stationTicketRoomDecor(context) {
  const o = context.objects;
  const { x0, x1, z0, z1, height } = STATION_TICKET_ROOM;
  stationWainscotRoom(context, { x0, x1, z0, z1, H: height, gaps: { north: [[-1.4, 1.4]], south: [[-1.0, 1.0]] } });

  // 有人窓口（西の壁）。カウンターの上にガラスとカーテン。営業終了の札
  o.addBox({ size: [0.5, 1.1, 2.2], position: [-4.55, 0.55, -7.2], surface: 'wood', color: 0x6b4426 });
  o.addBox({ size: [0.03, 0.9, 2.2], position: [-4.7, 1.65, -7.2], opacity: 0.22, color: 0xcfe6ea, collider: false });
  o.addBox({ size: [0.12, 0.26, 2.2], position: [-4.7, 2.13, -7.2], surface: 'cloth', color: 0x7a2e2a });
  o.addBox({ size: [0.3, 0.04, 2.2], position: [-4.85, 2.3, -7.2], surface: "steel", color: 0x6d7278 });
  // 窓口の札は西の壁に、東（部屋の中）を向けて付ける
  const closedSign = stationCanvasPanel(context, {
    size: [0.9, 0.3], position: [-4.96, 2.6, -7.2], pixels: 900,
    draw: (g, W, H) => stationDrawClosedSign(g, W, H)
  });
  closedSign.rotation.y = Math.PI / 2;
  closedSign.position.x = -4.97;

  // 路線図と運賃表（東の壁。券売機の上）
  stationCanvasPanel(context, { size: [1.6, 0.9], position: [4.96, 2.6, -7.6], pixels: 1400, draw: (g, W, H) => stationDrawRouteMap(g, W, H) });
  stationCanvasPanel(context, { size: [1.2, 1.0], position: [4.96, 1.95, -5.3], pixels: 800, draw: (g, W, H) => stationDrawFareTable(g, W, H) });

  // 改札の札（北の壁。改札の上）
  stationCanvasPanel(context, { size: [1.9, 0.5], position: [0, 2.75, -10.15], pixels: 1200, draw: (g, W, H) => stationDrawGateSign(g, W, H) });

  // 改札機（モデル）。改札の扉の両側
  [-1.85, 1.85].forEach((x) => {
    const turnstile = o.addModel('models/turnstile', { height: 1.1, position: [x, 0, -9.3], rotationY: 0, collider: true });
    return turnstile;
  });

  // 電話台（木の台。上に電話と100円ではなく50円玉）
  o.addBox({ size: [0.6, 0.7, 0.5], position: [-3.6, 0.35, -9.0], surface: 'wood', color: 0x5b3b22 });
  o.addBox({ size: [0.22, 0.08, 0.18], position: [-3.8, 0.74, -9.0], surface: 'plaster', color: 0x1d1d1f });
  o.addBox({ size: [0.24, 0.05, 0.05], position: [-3.8, 0.81, -9.0], surface: 'plaster', color: 0x1d1d1f });

  // ごみ箱
  o.addCylinder({ radius: 0.17, height: 0.55, position: [-2.8, 0.275, -5.2], surface: 'steel', color: 0x4b5057 });

  // 案内板（自立。改札・券売機・待合室の行き先）
  o.addBox({ size: [0.7, 0.9, 0.04], position: [2.4, 1.2, -5.1], surface: 'wood', color: 0xc1a072 });
  o.addBox({ size: [0.04, 0.75, 0.04], position: [2.15, 0.375, -5.1], surface: 'steel', color: 0x6d7278 });
  o.addBox({ size: [0.04, 0.75, 0.04], position: [2.65, 0.375, -5.1], surface: 'steel', color: 0x6d7278 });
}

// 路線（米田から岬公園までは4駅目。運賃の根拠）
function stationDrawRouteMap(g, W, H) {
  g.fillStyle = '#f6f2e6';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#2c3f6e';
  g.fillRect(0, 0, W, H * 0.16);
  g.fillStyle = '#fff';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.font = `700 ${Math.round(H * 0.09)}px sans-serif`;
  g.fillText('路線図', W * 0.04, H * 0.08);
  const names = ['米田', '川端', '米田温泉', '市役所前', '岬公園'];
  const x0 = W * 0.1, x1 = W * 0.9, y = H * 0.55;
  g.strokeStyle = '#2f6b3a';
  g.lineWidth = 14;
  g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
  names.forEach((n, i) => {
    const x = x0 + ((x1 - x0) * i) / 4;
    g.fillStyle = i === 0 ? '#c0392b' : '#fff';
    g.strokeStyle = '#2f6b3a';
    g.lineWidth = 6;
    g.beginPath(); g.arc(x, y, H * 0.05, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#2d2a24';
    g.textAlign = 'center';
    g.font = `600 ${Math.round(H * 0.075)}px sans-serif`;
    g.fillText(n, x, y + H * 0.2);
    if (i > 0) {
      g.font = `500 ${Math.round(H * 0.06)}px sans-serif`;
      g.fillText(`${i}駅目`, x, y - H * 0.16);
    }
  });
  g.fillStyle = '#c0392b';
  g.textAlign = 'left';
  g.font = `600 ${Math.round(H * 0.06)}px sans-serif`;
  g.fillText('● 現在地', W * 0.04, H * 0.9);
}

// 運賃表（1〜2駅 150円、3駅 200円、4〜5駅 250円、6駅以上 300円）
function stationDrawFareTable(g, W, H) {
  g.fillStyle = '#f6f2e6';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#2c3f6e';
  g.fillRect(0, 0, W, H * 0.13);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${Math.round(W * 0.09)}px sans-serif`;
  g.fillText('運賃表', W / 2, H * 0.065);
  const rows = [['1〜2駅', '150円'], ['3駅', '200円'], ['4〜5駅', '250円'], ['6駅以上', '300円']];
  rows.forEach(([a, b], i) => {
    const y = H * (0.24 + i * 0.19);
    g.fillStyle = i % 2 ? '#e9e2cf' : '#f6f2e6';
    g.fillRect(20, y - H * 0.08, W - 40, H * 0.16);
    g.fillStyle = '#2d2a24';
    g.textAlign = 'left';
    g.font = `600 ${Math.round(W * 0.075)}px sans-serif`;
    g.fillText(a, 44, y);
    g.textAlign = 'right';
    g.font = `700 ${Math.round(W * 0.09)}px sans-serif`;
    g.fillText(b, W - 44, y);
  });
}

// 改札の札（最終日の決まり）
function stationDrawGateSign(g, W, H) {
  g.fillStyle = '#23324f';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${Math.round(H * 0.3)}px sans-serif`;
  g.fillText('改札', W / 2, H * 0.3);
  g.font = `600 ${Math.round(H * 0.16)}px sans-serif`;
  g.fillText('最終日は、岬公園行きの切符だけ使えます', W / 2, H * 0.74);
}

// 窓口の営業終了の札（文字は幅に収まるまで小さくする）
function stationDrawClosedSign(g, W, H) {
  g.fillStyle = '#3a3a3a';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const text = '本日の営業は終了しました';
  let px = Math.round(H * 0.3);
  g.font = `700 ${px}px sans-serif`;
  while (g.measureText(text).width > W * 0.88 && px > 10) {
    px -= 2;
    g.font = `700 ${px}px sans-serif`;
  }
  g.fillText(text, W / 2, H * 0.5);
}

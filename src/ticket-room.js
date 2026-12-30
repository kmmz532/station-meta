// 切符売場の内装。待合室と同じ腰壁・回り縁を使い、窓口・路線図・運賃表・改札・電話台などを置く。
// 切符売場: x -5〜5、z -10.2（北、改札）〜 -4.2（南、待合室）。床の高さは0、天井は 3.4 m。

const STATION_TICKET_ROOM = Object.freeze({ x0: -5, x1: 5, z0: -10.2, z1: -4.2, height: 3.4 });

function stationTicketRoomDecor(context) {
  const o = context.objects;
  const { x0, x1, z0, z1, height } = STATION_TICKET_ROOM;
  stationWainscotRoom(context, { x0, x1, z0, z1, H: height, gaps: { north: [[-1.28, 1.28]], south: [[-0.87, 0.87]] } });

  stationTicketWindow(context);

  // 路線図と運賃表（東の壁。券売機の上）
  stationCanvasPanel(context, { size: [1.6, 0.9], position: [4.96, 2.6, -7.6], pixels: 1400, draw: (g, W, H) => stationDrawRouteMap(g, W, H) });
  stationCanvasPanel(context, { size: [1.2, 1.0], position: [4.96, 1.95, -5.3], pixels: 800, draw: (g, W, H) => stationDrawFareTable(g, W, H) });

  stationFrame(context, { at: [5, 2.6, -7.6], yaw: -Math.PI / 2, size: [1.6, 0.9], bar: 0.04, depth: 0.05 });
  stationFrame(context, { at: [5, 1.95, -5.3], yaw: -Math.PI / 2, size: [1.2, 1.0], bar: 0.04, depth: 0.05 });

  // 改札の札（北の壁。改札の上）
  stationCanvasPanel(context, { size: [1.9, 0.5], position: [0, 2.75, -10.15], pixels: 1200, draw: (g, W, H) => stationDrawGateSign(g, W, H) });

  stationFrame(context, { at: [0, 2.75, -10.2], size: [1.9, 0.5], bar: 0.04, depth: 0.07, color: 0x8b9294 });

  // 改札機（モデル）。改札の扉の両側
  [-1.85, 1.85].forEach((x) => {
    const turnstile = o.addModel('models/turnstile', { height: 1.1, position: [x, 0, -9.3], rotationY: 0, collider: true });
    return turnstile;
  });

  stationPhoneTable(context, [-3.6, -9.0]); // 電話台（上に50円玉。電話は phone-hints.js）
  stationBin(context, [-2.8, -5.2]);
  stationPlant(context, [-4.45, -4.75], 0.9, 3);
  stationGuideStand(context, [2.4, 0, -5.1]);
}

// 有人窓口（西の壁）。営業を終えたため、ガラスの内側に幕を引き、札を下げてある
function stationTicketWindow(context) {
  const { THREE } = Metaroom;
  const o = context.objects;
  const wood = 0x6b4426, dark = 0x4f3019, w = 2.2;
  o.addBox({ size: [0.5, 1.1, w], position: [-4.7, 0.55, -7.2], opacity: 0 });
  const root = stationGroup(context, [-5, 0, -7.2], Math.PI / 2); // +Z が部屋の中、+X が北
  // 台。蹴込み・鏡板・張り出した天板
  stationPart(root, [w - 0.06, 0.1, 0.38], [0, 0.05, 0.19], 'wood', dark);
  stationPart(root, [w, 0.94, 0.42], [0, 0.57, 0.21], 'wood', wood);
  for (let k = 0; k < 4; k++) {
    const x = -w / 2 + (k + 0.5) * (w / 4);
    stationPart(root, [w / 4 - 0.16, 0.6, 0.012], [x, 0.57, 0.424], 'wood', dark);
    stationPart(root, [w / 4 - 0.22, 0.54, 0.014], [x, 0.57, 0.43], 'wood', 0x7a5234);
  }
  for (const y of [0.15, 0.99]) stationPart(root, [w + 0.02, 0.05, 0.445], [0, y, 0.222], 'wood', dark);
  stationPart(root, [w + 0.1, 0.045, 0.56], [0, 1.0775, 0.28], 'wood', 0x73492a);
  // 窓枠。ガラスの奥に、ひだのある幕
  const y0 = 1.1, y1 = 2.14, mid = (y0 + y1) / 2;
  stationPart(root, [w - 0.1, y1 - y0, 0.01], [0, mid, 0.01], 'dark', 0x1c1512);
  stationCurtain(root, [w - 0.14, y1 - y0 - 0.08], [0, mid, 0.05], 0x7a2e2a, 0, 26);
  for (const x of [-w / 2 + 0.035, 0, w / 2 - 0.035]) stationPart(root, [0.07, y1 - y0, 0.15], [x, mid, 0.075], 'wood', wood);
  for (const [y, h] of [[y0 + 0.03, 0.06], [y1 - 0.03, 0.06]]) stationPart(root, [w, h, 0.15], [0, y, 0.0755], 'wood', wood);
  stationPart(root, [w + 0.16, 0.06, 0.22], [0, y1 + 0.03, 0.11], 'wood', dark);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.14, y1 - y0 - 0.12), new THREE.MeshStandardMaterial({ color: 0xdfeef0, transparent: true, opacity: 0.13, roughness: 0.04, metalness: 0.2, envMap: stationReflection(), depthWrite: false }));
  glass.position.set(0, mid, 0.11);
  root.add(glass);
  // 受け渡しの皿と、通話の穴
  for (const x of [-0.55, 0.55]) {
    stationPart(root, [0.34, 0.012, 0.2], [x, 1.106, 0.28], 'chrome', 0xb9bdb8);
    stationPart(root, [0.29, 0.004, 0.15], [x, 1.1135, 0.28], 'paint', 0x3c4248);
    stationMesh(root, new THREE.TorusGeometry(0.07, 0.01, 12, 36), [x, 1.6, 0.112], 'chrome', 0xb9bdb8);
  }
  // 上の看板と、ガラスに下げた札
  const board = (size, at, pixels, draw, glow) => {
    const map = stationCanvasTexture(draw, pixels, size[0], size[1]);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshStandardMaterial({ map, roughness: 0.6, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: glow }));
    mesh.position.set(...at);
    root.add(mesh);
  };
  stationPart(root, [w + 0.02, 0.36, 0.09], [0, 2.42, 0.045], 'paint', 0x2b3134);
  board([w - 0.06, 0.29], [0, 2.42, 0.0915], 1400, (g, W, H) => {
    g.fillStyle = '#f7f4e8'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#2c3f6e'; g.fillRect(0, H * 0.86, W, H * 0.14);
    g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `700 ${Math.round(H * 0.5)}px sans-serif`;
    g.fillText('きっぷうりば', W / 2, H * 0.45);
  }, 0.12);
  stationPart(root, [0.84, 0.28, 0.012], [0, 1.86, 0.162], 'paint', 0x24282c);
  board([0.8, 0.24], [0, 1.86, 0.1695], 900, stationDrawClosedSign, 0.06);
  for (const x of [-0.36, 0.36]) stationRod(root, [0.004, 0.004, 0.12], [x, 2.06, 0.16], 'chrome', 0xb9bdb8, null, 8);
}

// 案内板（自立）。表に行き先、裏にも同じ板を付ける。矢印は、南を向いて読む人から見た向き
function stationGuideStand(context, [x, y, z]) {
  const { THREE } = Metaroom;
  context.objects.addBox({ size: [0.76, 1.7, 0.1], position: [x, 0.85, z], opacity: 0 });
  const root = stationGroup(context, [x, y, z], Math.PI), steel = 0x8b9294;
  for (const side of [-1, 1]) {
    stationRod(root, [0.018, 0.018, 1.66], [side * 0.37, 0.84, 0], 'chrome', steel);
    stationMesh(root, new THREE.SphereGeometry(0.024, 18, 12), [side * 0.37, 1.68, 0], 'chrome', steel);
    stationPart(root, [0.05, 0.03, 0.4], [side * 0.37, 0.015, 0], 'paint', 0x3c4248);
  }
  stationPart(root, [0.72, 0.92, 0.03], [0, 1.18, 0], 'paint', 0x23324f);
  stationPart(root, [0.72, 0.02, 0.02], [0, 0.3, 0], 'chrome', steel);
  const map = stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#23324f'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.font = `700 ${Math.round(H * 0.085)}px sans-serif`; g.fillText('駅のご案内', W / 2, H * 0.1);
    g.fillStyle = '#d9b25c'; g.fillRect(W * 0.08, H * 0.17, W * 0.84, H * 0.006);
    [['券売機', -1], ['待合室', 1], ['改札口', 0]].forEach(([name, way], i) => {
      const cy = H * (0.32 + i * 0.235), r = W * 0.1, cx = W * 0.2;
      g.fillStyle = '#f4f1e8'; g.beginPath(); g.roundRect(cx - r, cy - r, r * 2, r * 2, r * 0.3); g.fill();
      g.save(); g.translate(cx, cy); g.rotate(way ? (way * Math.PI) / 2 : Math.PI); g.fillStyle = '#23324f';
      g.beginPath(); g.moveTo(0, -r * 0.66); g.lineTo(r * 0.58, 0); g.lineTo(r * 0.2, 0); g.lineTo(r * 0.2, r * 0.62); g.lineTo(-r * 0.2, r * 0.62); g.lineTo(-r * 0.2, 0); g.lineTo(-r * 0.58, 0); g.fill(); g.restore();
      g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.font = `700 ${Math.round(H * 0.088)}px sans-serif`; g.fillText(name, W * 0.38, cy);
    });
  }, 900, 0.66, 0.86);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.86), new THREE.MeshStandardMaterial({ map, roughness: 0.5, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.08 }));
  face.position.set(0, 1.18, 0.0165);
  root.add(face);
}

// 路線（米田から岬公園までは3駅目。運賃の根拠）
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
  const names = ['米田', ...STATION_LINE_STOPS.map(({ name }) => name)];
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

// 運賃表（1駅 150円、2駅 200円、3〜4駅 250円、5駅以上 300円）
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
  const rows = [['1駅', '150円'], ['2駅', '200円'], ['3〜4駅', '250円'], ['5駅以上', '300円']];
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
  let px = Math.round(H * 0.4);
  g.font = `700 ${px}px sans-serif`;
  while (g.measureText(text).width > W * 0.88 && px > 10) {
    px -= 2;
    g.font = `700 ${px}px sans-serif`;
  }
  g.fillText(text, W / 2, H * 0.5);
}

// ホームの内装。腰壁のタイル・柱・梁・配管・駅名標・広告・案内板・ベンチ・自動販売機・蛍光灯の列。
// 壁の内側の面は x -27 と 15、南 z -26.6、北（線路の向こう）z -40.6。床は y 0、天井は y 5.0。
// 出入口は南の中央（x -1.5〜1.5、高さ 2.4）と北の非常口（x 6.5〜9.5）。

const PLATFORM_DECOR = Object.freeze({
  south: -26.6, north: -40.6, west: -27, east: 15, top: 5,
  columns: [-24.3, -17.4, -10.5, -3.6, 3.6, 10.5], columnZ: -30.9,
  green: STATION_LINE.color, cream: 0xd9d4c4
});

function stationBuildPlatformDecor(context) {
  const { THREE } = Metaroom;
  const o = context.objects;
  const { south, north, west, east, top, columns, columnZ, green, cream } = PLATFORM_DECOR;
  const flat = (size, position, surface, color, extra = {}) => o.addBox({ size, position, surface, color, collider: false, ...extra });

  // 南の壁。上から、漆喰・緑の見切り・白いタイル・幅木
  const wallRun = (x0, x1) => {
    const w = x1 - x0, x = (x0 + x1) / 2;
    flat([w, 2.3, 0.04], [x, 1.35, south - 0.02], 'tile', 0xe9e6da);
    flat([w, 0.12, 0.06], [x, 2.56, south - 0.03], 'tile', green);
    flat([w, 0.2, 0.06], [x, 0.1, south - 0.03], 'concrete', 0x4a4a46);
  };
  wallRun(west, -1.75);
  wallRun(1.75, east);
  // 西と東の壁。トンネルの口（z -35.0 より北）の手前まで
  for (const end of [-1, 1]) {
    const at = end < 0 ? west : east, x = at - end * 0.02, z0 = -34.75, z1 = south - 0.07, w = z1 - z0, z = (z0 + z1) / 2;
    flat([0.04, 2.3, w], [x, 1.35, z], 'tile', 0xe9e6da);
    flat([0.06, 0.12, w], [at - end * 0.03, 2.56, z], 'tile', green);
    flat([0.06, 0.2, w], [at - end * 0.03, 0.1, z], 'concrete', 0x4a4a46);
  }

  // 柱。タイル張りの角柱に、緑の帯と縦書きの駅名
  const nameTexture = stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#f6f4ec'; g.fillRect(0, 0, W, H);
    g.fillStyle = STATION_LINE.color; g.fillRect(0, 0, W, H * 0.07); g.fillRect(0, H * 0.93, W, H * 0.07);
    g.fillStyle = '#17211d'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${Math.round(W * 0.62)}px "Yu Gothic", sans-serif`;
    g.fillText('米', W / 2, H * 0.31); g.fillText('田', W / 2, H * 0.67);
  }, 256, 0.3, 0.72);
  const nameMaterial = new THREE.MeshStandardMaterial({ map: nameTexture, roughness: 0.5 });
  for (const x of columns) {
    o.addBox({ size: [0.6, top - 0.35, 0.6], position: [x, (top - 0.35) / 2, columnZ], surface: 'tile', color: cream });
    flat([0.68, 0.24, 0.68], [x, 0.12, columnZ], 'concrete', 0x55554f);
    flat([0.64, 0.1, 0.64], [x, 2.75, columnZ], 'tile', green);
    for (const face of [-1, 1]) {
      const name = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.72), nameMaterial);
      name.position.set(x, 2.1, columnZ + face * 0.306);
      name.rotation.y = face > 0 ? 0 : Math.PI;
      context.render.scene.add(name);
    }
  }
  // 梁。柱の上を東西に1本、柱ごとに南北に1本
  flat([east - west, 0.35, 0.5], [(west + east) / 2, top - 0.175, columnZ], 'concrete', 0x8f8b80);
  for (const x of columns) {
    flat([0.4, 0.3, south - columnZ - 0.25], [x, top - 0.15, (south + columnZ + 0.25) / 2], 'concrete', 0x8f8b80);
    flat([0.4, 0.3, columnZ - 0.25 - north], [x, top - 0.15, (north + columnZ - 0.25) / 2], 'concrete', 0x8f8b80);
  }

  // 照明の列（発光だけ。光源は area-platform.js）。梁の間ごとに、線路に平行な長い灯具を下げる
  const bays = [west, ...columns, east].map((x, k, all) => [x, all[k + 1]]).slice(0, -1);
  for (const [x0, x1] of bays) for (const z of [-28.7, -33.6]) {
    const long = x1 - x0 - 1.1, x = (x0 + x1) / 2;
    if (long < 1) continue;
    flat([long + 0.08, 0.09, 0.3], [x, top - 0.045, z], 'steel', 0xb9bcb8);
    stationLamp(context, [x, top - 0.09, z], { size: [long, 0.03, 0.2], light: false });
  }
  // 壁際の配管
  const pipes = (y, wall, gap, r, color) => { // gap は壁から管の中心まで
    const out = wall === north ? 1 : -1, z = wall + out * gap;
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(r, r, east - west, 20), new THREE.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.45 }));
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set((west + east) / 2, y, z);
    context.render.scene.add(pipe);
    for (let x = west + 1; x < east; x += 4) flat([0.07, r * 2 + 0.05, gap - 0.004], [x, y, wall + out * (gap / 2 + 0.002)], 'steel', 0x7d8387);
  };
  pipes(4.35, south, 0.14, 0.075, 0x9d3a2e);
  pipes(4.12, south, 0.11, 0.045, 0xb9b6a8);
  pipes(4.3, north, 0.15, 0.09, 0x8b9294);

  // 線路の向こうの壁。下は汚れた腰壁、中央に大きな駅名標、両脇に広告
  for (const [x0, x1] of [[west, 6.3], [9.7, east]]) {
    flat([x1 - x0, 2.3, 0.04], [(x0 + x1) / 2, 0.05, north + 0.02], 'tile', 0xb9b6aa);
    flat([x1 - x0, 0.1, 0.06], [(x0 + x1) / 2, 1.25, north + 0.03], 'tile', green);
  }
  stationNameBoard(context, [0, 2.5, north], 0, 1.35);
  stationNameBoard(context, [-18.6, 2.5, north], 0, 1.35);
  stationNameBoard(context, [-8.2, 2.0, south], Math.PI, 0.62);
  stationNameBoard(context, [-20.4, 2.0, south], Math.PI, 0.62);
  stationPosters(context);
  stationHangingSign(context, [-20, 3.35, -32.6]);
  stationHangingSign(context, [-7, 3.35, -32.6]);
  stationHangingSign(context, [7, 3.35, -32.6]);
  stationDepartureBoards(context, context.render.scene, [[-15.2, 3.35, -33], [2, 3.35, -33]], () => top, {
    stop: STATION_HOME_STOP, status: () => stationHomeStatus(context),
    notes: { first: '最終電車は、まもなくまいります', away: '電車は、合図の表から呼び出せます' }
  });

  // 南の壁に沿うベンチと自動販売機
  for (const x of [-21.4, -19.4, -9.4, -7.4, 5.2, 7.2]) o.addModel('models/bench', { width: 1.6, position: [x, 0, south - 0.62], rotationY: Math.PI, seat: true });
  stationVending(context, [11.2, 0, south - 0.48]);
  stationVending(context, [12.35, 0, south - 0.48], 0x2b4c7a);
}

// 壁の板。金属の枠と、絵の面。yaw が 0 なら南、π なら北を向く
function stationWallBoard(context, { at: [x, y, z], yaw, size: [w, h], pixels, draw, frame = 0x8b9294, glow = 0.25 }) {
  const { THREE } = Metaroom;
  const out = yaw === 0 ? 1 : -1;
  context.objects.addBox({ size: [w + 0.1, h + 0.1, 0.08], position: [x, y, z + out * 0.045], surface: 'steel', color: frame, collider: false });
  const map = stationCanvasTexture(draw, pixels, w, h);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: glow, roughness: 0.4 }));
  board.position.set(x, y, z + out * 0.089);
  board.rotation.y = yaw;
  context.render.scene.add(board);
}

// 駅名標（絵は name-board.js）
function stationNameBoard(context, at, yaw, scale = 1) {
  stationWallBoard(context, { at, yaw, size: [4.2 * scale, 1.35 * scale], pixels: 1536, glow: 0.45, draw: stationDrawNameBoard(-1, yaw === 0 ? 'north' : 'south') });
}

// 広告と掲示。線路の向こうに4枚、ホームの南の壁に3枚
function stationPosters(context) {
  const { south, north } = PLATFORM_DECOR;
  const type = (g, value, x, y, size, color = '#ffffff', align = 'center', face = '"Yu Mincho", serif') => {
    g.font = `700 ${Math.round(size)}px ${face}`;
    g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    g.fillText(value, x, y);
  };
  const fade = (g, W, H, colors) => {
    const paint = g.createLinearGradient(0, 0, 0, H);
    colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color));
    g.fillStyle = paint; g.fillRect(0, 0, W, H);
  };
  const hills = (g, W, H, base, amp, color) => {
    g.fillStyle = color; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += W / 40) g.lineTo(x, H * (base + amp * Math.sin(x / W * 7 + base * 20) * Math.cos(x / W * 3)));
    g.lineTo(W, H); g.fill();
  };
  const art = {
    spring(g, W, H) {
      fade(g, W, H, ['#1d2f4f', '#b65a4a', '#f0b070']);
      hills(g, W, H, 0.55, 0.07, '#43395a'); hills(g, W, H, 0.68, 0.05, '#2b2a40');
      g.fillStyle = '#79b8c2'; g.beginPath(); g.ellipse(W * 0.68, H * 0.86, W * 0.24, H * 0.1, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = W * 0.012; g.lineCap = 'round';
      [0.58, 0.68, 0.78].forEach((x) => { g.beginPath(); g.moveTo(W * x, H * 0.78); g.bezierCurveTo(W * (x - 0.05), H * 0.66, W * (x + 0.05), H * 0.58, W * x, H * 0.44); g.stroke(); });
      type(g, '米田温泉', W * 0.3, H * 0.3, H * 0.17); type(g, '湯けむりまつり', W * 0.3, H * 0.5, H * 0.085);
    },
    bridge(g, W, H) {
      fade(g, W, H, ['#8ec5e0', '#dff0f2']);
      hills(g, W, H, 0.52, 0.06, '#7aa27c');
      g.fillStyle = '#5d9fc0'; g.fillRect(0, H * 0.72, W, H * 0.28);
      g.strokeStyle = '#a93d2a'; g.lineWidth = H * 0.022; g.strokeRect(-9, H * 0.44, W + 18, H * 0.2);
      for (let x = 0; x < W; x += W / 9) { g.beginPath(); g.moveTo(x, H * 0.64); g.lineTo(x + W / 18, H * 0.44); g.lineTo(x + W / 9, H * 0.64); g.stroke(); }
      type(g, '川端の鉄橋', W * 0.5, H * 0.2, H * 0.16, '#20323c'); type(g, '開通六十周年 写真展', W * 0.5, H * 0.87, H * 0.09);
    },
    coffee(g, W, H) {
      fade(g, W, H, ['#3a2116', '#6f4427']);
      g.fillStyle = '#f3e7d2'; g.beginPath(); g.roundRect(W * 0.62, H * 0.42, W * 0.2, H * 0.34, [6, 6, W * 0.06, W * 0.06]); g.fill();
      g.strokeStyle = '#f3e7d2'; g.lineWidth = W * 0.018; g.beginPath(); g.arc(W * 0.83, H * 0.55, H * 0.09, -1.4, 1.4); g.stroke();
      g.fillStyle = '#2a150c'; g.beginPath(); g.ellipse(W * 0.72, H * 0.43, W * 0.093, H * 0.035, 0, 0, 7); g.fill();
      g.fillStyle = '#f3e7d2'; g.fillRect(W * 0.57, H * 0.79, W * 0.3, H * 0.03);
      type(g, '喫茶 ともしび', W * 0.31, H * 0.36, H * 0.14, '#f3e7d2'); type(g, '駅前通り 二階', W * 0.31, H * 0.58, H * 0.08, '#e0b98a');
    },
    tower(g, W, H) {
      fade(g, W, H, ['#23355c', '#6d86b5']);
      g.fillStyle = '#e8dcc3'; g.fillRect(W * 0.68, H * 0.24, W * 0.12, H * 0.76); g.fillRect(W * 0.55, H * 0.66, W * 0.38, H * 0.34);
      g.fillStyle = '#7c4a35'; g.beginPath(); g.moveTo(W * 0.66, H * 0.24); g.lineTo(W * 0.74, H * 0.05); g.lineTo(W * 0.82, H * 0.24); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(W * 0.74, H * 0.38, W * 0.04, 0, 7); g.fill();
      type(g, '市民講座', W * 0.28, H * 0.34, H * 0.16); type(g, '時計塔のしくみ', W * 0.28, H * 0.56, H * 0.09);
    },
    manners(g, W, H) {
      g.fillStyle = '#f7f5ec'; g.fillRect(0, 0, W, H); g.fillStyle = '#c8402f'; g.fillRect(0, 0, W, H * 0.2);
      type(g, '駆け込み乗車は 危険です', W * 0.5, H * 0.105, H * 0.055, '#ffffff', 'center', 'sans-serif');
      g.fillStyle = '#2f5d50'; g.fillRect(W * 0.55, H * 0.3, W * 0.3, H * 0.42); g.fillStyle = '#cfe3e0'; g.fillRect(W * 0.59, H * 0.35, W * 0.1, H * 0.2); g.fillRect(W * 0.71, H * 0.35, W * 0.1, H * 0.2);
      g.strokeStyle = '#17211d'; g.lineWidth = W * 0.035; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(W * 0.3, H * 0.42); g.lineTo(W * 0.27, H * 0.56); g.lineTo(W * 0.36, H * 0.63); g.lineTo(W * 0.35, H * 0.72); g.moveTo(W * 0.27, H * 0.56); g.lineTo(W * 0.19, H * 0.63); g.lineTo(W * 0.1, H * 0.62); g.moveTo(W * 0.3, H * 0.44); g.lineTo(W * 0.42, H * 0.49); g.moveTo(W * 0.3, H * 0.44); g.lineTo(W * 0.19, H * 0.48); g.stroke();
      g.fillStyle = '#17211d'; g.beginPath(); g.arc(W * 0.33, H * 0.345, W * 0.042, 0, 7); g.fill();
      type(g, '次の電車を お待ちください', W * 0.5, H * 0.86, H * 0.048, '#17211d', 'center', 'sans-serif');
    },
    table(g, W, H) {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.fillStyle = '#12486b'; g.fillRect(0, 0, W, H * 0.13);
      type(g, '時 刻 表　川端・市役所前 方面', W * 0.5, H * 0.068, H * 0.05, '#ffffff', 'center', 'sans-serif');
      for (let hour = 5; hour <= 24; hour++) {
        const y = H * (0.17 + (hour - 5) * 0.0395);
        if (hour % 2) { g.fillStyle = '#e9f0f3'; g.fillRect(0, y - H * 0.0195, W, H * 0.0395); }
        type(g, String(hour === 24 ? 0 : hour), W * 0.09, y, H * 0.03, '#12486b', 'center', 'sans-serif');
        const minutes = hour === 24 ? ['30 終電'] : hour < 7 || hour > 21 ? ['05', '35'] : hour < 10 || (hour > 16 && hour < 20) ? ['02', '12', '22', '32', '42', '52'] : ['05', '20', '35', '50'];
        minutes.forEach((minute, i) => type(g, minute, W * (0.2 + i * 0.13), y, H * 0.027, '#1d1d1f', 'left', 'sans-serif'));
      }
    }
  };
  const wide = (name, x) => stationWallBoard(context, { at: [x, 2.45, north], yaw: 0, size: [3.0, 1.5], pixels: 1024, draw: art[name] });
  wide('coffee', -24.4); wide('spring', -12.2); wide('bridge', -5.2); wide('coffee', 4.6 - 0.05); wide('tower', 12.4);
  const tall = (name, x) => stationWallBoard(context, { at: [x, 1.75, south - 0.03], yaw: Math.PI, size: [0.95, 1.35], pixels: 900, draw: art[name] });
  tall('manners', -3.4); tall('table', -15.4); tall('manners', -14); tall('table', 3.3); tall('manners', 9.6);
}

// 天井からつるした案内板（両面）
function stationHangingSign(context, [x, y, z]) {
  const { THREE } = Metaroom;
  const { top } = PLATFORM_DECOR;
  const w = 2.6, h = 0.5;
  context.objects.addBox({ size: [w + 0.06, h + 0.06, 0.14], position: [x, y, z], surface: 'steel', color: 0x2b3134, collider: false });
  for (const dx of [-0.95, 0.95]) context.objects.addBox({ size: [0.035, top - y - h / 2 - 0.03, 0.035], position: [x + dx, (top + y + h / 2 + 0.03) / 2, z], surface: 'steel', color: 0x8b9294, collider: false });
  const draw = (g, W, H, last) => {
    g.fillStyle = '#0f1a20'; g.fillRect(0, 0, W, H);
    g.fillStyle = STATION_LINE.mark; g.beginPath(); g.arc(H * 0.55, H * 0.5, H * 0.34, 0, 7); g.fill();
    g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = `700 ${Math.round(H * 0.48)}px sans-serif`; g.fillText('1', H * 0.55, H * 0.53);
    g.textAlign = 'left'; g.font = `700 ${Math.round(H * 0.34)}px sans-serif`; g.fillText('川端・市役所前 方面', H * 1.08, H * 0.34);
    g.fillStyle = '#ffb347'; g.font = `700 ${Math.round(H * 0.28)}px sans-serif`; g.fillText(last, H * 1.08, H * 0.74);
  };
  const waiting = '終電  行先は 車内で決定';
  const map = stationCanvasTexture((g, W, H) => draw(g, W, H, waiting), 1024, w, h);
  let shown = waiting;
  context.hooks.on('frame', () => {
    const next = stationDeparture(context.entities.get('train.destination'), STATION_HOME_STOP), last = next ? `${next.kind}  ${next.name}` : waiting;
    if (last === shown) return;
    shown = last;
    draw(map.image.getContext('2d'), map.image.width, map.image.height, last);
    map.needsUpdate = true;
  });
  const material = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.4 });
  for (const face of [-1, 1]) {
    const board = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    board.position.set(x, y, z + face * 0.075);
    board.rotation.y = face > 0 ? 0 : Math.PI;
    context.render.scene.add(board);
  }
}

// 自動販売機。前面は北（ホーム側）を向く
function stationVending(context, [x, y, z], color = 0xa9352a) {
  const o = context.objects;
  o.addBox({ size: [1.05, 1.85, 0.74], position: [x, y + 0.925, z], surface: 'steel', color });
  stationWallBoardFace(context, [x, y + 1.02, z - 0.374], [0.93, 1.56], (g, W, H) => {
    g.fillStyle = '#e8ecee'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f9fbfc'; g.fillRect(W * 0.05, H * 0.03, W * 0.9, H * 0.55);
    const colors = ['#c8402f', '#2f6db5', '#3d8f58', '#d99a2b', '#5a3a26', '#7a4d9b'];
    for (let row = 0; row < 3; row++) for (let k = 0; k < 7; k++) {
      const px = W * (0.09 + k * 0.121), py = H * (0.05 + row * 0.18);
      g.fillStyle = colors[(row * 4 + k * 5) % 6]; g.beginPath(); g.roundRect(px, py, W * 0.075, H * 0.11, 8); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(px + W * 0.012, py + H * 0.035, W * 0.05, H * 0.03);
      g.fillStyle = '#c3c9cc'; g.fillRect(W * 0.05, py + H * 0.113, W * 0.9, H * 0.006);
      g.fillStyle = STATION_LINE.mark; g.fillRect(px + W * 0.012, py + H * 0.13, W * 0.05, H * 0.013);
    }
    g.fillStyle = '#2b3134'; g.fillRect(W * 0.62, H * 0.62, W * 0.3, H * 0.15);
    g.fillStyle = '#ffb347'; g.font = `700 ${Math.round(H * 0.04)}px sans-serif`; g.textAlign = 'center'; g.fillText('準備中', W * 0.77, H * 0.71);
    g.fillStyle = '#1b1f21'; g.beginPath(); g.roundRect(W * 0.1, H * 0.84, W * 0.8, H * 0.12, 10); g.fill();
  });
}

function stationWallBoardFace(context, [x, y, z], [w, h], draw) {
  const { THREE } = Metaroom;
  const map = stationCanvasTexture(draw, 768, w, h);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.35 }));
  board.position.set(x, y, z);
  board.rotation.y = Math.PI;
  context.render.scene.add(board);
}

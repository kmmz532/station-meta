// コンコースの南北の壁・柱・天井の飾り。タイルの帯、のりばの電照板、構内図、広告、自動販売機、時計。
// 壁の内側の面は南 z -10.4、北 z -26.4、東西 x ±7。天井は 4.0 m。

function stationBuildConcourseWalls(context) {
  const { THREE } = Metaroom;
  const o = context.objects;
  const south = -10.4, north = -26.4, green = STATION_LINE.color, blue = 0x2c6e8f;
  const flat = (size, position, surface, color) => o.addBox({ size, position, surface, color, collider: false });

  // 北の壁を、ほかの壁と同じ白いタイルと青い帯にそろえる
  for (const side of [-1, 1]) {
    const w = 5.2, x = side * (1.75 + w / 2);
    flat([w, 4, 0.04], [x, 2, north + 0.02], 'tile', 0xd9d4c4);
    flat([w, 0.2, 0.05], [x, 1.0, north + 0.045], 'plaster', blue);
    flat([5.7, 0.2, 0.05], [side * 4.1, 1.0, south - 0.025], 'plaster', blue);
    for (const [x0, width, z, out] of [[x, w, north, 1], [side * 4.1, 5.7, south, -1]]) flat([width, 0.2, 0.06], [x0, 0.1, z + out * 0.035], 'concrete', 0x4a4a46);
  }
  flat([3.5, 1.5, 0.04], [0, 3.25, north + 0.02], 'tile', 0xd9d4c4);

  // のりばの電照板（シャッターの上）
  stationWallBoard(context, {
    at: [0, 3.05, north + 0.04], yaw: 0, size: [4.2, 0.72], pixels: 1536, glow: 0.8, frame: 0x2b3134,
    draw(g, W, H) {
      g.fillStyle = '#0f1a20'; g.fillRect(0, 0, W, H);
      g.fillStyle = STATION_LINE.mark; g.beginPath(); g.arc(H * 0.62, H / 2, H * 0.36, 0, 7); g.fill();
      g.fillStyle = '#ffffff'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `700 ${Math.round(H * 0.5)}px sans-serif`; g.fillText('1', H * 0.62, H * 0.53);
      g.textAlign = 'left'; g.font = `700 ${Math.round(H * 0.4)}px sans-serif`; g.fillText('のりば', H * 1.25, H * 0.36);
      g.font = `600 ${Math.round(H * 0.2)}px sans-serif`; g.fillText('Platform', H * 1.27, H * 0.74);
      g.fillStyle = '#ffb347'; g.textAlign = 'right'; g.font = `700 ${Math.round(H * 0.21)}px sans-serif`; g.fillText('終電は、終業の仕事が', W - H * 0.35, H * 0.36); g.fillText('すべて済んでから参ります', W - H * 0.35, H * 0.66);
    }
  });
  stationWallBoard(context, { at: [4.35, 2.15, north + 0.04], yaw: 0, size: [2.7, 1.6], pixels: 1536, glow: 0.45, draw: stationDrawFloorMap });
  stationWallBoard(context, { at: [-4.35, 2.15, north + 0.04], yaw: 0, size: [2.7, 1.6], pixels: 1024, glow: 0.35, draw: stationDrawCapePoster });
  stationWallBoard(context, { at: [3.2, 2.1, south], yaw: Math.PI, size: [1.1, 1.55], pixels: 900, glow: 0.3, draw: stationDrawFarewell });

  stationVending(context, [-3.4, 0, south - 0.42], 0x2f5d50);
  stationVending(context, [-4.55, 0, south - 0.42]);

  // 柱の台座・帯・頭
  const ring = (x, z, radius, height, y, surface, color) => o.addCylinder({ radius, height, position: [x, y, z], surface, color, collider: false });
  for (const x of [-4.5, 4.5]) for (const z of [-22.4, -14.4]) {
    ring(x, z, 0.36, 0.22, 0.11, 'concrete', 0x55554f);
    ring(x, z, 0.3, 1.0, 0.72, 'steel', 0xb9bdb8);
    ring(x, z, 0.315, 0.06, 1.24, 'steel', green);
    ring(x, z, 0.38, 0.14, 3.63, 'concrete', 0x8f8b80);
  }

  // 天井の梁（柱の列ごと）と、梁の間に並ぶ長い灯具。灯具は発光だけで、光源は area-concourse.js
  for (const z of [-22.4, -14.4]) flat([13.96, 0.3, 0.44], [0, 3.85, z], 'concrete', 0xa9a598);
  for (const x of [-4.5, 0, 4.5]) for (const z of [-24.4, -20.4, -16.4, -12.4]) {
    flat([3.68, 0.09, 0.3], [x, 3.955, z], 'steel', 0xb9bcb8);
    stationLamp(context, [x, 3.91, z], { size: [3.6, 0.03, 0.2], light: false });
  }

  // 天井からつるした両面の時計。終電の発車時刻で止めてある
  const face = stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#fbfaf4'; g.fillRect(0, 0, W, H);
    g.translate(W / 2, H / 2); g.fillStyle = '#17211d'; g.strokeStyle = '#17211d'; g.lineCap = 'round';
    for (let k = 0; k < 60; k++) { g.save(); g.rotate(k * Math.PI / 30); g.fillRect(-W * (k % 5 ? 0.003 : 0.01), -H * 0.45, W * (k % 5 ? 0.006 : 0.02), H * (k % 5 ? 0.03 : 0.08)); g.restore(); }
    const hand = (turn, length, width) => { g.save(); g.rotate(turn * Math.PI * 2); g.lineWidth = W * width; g.beginPath(); g.moveTo(0, H * 0.06); g.lineTo(0, -H * length); g.stroke(); g.restore(); };
    hand(0.5 / 12, 0.25, 0.035); hand(0.5, 0.38, 0.022);
    g.fillStyle = '#c8402f'; g.beginPath(); g.arc(0, 0, W * 0.03, 0, 7); g.fill();
  }, 512, 1, 1);
  const dial = new THREE.MeshStandardMaterial({ map: face, emissiveMap: face, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.4 });
  const clock = new THREE.Group();
  clock.position.set(-2.6, 3.0, -13.6);
  const metal = new THREE.MeshStandardMaterial({ color: 0x2b3134, metalness: 0.5, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 48).rotateX(Math.PI / 2), metal);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 14), metal);
  rod.position.y = 0.675;
  clock.add(body, rod);
  for (const side of [-1, 1]) {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.32, 48), dial);
    mesh.position.z = side * 0.087;
    mesh.rotation.y = side > 0 ? 0 : Math.PI;
    clock.add(mesh);
  }
  context.render.scene.add(clock);
}

// 構内図。上が北。部屋の並びは実際の配置に合わせる
function stationDrawFloorMap(g, W, H) {
  g.fillStyle = '#f7f6f0'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#2c3f6e'; g.fillRect(0, 0, W, H * 0.13);
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#ffffff'; g.font = `700 ${Math.round(H * 0.075)}px sans-serif`; g.fillText('構内図', W * 0.03, H * 0.068);
  const room = (name, x, y, w, h, color, size = 0.052) => {
    g.fillStyle = color; g.fillRect(W * x, H * y, W * w, H * h);
    g.strokeStyle = '#4c5560'; g.lineWidth = W * 0.004; g.strokeRect(W * x, H * y, W * w, H * h);
    g.fillStyle = '#17211d'; g.textAlign = 'center'; g.font = `700 ${Math.round(H * size)}px sans-serif`; g.fillText(name, W * (x + w / 2), H * (y + h / 2));
  };
  room('1番線 ホーム', 0.1, 0.17, 0.8, 0.13, '#cfe0d8');
  room('', 0.32, 0.31, 0.36, 0.38, '#f0e6c8');
  room('放送室', 0.12, 0.33, 0.19, 0.16, '#dfe6ee'); room('忘れ物取扱所', 0.12, 0.51, 0.19, 0.16, '#dfe6ee', 0.036);
  room('機械室', 0.69, 0.33, 0.19, 0.16, '#dfe6ee'); room('駅員室', 0.69, 0.51, 0.19, 0.16, '#dfe6ee');
  room('切符売場', 0.37, 0.7, 0.26, 0.12, '#f3dfcf'); room('待合室', 0.37, 0.83, 0.26, 0.13, '#f3dfcf');
  g.fillStyle = '#17211d'; g.font = `700 ${Math.round(H * 0.052)}px sans-serif`; g.fillText('コンコース', W * 0.5, H * 0.6);
  // 現在地（北の壁の東寄り）
  g.fillStyle = '#c8402f'; g.beginPath(); g.arc(W * 0.6, H * 0.355, H * 0.022, 0, 7); g.fill();
  g.textAlign = 'right'; g.font = `700 ${Math.round(H * 0.04)}px sans-serif`; g.fillText('現在地', W * 0.58, H * 0.357);
  // 方位
  g.fillStyle = '#17211d'; g.textAlign = 'center'; g.beginPath(); g.moveTo(W * 0.945, H * 0.2); g.lineTo(W * 0.93, H * 0.27); g.lineTo(W * 0.96, H * 0.27); g.fill(); g.fillText('北', W * 0.945, H * 0.31);
}

// 岬公園の広告
function stationDrawCapePoster(g, W, H) {
  const sky = g.createLinearGradient(0, 0, 0, H * 0.7);
  sky.addColorStop(0, '#5fb0d8'); sky.addColorStop(1, '#e9f3ea');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  g.fillStyle = '#ffffff'; for (const [x, y, r] of [[0.2, 0.2, 0.05], [0.25, 0.18, 0.07], [0.31, 0.21, 0.05], [0.55, 0.12, 0.04], [0.6, 0.11, 0.055]]) { g.beginPath(); g.ellipse(W * x, H * y, W * r, H * r * 0.7, 0, 0, 7); g.fill(); }
  g.fillStyle = '#2f7fa8'; g.fillRect(0, H * 0.62, W, H * 0.38);
  g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = H * 0.006;
  for (let k = 0; k < 26; k++) { const x = (k * 0.137) % 1, y = 0.66 + (k * 0.071) % 0.3; g.beginPath(); g.moveTo(W * x, H * y); g.lineTo(W * (x + 0.05), H * y); g.stroke(); }
  g.fillStyle = '#4f7d4a'; g.beginPath(); g.moveTo(W, H * 0.44); g.quadraticCurveTo(W * 0.72, H * 0.42, W * 0.6, H * 0.66); g.lineTo(W * 0.66, H * 0.8); g.lineTo(W, H * 0.92); g.fill();
  g.fillStyle = '#8d7458'; g.beginPath(); g.moveTo(W * 0.6, H * 0.66); g.lineTo(W * 0.66, H * 0.8); g.lineTo(W, H * 0.92); g.lineTo(W, H * 0.8); g.quadraticCurveTo(W * 0.75, H * 0.74, W * 0.6, H * 0.66); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(W * 0.775, H * 0.5); g.lineTo(W * 0.79, H * 0.2); g.lineTo(W * 0.83, H * 0.2); g.lineTo(W * 0.845, H * 0.5); g.fill();
  g.fillStyle = '#c8402f'; g.fillRect(W * 0.785, H * 0.29, W * 0.05, H * 0.05); g.fillRect(W * 0.78, H * 0.4, W * 0.06, H * 0.05);
  g.fillStyle = '#2b3134'; g.fillRect(W * 0.783, H * 0.18, W * 0.054, H * 0.025); g.fillStyle = '#ffe08a'; g.fillRect(W * 0.794, H * 0.115, W * 0.032, H * 0.065); g.fillStyle = '#c8402f'; g.beginPath(); g.moveTo(W * 0.785, H * 0.115); g.lineTo(W * 0.81, H * 0.05); g.lineTo(W * 0.835, H * 0.115); g.fill();
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#173a4d'; g.font = `700 ${Math.round(H * 0.17)}px "Yu Mincho", serif`; g.fillText('岬公園', W * 0.06, H * 0.42);
  g.font = `600 ${Math.round(H * 0.062)}px "Yu Mincho", serif`; g.fillText('灯台まで 駅から歩いて八分', W * 0.065, H * 0.55);
}

// 営業終了のお礼
function stationDrawFarewell(g, W, H) {
  g.fillStyle = '#23355c'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#d9b25c'; g.lineWidth = W * 0.012; g.strokeRect(W * 0.05, W * 0.05, W * 0.9, H - W * 0.1);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f5efdd';
  g.font = `700 ${Math.round(W * 0.13)}px "Yu Mincho", serif`; g.fillText('六十二年間', W / 2, H * 0.2); g.fillText('ありがとう', W / 2, H * 0.32);
  // 線路と駅
  g.strokeStyle = '#d9b25c'; g.lineWidth = W * 0.01;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(W * (0.5 + s * 0.03), H * 0.46); g.lineTo(W * (0.5 + s * 0.24), H * 0.76); g.stroke(); }
  for (let k = 0; k < 6; k++) { const t = (k / 5) ** 1.5, w = 0.05 + t * 0.26; g.lineWidth = W * (0.006 + t * 0.012); g.beginPath(); g.moveTo(W * (0.5 - w), H * (0.48 + t * 0.26)); g.lineTo(W * (0.5 + w), H * (0.48 + t * 0.26)); g.stroke(); }
  g.font = `600 ${Math.round(W * 0.05)}px "Yu Mincho", serif`; g.fillStyle = '#f5efdd'; g.fillText('米田駅は 十二月三十一日をもって', W / 2, H * 0.84); g.fillText('営業を終了します', W / 2, H * 0.89);
}

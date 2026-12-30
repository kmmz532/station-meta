// 市役所前駅のホーム。大きな丸天井の下に、1本の線路と、片側のホームがある。
// 天井には、黒い梁の間に光る板を並べた帯が続き、中央に傘形の照明が連なる。東の端の先が、地上への階段の前室になる。
// 光源は置かない。天井の明暗は絵に描き、照明・壁・床は自ら光る。

const STATION_VAULT = Object.freeze({
  x: [590.5, 633], // 丸天井の範囲
  lobby: 641.4,    // 前室の東の端
  middle: -33.4,   // 天井の頂の z
  half: 6.8,       // 中央から側壁まで
  spring: 3,       // 天井が曲がり始める高さ（ホームの床から）
  rise: 3.4,       // そこから頂までの高さ
  pitch: 4.25      // 帯と照明の間隔
});

const stationVaultWall = STATION_VAULT.middle + STATION_VAULT.half; // ホームの奥（南）の壁の z
const stationVaultTop = (z) => STATION_VAULT.spring + STATION_VAULT.rise * Math.sqrt(Math.max(0, 1 - ((z - STATION_VAULT.middle) / STATION_VAULT.half) ** 2));

function stationBuildCityPlatform(context, city, y) {
  const { THREE } = Metaroom;
  const root = new THREE.Group(); // 原点の高さは、ホームの床
  root.position.y = y;
  city.add(root);
  root.updateWorldMatrix(true, false);
  // 模様のまま弱く光る箱
  const glowing = (size, position, surface, color, glow, extra = {}) => {
    const { material } = context.objects.addBox({ size, position, surface, color, parent: root, ...extra });
    material.emissive.set(color);
    material.emissiveIntensity = glow;
    if (material.map) material.emissiveMap = material.map;
  };
  // 絵を貼った、自ら光る面
  const face = (size, position, yaw, draw, { pixels = 768, glow = 0.7 } = {}) => {
    const map = typeof draw === 'function' ? stationCanvasTexture(draw, pixels, ...size) : draw;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: glow, roughness: 0.45 }));
    mesh.position.set(...position);
    mesh.rotation.y = yaw;
    root.add(mesh);
  };
  const tools = { context, root, glowing, face };
  stationVaultCeiling(root);
  stationVaultLamps(root);
  stationVaultFloor(tools);
  stationVaultWalls(tools);
  stationVaultEnds(tools);
  stationVaultScreenDoors(tools);
  stationVaultSigns(tools);
  stationVaultLobby(tools);
}

// 天井の曲面に沿う板。depth は曲面から内側への [浅い側, 深い側]、turn は南の側壁を 0、北を 1 とする範囲
function stationVaultArch([x0, x1], [d0, d1], [t0, t1] = [0, 1], n = 48) {
  const { middle, half, spring, rise } = STATION_VAULT;
  const geometry = new Metaroom.THREE.BoxGeometry(1, 1, 1, n, 1, 1), { position } = geometry.attributes;
  for (let k = 0; k < position.count; k += 1) {
    const angle = Math.PI * (t0 + (t1 - t0) * (position.getX(k) + 0.5)), depth = position.getY(k) > 0 ? d1 : d0;
    const [c, s] = [Math.cos(angle), Math.sin(angle)], long = Math.hypot(rise * c, half * s);
    position.setXYZ(k, position.getZ(k) > 0 ? x0 : x1, spring + rise * s - depth * half * s / long, middle + half * c - depth * rise * c / long);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function stationVaultCeiling(root) {
  const { THREE } = Metaroom, { x: [x0, x1], pitch } = STATION_VAULT;
  const count = Math.round((x1 - x0) / pitch), centers = Array.from({ length: count }, (_, k) => x0 + (k + 0.5) * pitch);
  // 帯の間の金属板。側壁の際と帯の際が、照明を受けて明るい
  const plate = stationCanvasTexture((g, W, H) => {
    const along = g.createLinearGradient(0, 0, W, 0);
    [[0, '#a89c90'], [0.07, '#a0958a'], [0.2, '#837a71'], [0.36, '#6b635c'], [0.5, '#625b55'], [0.64, '#6b635c'], [0.8, '#837a71'], [0.93, '#a0958a'], [1, '#a89c90']].forEach(([at, color]) => along.addColorStop(at, color));
    g.fillStyle = along; g.fillRect(0, 0, W, H);
    const across = g.createLinearGradient(0, 0, 0, H);
    [[0, 'rgba(255,236,214,0.38)'], [0.16, 'rgba(255,236,214,0)'], [0.84, 'rgba(255,236,214,0)'], [1, 'rgba(255,236,214,0.38)']].forEach(([at, color]) => across.addColorStop(at, color));
    g.fillStyle = across; g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 2) { g.fillStyle = `rgba(${x % 4 ? '255,245,230' : '20,16,14'},${0.02 + 0.035 * ((x * 0.618) % 1)})`; g.fillRect(x, 0, 1, H); }
    g.fillStyle = 'rgba(25,20,18,0.28)';
    for (const t of [0.13, 0.3, 0.5, 0.7, 0.87]) g.fillRect(0, H * t - 1, W, 2);
    g.fillRect(W / 2 - 1, 0, 2, H);
  }, 512, 3, 6);
  const band = 0.9, plates = [], rims = [], bars = [], panels = [], edges = [x0 - band, ...centers, x1 + band];
  for (let k = 0; k < edges.length - 1; k += 1) plates.push(stationVaultArch([Math.max(x0, edges[k] + band), Math.min(x1, edges[k + 1] - band)], [-0.06, 0]));
  const cells = 11, gap = 0.006;
  for (const x of centers) {
    for (const s of [-1, 1]) rims.push(stationVaultArch([x + s * (band - 0.07) - 0.07, x + s * (band - 0.07) + 0.07], [-0.3, 0.2]));
    for (let k = 0; k <= cells; k += 1) {
      const t = 0.05 + 0.9 * k / cells;
      bars.push(stationVaultArch([x - band + 0.1, x + band - 0.1], [-0.3, 0.1], [t - gap, t + gap], 2));
      if (k < cells) panels.push(stationVaultArch([x - band + 0.12, x + band - 0.12], [-0.22, -0.16], [t + gap, t + 0.9 / cells - gap], 6));
    }
    for (const [a, b] of [[0, 0.05], [0.95, 1]]) bars.push(stationVaultArch([x - band + 0.1, x + band - 0.1], [-0.3, 0.1], [a, b], 4));
  }
  const glass = stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#efe3de'; g.fillRect(0, 0, W, H);
    const light = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.62);
    light.addColorStop(0, 'rgba(255,255,255,1)'); light.addColorStop(1, 'rgba(255,240,234,0)');
    g.fillStyle = light; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(150,122,120,0.28)';
    for (let k = 0; k < 22; k += 1) g.fillRect(0, H * k / 22, W, H * 0.014);
    g.fillStyle = 'rgba(120,96,96,0.5)';
    g.fillRect(W * 0.49, 0, W * 0.02, H); g.fillRect(0, H * 0.49, W, H * 0.02);
    g.strokeStyle = 'rgba(130,104,102,0.6)'; g.lineWidth = W * 0.05; g.strokeRect(0, 0, W, H);
  }, 256, 1, 1);
  const add = (parts, material) => { const mesh = new THREE.Mesh(stationMerge(parts), material); mesh.raycast = () => {}; root.add(mesh); };
  add(plates, new THREE.MeshBasicMaterial({ map: stationVaultTurned(plate) }));
  add([...rims, ...bars], stationMaterial('paint', 0x2a2624, { emissive: 0x2a2624, emissiveIntensity: 0.35 }));
  add(panels, new THREE.MeshBasicMaterial({ map: glass }));
  // 側壁の際の、間接照明の棚
  add([-1, 1].flatMap((side) => {
    const z = STATION_VAULT.middle + side * (STATION_VAULT.half - 0.2);
    return [new THREE.BoxGeometry(x1 - x0, 0.1, 0.4).translate((x0 + x1) / 2, STATION_VAULT.spring - 0.05, z), new THREE.BoxGeometry(x1 - x0, 0.16, 0.04).translate((x0 + x1) / 2, STATION_VAULT.spring + 0.03, z - side * 0.2)];
  }), stationMaterial('paint', 0x4a4440, { emissive: 0x4a4440, emissiveIntensity: 0.3 }));
}

// 箱の面の模様は、横が弧の向き・縦が奥行きになるため、絵を90度回す
function stationVaultTurned(map) {
  map.center.set(0.5, 0.5);
  map.rotation = Math.PI / 2;
  return map;
}

// 傘形の照明。つり棒・縦の溝がある乳白のガラス・底の受け皿
function stationVaultLamps(root) {
  const { THREE } = Metaroom, { x: [x0, x1], pitch, middle } = STATION_VAULT;
  const glass = [], metal = [], top = 5.15;
  const turned = (points, x, sides = 40) => new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r, h)), sides).translate(x, top, middle);
  for (let x = x0 + pitch; x < x1 - 1; x += pitch) {
    glass.push(turned([[0.3, -0.56], [0.42, -0.46], [0.66, -0.25], [0.88, -0.06], [0.93, 0.02], [0.9, 0.07], [0.55, 0.16], [0.09, 0.2]], x));
    metal.push(turned([[0, -0.69], [0.12, -0.68], [0.25, -0.62], [0.31, -0.55], [0.28, -0.54]], x), turned([[0.945, 0], [0.96, 0.03], [0.945, 0.06], [0.92, 0.06]], x));
    metal.push(turned([[0.12, 0.17], [0.12, 0.24], [0.04, 0.3], [0.04, 1.05], [0.05, 1.08], [0.16, 1.16], [0.2, 1.42]], x, 20));
  }
  const map = stationCanvasTexture((g, W, H) => { // 縦が、底（下）から頂（上）
    const fall = g.createLinearGradient(0, H, 0, 0);
    [[0, '#fff3e2'], [0.35, '#fffaf2'], [0.62, '#ffffff'], [0.72, '#e9ddcf'], [1, '#b5a798']].forEach(([at, color]) => fall.addColorStop(at, color));
    g.fillStyle = fall; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 40; k += 1) { g.fillStyle = 'rgba(140,116,98,0.42)'; g.fillRect(W * k / 40, H * 0.36, W * 0.006, H * 0.64); g.fillStyle = 'rgba(90,70,56,0.5)'; g.fillRect(W * (k + 0.3) / 40, H * 0.41, W * 0.011, H * 0.05); }
  }, 1024, 2, 1);
  const lamps = new THREE.Mesh(stationMerge(glass), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }));
  const parts = new THREE.Mesh(stationMerge(metal), stationMaterial('chrome', 0x5a5450, { side: THREE.DoubleSide, emissive: 0x3a3430, emissiveIntensity: 0.5 }));
  root.add(lamps, parts);
}

// 磨いた石の床。照明の映り込みを、薄い光の絵で重ねる
function stationVaultFloor({ context, root, glowing }) {
  const { THREE } = Metaroom, { x: [x0, x1], middle, pitch } = STATION_VAULT, { edge, bed } = PLATFORM_TRACK;
  const width = x1 - x0, depth = stationVaultWall - edge, cx = (x0 + x1) / 2, cz = edge + depth / 2, lamp = middle - edge;
  const hidden = context.objects.addBox({ size: [width, -bed, depth], position: [cx, bed / 2, cz], surface: 'concrete', color: 0x77736c, parent: root });
  hidden.position.y -= 0.004;
  const tile = 4.25, stone = stationCanvasTexture((g, W, H) => {
    const tones = ['#a29a90', '#aaa298', '#9b938a', '#aea69c', '#a59d94'];
    for (let i = 0; i < 5; i += 1) for (let j = 0; j < 5; j += 1) {
      const s = W / 5, x = i * s, z = j * s;
      g.save(); g.beginPath(); g.rect(x, z, s, s); g.clip();
      g.fillStyle = tones[(i * 3 + j * 2) % 5]; g.fillRect(x, z, s, s);
      for (let k = 0; k < 7; k += 1) { // 石の流れ模様
        const a = ((i * 7 + j * 11 + k * 5) % 17) / 17;
        g.strokeStyle = `rgba(${k % 2 ? '214,202,190' : '58,50,46'},0.018)`; g.lineWidth = s * (0.03 + a * 0.08);
        g.beginPath(); g.moveTo(x - s * 0.2, z + s * a); g.bezierCurveTo(x + s * 0.3, z + s * (a - 0.3), x + s * 0.6, z + s * (a + 0.4), x + s * 1.2, z + s * (a - 0.1)); g.stroke();
      }
      g.restore();
      g.fillStyle = 'rgba(40,34,30,0.55)'; g.fillRect(x, z, s, 1.5); g.fillRect(x, z, 1.5, s);
    }
    for (let k = 0; k < 9000; k += 1) { g.fillStyle = `rgba(${k % 3 ? '30,26,24' : '235,226,214'},0.16)`; g.fillRect((k * 397.31) % W, (k * 211.77) % H, 1.6, 1.6); }
  }, 1024, 1, 1);
  stone.wrapS = stone.wrapT = THREE.RepeatWrapping;
  stone.repeat.set(width / tile, depth / tile);
  const lay = (w, d, x, z, h, material) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), material);
    mesh.position.set(x, h, z);
    root.add(mesh);
    return mesh;
  };
  lay(width, depth, cx, cz, 0.002, new THREE.MeshStandardMaterial({ map: stone, emissiveMap: stone, emissive: 0xffffff, emissiveIntensity: 0.33, roughness: 0.55 }));
  const shine = stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#000000'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    const m = W / width, spot = (x, z, rx, rz, color) => {
      g.save(); g.translate(x * m, z * m); g.scale(rx * m, rz * m);
      const light = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      light.addColorStop(0, color); light.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = light; g.fillRect(-1, -1, 2, 2); g.restore();
    };
    for (let x = pitch; x < width - 1; x += pitch) { spot(x, lamp, 1.9, 2.4, 'rgba(46,40,34,1)'); spot(x, lamp, 0.75, 0.95, 'rgba(44,40,36,1)'); }
    for (let x = pitch / 2; x < width; x += pitch) spot(x, lamp, 0.75, 5.5, 'rgba(28,25,22,1)');
  }, 1536, width, depth);
  const gloss = lay(width, depth, cx, cz, 0.006, new THREE.MeshBasicMaterial({ map: shine, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  gloss.renderOrder = 1;
  gloss.raycast = () => {};
  glowing([width, 0.012, 0.42], [cx, 0.008, edge + 0.72], 'tactileDots', 0xe3b21c, 0.34, { collider: false });
  glowing([width, 0.05, 0.05], [cx, -0.02, edge + 0.02], 'steel', 0xc9ccd0, 0.2, { collider: false });
}

// 側壁。線路の側には駅名を並べ、ホームの奥には名所の絵を並べる
function stationVaultWalls({ context, root, glowing, face }) {
  const { x: [x0, x1], middle, half, spring } = STATION_VAULT, { bed } = PLATFORM_TRACK, { stop } = STATION_PASSING.city;
  const width = x1 - x0, cx = (x0 + x1) / 2, thin = { collider: false }, exit = STATION_CITY_EXITS[1], gap = exit.width / 2;
  const open = [[x0, exit.x - gap], [exit.x + gap, x1]]; // 奥の壁の、2番の出口を除いた範囲
  const run = (h, y, d, z, ...look) => { for (const [a, b] of open) glowing([b - a, h, d], [(a + b) / 2, y, z], ...look); };
  for (const side of [-1, 1]) {
    const z = middle + side * half;
    if (side < 0) glowing([width, spring - bed, 0.2], [cx, (spring + bed) / 2, z - 0.1], 'tile', 0xe2dacd, 0.3);
    else run(spring, spring / 2, 0.2, z + 0.1, 'tile', 0xe2dacd, 0.3);
    glowing([width, 0.3, 0.02], [cx, 2.72, z - side * 0.01], 'tile', STATION_LINE.color, 0.4, thin);
  }
  for (let k = 0; k < 4; k += 1) { // 線路の向こうの駅名標
    const x = x0 + 5.3 + k * 10.6, sign = stationNameFace(stop, 'north', 3, 0.7);
    glowing([3.1, 1.06, 0.05], [x, 1.98, middle - half + 0.025], 'steel', 0x3b3734, 0.2, thin);
    sign.position.set(x, 1.98, middle - half + 0.056);
    root.add(sign);
  }
  const wall = stationVaultWall;
  run(0.9, 0.45, 0.03, wall - 0.015, 'tile', STATION_LINE.color, 0.32, thin);
  run(0.05, 0.925, 0.06, wall - 0.03, 'steel', 0xc4c1bb, 0.2, thin);
  stationCityDoorway(root, glowing, [exit.x, 0, wall], spring, exit, [3.22, 0.4]);
  // 沿線の名所の絵
  STATION_LINE_STOPS.forEach(({ draw }, k) => {
    const x = x0 + 5.3 + k * 10.6;
    glowing([2.32, 1.62, 0.05], [x, 1.82, wall - 0.025], 'steel', 0x8b9294, 0.15, thin);
    face([2.2, 1.5], [x, 1.82, wall - 0.056], Math.PI, (g, W, H) => {
      g.scale(W / 330, H / 226);
      g.fillStyle = '#d6ecf5'; g.fillRect(0, 0, 330, 226);
      stationSpotPicture(g, draw);
    }, { glow: 0.6 });
  });
  // 長椅子。線路と垂直に、背中合わせで置く
  for (const x of [x0 + 11.6, x0 + 17.6, x1 - 17.6, x1 - 11.6]) for (const back of [-1, 1]) for (const z of [wall - 1.5, wall - 3.3])
    context.objects.addModel('models/bench', { width: 1.7, position: [x + back * 0.36, 0, z], rotationY: back * Math.PI / 2, seat: true, parent: root });
}

// 両端の壁。線路の口と、東の前室への口を空ける
function stationVaultEnds({ context, root }) {
  const { THREE, surfaceMesh } = Metaroom, { x: [x0, x1], middle, half, spring } = STATION_VAULT, { edge, bed } = PLATFORM_TRACK, { back } = STATION_PASSING;
  const north = [middle - half + 0.7, edge, bed, 4.2];
  const wall = (x, yaw, holes) => {
    const shape = new THREE.Shape(), turn = yaw > 0 ? -1 : 1; // 面の表を、ホームへ向ける
    const at = (z, h) => new THREE.Vector2(turn * (z - middle), h);
    shape.moveTo(...at(middle - half, bed)).lineTo(...at(middle - half, spring));
    for (let k = 1; k <= 48; k += 1) { const z = middle - half * Math.cos(Math.PI * k / 48); shape.lineTo(...at(z, stationVaultTop(z))); }
    shape.lineTo(...at(middle + half, bed)).closePath();
    for (const [z0, z1, h0, h1] of holes) shape.holes.push(new THREE.Path([[z0, h0], [z1, h0], [z1, h1], [z0, h1]].map(([z, h]) => at(z, Math.max(h, bed + 0.001)))));
    const geometry = new THREE.ShapeGeometry(shape, 1);
    geometry.userData.metricUV = true;
    const mesh = surfaceMesh(geometry, 'tile', { color: 0xcfc6ba, emissive: 0xcfc6ba, emissiveIntensity: 0.3 });
    mesh.material.emissiveMap = mesh.material.map;
    mesh.position.set(x, 0, middle);
    mesh.rotation.y = yaw;
    root.add(mesh);
    stationBoxes(root, holes.flatMap(([z0, z1, h0, h1]) => [
      ...[z0, z1].map((z) => ({ size: [0.12, h1 - h0, 0.12], at: [x, (h0 + h1) / 2, z], color: 0x3a3532 })), { size: [0.12, 0.12, z1 - z0 + 0.12], at: [x, h1, (z0 + z1) / 2], color: 0x3a3532 }
    ]), { emissive: 0x3a3532, emissiveIntensity: 0.4 });
  };
  wall(x0, Math.PI / 2, [north]);
  wall(x1, -Math.PI / 2, [north, [edge + 0.75, back - 0.4, 0, 3.05]]);
  // 東の壁の、路線の色の帯
  stationBoxes(root, [{ size: [0.03, 0.3, stationVaultWall - back - 0.6], at: [x1 - 0.02, 2.42, (back + stationVaultWall) / 2 + 0.3], color: STATION_LINE.color }], { emissive: STATION_LINE.color, emissiveIntensity: 0.4 });
  // 通り抜けられない所の当たり判定
  const solid = (x, z0, z1) => context.objects.addBox({ size: [0.2, 3, z1 - z0], position: [x, 1.5, (z0 + z1) / 2], opacity: 0, parent: root });
  solid(x0 - 0.1, edge, stationVaultWall);
  solid(x1 + 0.1, edge, edge + 0.75);
  solid(x1 + 0.1, back - 0.4, stationVaultWall);
}

// 腰までの高さのホームドアの、動かない部分。電車の扉の所には、可動柵（platform-track.js）を置く
function stationVaultScreenDoors({ context, root, face }) {
  const { x: [x0, x1] } = STATION_VAULT, { edge } = PLATFORM_TRACK, stopX = STATION_PASSING.city.x;
  const z = edge + 0.2, items = [], tall = 1.28, deep = 0.26;
  const name = STATION_LINE_STOPS[STATION_PASSING.city.stop];
  const label = stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#efede8'; g.fillRect(0, 0, W, H);
    g.fillStyle = STATION_LINE.mark; g.fillRect(W * 0.08, H * 0.06, W * 0.26, W * 0.26);
    stationCityText(g, name.no, W * 0.21, H * 0.06 + W * 0.14, W * 0.1, '#ffffff', 'center');
    stationCityText(g, name.name, W * 0.08, H * 0.47, W * 0.19, '#1b1d20', 'left', W * 0.84);
    g.fillStyle = STATION_LINE.color; g.fillRect(W * 0.08, H * 0.58, W * 0.84, H * 0.08);
    for (let k = 0; k < 3; k += 1) { // 寄りかからない・手を出さない・物を立てかけない
      const cx = W * (0.21 + k * 0.29), cy = H * 0.81, r = W * 0.105;
      g.strokeStyle = '#1b1d20'; g.lineWidth = r * 0.2; g.lineCap = 'round';
      g.beginPath();
      if (k === 0) { g.arc(cx - r * 0.15, cy - r * 0.4, r * 0.1, 0, 7); g.moveTo(cx - r * 0.1, cy - r * 0.15); g.lineTo(cx + r * 0.25, cy + r * 0.45); }
      else if (k === 1) { g.moveTo(cx - r * 0.45, cy); g.lineTo(cx + r * 0.35, cy); g.moveTo(cx + r * 0.1, cy - r * 0.25); g.lineTo(cx + r * 0.35, cy); }
      else g.rect(cx - r * 0.3, cy - r * 0.3, r * 0.6, r * 0.6);
      g.stroke();
      g.strokeStyle = '#c23a30'; g.lineWidth = r * 0.17; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.moveTo(cx - r * 0.7, cy - r * 0.7); g.lineTo(cx + r * 0.7, cy + r * 0.7); g.stroke();
    }
  }, 384, 0.62, 0.8);
  const solid = (a, b) => context.objects.addBox({ size: [b - a, tall, deep], position: [(a + b) / 2, tall / 2, z], opacity: 0, parent: root });
  const cabinet = (a, b) => {
    const cx = (a + b) / 2, w = b - a;
    items.push({ size: [w, tall - 0.1, deep], at: [cx, (tall + 0.1) / 2, z], color: 0xe9e6e0 }, { size: [w - 0.04, 0.1, deep - 0.04], at: [cx, 0.05, z], color: 0x55524e }, { size: [w + 0.02, 0.035, deep + 0.03], at: [cx, tall + 0.017, z], color: 0xc4c1bb });
    items.push({ size: [w, 0.05, 0.012], at: [cx, 1.12, z + deep / 2 + 0.002], color: STATION_LINE.color });
    for (const x of [a + 0.03, b - 0.03]) items.push({ size: [0.012, tall - 0.2, 0.008], at: [x, tall / 2, z + deep / 2 + 0.001], color: 0xb0ada6 });
    face([0.42, 0.54], [cx, 0.74, z + deep / 2 + 0.008], 0, label, { glow: 0.4 });
  };
  const leaf = (a, b) => { // 窓のある低い板
    const cx = (a + b) / 2, w = b - a;
    items.push({ size: [w, 0.5, 0.06], at: [cx, 0.31, z], color: 0x9b978f }, { size: [w, 0.05, 0.09], at: [cx, 1.2, z], color: 0x8a867f }, { size: [w, 0.04, 0.09], at: [cx, 0.58, z], color: 0x8a867f });
    const n = Math.max(1, Math.round(w / 1.4));
    for (let k = 0; k <= n; k += 1) items.push({ size: [0.05, 1.2, 0.09], at: [a + w * k / n, 0.6, z], color: 0x8a867f });
    panes.push(new Metaroom.THREE.BoxGeometry(w, 0.6, 0.02).translate(cx, 0.88, z));
  };
  const panes = [], half = 0.75, wide = 1.15;
  const doors = stationDoorSpots(stopX);
  const stops = [x0, ...doors, x1];
  for (let k = 0; k < stops.length - 1; k += 1) {
    const a = k ? stops[k] + half : x0, b = k < doors.length ? stops[k + 1] - half : x1, w = b - a;
    solid(a, b);
    if (w < 0.5) items.push({ size: [w, tall, deep], at: [(a + b) / 2, tall / 2, z], color: 0xe9e6e0 });
    else if (w < wide * 2 + 0.4) cabinet(a, b);
    else {
      const [from, to] = [k ? a + wide : a, k < doors.length ? b - wide : b];
      if (k) cabinet(a, from);
      if (k < doors.length) cabinet(to, b);
      leaf(from, to);
    }
  }
  stationBoxes(root, items, { roughness: 0.4, emissive: 0x9a958c, emissiveIntensity: 0.6 });
  root.add(new Metaroom.THREE.Mesh(stationMerge(panes), new Metaroom.THREE.MeshStandardMaterial({ color: 0xbfd0d2, transparent: true, opacity: 0.3, roughness: 0.1, depthWrite: false })));
}

// つり下げた駅名と、発車の表示
function stationVaultSigns({ context, root, face }) {
  const { x: [x0, x1], middle } = STATION_VAULT, { stop } = STATION_PASSING.city;
  const items = [], rod = (x, z, from) => items.push({ size: [0.035, stationVaultTop(z) - from, 0.035], at: [x, (stationVaultTop(z) + from) / 2, z], color: 0x8b8782 });
  for (const x of [x0 + 10.6, x1 - 10.6]) { // 駅名標。線路と平行につり、両面で読める
    const z = middle + 1.6, h = 3.2, wide = 2.8;
    items.push({ size: [wide + 0.12, wide * STATION_BOARD.ratio + 0.12, 0.18], at: [x, h, z], color: 0x3b3734 });
    for (const way of [-1, 1]) {
      const sign = stationNameFace(stop, way > 0 ? 'north' : 'south', wide, 0.8);
      sign.position.set(x, h, z + way * 0.095);
      sign.rotation.y = way > 0 ? 0 : Math.PI;
      root.add(sign);
    }
    for (const dx of [-1, 1]) rod(x + dx, z, h + 0.5);
  }
  // 発車の表示。種別と行先は運転台の設定、下の行は電車の様子に従う
  const amber = '#ffb03a', green = '#7fe06a', times = stationCanvasTexture(() => {}, 768, 1.9, 0.55);
  const notes = { away: '電車は、呼び出しのボタンでまいります', coming: 'まもなく、電車がまいります', here: '発車まで、車内でお待ちください' };
  let shown = null;
  context.hooks.on('frame', () => {
    const next = stationDeparture(context.entities.get('train.destination'), stop), status = context.entities.get('call.city')?.status;
    if (!next || !status) return;
    const key = [next.kind, next.name, status].join();
    if (key === shown) return;
    shown = key;
    const { width: W, height: H } = times.image, g = times.image.getContext('2d');
    g.fillStyle = '#0c0d0f'; g.fillRect(0, 0, W, H);
    g.fillStyle = STATION_LINE.color; g.fillRect(0, 0, W * 0.09, H);
    stationCityText(g, next.kind, W * 0.13, H * 0.3, H * 0.26, next.led);
    stationCityText(g, next.name, W * 0.36, H * 0.3, H * 0.3, amber, 'left', W * 0.42);
    stationCityText(g, '2両', W * 0.94, H * 0.3, H * 0.22, green, 'right');
    stationCityText(g, status === 'here' && next.last ? '次の行先は、運転台で選べます' : notes[status], W * 0.13, H * 0.74, H * 0.2, green, 'left', W * 0.82);
    times.needsUpdate = true;
  });
  for (const x of [x0 + 14.9, x1 - 14.9]) {
    const z = middle, h = 3.3;
    items.push({ size: [0.16, 0.65, 2.0], at: [x, h, z], color: 0x1c1b1b });
    for (const way of [-1, 1]) face([1.9, 0.55], [x + way * 0.085, h, z], way * Math.PI / 2, times, { glow: 1 });
    for (const dz of [-0.6, 0.6]) rod(x, z + dz, h + 0.32);
  }
  stationBoxes(root, items, { roughness: 0.4, metalness: 0.3, emissive: 0x2a2725, emissiveIntensity: 0.5 });
}

// 階段の前室。南の壁に、地上への通路が開く
function stationVaultLobby({ root, glowing, face, context }) {
  const { x: [, hall], lobby: x1 } = STATION_VAULT, { back, top } = STATION_PASSING, { edge, bed, mouthTop } = PLATFORM_TRACK;
  const x0 = hall + 0.05, [exit] = STATION_CITY_EXITS, { x: door, width } = exit, gap = width / 2, cx = (x0 + x1) / 2, w = x1 - x0, middle = (edge + back) / 2, thin = { collider: false };
  glowing([w, -bed, back - edge + 0.4], [cx, bed / 2, middle + 0.2], 'floorTile', 0xa39c92, 0.2);
  for (const [a, b] of [[x0, door - gap], [door + gap, x1]]) {
    glowing([b - a, top - 1.15, 0.2], [(a + b) / 2, (top + 1.15) / 2, back + 0.1], 'tile', 0xe9e4d6, 0.3);
    glowing([b - a - 0.02, 1.15, 0.22], [(a + b) / 2, 0.575, back + 0.1], 'tile', STATION_LINE.color, 0.3);
  }
  glowing([w, mouthTop - bed, 0.2], [cx, (mouthTop + bed) / 2, edge + 0.1], 'tile', 0xe9e4d6, 0.26);
  glowing([0.2, top, back - edge], [x1 - 0.1, top / 2, middle], 'tile', 0xe9e4d6, 0.26);
  glowing([w, 0.2, back - edge + 0.4], [cx, top + 0.1, middle + 0.2], 'ceiling', 0xc8c2b8, 0.2);
  for (const z of [-34, -32]) glowing([w - 1.6, 0.05, 0.22], [cx, top - 0.025, z], undefined, 0xfff3e2, 0.95, thin);
  face([3.2, 2.2], [cx, 1.85, edge + 0.21], 0, (g, W, H) => {
    g.scale(W / 330, H / 226);
    g.fillStyle = '#d6ecf5'; g.fillRect(0, 0, 330, 226);
    stationSpotPicture(g, STATION_LINE_STOPS[STATION_PASSING.city.stop].draw);
  }, { pixels: 1024, glow: 0.6 });
  stationCityDoorway(root, glowing, [door, 0, back], top, exit);
  // 丸天井の側から見える、出口の表示
  face([3.1, 0.56], [hall - 0.02, 3.42, middle], -Math.PI / 2, stationCityExitMap('→', 3.1, 0.56, exit), { glow: 0.85 });
}

// 街並み。建物・遠くの高い建物・街灯・街路樹・電柱。米田駅の駅前と、市役所前の広場で使う。
// 物は parent の中に置く。小さな部品は details に集め、最後に stationBoxes でまとめて描く。

// 建物の正面の絵。明かりのついた窓だけが光る。shops は { shop, wall, trim, sign, floors, bakery }
function stationFacades(shops) {
  const { THREE } = Metaroom;
  return shops.map((look, kind) => {
    const { shop, wall, trim, sign, floors, bakery } = look;
    const height = floors * 3.1 + 0.8, width = 11;
    const paint = (glow) => stationCanvasTexture((g, W, H) => {
      const fy = H / height; // 1 m あたりの画素
      g.fillStyle = glow ? '#000000' : wall; g.fillRect(0, 0, W, H);
      if (!glow) for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},0.035)`; g.fillRect((i * 173) % W, (i * 91) % H, 26 + i % 40, 5); }
      for (let floor = 1; floor < floors; floor++) for (let k = 0; k < 5; k++) {
        const x = W * (0.07 + k * 0.18), y = H - (floor * 3.1 + 2.5) * fy, w = W * 0.13, h = 1.6 * fy;
        const on = (kind * 7 + floor * 5 + k * 3) % 4 === 0;
        if (glow) { if (on) { g.fillStyle = '#ffd08a'; g.fillRect(x, y, w, h); } continue; }
        g.fillStyle = trim; g.fillRect(x - 6, y - 6, w + 12, h + 12);
        g.fillStyle = on ? '#e8bf83' : '#33434f'; g.fillRect(x, y, w, h);
        if (!on) { g.fillStyle = 'rgba(190,215,235,0.22)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.6, y); g.lineTo(x, y + h * 0.8); g.fill(); }
        g.fillStyle = trim; g.fillRect(x + w / 2 - 3, y, 6, h); g.fillRect(x - 10, y + h + 4, w + 20, 9);
      }
      const base = H - 3.0 * fy;
      const name = (color) => { g.fillStyle = color; g.font = `700 ${Math.round(0.42 * fy)}px "Yu Gothic", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(shop, W / 2, base + 0.27 * fy); };
      if (glow) { // 看板と、店の1つだけの明かり
        g.fillStyle = sign; g.globalAlpha = 0.45; g.fillRect(W * 0.05, base - 0.05 * fy, W * 0.9, 0.62 * fy); g.globalAlpha = 1;
        name('#f2dcae');
        if (bakery) stationBakeryWindow(g, W, base, fy, 0.75);
        return;
      }
      g.fillStyle = trim; g.fillRect(0, base - 0.2 * fy, W, 0.12 * fy); g.fillRect(0, 0, W, 0.25 * fy);
      g.fillStyle = sign; g.fillRect(W * 0.05, base - 0.05 * fy, W * 0.9, 0.62 * fy);
      name('#fbf6e8');
      if (bakery) { stationBakeryWindow(g, W, base, fy, 1); g.fillStyle = trim; g.fillRect(W * 0.07, base + 2.5 * fy, W * 0.52, 0.1 * fy); }
      else { g.fillStyle = '#7d8387'; g.fillRect(W * 0.08, base + 0.8 * fy, W * 0.5, 2.2 * fy); g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 0; y < 14; y++) g.fillRect(W * 0.08, base + (0.85 + y * 0.155) * fy, W * 0.5, 0.03 * fy); }
      g.fillStyle = trim; g.fillRect(W * 0.66, base + 0.75 * fy, W * 0.18, 2.25 * fy); g.fillStyle = '#26343c'; g.fillRect(W * 0.68, base + 0.85 * fy, W * 0.14, 2.15 * fy);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, H - 0.18 * fy, W, 0.18 * fy);
    }, glow ? 384 : 768, width, height); // 光る所は、形の大きい窓と看板だけのため、半分の細かさで足りる
    const material = new THREE.MeshStandardMaterial({ map: paint(false), emissiveMap: paint(true), emissive: 0xffffff, emissiveIntensity: 0.75, roughness: 0.8 });
    stationRoomWindows(material, { kind, floors, width, height, bakery });
    return { ...look, width, height, material, depth: 9, awning: kind % 2 === 0 };
  });
}

// 建物1棟。正面の下の中央を at に置き、yaw の向き（0 が南、π/2 が東）へ向ける
function stationBuilding(context, { parent, details }, facade, [x, top, z], yaw) {
  const { THREE } = Metaroom, o = context.objects;
  const { width, height, wall, material, depth, trim, sign, floors, awning, bakery } = facade;
  const [nx, nz] = [Math.sin(yaw), Math.cos(yaw)].map(Math.round);
  o.addBox({ size: nx ? [depth, height, width] : [width, height, depth], position: [x - nx * depth / 2, top - 0.1 + height / 2, z - nz * depth / 2], surface: 'plaster', color: wall, parent });
  o.addBox({ size: nx ? [depth + 0.4, 0.3, width + 0.02] : [width + 0.02, 0.3, depth + 0.4], position: [x - nx * depth / 2, top + height + 0.04, z - nz * depth / 2], surface: 'concrete', color: 0x8a877f, collider: false, parent });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  front.position.set(x + nx * 0.02, top - 0.1 + height / 2, z + nz * 0.02);
  front.rotation.y = yaw;
  parent.add(front);
  // 窓の庇と窓台、階の境の帯、看板の箱、日よけ、雨どい、屋上の設備で、正面に凹凸を付ける
  const put = (size, [px, py, pz], color, tilt = 0) => details.push({ size, at: [x + nz * px + nx * pz, top - 0.1 + py, z - nx * px + nz * pz], color, turn: [tilt, yaw, 0] });
  for (let floor = 1; floor < floors; floor++) {
    put([width, 0.1, 0.1], [0, floor * 3.1 + 0.35, 0.05], trim);
    for (let k = 0; k < 5; k++) {
      const wx = (k * 0.18 - 0.365) * width;
      put([1.72, 0.09, 0.2], [wx, floor * 3.1 + 0.83, 0.1], trim);
      put([1.66, 0.08, 0.14], [wx, floor * 3.1 + 2.58, 0.07], trim);
    }
  }
  put([width, 0.34, 0.24], [0, height - 0.13, 0.12], trim);
  for (const s of [-1, 1]) put([0.34, 3.0, 0.16], [s * (width / 2 - 0.18), 1.5, 0.08], trim);
  put([0.09, height - 3.3, 0.09], [width / 2 - 0.3, 3.2 + (height - 3.3) / 2, 0.08], 0x77746c);
  put([width * 0.9 + 0.06, 0.68, 0.2], [0, 2.74, 0.1], sign);
  const board = new THREE.PlaneGeometry(width * 0.9, 0.62);
  const { uv } = board.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.05 + uv.getX(i) * 0.9, (2.43 + uv.getY(i) * 0.62) / height);
  const plate = new THREE.Mesh(board, material);
  plate.position.set(x + nx * 0.215, top - 0.1 + 2.74, z + nz * 0.215);
  plate.rotation.y = yaw;
  parent.add(plate);
  if (awning) for (let k = 0; k < 12; k++) {
    const px = -1.87 + (k - 5.5) * 0.47, color = k % 2 ? 0xf1ead8 : sign;
    put([0.47, 0.03, 1.15], [px, 2.16, 0.6], color, 0.38);
    put([0.47, 0.16, 0.02], [px, 1.88, 1.13], color);
  } else put([5.7, 0.26, 0.26], [-1.87, 2.28, 0.13], 0x6d7275); // シャッターの箱
  if (bakery) for (let k = 0; k <= 3; k++) put([0.07, 1.74, 0.07], [(0.08 + k / 6 - 0.5) * width, 1.35, 0.035], trim); // 窓の桟
  put([2.2, 0.12, 0.5], [2.75, 0.16, 0.25], 0x9a968c);
  put([0.05, 0.5, 0.05], [3.05, 1.15, 0.05], 0xc9c4b4);
  for (const px of [-3.4, 1.6]) { put([0.85, 0.65, 0.34], [px, height + 0.62, -1.4], 0xc9c8c0); put([0.95, 0.1, 0.44], [px, height + 0.24, -1.4], 0x6f6d67); }
  put([2.6, 2.1, 2.4], [2.6, height + 1.2, -4.6], wall);
  put([2.8, 0.14, 2.6], [2.6, height + 2.3, -4.6], 0x8a877f);
  put([width, 0.5, 0.18], [0, height + 0.42, -0.02], wall);
}

// 遠くの高い建物。窓の並びと、まばらな明かり。places は [x, z, 高さ, 幅]
function stationTowers({ parent, details }, places, top) {
  const { THREE } = Metaroom;
  const tall = (glow) => stationCanvasTexture((g, W, H) => {
    g.fillStyle = glow ? '#000000' : '#66708a'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < 26; y++) for (let x = 0; x < 12; x++) {
      const on = (x * 13 + y * 29 + x * y) % 11 === 0;
      if (glow && !on) continue;
      g.fillStyle = glow ? '#ffd9a0' : ['#2f3a50', '#36425a', '#2a3449'][(x * 5 + y * 3) % 3];
      g.fillRect(W * (0.03 + x * 0.079), H * (0.03 + y * 0.0365), W * 0.062, H * 0.022);
    }
    if (!glow) { g.fillStyle = '#7b849b'; for (let x = 0; x <= 4; x++) g.fillRect(W * (0.012 + x * 0.237), 0, W * 0.012, H); }
  }, glow ? 256 : 512, 1, 2);
  const far = stationShared('遠くの建物', () => new THREE.MeshStandardMaterial({ map: tall(false), emissiveMap: tall(true), emissive: 0xffffff, emissiveIntensity: 0.75, roughness: 0.9 }));
  places.forEach(([x, z, height, width], i) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(width, height, width), far);
    tower.position.set(x, top + height / 2 - 1, z);
    tower.userData.floating = true;
    parent.add(tower);
    const roof = top + height - 1;
    details.push({ size: [width + 0.5, 0.7, width + 0.5], at: [x, roof + 0.2, z], color: 0x59627a }, { size: [width * 0.45, 2.4, width * 0.4], at: [x + (i % 3 - 1) * 1.5, roof + 1.6, z], color: 0x4f586e }, { size: [0.14, 5, 0.14], at: [x + (i % 3 - 1) * 1.5, roof + 5, z], color: 0x3c4356 });
  });
}

// パン屋の窓。2段の棚にパンを並べる。light は明るさの割合
function stationBakeryWindow(g, W, base, fy, light) {
  const x0 = W * 0.08, w = W * 0.5, y0 = base + 0.8 * fy, h = 1.7 * fy;
  const shade = (r, gr, b) => `rgb(${[r, gr, b].map((v) => Math.round(v * light)).join(',')})`;
  const wall = g.createLinearGradient(0, y0, 0, y0 + h);
  wall.addColorStop(0, shade(255, 226, 176)); wall.addColorStop(1, shade(214, 160, 100));
  g.fillStyle = wall; g.fillRect(x0, y0, w, h);
  for (const [row, count] of [[0.95, 11], [1.55, 9]]) {
    const y = y0 + row * fy;
    g.fillStyle = shade(120, 78, 44); g.fillRect(x0, y, w, 0.06 * fy);
    for (let k = 0; k < count; k++) {
      const cx = x0 + w * (k + 0.5) / count, rx = w / count * 0.4, ry = (0.13 + (k * 7 % 3) * 0.035) * fy;
      const crust = g.createLinearGradient(0, y - ry * 1.6, 0, y);
      crust.addColorStop(0, shade(226, 158, 82)); crust.addColorStop(1, shade(138, 78, 34));
      g.fillStyle = crust; g.beginPath(); g.ellipse(cx, y, rx, ry * 1.6, 0, Math.PI, 0); g.fill();
      g.strokeStyle = shade(246, 206, 146); g.lineWidth = 2;
      for (const s of [-0.4, 0, 0.4]) { g.beginPath(); g.moveTo(cx + rx * (s - 0.1), y - ry * 0.7); g.lineTo(cx + rx * (s + 0.12), y - ry * 1.25); g.stroke(); }
    }
  }
}

// 街灯。places は [x, z]
function stationStreetLamps(parent, places, top) {
  const { THREE } = Metaroom;
  const bulb = new THREE.MeshStandardMaterial({ color: 0xf4efe0, emissive: 0xffdca0, emissiveIntensity: 2 });
  const pole = new THREE.MeshStandardMaterial({ color: 0x2f3a36, metalness: 0.5, roughness: 0.45 });
  for (const [x, z] of places) {
    const lamp = new THREE.Group();
    const add = (geometry, material, y) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.y = y; lamp.add(mesh); };
    add(new THREE.CylinderGeometry(0.14, 0.18, 0.4, 20), pole, 0.2);
    add(new THREE.CylinderGeometry(0.045, 0.065, 3.4, 16), pole, 2.1);
    add(new THREE.CylinderGeometry(0.17, 0.11, 0.36, 20), bulb, 3.96);
    add(new THREE.CylinderGeometry(0.03, 0.24, 0.16, 20), pole, 4.22);
    lamp.position.set(x, top, z);
    parent.add(lamp);
    STATION_LAMP_PLACES.push([x, top + 3.7, z]);
  }
}

// 街路樹。枝分かれした幹と、葉の房を描いた小さな面を重ねた樹冠。形は3種類を使い回す
const STATION_TREES = new Map();
function stationTreeShape(variant, planter) {
  const key = `${variant}/${planter}`;
  if (STATION_TREES.has(key)) return STATION_TREES.get(key);
  const { THREE } = Metaroom;
  let seed = 7919 * (variant + 1);
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const foot = planter ? 0.3 : -0.2;
  const limbs = [stationLimb([0, foot, 0], [0.01, foot + 0.3, 0], 0.24, 0.155, 16), stationLimb([0.01, foot + 0.28, 0], [0.05, 2.35, 0], 0.155, 0.105, 16)];
  const crowns = [[0, 4.1, 0, 1.1], [0.95, 3.6, 0.35, 0.85], [-0.9, 3.7, 0.3, 0.9], [0.15, 3.65, -0.9, 0.85], [0.1, 3.4, 0.85, 0.75], [0.35, 4.75, -0.2, 0.75], [-0.5, 4.5, -0.45, 0.7]].map(([x, y, z, r]) => [x + (random() - 0.5) * 0.4, y + (random() - 0.5) * 0.3, z + (random() - 0.5) * 0.4, r]);
  for (const [x, y, z, r] of crowns) {
    const bend = [x * 0.45 + 0.03, 2.3 + (y - 2.3) * 0.45, z * 0.45];
    limbs.push(stationLimb([0.05, 2.2, 0], bend, 0.07, 0.05, 10), stationLimb(bend, [x, y + r * 0.3, z], 0.05, 0.02, 8));
  }
  // 葉の面。法線を樹冠の中心から外へ向け、かたまりとして陰影が付くようにする
  const position = [], normal = [], uv = [], color = [];
  const center = new THREE.Vector3(0, 3.7, 0);
  for (const [x, y, z, r] of crowns) for (let k = 0; k < Math.round(105 * r); k++) {
    const lift = random() * 1.95 - 0.98, turn = random() * Math.PI * 2, flat = Math.sqrt(Math.max(0, 1 - lift * lift));
    const out = new THREE.Vector3(Math.cos(turn) * flat, lift, Math.sin(turn) * flat).normalize();
    const at = out.clone().multiplyScalar(r * (0.62 + random() * 0.42)).add(new THREE.Vector3(x, y, z));
    const side = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    const face = out.clone().addScaledVector(side, 0.9).normalize();
    const u = new THREE.Vector3().crossVectors(face, side).normalize(), v = new THREE.Vector3().crossVectors(face, u);
    const half = 0.27 + random() * 0.13;
    const shine = at.clone().sub(center).normalize().lerp(out, 0.5).normalize();
    const tone = 0.55 + 0.3 * random() + 0.25 * THREE.MathUtils.clamp((at.y - 2.9) / 2.2, 0, 1);
    const corner = (a, b) => { const p = at.clone().addScaledVector(u, a * half).addScaledVector(v, b * half); position.push(p.x, p.y, p.z); normal.push(shine.x, shine.y, shine.z); uv.push((a + 1) / 2, (b + 1) / 2); color.push(tone * (0.92 + variant * 0.08), tone, tone * 0.9); };
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1], [-1, -1], [1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]]) corner(a, b);
  }
  const leaves = new THREE.BufferGeometry();
  for (const [name, data, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', color, 3]]) leaves.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  const core = stationMerge(crowns.map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r * 0.5, 2).translate(x, y, z)));
  const shape = { trunk: stationMerge(limbs), leaves, core };
  STATION_TREES.set(key, shape);
  return shape;
}

let stationTreeMaterials = null;
function stationTree(context, [x, y, z], size, { parent = context.render.scene, planter = true } = {}) {
  const { THREE, surfaceMesh } = Metaroom;
  const o = context.objects;
  if (planter) {
    for (const s of [-1, 1]) {
      o.addBox({ size: [1.5, 0.3, 0.14], position: [x, y + 0.15, z + s * 0.68], surface: 'concrete', color: 0x9a968a, parent });
      o.addBox({ size: [0.14, 0.3, 1.22], position: [x + s * 0.68, y + 0.15, z], surface: 'concrete', color: 0x9a968a, parent });
    }
    o.addBox({ size: [1.22, 0.24, 1.22], position: [x, y + 0.12, z], surface: 'gravel', color: 0x4d3b2a, parent });
  }
  if (!stationTreeMaterials) {
    const map = stationCanvasTexture((g, W, H) => {
      g.clearRect(0, 0, W, H);
      for (let i = 0; i < 64; i++) {
        const turn = i * 2.4, far = Math.sqrt(i / 64) * 0.4;
        g.save();
        g.translate(W * (0.5 + Math.cos(turn) * far), H * (0.5 + Math.sin(turn) * far));
        g.rotate(turn + (i % 5) * 0.5);
        const l = W * (0.075 + (i % 4) * 0.008), w = l * 0.68;
        g.fillStyle = ['#6f9450', '#5f8544', '#7fa35c', '#547a3e'][i % 4];
        g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -w * 1.6, l, 0); g.quadraticCurveTo(0, w * 1.6, -l, 0); g.fill();
        g.strokeStyle = 'rgba(200,220,160,0.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l * 0.9, 0); g.stroke();
        g.restore();
      }
    }, 512, 1, 1);
    stationTreeMaterials = {
      leaves: new THREE.MeshStandardMaterial({ map, alphaTest: 0.4, vertexColors: true, roughness: 0.9 }),
      core: new THREE.MeshStandardMaterial({ color: 0x35492a, roughness: 1 })
    };
  }
  const variant = Math.abs(Math.round(x * 7 + z * 13)) % 3;
  const shape = stationTreeShape(variant, planter);
  const tree = new THREE.Group();
  tree.add(surfaceMesh(shape.trunk, 'wood', { color: 0x5c4a3a, roughness: 0.95 }), new THREE.Mesh(shape.core, stationTreeMaterials.core), new THREE.Mesh(shape.leaves, stationTreeMaterials.leaves));
  tree.scale.setScalar(size);
  tree.rotation.y = Math.abs(x * 3.1 + z * 1.7) % (Math.PI * 2);
  tree.position.set(x, y, z);
  parent.add(tree);
}

// 通りの電柱と電線
function stationPowerLine(parent, x, y, zs) {
  const { THREE } = Metaroom;
  const solid = [], wires = [];
  for (const z of zs) {
    solid.push(stationLimb([x, y - 0.1, z], [x, y + 9.4, z], 0.17, 0.11, 16));
    for (const [h, w] of [[8.9, 1.7], [8.2, 1.3]]) solid.push(new THREE.BoxGeometry(w, 0.09, 0.09).translate(x, y + h, z + 0.14));
    for (const dx of [-0.75, 0, 0.75]) solid.push(new THREE.CylinderGeometry(0.035, 0.05, 0.16, 10).translate(x + dx, y + 9.02, z + 0.14));
    solid.push(new THREE.CylinderGeometry(0.24, 0.24, 0.72, 20).translate(x + 0.42, y + 7.3, z), new THREE.BoxGeometry(0.5, 0.06, 0.12).translate(x + 0.25, y + 6.9, z));
    for (let k = 0; k < 6; k++) solid.push(new THREE.BoxGeometry(0.42, 0.02, 0.02).translate(x, y + 2.6 + k * 0.7, z)); // 足場釘
  }
  for (let i = 1; i < zs.length; i++) for (const [dx, h, sag] of [[-0.75, 9.1, 0.5], [0, 9.1, 0.5], [0.75, 9.1, 0.5], [-0.5, 8.25, 0.6], [0.5, 8.25, 0.6], [0.14, 6.4, 0.7]]) {
    const points = [0, 0.25, 0.5, 0.75, 1].map((t) => new THREE.Vector3(x + dx, y + h - sag * 4 * t * (1 - t), zs[i - 1] + (zs[i] - zs[i - 1]) * t + 0.14));
    wires.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 14, h < 7 ? 0.022 : 0.013, 5));
  }
  for (const [list, color] of [[solid, 0x85837c], [wires, 0x1d2022]]) {
    const mesh = new THREE.Mesh(stationMerge(list), new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
    mesh.userData.floating = true;
    parent.add(mesh);
  }
}

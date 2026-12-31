// 市役所前の広場。地面の高さは0。北に道路、南に市役所があり、四方を建物が囲む。
// 噴水は city-fountain.js、花壇と鳩は city-garden.js。

const STATION_SQUARE = Object.freeze({
  x: [598, 676], z: [-17, 34], // 広場の範囲。西・東の建物の正面と、道路の縁・市役所の正面
  road: [-27, -17], north: -32, // 道路の範囲と、道路の北の建物の正面
  hall: { x: 637, z: 34, width: 44 } // 市役所の正面の中央と幅
});
const STATION_CITY_ROAD = Object.freeze({ x: [572, 702], y: -0.1, south: -14 }); // 突き当たりの建物の正面・路面の高さ・南側の建物の正面

function* stationBuildCitySquare(context, city) {
  const { THREE } = Metaroom;
  const plaza = new THREE.Group(); // 地上の物。地下では見えないため、階段を上がるときだけ描く
  plaza.name = 'plaza';
  city.add(plaza);
  for (const build of [stationCityGround, stationCityTown, stationCityTrees, stationFlowerBeds]) { build(context, plaza); yield; }
  stationStreetLamps(plaza, [[632.4, -2.5], [642.6, 5], [632, 25.4], [642, 25.4], [609, 2], [609, 30], [665, 2], [665, 30], [600, -15.8], [625, -15.8], [647, -15.8], [672, -15.8], [592, -28], [622, -28], [652, -28], [684, -28]], 0);
  yield;
  const moves = [];
  for (const build of [stationBuildFountain, stationPigeons, stationCityFlags]) { moves.push(build(context, plaza)); yield; }
  stationCityFurniture(context, plaza);
  stationCityBounds(context, plaza);
  yield;
  stationCityStatic(plaza);
  yield;
  yield* stationBuildCityHall(context, plaza);
  const show = () => {
    const { x = 0, y = 0, z = 0 } = context.player?.group.position ?? {};
    plaza.visible = x > STATION_CITY.border && (y > -8 || STATION_CITY_EXITS.some((exit) => Math.abs(x - exit.x) < 4 && z > exit.wall - 4));
  };
  context.hooks.on('simulation:tick', show);
  context.hooks.on('frame', (dt = 0) => {
    if (plaza.visible) for (const move of moves) move(Math.min(dt, 0.1));
  }, { active: () => plaza.visible });
  show();
}

// 地面。広場・道路・歩道と、石の帯・点字の帯・路面の線・縁石・マンホール
function stationCityGround(context, plaza) {
  const { THREE } = Metaroom, o = context.objects;
  const half = STATION_CITY_EXIT.width / 2, [{ hole, x: exitX }] = STATION_CITY_EXITS, columns = STATION_CITY_EXITS.toSorted((a, b) => a.x - b.x);
  const { road: [north, south] } = STATION_SQUARE, { y: low } = STATION_CITY_ROAD;
  const slab = (x0, x1, z0, z1, surface, color, y = 0) => o.addBox({ size: [x1 - x0, 0.2, z1 - z0], position: [(x0 + x1) / 2, y - 0.1, (z0 + z1) / 2], surface, color, parent: plaza });
  [540, ...columns.map(({ x }) => x + half)].forEach((from, k) => slab(from, columns[k] ? columns[k].x - half : 734, south, 60, 'floorTile', 0xb9b3a6)); // 出口の穴の列の間
  for (const { x, hole: [z0, z1] } of columns) { slab(x - half, x + half, south, z0, 'floorTile', 0xb9b3a6); slab(x - half, x + half, z1, 60, 'floorTile', 0xb9b3a6); }
  slab(540, 734, -60, north, 'floorTile', 0xa9a498);
  slab(540, 734, north, south, 'asphalt', 0x4a4c50, low);
  for (const z of [north, south]) o.addBox({ size: [194, 0.22, 0.2], position: [637, -0.105, z + (z === north ? 0.08 : -0.08)], surface: 'concrete', color: 0xcdc9bd, parent: plaza });

  const flat = (x, z, w, d, color, y = 0) => ({ size: [w, 0.012, d], at: [x, y + 0.002, z], color });
  const items = [], band = 0x857a6c;
  for (let x = 575; x < 702; x += 6) if (Math.abs(x - 627) > 4) items.push(flat(x, -22, 3, 0.14, 0xe9e6da, low)); // 中央線
  for (const z of [north + 0.75, south - 0.75]) items.push(flat(637, z, 190, 0.14, 0xd9d6ca, low));
  for (let k = 0; k < 9; k++) items.push(flat(627, north + 1.4 + k * 0.9, 3.4, 0.45, 0xe9e6da, low)); // 横断歩道
  for (const [x, z] of [[623.6, -24.5], [630.4, -19.5]]) items.push(flat(x, z, 0.4, 4, 0xe0ddd0, low)); // 停止線
  for (const [x, z, w, d] of [[592, -24.6, 6.2, 1.6], [612, -19.4, 4.4, 1.3], [661, -24.8, 7.5, 1.5], [688, -19.7, 3.6, 1.8]]) items.push(flat(x, z, w, d, 0x44464a, low)); // 継ぎ当て
  for (const x of [604.5, 611, 617.5, 624, 630.5, 643.5, 650, 656.5, 663, 669.5]) items.push(flat(x, 10, 0.32, 47.6, band));
  items.push(flat(637, 14.8, 0.32, 38, band));
  for (const z of [-14, -3.5, 3, 9.5, 16, 22.5, 29]) items.push({ ...flat(637, z, 78, 0.32, band), size: [78, 0.014, 0.32] });
  for (const x of [601.2, 672.8]) items.push(flat(x, 10, 0.5, 48, 0x9c9180)); // 建物の前の溝の蓋
  stationBoxes(plaza, items);
  // 濃い色の石を張った升目と、噴水を囲む輪
  const squares = [];
  for (let i = 0; i < 12; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2 && Math.abs(i - 5.5) > 1) squares.push(new THREE.PlaneGeometry(4.3, 4.3).rotateX(-Math.PI / 2).translate(601.25 + i * 6.5, 0.004, -0.25 + j * 6.5));
  const paving = stationMerge(squares), spots = paving.attributes.position;
  for (let i = 0; i < spots.count; i++) paving.attributes.uv.setXY(i, spots.getX(i) - 637, spots.getZ(i) - 14);
  paving.userData.metricUV = true;
  stationMesh(plaza, paving, [0, 0, 0], 'floorTile', 0x9f9788);
  for (const [r0, r1, color] of [[4.3, 5.1, 0x8d8272], [5.1, 6.9, 0xc9c0ae], [6.9, 7.3, 0x8d8272]]) stationMesh(plaza, new THREE.RingGeometry(r0, r1, 96), [637, 0.0125, 14], 'floorTile', color, [-Math.PI / 2, 0, 0]);

  // 点字の帯。出口から噴水の東を回り、市役所へ
  const lane = 642.6, turns = [[exitX, 7], [lane, 7], [lane, 21], [exitX, 21]], w = 0.4;
  const tactile = (surface, x, z, sx, sz) => o.addBox({ size: [sx, 0.02, sz], position: [x, 0.012, z], surface, collider: false, parent: plaza });
  tactile('tactileBars', exitX, (hole[1] + 0.9 + 7 - w / 2) / 2, w, 7 - w / 2 - hole[1] - 0.9);
  for (const z of [7, 21]) tactile('tactileBars', (exitX + lane) / 2, z, lane - exitX - w, w);
  tactile('tactileBars', lane, 14, w, 14 - w);
  tactile('tactileBars', exitX, (21 + w / 2 + 31.8) / 2, w, 31.8 - 21 - w / 2);
  for (const [x, z] of turns) tactile('tactileDots', x, z, w, w);
  tactile('tactileDots', exitX, hole[1] + 0.6, 1.6, 0.6);
  // 2番の出口から、1番の帯へつなぐ
  const { x: second, hole: [, foot] } = STATION_CITY_EXITS[1];
  tactile('tactileBars', second, (foot + 0.9 + 7 - w / 2) / 2, w, 7 - w / 2 - foot - 0.9);
  tactile('tactileBars', (second + exitX) / 2, 7, exitX - second - w, w);
  tactile('tactileDots', second, 7, w, w);
  tactile('tactileDots', second, foot + 0.6, 1.6, 0.6);
  for (const z of [north - 0.5, south + 0.5]) tactile('tactileDots', 627, z, 3.4, 0.6);

  for (const [x, z, y] of [[607, -21, low], [640, -24.4, low], [676, -20.6, low], [614, 5, 0], [646.5, 24.8, 0], [660, -8, 0], [606, -29.5, 0]]) {
    stationRod(plaza, [0.36, 0.36, 0.016], [x, y + 0.005, z], 'metal', 0x4a4b4a, null, 32);
    stationMesh(plaza, stationMerge([0.31, 0.2, 0.09].map((r) => new THREE.TorusGeometry(r, 0.012, 6, 32).rotateX(Math.PI / 2))), [x, y + 0.012, z], 'metal', 0x6a6c6b);
  }
}

// 街並み。広場と道路の四方を建物で囲む
function stationCityTown(context, plaza) {
  const { x: [west, east], north } = STATION_SQUARE, { x: [roadWest, roadEast], south } = STATION_CITY_ROAD;
  const facades = stationFacades([
    { shop: 'レストラン 噴水亭', wall: '#a8644a', trim: '#f0e2c6', sign: '#5b2a1c', floors: 4 },
    { shop: '文具と画材 ひなた', wall: '#cfc8b8', trim: '#4f6472', sign: '#27507a', floors: 5 },
    { shop: 'パンの店 こむぎ', wall: '#d9b98c', trim: '#fff6e2', sign: '#8a4b1f', floors: 3, bakery: true },
    { shop: '広場前薬局', wall: '#aebbb8', trim: '#f4f4ee', sign: '#1f6b5c', floors: 4 },
    { shop: '楽器 ことり堂', wall: '#7c6a62', trim: '#e6d6b8', sign: '#3a2440', floors: 5 },
    { shop: '青葉写真館', wall: '#8f9a86', trim: '#efe9d6', sign: '#39402e', floors: 3 }
  ]);
  const place = { parent: plaza, details: [] };
  const building = (kind, x, z, yaw) => stationBuilding(context, place, facades[kind], [x, 0, z], yaw);
  [3, 0, 5, 1, 4, 0, 2, 3, 1, 5, 0, 4, 2].forEach((kind, i) => building(kind, 637 + (i - 6) * 11.4, north, 0));
  [1, 5, 0, 3, 4].forEach((kind, i) => building(kind, west, -5.5 + i * 11.4, Math.PI / 2));
  [4, 2, 1, 5, 3].forEach((kind, i) => building(kind, east, -5.5 + i * 11.4, -Math.PI / 2));
  building(3, 606.5, 36, Math.PI); building(0, 667.5, 36, Math.PI);                   // 市役所の両脇
  building(4, roadWest, -22, Math.PI / 2); building(1, roadEast, -22, -Math.PI / 2);  // 道路の突き当たり
  building(2, 580.5, south, Math.PI); building(5, 693.5, south, Math.PI);             // 道路の南側
  // 道路に面した側壁の窓
  const side = -11, { details } = place;
  for (const [cx, kind] of [[west - 4.5, 1], [east + 4.5, 4]]) for (let floor = 0; floor < 5; floor++) for (const dx of [-2.6, 0, 2.6]) {
    const { trim } = facades[kind], y = floor * 3.1 + 1.6;
    details.push({ size: [1.5, 1.7, 0.1], at: [cx + dx, y, side - 0.03], color: trim }, { size: [1.28, 1.48, 0.02], at: [cx + dx, y, side - 0.085], color: 0x33434f },
      { size: [0.06, 1.48, 0.03], at: [cx + dx, y, side - 0.1], color: trim }, { size: [1.7, 0.08, 0.2], at: [cx + dx, y - 0.88, side - 0.1], color: 0x9a968c });
  }
  // 建物の間の抜けをふさぐ塀。[中央 x, z, 幅, 奥行き]
  const o = context.objects;
  for (const [x, z, w, d] of [[570.5, -29.8, 0.24, 4.6], [703.5, -29.8, 0.24, 4.6], [573.4, south + 0.2, 3.4, 0.24], [700.6, south + 0.2, 3.4, 0.24], [587.6, south + 0.2, 3.4, 0.24], [686.4, south + 0.2, 3.4, 0.24], [571.8, -15.2, 0.24, 2.4], [702.2, -15.2, 0.24, 2.4],
    [599.4, 36.4, 3.4, 0.24], [613.6, 36.4, 3.4, 0.24], [660.4, 36.4, 3.4, 0.24], [674.6, 36.4, 3.4, 0.24]]) {
    o.addBox({ size: [w, 2.7, d], position: [x, 1.35, z], surface: 'brick', color: 0x9a6a55, parent: plaza });
    details.push({ size: [w + 0.12, 0.12, d + 0.12], at: [x, 2.76, z], color: 0xb5ad9c }, { size: [w + 0.06, 0.3, d + 0.06], at: [x, 0.15, z], color: 0x9a968c });
  }
  // 棟の間の細い隙間の奥
  for (const [x, z, w, d] of [[637, north - 4.5, 148, 0.3], [west - 4.5, 17.3, 0.3, 56], [east + 4.5, 17.3, 0.3, 56]]) details.push({ size: [w, 9.8, d], at: [x, 4.9, z], color: 0x4b4843 });
  stationTowers(place, [[574, -50, 27, 13], [593, -54, 21, 15], [612, -52, 33, 12], [632, -56, 24, 15], [651, -53, 30, 12], [671, -52, 22, 14], [690, -55, 34, 13], [707, -48, 24, 13],
    [552, -31, 30, 13], [550, -12, 23, 14], [574, 2, 26, 13], [572, 20, 33, 12], [575, 38, 22, 15], [722, -30, 28, 13], [723, -11, 22, 14], [700, 3, 31, 12], [702, 21, 23, 14], [699, 39, 28, 13],
    [588, 60, 29, 14], [605, 63, 22, 14], [622, 68, 31, 12], [638, 70, 25, 14], [654, 68, 34, 12], [671, 63, 23, 14], [688, 60, 30, 13]], 0);
  stationBoxes(plaza, details);
}

// 動かない部品を材質ごとに1つの形にまとめ、描画の回数を減らす。色は頂点に書き込む。
// 絵の付いた面と光る物は、後で材質を変えられるよう、元の材質のまままとめる
function stationCityMerge(plaza, meshes) {
  const { THREE } = Metaroom, groups = new Map();
  plaza.updateWorldMatrix(true, true);
  const inverse = plaza.matrixWorld.clone().invert(), at = new THREE.Vector3(), matrix = new THREE.Matrix4(), turn = new THREE.Matrix3();
  for (const mesh of meshes) {
    const { material } = mesh, surface = material.userData.surface;
    const own = (material.map && !surface) || material.emissive?.getHex() || material.type !== 'MeshStandardMaterial';
    const key = own ? material.uuid : [surface?.kind, surface && material.map?.uuid, material.envMap?.uuid, material.roughness, material.metalness, material.side, mesh.castShadow].join();
    if (!groups.has(key)) groups.set(key, { own, list: [] });
    groups.get(key).list.push(mesh);
  }
  for (const { own, list } of groups.values()) {
    const { material: first, castShadow, receiveShadow } = list[0];
    const data = { position: [], normal: [], uv: [], color: [] }, tinted = !own || first.vertexColors;
    for (const mesh of list) {
      const { index, attributes: { position, normal, uv, color } } = mesh.geometry, base = own ? null : mesh.material.color;
      matrix.multiplyMatrices(inverse, mesh.matrixWorld); turn.getNormalMatrix(matrix);
      for (let k = 0; k < (index ?? position).count; k++) {
        const i = index ? index.getX(k) : k;
        at.fromBufferAttribute(position, i).applyMatrix4(matrix); data.position.push(at.x, at.y, at.z);
        at.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize(); data.normal.push(at.x, at.y, at.z);
        data.uv.push(uv?.getX(i) ?? 0, uv?.getY(i) ?? 0);
        if (tinted) data.color.push((color?.getX(i) ?? 1) * (base?.r ?? 1), (color?.getY(i) ?? 1) * (base?.g ?? 1), (color?.getZ(i) ?? 1) * (base?.b ?? 1));
      }
    }
    const geometry = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) if (data[name].length) geometry.setAttribute(name, new THREE.Float32BufferAttribute(data[name], size));
    const material = own ? first : first.clone();
    if (!own) { material.color.set(0xffffff); material.vertexColors = true; }
    const merged = new THREE.Mesh(geometry, material);
    Object.assign(merged, { castShadow, receiveShadow });
    plaza.add(merged);
  }
}
function stationCityStatic(plaza) {
  const list = [];
  plaza.traverse((part) => { if (part.isMesh && !part.isInstancedMesh && part.visible && part.material.visible && !part.material.transparent && !part.userData.moving) list.push(part); });
  stationCityMerge(plaza, list);
  for (const part of list) part.removeFromParent();
}

// 街路樹と、塀の奥の木・側壁の前の生け垣
function stationCityTrees(context, plaza) {
  for (const [x, z, size] of [[604.5, -7, 1.15], [604.5, 6, 1.05], [604.5, 22, 1.2], [604.5, 31, 1], [669.5, -7, 1.05], [669.5, 6, 1.2], [669.5, 22, 1.1], [669.5, 31, 1.15], [614, -13.3, 1], [662, -13.3, 1.1],
    [584, -28.5, 0.9], [607, -28.5, 1], [638, -28.5, 0.95], [667, -28.5, 1], [694, -28.5, 0.9]]) stationTree(context, [x, 0, z], size, { parent: plaza });
  for (const [x, z, size] of [[567.5, -30, 1.2], [706.5, -30, 1.3], [587.6, -10.5, 1.3], [686.4, -10.5, 1.2], [599.6, 40, 1.4], [613.4, 40.5, 1.3], [660.6, 40.5, 1.3], [674.4, 40, 1.4]]) stationTree(context, [x, 0, z], size, { parent: plaza, planter: false });
  stationHedges(plaza, [[589.4, 597.4, -12.3, -11.5, 0, 1.1], [676.6, 684.6, -12.3, -11.5, 0, 1.1], [598.2, 600.8, 35.2, 35.9, 0, 1.2], [612.3, 614.9, 35.2, 35.9, 0, 1.2], [659.1, 661.7, 35.2, 35.9, 0, 1.2], [673.2, 675.8, 35.2, 35.9, 0, 1.2]]);
}

// 旗竿3本と、風になびく旗。中央は架空の市章。動かす関数 (dt) を返す
function stationCityFlags(context, plaza) {
  const { THREE } = Metaroom;
  const emblem = (ground, ink) => stationCanvasTexture((g, W, H) => {
    g.fillStyle = ground; g.fillRect(0, 0, W, H);
    g.translate(W / 2, H / 2); g.fillStyle = ink;
    for (let k = 0; k < 5; k++) { g.save(); g.rotate(k / 5 * Math.PI * 2); g.beginPath(); g.moveTo(0, -H * 0.1); g.quadraticCurveTo(H * 0.2, -H * 0.2, 0, -H * 0.36); g.quadraticCurveTo(-H * 0.2, -H * 0.2, 0, -H * 0.1); g.fill(); g.restore(); }
    g.beginPath(); g.arc(0, 0, H * 0.065, 0, Math.PI * 2); g.fill();
    g.strokeStyle = ink; g.lineWidth = H * 0.022; g.beginPath(); g.arc(0, 0, H * 0.4, 0, Math.PI * 2); g.stroke();
  }, 512, 1.8, 1.2);
  const cloth = new THREE.PlaneGeometry(1.8, 1.2, 18, 6).translate(0.9, 0, 0), { position } = cloth.attributes;
  [['#2f6f8f', '#f6f1e2'], ['#f6f3ea', '#2c6b4f'], ['#c98a2b', '#fff8e6']].forEach(([ground, ink], i) => {
    const x = 656 + i * 2.6, z = 32, high = i === 1 ? 8.4 : 7.6;
    stationMesh(plaza, stationMerge([new THREE.CylinderGeometry(0.035, 0.06, high, 16).translate(0, high / 2, 0), new THREE.SphereGeometry(0.085, 16, 12).translate(0, high + 0.05, 0), new THREE.CylinderGeometry(0.1, 0.12, 0.3, 16).translate(0, 0.45, 0)]), [x, 0, z], 'chrome', 0xc9cdd2);
    context.objects.addBox({ size: [0.6, 0.3, 0.6], position: [x, 0.15, z], surface: 'concrete', color: 0xb5ad9c, parent: plaza });
    const flag = new THREE.Mesh(cloth, new THREE.MeshStandardMaterial({ map: emblem(ground, ink), side: THREE.DoubleSide, roughness: 0.85 }));
    flag.position.set(x + 0.05, high - 0.75, z);
    flag.rotation.y = 0.25;
    flag.userData.floating = flag.userData.moving = true;
    plaza.add(flag);
  });
  let time = 0;
  return (dt) => {
    time = (time + dt) % 3600;
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i);
      position.setZ(i, Math.sin(u * 4.2 - time * 4.6 + position.getY(i) * 0.7) * 0.11 * u + Math.sin(u * 9 - time * 7.3) * 0.02 * u);
    }
    position.needsUpdate = true;
    cloth.computeVertexNormals();
  };
}

// ベンチ・案内板・バス停・車止め
function stationCityFurniture(context, plaza) {
  const { THREE } = Metaroom, o = context.objects;
  const benches = [[624, 4.4, 0], [628, 4.4, 0], [646, 4.4, 0], [650, 4.4, 0], [646, 26.1, Math.PI], [650, 26.1, Math.PI], [616.4, 12, Math.PI / 2], [616.4, 23, Math.PI / 2], [657.6, 12, -Math.PI / 2], [657.6, 17, -Math.PI / 2], [657.6, 22, -Math.PI / 2]]
    .map(([x, z, yaw]) => o.addModel('models/bench', { width: 1.6, position: [x, 0, z], rotationY: yaw, seat: true, parent: plaza }));
  // 読み込んだ後は、まとめて描く。元のベンチは座席と当たり判定に使う
  Promise.all(benches.map(({ ready }) => ready)).then(() => {
    const parts = [];
    for (const bench of benches) bench.traverse((part) => { if (part.isMesh) parts.push(part); });
    stationCityMerge(plaza, parts);
    for (const part of parts) part.visible = false;
  });

  const panel = ([w, h], pixels, draw, at, yaw) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: stationCanvasTexture(draw, pixels, w, h), roughness: 0.5 }));
    mesh.position.set(...at); mesh.rotation.y = yaw; plaza.add(mesh);
  };
  // 案内板。出口から来た人（南を向く）に正面を見せ、上を南とする
  const bx = 641.6, bz = -1.8, frame = 0x2f4d58;
  o.addBox({ size: [2.0, 0.12, 0.4], position: [bx, 0.06, bz], surface: 'concrete', color: 0x9a968c, parent: plaza });
  for (const s of [-1, 1]) o.addBox({ size: [0.1, 2.1, 0.12], position: [bx + s * 0.95, 1.1, bz], surface: 'steel', color: frame, parent: plaza });
  o.addBox({ size: [1.8, 1.3, 0.08], position: [bx, 1.42, bz], surface: 'steel', color: frame, parent: plaza });
  o.addBox({ size: [2.2, 0.08, 0.34], position: [bx, 2.17, bz], surface: 'steel', color: frame, collider: false, parent: plaza });
  panel([1.7, 1.2], 1024, (g, W, H) => {
    const px = (x) => W * (0.04 + 0.92 * (676 - x) / 78), py = (z) => H * (0.92 - 0.76 * (z + 32) / 72);
    const box = (x0, x1, z0, z1, color) => { g.fillStyle = color; g.fillRect(px(x1), py(z1), px(x0) - px(x1), py(z0) - py(z1)); };
    const text = (label, x, y, size, color = '#22313a') => { g.fillStyle = color; g.font = `700 ${Math.round(size)}px "Yu Gothic", sans-serif`; g.fillText(label, x, y); };
    g.fillStyle = '#f4f1e6'; g.fillRect(0, 0, W, H); g.fillStyle = '#2f4d58'; g.fillRect(0, 0, W, H * 0.13);
    g.textAlign = 'center'; g.textBaseline = 'middle'; text('市役所前広場 案内図', W / 2, H * 0.068, H * 0.07, '#ffffff');
    box(598, 676, -17, 34, '#e2d8c2'); box(598, 676, -27, -17, '#a9adb0'); box(615, 659, 34, 40, '#b5654d');
    for (const [x0, x1, z0, z1] of STATION_CITY_BEDS) box(x0, x1, z0, z1, '#7fa968');
    g.fillStyle = '#5f9fae'; g.beginPath(); g.arc(px(637), py(14), W * 0.048, 0, Math.PI * 2); g.fill();
    text('市役所', px(637), py(37), H * 0.05, '#ffffff'); text('噴水', px(637), py(14), H * 0.045, '#ffffff'); text('道路', px(610), py(-22), H * 0.04); text('バス停', px(654), py(-14.6), H * 0.04);
    for (const { x, hole: [z0, z1], no } of STATION_CITY_EXITS) { box(x - 1.2, x + 1.2, z0, z1, '#2f4d58'); text(`出口${no}`, px(x + 5), py((z0 + z1) / 2), H * 0.042); }
    g.fillStyle = '#c8362c'; g.beginPath(); g.arc(px(bx), py(bz), H * 0.018, 0, Math.PI * 2); g.fill(); text('現在地', px(bx - 5), py(bz - 0.6), H * 0.042, '#c8362c');
    text('▲ 南', W * 0.94, H * 0.2, H * 0.045); text('北 ▼', W * 0.06, H * 0.96, H * 0.04);
  }, [bx, 1.42, bz - 0.042], Math.PI);

  // バス停。車道（北）を向いた上屋・腰掛け・標識
  const sx = 654, sz = -14.9, steel = 0x56616a;
  for (const x of [sx - 2, sx, sx + 2]) o.addBox({ size: [0.09, 2.5, 0.09], position: [x, 1.25, sz + 0.6], surface: 'steel', color: steel, parent: plaza });
  o.addBox({ size: [4.7, 0.1, 1.9], position: [sx, 2.55, sz + 0.05], surface: 'steel', color: 0x3f6d64, collider: false, parent: plaza });
  o.addBox({ size: [4.72, 0.05, 1.7], position: [sx, 2.48, sz + 0.05], surface: 'steel', color: 0xd9d9d2, collider: false, parent: plaza });
  for (const s of [-1, 1]) o.addBox({ size: [1.86, 1.75, 0.03], position: [sx + s, 1.25, sz + 0.6], color: 0xcfe6e6, opacity: 0.25, parent: plaza });
  for (const y of [0.36, 2.14]) o.addBox({ size: [4, 0.05, 0.06], position: [sx, y, sz + 0.6], surface: 'steel', color: steel, collider: false, parent: plaza });
  o.addBox({ size: [3, 0.06, 0.42], position: [sx, 0.43, sz + 0.28], surface: 'wood', color: 0x8b5e34, seat: { yaw: Math.PI, count: 3 }, parent: plaza }).userData.moving = true; // 座席の基準のため、まとめない
  for (const x of [sx - 1.2, sx + 1.2]) o.addBox({ size: [0.06, 0.4, 0.36], position: [x, 0.2, sz + 0.28], surface: 'steel', color: steel, collider: false, parent: plaza });
  const post = [sx - 3.2, 0, -16.2];
  stationMesh(plaza, stationMerge([new THREE.CylinderGeometry(0.03, 0.03, 2.5, 16).translate(0, 1.25, 0), new THREE.CylinderGeometry(0.24, 0.27, 0.12, 28).translate(0, 0.06, 0), new THREE.CylinderGeometry(0.31, 0.31, 0.05, 40).rotateX(Math.PI / 2).translate(0, 2.55, 0)]), post, 'chrome', 0xc9cdd2);
  stationPart(plaza, [0.5, 0.74, 0.04], [post[0], 1.5, post[2]], 'steel', 0x3f6d64);
  const round = (g, W, H) => { g.fillStyle = '#f7f5ec'; g.fillRect(0, 0, W, H); g.fillStyle = '#c4572f'; g.fillRect(0, H * 0.36, W, H * 0.28); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.font = `700 ${H * 0.15}px "Yu Gothic", sans-serif`; g.fillText('市役所前', W / 2, H * 0.505); g.fillStyle = '#c4572f'; g.font = `700 ${H * 0.2}px "Yu Gothic", sans-serif`; g.fillText('バス', W / 2, H * 0.21); };
  const table = (g, W, H) => { g.fillStyle = '#fbfaf4'; g.fillRect(0, 0, W, H); g.fillStyle = '#3f6d64'; g.fillRect(0, 0, W, H * 0.13); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `700 ${H * 0.075}px sans-serif`; g.fillText('時刻表　市内循環', W / 2, H * 0.07); g.fillStyle = '#2a2f31'; g.font = `600 ${H * 0.058}px sans-serif`; for (let k = 0; k < 11; k++) { g.fillText(`${k + 7}`, W * 0.14, H * (0.2 + k * 0.073)); g.fillText(['05　25　45', '10　30　50'][k % 2], W * 0.6, H * (0.2 + k * 0.073)); } g.fillRect(W * 0.26, H * 0.16, 2, H * 0.8); };
  for (const [s, yaw] of [[1, 0], [-1, Math.PI]]) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.285, 40), new THREE.MeshStandardMaterial({ map: stationCanvasTexture(round, 512, 1, 1), roughness: 0.5 }));
    face.position.set(post[0], 2.55, post[2] + s * 0.028); face.rotation.y = yaw; plaza.add(face);
    panel([0.44, 0.68], 512, table, [post[0], 1.5, post[2] + s * 0.024], yaw);
  }
  // 車止め。歩道の縁に並べ、横断歩道とバス停の前は空ける
  const posts = [], caps = [];
  for (let x = 599.5; x < 675; x += 2.4) if (Math.abs(x - 627) > 2.2 && Math.abs(x - 653.5) > 4) {
    posts.push(new THREE.CylinderGeometry(0.055, 0.065, 0.78, 16).translate(x, 0.39, -16.55), new THREE.SphereGeometry(0.058, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, 0.78, -16.55));
    caps.push(new THREE.CylinderGeometry(0.0605, 0.0605, 0.07, 16).translate(x, 0.66, -16.55));
  }
  stationMesh(plaza, stationMerge(posts), [0, 0, 0], 'steel', 0x3a4245);
  stationMesh(plaza, stationMerge(caps), [0, 0, 0], 'paint', 0xe8e4d4);
}

// 広場と道路の外周の、見えない当たり判定。[x0, x1, z0, z1]
function stationCityBounds(context, plaza) {
  const { THREE } = Metaroom, { x: [west, east], north } = STATION_SQUARE, { x: [w, e], south } = STATION_CITY_ROAD;
  const hidden = new THREE.MeshBasicMaterial({ visible: false });
  for (const [x0, x1, z0, z1] of [[w, e, north - 0.4, north], [w - 0.4, w, north, south], [e, e + 0.4, north, south], [w, 589, south, south + 0.4], [685, e, south, south + 0.4], [589, west, -12.4, -11], [east, 685, -12.4, -11],
    [west - 0.4, west, -11, 36], [east, east + 0.4, -11, 36], [west, 615, 35.2, 36], [659, east, 35.2, 36], [614.6, 615, 36, 58], [659, 659.4, 36, 58], [615, 659, 58, 58.4]]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 5, z1 - z0), hidden);
    wall.position.set((x0 + x1) / 2, 2.4, (z0 + z1) / 2);
    plaza.add(wall);
    context.objects.addCollider(wall, { top: false });
  }
}

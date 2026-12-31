// 米田駅のほかの地下駅。川端（M01）・米田温泉（M02）は、急行の窓から見えるだけで、各停なら降りられる。
// どちらも同じ組み立てで、色と絵だけを変える。市役所前（M04）は、岬公園駅の東で線路が下った先にある（ホームは city-platform.js）。
// 光源は置かず、壁・灯・駅名標が自ら光る。人を照らすのは、止まった電車の灯（train.js の platformLight）。

const STATION_PASSING = Object.freeze({
  // stop は STATION_LINE_STOPS の番号、x は止まった電車の1両目の中央
  stops: [{ stop: 0, x: 182 }, { stop: 1, x: 245 }],
  city: { stop: 3, x: STATION_CITY.x },
  west: 30.5,    // ホームの、x から西の端まで（2両分）
  east: 11,      // 東の端まで
  back: -30.2,   // 奥の壁
  top: 3.5       // 天井の下面（ホームの床から）
});
const stationPlatformSpan = ({ x }) => [x - STATION_PASSING.west, x + STATION_PASSING.east];
// x に止まった電車の、扉の中心（西から）
const stationDoorSpots = (x) => [-STATION_TRAIN_CAR.pitch, 0].flatMap((car) => STATION_TRAIN.doors.map((at) => x + car + at));
const stationPassingGaps = () => STATION_PASSING.stops.map(stationPlatformSpan);

function* stationBuildPassingStations(context) {
  const { THREE } = Metaroom;
  const { scene } = context.render, { eastX } = PLATFORM_TRACK;
  for (const place of STATION_PASSING.stops) { stationUndergroundStop(context, scene, place, 0); yield; }

  const city = new THREE.Group();
  city.name = 'city';
  context.register('room', STATION_CITY.room, { group: city });
  scene.add(city);
  stationBuildCityPlatform(context, city, stationTrackY(STATION_CITY.x));
  yield;
  stationBuildCityTunnel(context);
  yield;
  for (const exit of STATION_CITY_EXITS) { stationBuildCityExit(context, city, exit); yield; }
  yield* stationBuildCitySquare(context, city);
  yield;

  // 幕。トンネルの先の、まだ見せない所を隠す。覗く位置 [透け始め, 透け終わり] で消える
  const { bed, mouthZ0, mouthZ1, mouthTop, trackZ } = PLATFORM_TRACK;
  const curtain = (x, yaw, opacity) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(mouthZ1 - mouthZ0 + 0.4, mouthTop - bed), new THREE.MeshBasicMaterial({ color: 0x050506, transparent: true, fog: false }));
    mesh.position.set(x, (mouthTop + bed) / 2 + stationTrackY(x), trackZ);
    mesh.rotation.y = yaw;
    mesh.renderOrder = 2;
    scene.add(mesh);
    return { mesh, opacity };
  };
  const { smoothstep } = THREE.MathUtils, { border } = STATION_MISAKI, { mouth, border: deep } = STATION_CITY;
  const curtains = [
    curtain(eastX - 1, -Math.PI / 2, (x) => 1 - smoothstep(x, border + 5, border + 50)), // 東の口は、近づくまで外の光が見えない
    curtain(STATION_TRIAL.halt, Math.PI / 2, (x) => Number(x > border)),                  // 岬公園駅からは、米田駅のホームが見えない
    curtain(mouth + 40, -Math.PI / 2, (x) => 1 - smoothstep(x, mouth - 30, mouth + 25)),  // 市役所前へ下るトンネルの奥。描く距離の端で、空が見えないようにする
    curtain(deep + 5, -Math.PI / 2, (x) => 1 - smoothstep(x, mouth, deep - 15)),          // 市役所前駅の灯
    curtain(mouth + 3, Math.PI / 2, (x) => smoothstep(x, mouth + 25, deep - 5))           // 市役所前駅からは、外が見えない
  ];
  context.hooks.on('frame', (_dt, camera) => {
    for (const { mesh, opacity } of curtains) {
      mesh.material.opacity = opacity(camera.position.x);
      mesh.visible = mesh.material.opacity > 0;
    }
  }, { active: () => false });
}

// 地下駅1つ。parent に、床の高さ y で組み立てる
function stationUndergroundStop(context, parent, place, y) {
  const { THREE } = Metaroom, o = context.objects;
  const { stop, x } = place, { back, top } = STATION_PASSING;
  const { edge, bed, mouthZ1, mouthTop } = PLATFORM_TRACK;
  const [x0, x1] = stationPlatformSpan(place), width = x1 - x0, cx = (x0 + x1) / 2;
  const glowing = (size, [px, py, pz], surface, color, glow, extra = {}) => {
    const { material } = o.addBox({ size, position: [px, y + py, pz], surface, color, parent, ...extra });
    material.emissive.set(color);
    material.emissiveIntensity = glow;
    if (material.map) material.emissiveMap = material.map;
  };
  const add = (mesh, position, yaw = 0) => {
    mesh.position.set(position[0], y + position[1], position[2]);
    mesh.rotation.y = yaw;
    parent.add(mesh);
  };
  const thin = { collider: false };
  const front = edge + 0.05, depth = back - front, middle = (front + back) / 2;
  // 床・奥の壁・両端の壁・天井・線路側の垂れ壁
  glowing([width, -bed, depth], [cx, bed / 2, middle], 'floorTile', 0xb9b4a8, 0.16);
  glowing([width, 0.012, 0.4], [cx, 0.006, front + 0.55], 'tactileBars', 0xe3b21c, 0.3, thin);
  glowing([width, top - 1.15, 0.2], [cx, (top + 1.15) / 2, back + 0.1], 'tile', 0xe9e4d6, 0.3);
  glowing([width - 0.02, 1.15, 0.22], [cx, 0.575, back + 0.1], 'tile', STATION_LINE.color, 0.3);
  for (const end of [x0 + 0.1, x1 - 0.1]) glowing([0.2, top, depth], [end, top / 2, middle], 'tile', 0xe9e4d6, 0.2);
  glowing([width, 0.2, back - mouthZ1], [cx, top + 0.1, (back + mouthZ1) / 2 + 0.2], 'ceiling', 0xb8b4aa, 0.15);
  glowing([width, mouthTop + 0.2 - top, 0.2], [cx, (mouthTop + 0.2 + top) / 2, mouthZ1 + 0.1], 'concrete', 0x8d8b84, 0.05);
  for (let k = 0; k < 11; k += 1) stationLamp({ ...context, render: { scene: parent } }, [x0 + 2.3 + k * 3.7, y + top, -33], { size: [1.7, 0.05, 0.2], light: false });

  stationStopFence(context, parent, place, y);

  // 柱。路線の色の帯を巻く
  for (const dx of [-24.2, -16.4, -8.6, 3.4]) {
    glowing([0.5, top, 0.5], [x + dx, top / 2, -32.6], 'tile', 0xd9d4c4, 0.22);
    glowing([0.54, 0.3, 0.54], [x + dx, 1.9, -32.6], 'tile', STATION_LINE.color, 0.35, thin);
  }
  // 駅名標、名所の絵、ベンチ
  for (const dx of [-23, -6, 6]) add(stationNameFace(stop, 'south', 3, 0.85), [x + dx, 1.95, back - 0.012], Math.PI);
  for (const dx of [-14.5, 0]) {
    glowing([3.2, 2.22, 0.06], [x + dx, 1.85, back - 0.03], 'steel', 0x8b9294, 0.1, thin);
    const map = stationShared(`名所${stop}`, () => stationCanvasTexture((g, W, H) => {
      g.scale(W / 330, H / 226);
      g.fillStyle = '#d6ecf5'; g.fillRect(0, 0, 330, 226);
      stationSpotPicture(g, STATION_LINE_STOPS[stop].draw);
    }, 1024, 3.08, 2.1));
    add(new THREE.Mesh(new THREE.PlaneGeometry(3.08, 2.1), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.5 })), [x + dx, 1.85, back - 0.064], Math.PI);
  }
  for (const dx of [-20, -11, 3.4, 8.6]) o.addModel('models/bench', { width: 1.6, position: [x + dx, y, back - 0.6], rotationY: Math.PI, seat: true, parent });

  const door = x - 3.1;
  // 出口。営業を終えて、シャッターが下りている
  glowing([1.9, 2.3, 0.05], [door, 1.15, back - 0.025], 'steel', 0x7f888a, 0.14, thin);
  for (let k = 1; k < 15; k += 1) glowing([1.8, 0.025, 0.02], [door, k * 0.15, back - 0.06], 'steel', 0x596164, 0.1, thin);
  for (const side of [-1, 1]) glowing([0.1, 2.4, 0.15], [door + side * 0.98, 1.2, back - 0.065], 'steel', 0x3f4648, 0.1, thin);
  const label = (value, w, h, back_, ink, at) => {
    const map = stationShared(`札${value}`, () => stationCanvasTexture((g, W, H) => {
      g.fillStyle = back_; g.fillRect(0, 0, W, H);
      g.fillStyle = ink; g.font = `700 ${Math.round(H * 0.6)}px ${STATION_LCD.font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(value, W / 2, H * 0.54, W * 0.9);
    }, 512, w, h));
    add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.5 })), at, Math.PI);
  };
  glowing([2.06, 0.4, 0.14], [door, 2.6, back - 0.07], 'steel', 0x3f4648, 0.1, thin);
  label('出口  Exit', 1.9, 0.32, '#f2c230', '#17211d', [door, 2.6, back - 0.144]);
  label('本日の営業は終了', 1.0, 0.2, '#f7f6f0', '#a3231a', [door, 1.5, back - 0.074]);
}

// 市役所前の、開いている出口。開口の上の壁・枠・行き先の表示
// sign は、行き先の表示の [高さ, 壁からの張り出し]
function stationCityDoorway(parent, glowing, [x, y, back], top, exit, [at, out] = [2.9, 0]) {
  const { THREE } = Metaroom, w = STATION_CITY_EXIT.width, h = 2.4, thin = { collider: false }, steel = 0x6f6a78;
  glowing([w, top - h, 0.2], [x, (top + h) / 2, back + 0.1], 'tile', 0xe9e4d6, 0.3);
  // 両側と上を巻く枠。通路を狭めないよう、内側へは12 mmだけ出す
  for (const side of [-1, 1]) {
    glowing([0.012, h, 0.23], [x + side * (w / 2 - 0.006), h / 2, back + 0.085], 'steel', steel, 0.16, thin);
    glowing([0.12, h + 0.12, 0.045], [x + side * (w / 2 + 0.06), (h + 0.12) / 2, back - 0.02], 'steel', steel, 0.2, thin);
  }
  glowing([w, 0.012, 0.26], [x, h - 0.006, back + 0.1], 'steel', steel, 0.16, thin);
  glowing([w, 0.12, 0.045], [x, h + 0.06, back - 0.02], 'steel', steel, 0.2, thin);
  glowing([w, 0.008, 0.24], [x, 0.004, back + 0.1], 'steel', 0x8b9294, 0.12, thin); // くつずり
  // 表示。ホームへ張り出した箱の、正面に書く
  const wide = 3.1, tall = 0.56;
  glowing([wide + 0.08, tall + 0.08, 0.16 + out], [x, at, back - 0.08 - out / 2], 'steel', 0x3f4648, 0.12, thin);
  const map = stationCityExitMap('↑', wide, tall, exit);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.5 }));
  face.position.set(x, y + at, back - 0.164 - out);
  face.rotation.y = Math.PI;
  parent.add(face);
}

// 出口の表示の絵。arrow は、進む向きの矢印
function stationCityExitMap(arrow, wide, tall, { no, guide }) {
  return stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#f2c230'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#17211d'; g.fillRect(W * 0.015, H * 0.09, H * 0.82, H * 0.82);
    stationCityText(g, arrow, W * 0.015 + H * 0.41, H * 0.52, H * 0.68, '#f2c230', 'center');
    stationCityText(g, `出口 ${no}`, W * 0.185, H * 0.36, H * 0.46, '#17211d', 'left', W * 0.255);
    stationCityText(g, 'Exit', W * 0.2, H * 0.79, H * 0.26, '#17211d');
    g.fillRect(W * 0.455, H * 0.14, W * 0.004, H * 0.72);
    stationCityText(g, guide[0], W * 0.485, H * 0.31, H * 0.34, '#17211d');
    stationCityText(g, guide[1], W * 0.485, H * 0.71, H * 0.34, '#17211d');
  }, 1024, wide, tall);
}

// ホームの柵。扉の所は空け、可動柵（platform-track.js）を置く
function stationStopFence(context, parent, place, y) {
  const { THREE } = Metaroom, z = PLATFORM_TRACK.edge + 0.14, posts = [];
  const [x0, x1] = stationPlatformSpan(place), half = 0.75;
  const doors = stationDoorSpots(place.x);
  for (const [from, to] of [x0 + 0.2, ...doors, x1 - 0.2].slice(0, -1).map((from, k, line) => [from + (k ? half : 0), k < doors.length ? line[k + 1] - half : x1 - 0.2])) {
    for (const h of [0.09, 0.97]) context.objects.addBox({ size: [to - from, 0.06, 0.08], position: [(from + to) / 2, y + h, z], surface: 'steel', color: 0xb9bcc0, parent });
    const n = Math.round((to - from) / 0.25);
    for (let k = 0; k <= n; k += 1) posts.push([from + (to - from) * k / n, y + 0.47, z]);
  }
  const mesh = new THREE.InstancedMesh(...stationFinished(new THREE.BoxGeometry(0.04, 0.94, 0.04), stationFinish(0xb9bcc0, 0.35, 0.7)), posts.length);
  posts.forEach((at, k) => mesh.setMatrixAt(k, new THREE.Matrix4().setPosition(...at)));
  parent.add(mesh);
}

// 岬公園駅の東の、下り勾配の線路とトンネル。奥の壁まで続く
function stationBuildCityTunnel(context) {
  const { THREE, surfaceMesh } = Metaroom, { scene } = context.render;
  const { bed, mouthZ0, mouthZ1, mouthTop, trackZ } = PLATFORM_TRACK, { slope: [start], mouth, end } = STATION_CITY;
  // 線路の高さに沿って曲げた、長い箱
  const bent = ([from, to], [z0, z1], [y0, y1], surface, color) => {
    const n = Math.ceil((to - from) / 3), geometry = new THREE.BoxGeometry(to - from, y1 - y0, z1 - z0, n, 1, 1).translate((from + to) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const { position, normal, uv } = geometry.attributes;
    for (let k = 0; k < position.count; k += 1) {
      const [px, py, pz] = [position.getX(k), position.getY(k), position.getZ(k)];
      uv.setXY(k, Math.abs(normal.getX(k)) > 0.5 ? pz : px, Math.abs(normal.getY(k)) > 0.5 ? pz : py);
      position.setY(k, py + stationTrackY(px));
    }
    geometry.computeVertexNormals();
    geometry.userData.metricUV = true; // 模様を、長さによらず同じ細かさで敷く
    scene.add(surfaceMesh(geometry, surface, { color }));
  };
  bent([start, end], [-40.8, -34.6], [bed - 1.2, bed], 'gravel', 0x6f6c66);
  for (const dz of [-0.75, 0.75]) bent([start, end], [trackZ + dz - 0.05, trackZ + dz + 0.05], [-0.99, -0.84], 'steel', 0xb8bcc0);
  const tie = surfaceMesh(new THREE.BoxGeometry(0.22, 0.12, 2.6), 'wood', { color: 0xa07a52 });
  const ties = new THREE.InstancedMesh(tie.geometry, tie.material, end - start);
  for (let k = 0; k < end - start; k += 1) ties.setMatrixAt(k, new THREE.Matrix4().setPosition(start + 0.5 + k, -1.05 + stationTrackY(start + 0.5 + k), trackZ));
  scene.add(ties);
  const from = mouth + 0.02, { x: [x0, x1] } = STATION_VAULT, high = [bed, mouthTop + 0.2];
  for (const span of [[from, x0 - 0.06], [x1 + 0.06, end]]) { // 駅では、丸天井に代わる。端の壁の面と重ねない
    bent(span, [mouthZ0 - 0.2, mouthZ0], high, 'concrete', 0x8d8b84);
    bent(span, [mouthZ1, mouthZ1 + 0.2], high, 'concrete', 0x8d8b84);
    bent(span, [mouthZ0, mouthZ1], [mouthTop, mouthTop + 0.2], 'ceiling', 0x77756f);
  }
  bent([end, end + 0.2], [mouthZ0 - 0.2, mouthZ1 + 0.2], high, 'plaster', 0x111113);
  // 壁に沿うケーブルと受け金具。窓から、線路が下っていくのが分かる
  for (const [z, way, to] of [[mouthZ0, 1, x0], [mouthZ1, -1, x0]]) {
    for (const [y, color] of [[0.75, 0x22262a], [1.0, 0x8a3b2a], [1.25, 0x22262a]]) bent([from, to], [z + way * 0.07, z + way * 0.13].sort((a, b) => a - b), [y - 0.03, y + 0.03], 'plaster', color);
    const count = Math.floor((to - from) / 4), arms = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.74, 0.07), new THREE.MeshStandardMaterial({ color: 0x9aa0a0, metalness: 0.6, roughness: 0.4 }), count);
    for (let k = 0; k < count; k += 1) arms.setMatrixAt(k, new THREE.Matrix4().setPosition(from + 2 + k * 4, 1 + stationTrackY(from + 2 + k * 4), z + way * 0.035));
    scene.add(arms);
  }
  stationBuildDepthMarks(context, from, x0 - 0.1);
  stationGradePost(context, STATION_CITY.slope[0] + STATION_CITY.ease / 2);
  for (let x = mouth + 12; x < x0; x += 13) stationLamp(context, [x, mouthTop + stationTrackY(x) + 0.02, trackZ], { size: [1.4, 0.05, 0.14], color: 0xdfe9e4, light: false });
}

// 勾配標。線路の南の脇に立つ、白い柱と腕木。腕木は、勾配の向きへ下がる
function stationGradePost(context, x) {
  const { THREE } = Metaroom, { trackZ } = PLATFORM_TRACK, { slope: [from, to], ease, depth } = STATION_CITY;
  const post = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: 0xf2f1ea, roughness: 0.6 });
  const board = (w, h, draw) => {
    const map = stationCanvasTexture((g, W, H) => {
      g.fillStyle = '#f2f1ea'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#15181a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(H * 0.8)}px ${STATION_LCD.font}`;
      draw(g, W, H);
    }, 256, w, h);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.6 });
  };
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 0.12), white);
  pole.position.y = 0.75;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.24, 0.05), board(0.72, 0.24, (g, W, H) => g.fillText(Math.round(depth / (to - from - ease) * 1000), W / 2, H * 0.54)));
  arm.position.set(0.36, 1.25, -0.09);
  arm.rotation.z = -0.3;
  post.add(pole, arm);
  post.position.set(x, -1.1 + stationTrackY(x), trackZ + 2.35);
  post.rotation.y = -Math.PI / 2; // 岬公園駅から来る電車へ向ける
  context.render.scene.add(post);
}

// 夜明けの駅前。地下通路の階段を上がった所にある。地面の高さは STATION_SURFACE.top。
// 階段の出口は西を向く。広場の先（西）に南北の通りがあり、通りの向こうと、広場の北・南・東を建物が囲む。
// 時刻は、脱出するまで夜中の 1:10 とする。地下通路に入ると 5:30 になり、出口に着いた人の画面で 6:20 まで約70秒かけて進む
// （stationNow を daylight プラグインが読む）。

const STATION_NIGHT = 70; // 始まりの時刻（1:10）。0時からの分
const STATION_DAWN = { minutes: STATION_NIGHT }; // 今の時刻。0時からの分
const STATION_MORNING = 380; // 脱出した後の時刻（6:20）
// 屋外の場所ごとの、朝の光の [位置, 向ける先]
const STATION_SUNS = Object.freeze({
  station: [[60, 26, -34], [-40, STATION_SURFACE.top, -52]],
  city: [[690, 46, -50], [637, 0, 20]], // 市役所の正面（北向き）に当てる
  misaki: [[420, 34, 10], [330, 0, -60]] // 灯台と返信灯の、ホームから見える側に当てる
});
// 岬公園の月の位置（海の上の、灯台の左）。夜の光は、ここから差す
const STATION_MOON = Object.freeze([278, 39, -121]);
// 夜の度合い。夜中は1、朝は0
const stationNightLevel = () => 1 - Metaroom.THREE.MathUtils.smoothstep(STATION_DAWN.minutes, 300, STATION_MORNING);
// 岬公園の夜の暗さにする度合い。トンネルの中で少しずつ変え、口から外が見える前に終える
function stationMisakiDark(x) {
  const { smoothstep } = Metaroom.THREE.MathUtils;
  return smoothstep(x, 205, 245) * (1 - smoothstep(x, 410, 470));
}
// 岬公園の月と朝日が届く度合い。口を出てから強め、手前の地下駅（米田温泉）には当てない
function stationMisakiOpen(x) {
  const { smoothstep } = Metaroom.THREE.MathUtils;
  return smoothstep(x, STATION_MISAKI.mouth + 3, 286) * (1 - smoothstep(x, 380, STATION_CITY.mouth));
}
function stationNow() {
  return new Date(2026, 11, 28, 0, Math.floor(STATION_DAWN.minutes));
}

function stationBuildOutside(context) {
  const { THREE } = Metaroom;
  const o = context.objects;
  const { top, west, z: exitZ } = STATION_SURFACE;
  const before = new Set(context.render.scene.children);
  const slab = (x0, x1, z0, z1, surface, color, y = top) => o.addBox({ size: [x1 - x0, 0.2, z1 - z0], position: [(x0 + x1) / 2, y - 0.1, (z0 + z1) / 2], surface, color });

  // 広場。階段の口（x -22.32〜-16）を空ける
  const surface = 'floorTile', color = 0xb9b3a6;
  const mouth = { x0: west, x1: -16, z0: exitZ - 1.5, z1: exitZ + 1.5 };
  slab(-48, mouth.x0, -84, -18, surface, color);
  slab(mouth.x1, 24, -84, -18, surface, color);
  slab(mouth.x0, mouth.x1, -84, mouth.z0, surface, color);
  slab(mouth.x0, mouth.x1, mouth.z1, -18, surface, color);
  // 通りと、向こう側の歩道
  slab(-58, -48, -120, 20, 'asphalt', 0x4a4c50, top - 0.12);
  slab(-64, -58, -120, 20, 'floorTile', 0xa9a498);
  for (let z = -116; z < 18; z += 6) o.addBox({ size: [0.14, 0.012, 3], position: [-53, top - 0.114, z], color: 0xe9e6da, collider: false });
  for (const x of [-48.12, -57.88]) o.addBox({ size: [0.2, 0.22, 139.9], position: [x, top - 0.1, -50], surface: 'concrete', color: 0xcdc9bd });
  for (let k = 0; k < 7; k++) o.addBox({ size: [0.9, 0.012, 3.4], position: [-49.3 - k * 1.25, top - 0.113, -39], color: 0xe9e6da, collider: false }); // 横断歩道
  // 点字の帯。出口から通りまで
  o.addBox({ size: [23.4, 0.02, 0.5], position: [-35.6, top + 0.01, exitZ + 2.6], surface: 'tactileBars', collider: false });

  // 路肩の線・舗装の継ぎ当て・広場の石の帯
  const paint = (x, z, w, d, color, y = top) => ({ size: [w, 0.012, d], at: [x, y + 0.002, z], color });
  const road = top - 0.12;
  stationBoxes(context.render.scene, [
    ...[-48.75, -57.25].map((x) => paint(x, -50, 0.14, 139, 0xd9d6ca, road)),
    paint(-55.4, -61, 1.5, 4.2, 0x44464a, road), paint(-50.6, -47.5, 1.2, 6.4, 0x454749, road), paint(-55.1, -33, 1.7, 2.6, 0x434548, road),
    paint(-54.3, -39 + 3.2, 5.4, 0.4, 0xe0ddd0, road),
    ...[-78, -70, -36, -28].map((z) => paint(-12, z, 71.6, 0.36, 0x857a6c)),
    ...[-45, -30.2].flatMap((x) => [paint(x, -74, 0.36, 7.6, 0x857a6c), paint(x, -32, 0.36, 7.6, 0x857a6c)])
  ]);
  for (const [x, z, y] of [[-52, -57, road], [-54.6, -44, road], [-34, -49, top], [-20, -62, top]]) stationRod(context.render.scene, [0.33, 0.33, 0.016], [x, y + 0.003, z], 'metal', 0x4a4b4a, null, 32);
  stationPowerLine(context.render.scene, -58.7, top, [-112, -89, -66, -43, -20, 3]);

  stationExitRoof(context, mouth);
  const lit = stationTown(context);
  stationMonument(context, [-40.5, top, exitZ]);
  for (const [x, z, size] of [[-33, -61, 1.1], [-41, -64, 1.25], [-33, -44.5, 1], [-41, -42, 1.2], [-26, -66, 0.95], [-26, -40, 1.05], [-8, -62, 1.2], [-6, -44, 1.1]]) stationTree(context, [x, top, z], size);
  for (const [x, z, yaw] of [[-37, -59.2, 0], [-37, -46, Math.PI]]) o.addModel('models/bench', { width: 1.6, position: [x, top, z], rotationY: yaw, seat: true });

  // 街灯。明るくなると消える
  const lamps = stationStreetLamps(context.render.scene, [[-30, -57.5], [-30, -47.7], [-45.5, -57.5], [-45.5, -47.7], [-45.5, -72], [-45.5, -30], [-60.5, -52], [-60.5, -75], [-60.5, -30]], top);

  // 地下では見えないため描かない
  const outdoors = context.render.scene.children.filter((object) => !before.has(object) && !object.isLight);

  // 朝の光。東（駅の側）の低い所から差す。地下では強さを0にする
  const sun = new THREE.DirectionalLight(0xffc58a, 0);
  context.render.scene.add(sun, sun.target);
  const dawnColor = new THREE.Color(0xffc58a), misakiColor = new THREE.Color(0xffdcb4), moonColor = new THREE.Color(0x9fbcff);
  const shade = stationNightAmbient(context);
  const light = () => {
    const { x = 0, y = 0, z = 0 } = context.player?.group.position ?? {};
    const city = x > STATION_CITY.border;
    const outside = city ? y > -1.5 : y > 3.2;
    const open = stationMisakiOpen(x), night = stationNightLevel();
    const [from, target] = city ? STATION_SUNS.city : open ? STATION_SUNS.misaki : STATION_SUNS.station;
    sun.position.set(...(open && night > 0.5 ? STATION_MOON : from));
    sun.target.position.set(...target);
    sun.color.copy(!open ? dawnColor : night > 0.5 ? moonColor : misakiColor);
    shade(stationMisakiDark(x) * night);
    const seen = !city && (y > 0.1 || (x < 5 && z < -50.5)); // 階段の下の通路から先
    for (const object of outdoors) object.visible = seen;
    const day = THREE.MathUtils.smoothstep(STATION_DAWN.minutes, 330, STATION_MORNING);
    if (open) sun.intensity = open * (night > 0.5 ? (night - 0.5) * 0.9 : (0.5 - night) * 1.8);
    else sun.intensity = outside ? 0.15 + day * 1.9 : 0;
    lamps.emissiveIntensity = 2 * (1 - THREE.MathUtils.smoothstep(STATION_DAWN.minutes, 352, 366));
    for (const material of lit) material.emissiveIntensity = 0.75 - day * 0.5;
  };
  let started = false;
  context.hooks.on('simulation:tick', (dt = 0) => {
    const { x = 0, y = 0, z = 0 } = context.player?.group.position ?? {};
    if (context.player) {
      const cleared = stationCleared({ object: context.entities.get }), { minutes } = STATION_DAWN;
      // 脱出した後の続きから始めた人と、脱出した後に電車で出かけた人は、朝とする。岬公園にいる間に変わる場合は、少しずつ進める
      if (cleared && minutes < STATION_MORNING && (!started || x > 60))
        STATION_DAWN.minutes = started && stationMisakiDark(x) ? Math.min(STATION_MORNING, minutes + dt * 20) : STATION_MORNING;
      else if (x < 5 && z < -50.5) STATION_DAWN.minutes = Math.max(330, minutes); // 階段の下の通路。空はまだ見えない
      started = true;
    }
    if (x > STATION_CITY.border) { // 市役所前では朝の続き。8:00 までは1秒で1分、その後は実際の速さで進む
      if (y > -1.5) STATION_DAWN.minutes = Math.max(400, STATION_DAWN.minutes) + dt * (STATION_DAWN.minutes < 480 ? 1 : 1 / 60);
    } else if (y > top - 0.5 && STATION_DAWN.minutes < STATION_MORNING) STATION_DAWN.minutes = Math.min(STATION_MORNING, STATION_DAWN.minutes + dt * 50 / 70);
    light();
  });
  light();
}

// 全体を照らす光（本体の app.lights）を、夜の屋外にいる間だけ暗い青にする。amount は 0（元のまま）〜1（夜）
function stationNightAmbient(context) {
  const { THREE } = Metaroom, { hemisphere, directional } = context.render.lights;
  const looks = [[hemisphere, 'color', 0x86a6f0], [hemisphere, 'groundColor', 0x2c3a58], [directional, 'color', 0x9fbcff]]
    .map(([light, key, night]) => ({ color: light[key], day: light[key].clone(), night: new THREE.Color(night) }));
  const levels = [[hemisphere, 0.2], [directional, 0.1]].map(([light, night]) => ({ light, day: light.intensity, night: light.intensity * night }));
  let last = 0;
  return (amount) => {
    if (amount === last) return;
    last = amount;
    for (const { color, day, night } of looks) color.lerpColors(day, night, amount);
    for (const { light, day, night } of levels) light.intensity = day + (night - day) * amount;
  };
}

// 階段の出口の上屋。腰壁・ガラス・柱・屋根と、出口の名前
function stationExitRoof(context, { x0, x1, z0, z1 }) {
  const { THREE } = Metaroom;
  const o = context.objects;
  const { top } = STATION_SURFACE;
  const w = x1 - x0, x = (x0 + x1) / 2;
  const frame = 0x2f5d50;
  const glass = new THREE.MeshStandardMaterial({ color: 0xcfe6e6, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const pane = (width, height, at, yaw) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), glass);
    mesh.position.set(...at);
    mesh.rotation.y = yaw;
    context.render.scene.add(mesh);
  };
  for (const z of [z0 - 0.1, z1 + 0.1]) {
    o.addBox({ size: [w, 1.0, 0.2], position: [x, top + 0.5, z], surface: 'tile', color: 0xcfcabb });
    o.addBox({ size: [w, 0.06, 0.24], position: [x, top + 1.03, z], surface: 'steel', color: frame });
    pane(w, 1.8, [x, top + 1.96, z], 0);
    for (const px of [x0 + 0.06, x, x1 - 0.06]) o.addBox({ size: [0.12, 1.84, 0.12], position: [px, top + 1.98, z], surface: 'steel', color: frame });
  }
  o.addBox({ size: [0.2, 1.0, z1 - z0], position: [x1 + 0.1, top + 0.5, (z0 + z1) / 2], surface: 'tile', color: 0xcfcabb });
  pane(z1 - z0, 1.9, [x1 + 0.1, top + 1.95, (z0 + z1) / 2], Math.PI / 2);
  o.addBox({ size: [w + 1.6, 0.16, z1 - z0 + 1.5], position: [x - 0.2, top + 2.98, (z0 + z1) / 2], surface: 'steel', color: 0x3a4a45 });
  // 看板。通り側（西）と、階段を上る人の側（東向き）
  const face = x0 - 0.98;
  o.addBox({ size: [0.12, 0.5, z1 - z0 + 1.4], position: [face - 0.02, top + 3.28, (z0 + z1) / 2], surface: 'steel', color: frame });
  const map = stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#f7f6f0'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#2f5d50'; g.fillRect(0, 0, H * 1.05, H); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${Math.round(H * 0.7)}px sans-serif`; g.fillText('1', H * 0.52, H * 0.54);
    g.fillStyle = '#17211d'; g.textAlign = 'left'; g.font = `700 ${Math.round(H * 0.5)}px "Yu Gothic", sans-serif`; g.fillText('米田駅', H * 1.4, H * 0.53);
    g.font = `600 ${Math.round(H * 0.26)}px sans-serif`; g.fillText('Meta Station', H * 3.3, H * 0.56);
  }, 1024, 3.6, 0.42);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.42), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.6 }));
  sign.position.set(face - 0.09, top + 3.28, (z0 + z1) / 2);
  sign.rotation.y = -Math.PI / 2;
  context.render.scene.add(sign);
  stationLamp(context, [x0 + 2.4, top + 2.9, (z0 + z1) / 2], { size: [2.2, 0.06, 0.2], intensity: 3, distance: 9 });
}

// 街並み。広場の四方を建物で囲む。光る材質の一覧を返す
function stationTown(context) {
  const { top } = STATION_SURFACE;
  const facades = stationFacades([
    { shop: '喫茶 ともしび', wall: '#8d5a3f', trim: '#e9d9b8', sign: '#4a2a18', floors: 3 },
    { shop: '米田書店', wall: '#d8d0bd', trim: '#5e6f66', sign: '#2f5d50', floors: 4 },
    { shop: '花と緑の店', wall: '#b9c0b0', trim: '#f3efe2', sign: '#5a7d4a', floors: 3 },
    { shop: '時計・めがね', wall: '#74808a', trim: '#dfe5e8', sign: '#23355c', floors: 5 },
    { shop: 'ベーカリー 朝日', wall: '#caa67c', trim: '#fff3dc', sign: '#a9352a', floors: 3, bakery: true },
    { shop: '駅前旅館', wall: '#6b5444', trim: '#d9c7a4', sign: '#2b211a', floors: 4 }
  ]);
  const place = { parent: context.render.scene, details: [] };
  const building = (kind, [x, z], yaw) => stationBuilding(context, place, facades[kind], [x, top, z], yaw);
  [2, 5, 1, 0, 4, 3, 2, 5, 1].forEach((kind, i) => building(kind, [-64, -100 + i * 11.4], Math.PI / 2)); // 通りの向こう
  [3, 1, 2, 5, 0, 3].forEach((kind, i) => building(kind, [-42 + i * 11.4, -84], 0));                      // 北
  [5, 4, 3, 1, 2, 0].forEach((kind, i) => building(kind, [-42 + i * 11.4, -18], Math.PI));                 // 南
  [1, 0, 3, 5, 2].forEach((kind, i) => building(kind, [24, -74 + i * 11.4], -Math.PI / 2));               // 東
  const far = stationTowers(place, [[-86, -96, 26, 12], [-88, -70, 19, 14], [-84, -48, 31, 11], [-90, -28, 22, 15], [-85, -8, 27, 12], [-30, -104, 24, 14], [-4, -102, 32, 12], [18, -100, 20, 14], [-24, 4, 23, 13], [6, 6, 29, 12], [44, -70, 25, 13], [46, -36, 21, 15]], top);
  stationBoxes(place.parent, place.details);
  return [...facades.map(({ material }) => material), far];
}

// 駅名の碑。記念撮影の背景になる
function stationMonument(context, [x, y, z]) {
  const { THREE } = Metaroom;
  const o = context.objects;
  o.addBox({ size: [0.9, 0.35, 4.6], position: [x, y + 0.175, z], surface: 'concrete', color: 0x8f8b80 });
  o.addBox({ size: [0.32, 1.35, 4.0], position: [x, y + 1.02, z], surface: 'concrete', color: 0x4d4a45 });
  const map = stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#4b4843'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#e8d5a4'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${Math.round(H * 0.52)}px "Yu Mincho", serif`; g.fillText('米 田 駅', W / 2, H * 0.42);
    g.font = `600 ${Math.round(H * 0.14)}px "Yu Mincho", serif`; g.fillText('M E T A', W / 2, H * 0.83);
  }, 1024, 3.8, 1.2);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.2), new THREE.MeshStandardMaterial({ map, roughness: 0.55, metalness: 0.15 }));
  face.position.set(x + 0.17, y + 1.03, z);
  face.rotation.y = Math.PI / 2;
  context.render.scene.add(face);
}

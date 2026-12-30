// 岬公園駅へ向かう途中で通過する、川端（M01）と米田温泉（M02）。南の窓から、明かりのともったホームが見える。
// 電車は止まらず、降りられない。光源は置かず、壁・灯・駅名標が自ら光る。
// トンネルの両端を隠す幕も、ここで置く。

const STATION_PASSING = Object.freeze({
  stops: [{ stop: 0, x: 165, tile: 0x6f9fae }, { stop: 1, x: 245, tile: 0xb98a63 }], // stop は STATION_LINE_STOPS の番号
  half: 10,      // ホームの長さの半分
  back: -32.2,   // 奥の壁
  top: 3.5       // 天井の下面
});
const stationPassingGaps = () => STATION_PASSING.stops.map(({ x }) => [x - STATION_PASSING.half, x + STATION_PASSING.half]);

function stationBuildPassingStations(context) {
  const { THREE, surfaceMesh } = Metaroom;
  const { edge, bed, mouthZ1, mouthTop, eastX, mouthZ0, trackZ } = PLATFORM_TRACK;
  const { half, back, top } = STATION_PASSING, { scene } = context.render;
  const glowing = (size, position, surface, color, glow) => {
    const mesh = surfaceMesh(new THREE.BoxGeometry(...size), surface, { color });
    mesh.material = mesh.material.clone();
    mesh.material.emissive.set(color);
    mesh.material.emissiveIntensity = glow;
    if (mesh.material.map) mesh.material.emissiveMap = mesh.material.map;
    mesh.position.set(...position);
    scene.add(mesh);
  };
  const front = edge + 0.05, depth = back - front, middle = (front + back) / 2;
  STATION_PASSING.stops.forEach(({ stop, x, tile }) => {
    glowing([half * 2, -bed, depth], [x, bed / 2, middle], 'floorTile', 0xb9b4a8, 0.16);
    glowing([half * 2, 0.012, 0.4], [x, 0.006, front + 0.55], 'tactileBars', 0xe3b21c, 0.3);
    glowing([half * 2, top - 1.15, 0.2], [x, (top + 1.15) / 2, back + 0.1], 'tile', 0xe9e4d6, 0.3);
    glowing([half * 2, 1.15, 0.22], [x, 0.575, back + 0.1], 'tile', tile, 0.3);
    for (const side of [-1, 1]) glowing([0.2, top, back - mouthZ1], [x + side * (half - 0.1), top / 2, (back + mouthZ1) / 2], 'tile', 0xe9e4d6, 0.2);
    glowing([half * 2, 0.2, back - mouthZ1 + 0.2], [x, top + 0.1, (back + mouthZ1) / 2 + 0.1], 'ceiling', 0xb8b4aa, 0.15);
    glowing([half * 2, mouthTop + 0.2 - top, 0.2], [x, (mouthTop + 0.2 + top) / 2, mouthZ1 + 0.1], 'concrete', 0x8d8b84, 0.05); // 天井から上の、線路側の垂れ壁
    for (const dx of [-7, -3.5, 0, 3.5, 7]) stationLamp(context, [x + dx, top, -33.8], { size: [1.6, 0.05, 0.2], light: false });
    // 駅名標。窓の高さに3枚
    for (const dx of [-6, 0, 6]) {
      const board = stationNameFace(stop, 'south', 3, 0.85);
      board.position.set(x + dx, 1.95, back - 0.012);
      board.rotation.y = Math.PI;
      scene.add(board);
    }
    for (const dx of [-3, 3]) glowing([1.7, 0.42, 0.42], [x + dx, 0.21, back - 0.25], 'wood', 0x8a5a34, 0.15);
  });

  // 幕。東の口は、近づくまで外の光が見えない。岬公園駅からは、米田駅のホームが見えない
  const curtain = (x, yaw) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(mouthZ1 - mouthZ0 + 0.4, mouthTop - bed), new THREE.MeshBasicMaterial({ color: 0x050506, transparent: true }));
    mesh.position.set(x, (mouthTop + bed) / 2, trackZ);
    mesh.rotation.y = yaw;
    mesh.renderOrder = 2;
    scene.add(mesh);
    return mesh;
  };
  const east = curtain(eastX - 1, -Math.PI / 2), west = curtain(STATION_TRIAL.halt, Math.PI / 2);
  const shade = (camera) => 1 - THREE.MathUtils.smoothstep(camera.position.x, STATION_MISAKI.border + 5, STATION_MISAKI.border + 50);
  context.hooks.on('frame', (_dt, camera) => {
    east.material.opacity = shade(camera);
    east.visible = east.material.opacity > 0;
    west.visible = camera.position.x > STATION_MISAKI.border;
  }, { active: () => false });
}

// ホーム・線路・渡り板・地下通路。線路は床より1.1 m下。通路は分かれ道を通って地上への階段まで続く。

function stationBuildPlatform(context) {
  const o = context.objects;
  const { platformCenter, platformHeight, doorHeight } = STATION_SIZE;
  const platform = o.addRoom({
    size: [42, 14],
    height: platformHeight,
    position: platformCenter,
    floor: false,
    wall: 'concrete',
    ceiling: 'ceiling',
    openings: {
      south: [{ at: 6, width: 3, height: doorHeight }], // コンコースとの出入口（シャッターは後の段階）
      north: [{ at: 14, width: 3, height: doorHeight }], // 非常口。線路の向こうの地下通路へ
      east: [{ at: -4, width: 5.2, height: 4.4 }],      // 線路のトンネルの口（z -40.2〜-35.0。at は壁の中央 z -33.6 からの距離）
      west: [{ at: -4, width: 5.2, height: 4.4 }]
    }
  });
  const [cx, , cz] = platformCenter;
  const platformEdge = cz + 7; // 南の縁 -26.6
  const trackEdge = -35.75;    // 線路側の縁。電車（z -35.9 まで）との間は約15 cm

  // 床。ホームは z -26.6〜-35.75。線路へ下りる階段の所（x 6.5〜9.5）は床を抜き、階段が埋める
  o.addBox({ size: [42, 1.3, 7], position: [cx, -0.65, platformEdge - 3.5], surface: 'floorTile', color: 0xcfcac0 }); // z -26.6〜-33.6
  o.addBox({ size: [32.1, 1.3, 2.15], position: [-9.55, -0.65, -34.675], surface: 'floorTile', color: 0xcfcac0 });   // z -33.6〜-35.75、西側
  o.addBox({ size: [5.5, 1.3, 2.15], position: [12.25, -0.65, -34.675], surface: 'floorTile', color: 0xcfcac0 });    // z -33.6〜-35.75、東側
  stationPlatformStairs(o, 'down');
  stationPlatformStairs(o, 'down', -26.3, 1.4); // 西の端の、線路から上がる階段
  // 黄色い点字の帯（縁から 0.8 m。階段の所は抜く）
  o.addBox({ size: [32.1, 0.02, 0.6], position: [-9.55, 0.01, -34.95], surface: 'tactileBars', collider: false });
  o.addBox({ size: [5.5, 0.02, 0.6], position: [12.25, 0.01, -34.95], surface: 'tactileBars', collider: false });
  stationBuildPlatformTrack(context); // 線路・トンネルの口・柵・可動柵

  // 天井の照明
  stationLamp(context, [-20, platformHeight, -30.6], { size: [2.2, 0.06, 0.4], intensity: 22, distance: 24 });
  stationLamp(context, [-7, platformHeight, -30.6], { size: [2.2, 0.06, 0.4], intensity: 22, distance: 24 });
  stationLamp(context, [7, platformHeight, -30.6], { size: [2.2, 0.06, 0.4], intensity: 22, distance: 24 });
  return platform;
}

// 線路への階段（x 6.5〜9.5）。down は、ホームの床（高さ0）から線路の床（-1.1）へ。up は、線路の床から非常口の奥の通路（高さ0）へ。
// 1段は12 cm。段は床から下まで積み、踏み面は段の上面にする（電車の車体の幅には入らない位置に置く）
function stationPlatformStairs(o, dir, x = 8, w = 3) {
  const steps = 10, rise = 0.11; // 1段11 cm（10段で -1.1 から 0 まで）
  const tread = dir === 'down' ? 0.2 : 0.28; // 下りは踏み面 20 cm。上りは踏み面 28 cm にして、歩いて上れるようにする
  for (let k = 0; k < steps; k += 1) {
    const top = dir === 'down' ? -rise * (k + 1) : -1.1 + rise * (k + 1);
    const zs = dir === 'down' ? -33.6 - tread * k : -40.6 - tread * k;
    const ze = zs - tread;
    o.addBox({ size: [w, top + 1.2, tread], position: [x, (top - 1.2) / 2, (zs + ze) / 2], surface: 'concrete', color: 0xa8a59c });
  }
}

// 地下通路。床と天井と壁を、矩形の集まりから作る。矩形どうしが接する壁は作らず、開口はlinesで指定する。
function stationBuildTunnel(context) {
  const o = context.objects;
  const height = STATION_SIZE.tunnelHeight;
  const tunnelHeight = height;
  // 通路の矩形 [x0, x1, z0, z1]。本線は 北へ（P0）、西へ（P1）、北へ（P2）、西へ（P3）。
  // 分かれ道は、本線から東へ行く行き止まり（J1）、南へ行く行き止まり（J2）、東へ行く行き止まり（J3）。
  const rects = [
    [6.5, 9.5, -45.1, -40.7],   // P0: 非常口からの入口
    [1.5, 9.5, -48.1, -45.1],   // P1: 西へ。J1の右（東）は行き止まり
    [1.5, 4.5, -51.1, -48.1],   // P2: 北へ
    [-10, 4.5, -54.1, -51.1],   // P3: 西へ。終わりは階段
    [9.5, 12.5, -48.1, -45.1],  // 行き止まり（J1の東）
    [1.5, 4.5, -45.1, -42.1],   // 行き止まり（J2の南）
    [4.5, 7.5, -54.1, -51.1]    // 行き止まり（J3の東）
  ];
  // 壁を作らない所。非常口（北の壁の開口）と、階段の入口
  const openLines = [['z', -40.7, 6.5, 9.5], ['x', -10, -54.1, -51.1]];
  const isOpen = (x, z) => openLines.some((line) => stationOnLine(line, [x, z]));
  const inside = (x, z) => rects.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1);

  rects.forEach(([x0, x1, z0, z1]) => {
    const w = x1 - x0, cx = (x0 + x1) / 2;
    // 非常口の入口（P0）は、線路からの階段（z -40.6〜-41.6）の先で床を止める
    const fz1 = (x0 === 6.5 && z0 === -45.1) ? -43.4 : z1;
    o.addBox({ size: [w, 0.2, fz1 - z0], position: [cx, -0.1, (z0 + fz1) / 2], surface: 'concrete', color: 0x5f5d58 });
    // 隣の矩形の天井とすき間なくつなぐ
    o.addBox({ size: [w, 0.2, z1 - z0], position: [cx, height + 0.1, (z0 + z1) / 2], surface: 'concrete', color: 0x4c4b48 });
  });
  stationPlatformStairs(o, 'up');
  // 階段の両脇。通路の壁は床の高さから始まるため、線路の床までを埋める
  for (const x of [6.4, 9.6]) o.addBox({ size: [0.2, 1.2, 2.88], position: [x, -0.6, -42.04], surface: 'concrete', color: 0x6a6862 });

  // 壁。各矩形の4辺を0.5 mごとに調べ、外側が別の矩形の内側ではなく、開口でもない所だけ作る。連続する区間は1枚にまとめる
  const WALL = 0.2, step = 0.5;
  rects.forEach(([x0, x1, z0, z1]) => {
    const sides = [
      { axis: 'z', line: z0, from: x0, to: x1, out: [0, -1] },
      { axis: 'z', line: z1, from: x0, to: x1, out: [0, 1] },
      { axis: 'x', line: x0, from: z0, to: z1, out: [-1, 0] },
      { axis: 'x', line: x1, from: z0, to: z1, out: [1, 0] }
    ];
    sides.forEach((side) => {
      let run = null;
      const flush = () => {
        if (!run) return;
        const len = run.end - run.start;
        const mid = (run.start + run.end) / 2;
        // 壁は線の端から端まで作る。角では、端の面が相手の壁の中に入る。上の面が重ならないよう、片方を天井の中へ 2 cm 入れる
        if (side.axis === 'z') {
          o.addBox({ size: [len, height, WALL], position: [mid, height / 2, side.line], surface: 'concrete', color: 0x6a6862 });
        } else {
          o.addBox({ size: [WALL, height + 0.02, len], position: [side.line, height / 2 + 0.01, mid], surface: 'concrete', color: 0x6a6862 });
        }
        run = null;
      };
      for (let s = side.from; s < side.to - 1e-6; s += step) {
        const a = s, b = Math.min(side.to, s + step), m = (a + b) / 2;
        const px = side.axis === 'z' ? m : side.line + side.out[0] * 0.1;
        const pz = side.axis === 'z' ? side.line + side.out[1] * 0.1 : m;
        const skip = inside(px, pz) || isOpen(side.axis === 'z' ? m : side.line, side.axis === 'z' ? side.line : m);
        if (skip) {
          flush();
        } else if (run && Math.abs(run.end - a) < 1e-6) {
          run.end = b;
        } else {
          flush();
          run = { start: a, end: b };
        }
      }
      flush();
    });
  });

  // 入口だけに、弱い明かりを置く。奥は合図灯の明かりで進む
  stationLamp(context, [8, tunnelHeight, -43.6], { size: [0.5, 0.08, 0.3], color: 0xffe2a8, intensity: 0.8, distance: 7 });

  // 地上への階段（x -10 から西へ上る）。両側の壁は地面の下まで、手前の天井は地面の板が兼ねる
  const { stairs, rise, run, top, x: stairX, z: stairZ } = STATION_SURFACE;
  for (let k = 1; k <= stairs; k += 1) {
    o.addBox({ size: [run, rise * k, 3], position: [stairX - run * (k - 0.5), (rise * k) / 2, stairZ], surface: 'concrete', color: 0x8b8982 });
  }
  const length = stairs * run;
  for (const side of [-1, 1]) {
    o.addBox({ size: [length - 0.02, top - 0.2, 0.2], position: [stairX - length / 2, (top - 0.2) / 2, stairZ + side * 1.5], surface: 'tile', color: 0xcfcabb });
    const slope = Math.atan2(rise, run);
    const { THREE } = Metaroom;
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, Math.hypot(length, top) - 0.4, 16), new THREE.MeshStandardMaterial({ color: 0xc6cacd, metalness: 0.7, roughness: 0.3 }));
    rail.rotation.z = Math.PI / 2 - slope;
    rail.position.set(stairX - length / 2, top / 2 + 0.9, stairZ + side * 1.32);
    context.render.scene.add(rail);
    for (let k = 3; k < stairs; k += 8) o.addBox({ size: [0.03, 0.03, 0.12], position: [stairX - run * (k - 0.5), rise * (k - 0.5) + 0.9, stairZ + side * 1.36], surface: 'steel', color: 0xb9bdb8, collider: false });
  }
  o.addBox({ size: [0.2, top - 0.2 - height, 2.8], position: [stairX - 0.11, (top - 0.2 + height) / 2, stairZ], surface: 'tile', color: 0xcfcabb });
}

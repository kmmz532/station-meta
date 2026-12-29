// ホーム・線路・渡り板・地下通路。線路は床より1.1 m下。通路は分かれ道を通って地上への階段まで続く。

function stationBuildPlatform(context) {
  const o = context.objects;
  const { platformCenter, platformHeight, doorHeight } = STATION_SIZE;
  const platform = o.addRoom({
    size: [30, 14],
    height: platformHeight,
    position: platformCenter,
    floor: false,
    wall: 'concrete',
    ceiling: 'ceiling',
    openings: {
      south: [{ at: 0, width: 3, height: doorHeight }], // コンコースとの出入口（シャッターは後の段階）
      north: [{ at: 8, width: 3, height: doorHeight }]  // 非常口。線路の向こうの地下通路へ
    }
  });
  const [cx, , cz] = platformCenter;
  const platformEdge = cz + 7; // 南の縁 -26.6
  const trackEdge = cz - 1;    // 線路の手前の縁 -34.6

  // 床。線路の側の6 mは低い床（線路の床）、南の8 mがホーム
  // 床は、線路へ下りる階段の所（x 6.5〜9.5）だけ抜く。抜いた所は階段が埋める
  o.addBox({ size: [30, 1.3, 7], position: [cx, -0.65, platformEdge - 3.5], surface: 'floorTile', color: 0xcfcac0 }); // z -26.6〜-33.6
  o.addBox({ size: [21.5, 1.3, 1], position: [-4.25, -0.65, cz - 0.5], surface: 'floorTile', color: 0xcfcac0 });    // 線路側の縁、西側
  o.addBox({ size: [5.5, 1.3, 1], position: [12.25, -0.65, cz - 0.5], surface: 'floorTile', color: 0xcfcac0 });     // 線路側の縁、東側
  stationPlatformStairs(o, 'down');
  o.addBox({ size: [30, 1.2, 6], position: [cx, -1.7, trackEdge - 3], surface: 'gravel', color: 0x5a5852 });
  o.addBox({ size: [30, 0.02, 0.6], position: [cx, 0.01, trackEdge + 0.8], surface: 'tactileBars', collider: false });
  // レール（床より1.1 m下の面に乗る）
  [-0.75, 0.75].forEach((dz) => {
    o.addBox({ size: [30, 0.15, 0.07], position: [cx, -1.025, trackEdge - 3 + dz], surface: 'metal', collider: false });
  });

  // ホームの縁の柵（線路側）。渡り板の幅だけ空ける
  const railY = 1.0;
  o.addBox({ size: [6.5 + 15, railY, 0.08], position: [(-15 + 6.5) / 2, railY / 2, trackEdge + 0.04], surface: 'steel', color: 0xb9bcc0 });
  o.addBox({ size: [15 - 9.5, railY, 0.08], position: [(9.5 + 15) / 2, railY / 2, trackEdge + 0.04], surface: 'steel', color: 0xb9bcc0 });

  // 天井の照明（ホームに2つ、通路の出口は後の段階で足す）
  stationLamp(context, [-7, platformHeight, -30.6], { size: [2.2, 0.06, 0.4], intensity: 22, distance: 24 });
  stationLamp(context, [7, platformHeight, -30.6], { size: [2.2, 0.06, 0.4], intensity: 22, distance: 24 });
  return platform;
}

// 線路への階段（x 6.5〜9.5）。down は、ホームの床（高さ0）から線路の床（-1.1）へ。up は、線路の床から非常口の奥の通路（高さ0）へ。
// 1段は12 cm。段は床から下まで積み、踏み面は段の上面にする（電車の車体の幅には入らない位置に置く）
function stationPlatformStairs(o, dir) {
  const steps = 10, rise = 0.11, x = 8, w = 3; // 1段11 cm（10段で -1.1 から 0 まで）
  const tread = dir === 'down' ? 0.1 : 0.28; // 上りは踏み面を深くして、歩いて上れるようにする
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
    o.addBox({ size: [w, 0.2, fz1 - z0], position: [cx, -0.1, (z0 + fz1) / 2], surface: 'concrete', color: 0x8d8b84 });
    // 天井は壁の内側に収め、壁の上端と面が重ならないようにする
    o.addBox({ size: [w - 0.2, 0.2, (z1 - z0) - 0.2], position: [cx, height + 0.1, (z0 + z1) / 2], surface: 'ceiling', color: 0xb8b5ac });
  });
  stationPlatformStairs(o, 'up');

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
        // 角で壁が重ならないよう、横の壁は両端を0.1 m短くする。縦の壁は長さのままにする
        if (side.axis === 'z') {
          o.addBox({ size: [len - WALL, height, WALL], position: [mid, height / 2, side.line], surface: 'plaster', color: 0xe2ded2 });
        } else {
          o.addBox({ size: [WALL, height, len], position: [side.line, height / 2, mid], surface: 'plaster', color: 0xe2ded2 });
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

  // 通路の照明（行き先が分かる程度の明るさ）
  stationLamp(context, [8, tunnelHeight, -43.6], { size: [0.5, 0.08, 0.3], color: 0xffe2a8, intensity: 0.8, distance: 7 });
  stationLamp(context, [-3, tunnelHeight, -51.6], { size: [0.5, 0.08, 0.3], color: 0xffe2a8, intensity: 0.8, distance: 7 });
  // 階段（地下通路の終わりから地上へ。12 cm刻みの段を積む）
  const steps = 25, run = 0.28, rise = 0.12;
  for (let k = 1; k <= steps; k += 1) {
    const top = rise * k, xEnd = -10 - run * (k - 1), xStart = xEnd - run;
    o.addBox({ size: [run, top, 3], position: [(xStart + xEnd) / 2, top / 2, -52.6], surface: 'concrete', color: 0x9a9891 });
  }
}

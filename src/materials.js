// 質感。Canvas で色・凹凸（bumpMap）・粗さ（roughnessMap）を描き、MeshStandardMaterial で使う。
// 寸法の目安: 床タイル 60 cm、壁タイル 30 cm、点字ブロック 30 cm。
window.Station = window.Station || {};
window.Station.createMaterials = function (THREE) {
  // 乱数の模様を重ねるための小さな関数
  const rnd = (a, b) => a + Math.random() * (b - a);

  function makeCanvas(size, draw) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    draw(c.getContext('2d'), size);
    return c;
  }

  // 汚れ・色むら・擦り傷を乗せる
  function grime(g, size, amount, color) {
    for (let i = 0; i < amount; i++) {
      g.globalAlpha = rnd(0.01, 0.04);
      g.fillStyle = color;
      g.beginPath();
      g.arc(rnd(0, size), rnd(0, size), rnd(1, 7), 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < amount / 3; i++) {
      g.globalAlpha = rnd(0.05, 0.12);
      g.strokeStyle = color;
      g.lineWidth = rnd(0.5, 1.5);
      g.beginPath();
      const x = rnd(0, size);
      const y = rnd(0, size);
      g.moveTo(x, y);
      g.lineTo(x + rnd(-14, 14), y + rnd(-30, 30));
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  // タイルの目地と一枚ずつの色違い
  function tiles(size, cells, base, grout, variation) {
    return makeCanvas(size, (g) => {
      const step = size / cells;
      for (let y = 0; y < cells; y++) {
        for (let x = 0; x < cells; x++) {
          const v = rnd(-variation, variation);
          g.fillStyle = `rgb(${base[0] + v}, ${base[1] + v}, ${base[2] + v})`;
          g.fillRect(x * step, y * step, step, step);
        }
      }
      g.strokeStyle = grout;
      g.lineWidth = Math.max(2, size / 128);
      for (let i = 0; i <= cells; i++) {
        g.beginPath(); g.moveTo(i * step, 0); g.lineTo(i * step, size); g.stroke();
        g.beginPath(); g.moveTo(0, i * step); g.lineTo(size, i * step); g.stroke();
      }
      grime(g, size, 60, '#2a2a22');
    });
  }

  // 凹凸：目地を低く、タイル面を高くする
  function bumpFrom(color, cells) {
    return makeCanvas(color.width, (g, size) => {
      g.fillStyle = '#808080';
      g.fillRect(0, 0, size, size);
      const step = size / cells;
      g.strokeStyle = '#000';
      g.lineWidth = Math.max(3, size / 80);
      for (let i = 0; i <= cells; i++) {
        g.beginPath(); g.moveTo(i * step, 0); g.lineTo(i * step, size); g.stroke();
        g.beginPath(); g.moveTo(0, i * step); g.lineTo(size, i * step); g.stroke();
      }
    });
  }

  function texture(canvas, repeat, srgb) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    if (srgb && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // 床：グレーの床タイル（60 cm 格子、4×4 で1枚）
  const floorCanvas = tiles(512, 4, [88, 92, 96], '#4b4e55', 6);
  const floorBump = bumpFrom(floorCanvas, 4);
  const floorRough = makeCanvas(256, (g, s) => { g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, s, s); grime(g, s, 40, '#333'); });

  // 壁：淡いクリーム色のタイル（30 cm 格子 → 8×8 で1枚）
  const wallCanvas = tiles(512, 8, [214, 210, 194], '#b6b09a', 4);
  const wallBump = bumpFrom(wallCanvas, 8);
  const wallRough = makeCanvas(256, (g, s) => { g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, s, s); grime(g, s, 30, '#222'); });

  // 天井：ほこりの多い白い板
  const ceilCanvas = makeCanvas(256, (g, s) => {
    g.fillStyle = '#4b4f58';
    g.fillRect(0, 0, s, s);
    g.strokeStyle = '#2e3138';
    g.lineWidth = 3;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * s / 4, 0); g.lineTo(i * s / 4, s); g.stroke(); g.beginPath(); g.moveTo(0, i * s / 4); g.lineTo(s, i * s / 4); g.stroke(); }
    grime(g, s, 50, '#101216');
  });

  // 点字ブロック（黄色の地に突起の点）。ホームの縁に使う
  const tactileCanvas = makeCanvas(256, (g, s) => {
    g.fillStyle = '#e9c21b';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#c99d10';
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      g.beginPath(); g.arc(16 + x * 32, 16 + y * 32, 9, 0, Math.PI * 2); g.fill();
    }
    grime(g, s, 40, '#5a4300');
  });
  const tactileBump = makeCanvas(256, (g, s) => {
    g.fillStyle = '#202020';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#fff';
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      g.beginPath(); g.arc(16 + x * 32, 16 + y * 32, 9, 0, Math.PI * 2); g.fill();
    }
  });

  // 線路の砕石とコンクリート（ホーム下・線路）
  const ballastCanvas = makeCanvas(256, (g, s) => {
    g.fillStyle = '#3a3c40';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(${Math.floor(rnd(60, 140))},${Math.floor(rnd(60, 140))},${Math.floor(rnd(60, 140))},0.9)`;
      g.beginPath(); g.arc(rnd(0, s), rnd(0, s), rnd(1.5, 4), 0, Math.PI * 2); g.fill();
    }
  });
  const ballastBump = makeCanvas(256, (g, s) => {
    g.fillStyle = '#606060';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(${Math.floor(rnd(100, 255))},${Math.floor(rnd(100, 255))},${Math.floor(rnd(100, 255))},0.8)`;
      g.beginPath(); g.arc(rnd(0, s), rnd(0, s), rnd(1.5, 4), 0, Math.PI * 2); g.fill();
    }
  });

  function standard(map, bump, rough, opts = {}) {
    const m = new THREE.MeshStandardMaterial({
      map: map || null,
      bumpMap: bump || null,
      bumpScale: opts.bumpScale ?? 0.6,
      roughnessMap: rough || null,
      roughness: opts.roughness ?? 0.85,
      metalness: opts.metalness ?? 0,
      color: opts.color ?? 0xffffff,
    });
    return m;
  }

  return {
    // 繰り返しの回数は、面の大きさ（m）÷ 1 枚の大きさ（m）で決める
    tex: { texture },
    floor(w, d) {
      const m = standard(texture(floorCanvas, 1, true), texture(floorBump, 1), texture(floorRough, 1), { roughness: 0.6, bumpScale: 0.8 });
      m.map.repeat.set(w / 2.4, d / 2.4);
      m.bumpMap.repeat.copy(m.map.repeat);
      m.roughnessMap.repeat.copy(m.map.repeat);
      return m;
    },
    wall(len, height) {
      const m = standard(texture(wallCanvas, 1, true), texture(wallBump, 1), texture(wallRough, 1), { roughness: 0.75, bumpScale: 0.4 });
      m.map.repeat.set(len / 2.4, height / 2.4);
      m.bumpMap.repeat.copy(m.map.repeat);
      m.roughnessMap.repeat.copy(m.map.repeat);
      return m;
    },
    ceiling(w, d) {
      const m = standard(texture(ceilCanvas, 1, true), null, null, { roughness: 0.95 });
      m.map.repeat.set(w / 1.6, d / 1.6);
      return m;
    },
    tactile(len) {
      const m = standard(texture(tactileCanvas, 1, true), texture(tactileBump, 1), null, { roughness: 0.5, bumpScale: 1.2 });
      m.map.repeat.set(len / 0.3, 1);
      m.bumpMap.repeat.copy(m.map.repeat);
      return m;
    },
    ballast(w, d) {
      const m = standard(texture(ballastCanvas, 1, true), texture(ballastBump, 1), null, { roughness: 1, bumpScale: 1.5 });
      m.map.repeat.set(w / 0.9, d / 0.9);
      m.bumpMap.repeat.copy(m.map.repeat);
      return m;
    },
    metal(color) { return standard(null, null, null, { color, roughness: 0.45, metalness: 0.6 }); },
    paint(color) { return standard(null, null, null, { color, roughness: 0.7 }); },
    wood(color) { return standard(null, null, null, { color, roughness: 0.8 }); },
    rubber() { return standard(null, null, null, { color: 0x1d1f22, roughness: 0.9 }); },
  };
};

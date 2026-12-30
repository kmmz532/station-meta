// 行先幕。車体の正面と側面に付く、巻いて切り替わる幕。運転台で「決定」した行先が、どの幕にも同じように出る。
// 1本の幕の絵（上から 終電・M01〜M04・米田）を全部の面で共有し、窓の位置を動かして巻く。

const STATION_SIGN = Object.freeze({
  roman: ['Kawabata', 'Meta Onsen', 'Misaki-koen', 'Shiyakusho-mae'],
  seconds: 0.45, // 1つ分を巻く時間
  // [x, y, z, 向き]。箱の背面の位置。車体の中央の、車内の床の高さが原点
  size: [1.1, 0.22],
  faces: [
    [9.7, 2.66, 0, Math.PI / 2], [-9.39, 2.66, 0, -Math.PI / 2],
    [-5, 2.365, 1.645, 0], [5, 2.365, 1.645, 0], [-5, 2.365, -1.645, Math.PI], [5, 2.365, -1.645, Math.PI]
  ]
});

function stationTrainSign() {
  const { THREE } = Metaroom;
  const [w, h] = STATION_SIGN.size, font = STATION_LCD.font;
  const rows = [['終電', 'Last Train', ''], ...STATION_LINE_STOPS.map(({ no, name }, k) => [name, `for ${STATION_SIGN.roman[k]}`, no]), ['米田', 'for Meta', '']];
  const W = 1280, H = 256;
  const map = stationCanvasTexture((g) => rows.forEach(([name, roman, no], k) => {
    const y = k * H, last = k === 0;
    // 中の灯で、幕の中央がわずかに明るい
    const glow = g.createLinearGradient(0, y, 0, y + H);
    glow.addColorStop(0, '#0f1a30'); glow.addColorStop(0.5, '#1c2c4e'); glow.addColorStop(1, '#0f1a30');
    g.fillStyle = glow; g.fillRect(0, y, W, H);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const write = (value, x, size, base, color) => { g.font = `700 ${size}px ${font}`; g.fillStyle = color; g.fillText(value, x, y + base); return g.measureText(value).width; };
    const width = (value, size) => { g.font = `700 ${size}px ${font}`; return g.measureText(value).width; };
    // 駅番号・駅名・行き を1つのまとまりとして、中央に置く
    const title = name.length === 2 ? [...name].join('\u2002') : name, mark = no ? 168 : 0, gap = no ? 44 : 0;
    const nameWide = width(title, 138), tail = last ? 0 : 26 + width('行き', 78);
    let x = (W - mark - gap - nameWide - tail) / 2;
    if (no) {
      g.fillStyle = '#d5482c'; g.beginPath(); g.roundRect(x, y + 44, mark, mark, 24); g.fill();
      g.textAlign = 'center';
      write(no.slice(0, 1), x + mark / 2, 62, 106, '#ffffff'); write(no.slice(1), x + mark / 2, 82, 190, '#ffffff');
      g.textAlign = 'left';
    }
    x += mark + gap;
    write(title, x, 138, 158, last ? '#ffc55c' : '#ffffff');
    if (!last) write('行き', x + nameWide + 26, 78, 156, '#ffffff');
    g.textAlign = 'center';
    write(roman, x + (nameWide + tail) / 2, 44, 218, '#c9d3e3');
  }), W, W, H * rows.length);
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.y = 1 / rows.length;
  const cloth = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.8 });
  const frame = new THREE.MeshStandardMaterial({ color: 0x3a3634, roughness: 0.55, metalness: 0.55 });
  const pane = new THREE.MeshStandardMaterial({ color: 0xbfd0d8, transparent: true, opacity: 0.1, roughness: 0.08, metalness: 0.2, depthWrite: false });

  // 車体に付けた箱。奥まった所に幕があり、手前にガラスがはまる
  const group = new THREE.Group(), depth = 0.075, rim = 0.022;
  for (const [x, y, z, yaw] of STATION_SIGN.faces) {
    const face = new THREE.Group();
    face.position.set(x, y, z);
    face.rotation.y = yaw;
    const add = (geometry, material, px, py, pz) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(px, py, pz); face.add(mesh); };
    add(new THREE.PlaneGeometry(w, h), cloth, 0, 0, depth - 0.03);
    add(new THREE.PlaneGeometry(w, h), pane, 0, 0, depth - 0.008);
    for (const side of [-1, 1]) {
      add(new THREE.BoxGeometry(w + rim * 2, rim, depth), frame, 0, side * (h + rim) / 2, depth / 2);
      add(new THREE.BoxGeometry(rim, h, depth), frame, side * (w + rim) / 2, 0, depth / 2);
      for (const end of [-1, 1]) add(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 12).rotateX(Math.PI / 2), pane, end * (w + rim) / 2, side * (h + rim) / 2, depth + 0.001);
    }
    // 上の水切り
    add(new THREE.BoxGeometry(w + rim * 2 + 0.03, 0.008, depth + 0.02), frame, 0, h / 2 + rim + 0.003, depth / 2 + 0.008);
    group.add(face);
  }

  let at = null; // 今、窓に出ている所（0 が終電、1〜4 が M01〜M04、5 が米田）
  return {
    group,
    // chosen は選んだ行先（0〜3、米田は4。まだなら null）。巻き始めたときに true を返す
    show(chosen, dt) {
      const goal = chosen === null ? 0 : chosen + 1, before = at;
      at ??= goal; // 途中から見る人には、巻き終わった幕を見せる
      const started = Number.isInteger(at) && at !== goal;
      const step = dt / STATION_SIGN.seconds;
      at = at < goal ? Math.min(goal, at + step) : Math.max(goal, at - step);
      if (at !== before) map.offset.y = 1 - (at + 1) / rows.length;
      return started;
    }
  };
}

// 行先表示。車体の正面と側面に付く、巻いて切り替わる幕。左に種別（急行・各停）、右に行先が出る。
// 運転台の取っ手や種別のボタンを操作すると、すぐに切り替わる。1本の幕の絵を全部の面で共有し、窓の位置を動かして巻く。

const STATION_SIGN = Object.freeze({
  roman: ['Kawabata', 'Meta Onsen', 'Misaki-koen', 'Shiyakusho-mae'],
  seconds: 0.45, // 1つ分を巻く時間
  size: [1.1, 0.22],
  kind: 0.27,    // 種別の幕の幅
  // [x, y, z, 向き]。箱の背面の位置。車体の中央の、車内の床の高さが原点
  faces: [
    [9.7, 2.66, 0, Math.PI / 2],
    ...[5, -5].flatMap((x) => [[x, 2.365, 1.645, 0], [x, 2.365, -1.645, Math.PI]])
  ],
  rear: [ // 2両目（車体の中央から）
    [-9.39, 2.66, 0, -Math.PI / 2],
    ...[5, -5].flatMap((x) => [[x, 2.365, 1.645, 0], [x, 2.365, -1.645, Math.PI]])
  ]
});
const STATION_KINDS = Object.freeze({
  express: { name: '急行', roman: 'Express', color: '#c8342b', led: '#ff6a55' },
  local: { name: '各停', roman: 'Local', color: '#2a63a8', led: '#6fb2ff' }
});
const stationKind = (local) => STATION_KINDS[local ? 'local' : 'express'];
// stop の駅の発車の表示に出す、種別と行先。運転台の設定に従う。行先がまだ決まっていなければ null
function stationDeparture(destination, stop) {
  const { chosen = null, local } = destination?.state ?? {};
  if (chosen === null) return null;
  const { name, led } = stationKind(local);
  return { kind: name, led, last: chosen === stop, name: chosen === stop ? '当駅止まり' : stationStopName(chosen) };
}

// 幕1本。count 個の絵が縦に並ぶ。draw(g, k, y) で k 番目を描く
function stationSignRoll(count, [w, h], [W, H], draw) {
  const { THREE } = Metaroom;
  const map = stationCanvasTexture((g) => { for (let k = 0; k < count; k += 1) draw(g, k, k * H); }, W, W, H * count);
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.y = 1 / count;
  let at = null;
  return {
    size: [w, h],
    material: new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.8 }),
    // goal 番目まで巻く。巻き始めたときに true を返す
    roll(goal, dt) {
      const before = at;
      at ??= goal; // 途中から見る人には、巻き終わった幕を見せる
      const started = Number.isInteger(at) && at !== goal, step = dt / STATION_SIGN.seconds;
      at = at < goal ? Math.min(goal, at + step) : Math.max(goal, at - step);
      if (at !== before) map.offset.y = 1 - (at + 1) / count;
      return started;
    }
  };
}

function stationTrainSign() {
  const { THREE } = Metaroom;
  const [w, h] = STATION_SIGN.size, { kind } = STATION_SIGN, font = STATION_LCD.font, H = 256;
  const lit = (g, y, W, colors) => { // 中の灯で、幕の中央がわずかに明るい
    const glow = g.createLinearGradient(0, y, 0, y + H);
    colors.forEach((color, k) => glow.addColorStop(k / (colors.length - 1), color));
    g.fillStyle = glow; g.fillRect(0, y, W, H);
    g.textBaseline = 'alphabetic'; g.textAlign = 'center';
  };
  const navy = ['#0f1a30', '#1c2c4e', '#0f1a30'];
  const kinds = [null, STATION_KINDS.express, STATION_KINDS.local], KW = Math.round(H * kind / h);
  const kindRoll = stationSignRoll(kinds.length, [kind, h], [KW, H], (g, k, y) => {
    lit(g, y, KW, navy);
    if (!kinds[k]) return;
    const { name, roman, color } = kinds[k];
    g.fillStyle = color; g.beginPath(); g.roundRect(12, y + 18, KW - 18, H - 36, 16); g.fill();
    g.fillStyle = '#ffffff';
    g.font = `700 126px ${font}`; g.fillText(name, KW / 2 + 3, y + 152);
    g.font = `700 44px ${font}`; g.fillText(roman, KW / 2 + 3, y + 212);
  });
  const rows = [['終電', 'Last Train', ''], ...STATION_LINE_STOPS.map(({ no, name }, k) => [name, STATION_SIGN.roman[k], no]), ['米田', 'Meta', '']];
  const W = Math.round(H * (w - kind) / h);
  const nameRoll = stationSignRoll(rows.length, [w - kind, h], [W, H], (g, k, y) => {
    const [name, roman, no] = rows[k], last = k === 0;
    lit(g, y, W, navy);
    const width = (value, size) => { g.font = `700 ${size}px ${font}`; return g.measureText(value).width; };
    const write = (value, x, size, base, color, align = 'left') => { g.font = `700 ${size}px ${font}`; g.fillStyle = color; g.textAlign = align; g.fillText(value, x, y + base); };
    // 駅番号と駅名を1つのまとまりとして、中央に置く
    const title = name.length === 2 ? [...name].join('\u2003') : name, mark = no ? 158 : 0, gap = no ? 42 : 0, wide = width(title, 142);
    let x = (W - mark - gap - wide) / 2;
    if (no) {
      g.fillStyle = STATION_LINE.mark; g.beginPath(); g.roundRect(x, y + 49, mark, mark, 22); g.fill();
      write(no.slice(0, 1), x + mark / 2, 58, 106, '#ffffff', 'center'); write(no.slice(1), x + mark / 2, 78, 187, '#ffffff', 'center');
    }
    x += mark + gap;
    write(title, x, 142, 160, last ? '#ffc55c' : '#ffffff');
    write(roman, x + wide / 2, 46, 220, '#c9d3e3', 'center');
  });

  const frame = new THREE.MeshStandardMaterial({ color: 0x3a3634, roughness: 0.55, metalness: 0.55 });
  const pane = new THREE.MeshStandardMaterial({ color: 0xbfd0d8, transparent: true, opacity: 0.1, roughness: 0.08, metalness: 0.2, depthWrite: false });
  // 車体に付けた箱。奥まった所に幕があり、手前にガラスがはまる
  const depth = 0.075, rim = 0.022;
  const build = (faces) => {
    const group = new THREE.Group();
    for (const [x, y, z, yaw] of faces) {
      const face = new THREE.Group();
      face.position.set(x, y, z);
      face.rotation.y = yaw;
      const add = (geometry, material, px, py, pz) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(px, py, pz); face.add(mesh); };
      add(new THREE.PlaneGeometry(kind, h), kindRoll.material, (kind - w) / 2, 0, depth - 0.03);
      add(new THREE.PlaneGeometry(w - kind, h), nameRoll.material, kind / 2, 0, depth - 0.03);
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
    return group;
  };
  return {
    front: build(STATION_SIGN.faces), rear: build(STATION_SIGN.rear),
    // chosen は選んだ行先（0〜3、米田は4。まだなら null）。巻き始めたときに true を返す
    show(chosen, local, dt) {
      const kindMoved = kindRoll.roll(chosen === null ? 0 : local ? 2 : 1, dt), nameMoved = nameRoll.roll(chosen === null ? 0 : chosen + 1, dt);
      return kindMoved || nameMoved;
    }
  };
}

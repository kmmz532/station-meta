// 車内の長い座席。1人分ずつふくらんだ座面と背もたれ・金属の枠・肘掛け・足元の暖房の格子でできている。
// 布は使い込んだ青灰色で、座る所ほど色が抜けている。形と布は、6脚で共有する。

const STATION_SEAT = Object.freeze({
  length: 3.8, people: 7,
  base: { at: [0.385, 0.285], half: [0.072, 0.235], tilt: 0.05 },  // 座面の断面（高さ・壁からの距離）
  back: { at: [0.735, 0.085], half: [0.235, 0.045], tilt: -0.16 }, // 背もたれの断面
  cloth: '#47606b'
});

// 断面（角の丸い四角）を長さの方向へ伸ばし、1人分ごとの継ぎ目でくぼませる。原点は長さの中央の、壁際の床
function stationCushionGeometry({ at: [cy, cz], half: [hy, hz], tilt }) {
  const { THREE } = Metaroom;
  const { length, people } = STATION_SEAT, one = length / people, around = 36, steps = [];
  for (let k = 0; k < people; k++) for (const f of [0, 0.012, 0.035, 0.08, 0.2, 0.35, 0.5, 0.65, 0.8, 0.92, 0.965, 0.988]) steps.push((k + f) * one);
  steps.push(length);
  const position = [], uv = [], index = [];
  const corner = (v) => Math.sign(v) * Math.abs(v) ** 0.42; // 1に近いほど丸く、0に近いほど四角い
  steps.forEach((x) => {
    const f = (x / one) % 1, edge = Math.min(f, 1 - f) * one;                // 継ぎ目までの距離（m）
    const inset = 0.02 * Math.exp(-edge / 0.012) - 0.007 * Math.sin(Math.PI * f); // 継ぎ目はくぼみ、中央はふくらむ
    const end = Math.min(x, length - x), close = end < 1e-6 ? 0.03 : 0;         // 両端は丸く閉じる
    for (let a = 0; a <= around; a++) {
      const turn = (a / around) * Math.PI * 2;
      const y = corner(Math.sin(turn)) * (hy - inset - close), z = corner(Math.cos(turn)) * (hz - inset - close);
      position.push(x - length / 2, cy + y * Math.cos(tilt) - z * Math.sin(tilt), cz + y * Math.sin(tilt) + z * Math.cos(tilt));
      uv.push(x / length, a / around);
    }
  });
  const ring = around + 1;
  for (let s = 0; s < steps.length - 1; s++) for (let a = 0; a < around; a++) {
    const p = s * ring + a;
    index.push(p, p + ring, p + 1, p + 1, p + ring, p + ring + 1);
  }
  // 両端のふた
  for (const [s, flip] of [[0, false], [steps.length - 1, true]]) {
    const center = position.length / 3;
    position.push(steps[s] - length / 2, cy, cz);
    uv.push(steps[s] / length, 0.5);
    for (let a = 0; a < around; a++) index.push(center, s * ring + a + (flip ? 1 : 0), s * ring + a + (flip ? 0 : 1));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // 1周の始まりと終わりは同じ所なので、向きをそろえて筋を消す
  const { normal } = geometry.attributes, sum = new THREE.Vector3(), other = new THREE.Vector3();
  for (let s = 0; s < steps.length; s++) {
    const [p, q] = [s * ring, s * ring + around];
    sum.fromBufferAttribute(normal, p).add(other.fromBufferAttribute(normal, q)).normalize();
    normal.setXYZ(p, sum.x, sum.y, sum.z);
    normal.setXYZ(q, sum.x, sum.y, sum.z);
  }
  return geometry;
}

// 布の絵。細かい織り目と菱形の柄に、座る所の色抜けと、しみを重ねる
const stationSeatCloth = () => stationShared('座席の布', stationDrawSeatCloth);
function stationDrawSeatCloth() {
  const { THREE } = Metaroom, W = 2048, H = 512;
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const map = stationCanvasTexture((g) => {
    g.fillStyle = STATION_SEAT.cloth; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 16) for (let x = 0; x < W; x += 16) {
      g.fillStyle = (x / 16 + y / 16) % 2 ? 'rgba(20,32,40,0.26)' : 'rgba(190,160,110,0.16)';
      g.beginPath(); g.moveTo(x + 8, y + 2); g.lineTo(x + 14, y + 8); g.lineTo(x + 8, y + 14); g.lineTo(x + 2, y + 8); g.fill();
    }
    for (let k = 0; k < 26000; k++) { g.fillStyle = random() < 0.5 ? 'rgba(12,18,22,0.16)' : 'rgba(220,215,200,0.09)'; g.fillRect(random() * W, random() * H, 1 + random() * 3, 1); }
    const blot = (x, y, r, color, strength) => {
      const glow = g.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, `rgba(${color},${strength})`); glow.addColorStop(1, `rgba(${color},0)`);
      g.fillStyle = glow; g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const one = W / STATION_SEAT.people;
    for (let k = 0; k < STATION_SEAT.people; k++) {
      blot((k + 0.5) * one, H * 0.25, one * 0.44, '176,170,150', 0.2 + random() * 0.16);   // 上の面
      blot((k + 0.5) * one, H * 0.02, one * 0.4, '176,170,150', 0.14 + random() * 0.12);   // 手前の面
      g.fillStyle = 'rgba(8,12,15,0.5)'; g.fillRect(k * one - 3, 0, 6, H);                  // 継ぎ目の汚れ
    }
    for (let k = 0; k < 34; k++) blot(random() * W, random() * H, 14 + random() * 60, random() < 0.6 ? '38,28,20' : '96,62,38', 0.1 + random() * 0.2);
  }, W, W, H);
  return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.6, roughness: 0.93 });
}

// 1脚を作る関数を返す。戻り値の cushion が座面。+Z が座る人の向き
function stationTrainSeats() {
  const { THREE, surfaceMesh } = Metaroom;
  const { length } = STATION_SEAT;
  const base = stationCushionGeometry(STATION_SEAT.base), back = stationCushionGeometry(STATION_SEAT.back), cloth = stationSeatCloth();
  const chrome = stationFinish(0xa9aba6, 0.38, 0.7);
  const dark = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.9 });
  const slot = new THREE.BoxGeometry(0.012, 0.13, 0.004);
  // 肘掛け。壁から出て、前の棒へつながる
  const arm = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.02, 0.72], [0.3, 0.72], [0.44, 0.69], [0.5, 0.6], [0.5, 0.42]].map(([z, y]) => new THREE.Vector3(0, y, z))), 32, 0.015, 12);
  const panel = new THREE.Shape([[-0.02, 0.3], [-0.5, 0.3], [-0.5, 0.58], [-0.42, 0.68], [-0.02, 0.7]].map(([z, y]) => new THREE.Vector2(z, y)));
  const side = new THREE.ExtrudeGeometry(panel, { depth: 0.014, bevelEnabled: false }).rotateY(Math.PI / 2);

  return () => {
    const root = new THREE.Group();
    const add = (mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); root.add(mesh); return mesh; };
    const cushion = add(new THREE.Mesh(base, cloth));
    add(new THREE.Mesh(back, cloth));
    const metal = (w, h, d, x, y, z, color = 0x6b655c) => add(surfaceMesh(new THREE.BoxGeometry(w, h, d), 'steel', { color }), x, y, z);
    metal(length - 0.06, 0.03, 0.44, 0, 0.3, 0.27);                 // 座面を受ける板
    metal(length - 0.16, 0.285, 0.34, 0, 0.1425, 0.18, 0x59564f);   // 暖房の箱
    metal(length - 0.06, 0.03, 0.05, 0, 0.985, 0.05);               // 背もたれの上の押さえ
    // 暖房の格子
    const count = 66, slots = new THREE.InstancedMesh(slot, dark, count), at = new THREE.Matrix4();
    for (let k = 0; k < count; k++) slots.setMatrixAt(k, at.setPosition((k - (count - 1) / 2) * 0.052, 0.155, 0.351));
    slots.computeBoundingSphere();
    root.add(slots);
    for (const end of [-1, 1]) {
      const x = end * (length / 2 + 0.03);
      add(stationFinishMesh(arm, chrome), x);
      add(new THREE.Mesh(side, surfaceMesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), 'steel', { color: 0x6b655c }).material), x - 0.007);
      add(stationFinishMesh(new THREE.CylinderGeometry(0.018, 0.018, 2.82, 20), chrome), x, 1.41, 0.5); // つかまる棒
      add(stationFinishMesh(new THREE.CylinderGeometry(0.032, 0.036, 0.02, 24), chrome), x, 0.01, 0.5);
    }
    return { root, cushion };
  };
}

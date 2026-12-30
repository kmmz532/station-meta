// 鍵の形。真ちゅうの古い鍵と、色の付いた札を、二重の輪でつなぐ。
// 原点は釘に掛かる所（輪の中の上寄り）。鍵と札は輪から下へ下がる。鍵箱の7本と、放送室の鍵で使う。

const STATION_KEY_FORM = Object.freeze({ ring: -0.014, link: -0.037 }); // 輪の中心と、輪に掛かる所の高さ

function stationKeyModel(color, name) {
  const { THREE } = Metaroom;
  const metal = (tint, roughness) => new THREE.MeshStandardMaterial({ color: tint, metalness: 0.75, roughness });
  const brass = metal(0xc29a4c, 0.34), steel = metal(0xc3c7ca, 0.28);
  const at = (mesh, x, y, z) => { mesh.position.set(x, y, z); return mesh; };
  const cut = (shape, depth, bevel) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 28 }).translate(0, 0, -depth / 2);
  const hole = (x, y, rx, ry = rx) => new THREE.Path().absellipse(x, y, rx, ry, 0, Math.PI * 2);

  const root = new THREE.Group();
  for (const [z, turn] of [[-0.0016, 0.45], [0.0016, 0.5]]) {
    const ring = at(new THREE.Mesh(new THREE.TorusGeometry(0.0255, 0.0018, 10, 48), steel), 0, STATION_KEY_FORM.ring, z);
    ring.rotation.y = turn;
    root.add(ring);
  }

  // 鍵。持ち手（三つ葉）・首の飾り・軸・歯
  const key = at(new THREE.Group(), 0, STATION_KEY_FORM.link, 0);
  const bow = new THREE.Shape();
  bow.absellipse(0, -0.017, 0.029, 0.023, 0, Math.PI * 2);
  bow.holes.push(hole(0, -0.015, 0.018, 0.0125));
  key.add(new THREE.Mesh(cut(bow, 0.004, 0.0016), brass));
  const lathe = (points) => new THREE.Mesh(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 28), brass);
  key.add(lathe([[0, -0.158], [0.0045, -0.157], [0.0058, -0.154], [0.0058, -0.066], [0.0085, -0.064], [0.0098, -0.06], [0.0085, -0.056], [0.0062, -0.054], [0.0075, -0.05], [0.0092, -0.046], [0.0075, -0.042], [0.005, -0.039], [0, -0.038]]));
  const teeth = new THREE.Shape([[0.003, -0.112], [0.031, -0.112], [0.031, -0.121], [0.021, -0.121], [0.021, -0.127], [0.033, -0.127], [0.033, -0.139], [0.024, -0.139], [0.024, -0.144], [0.031, -0.144], [0.031, -0.151], [0.003, -0.151]].map(([x, y]) => new THREE.Vector2(x, y)));
  key.add(new THREE.Mesh(cut(teeth, 0.0035, 0.0007), brass));
  key.rotation.z = 0.2;
  root.add(key);

  // 札。色の付いた板に、名前の紙を挟む
  const tag = at(new THREE.Group(), 0, STATION_KEY_FORM.link, 0.012);
  const w = 0.031, top = 0.004, bottom = -0.098, r = 0.011;
  const plate = new THREE.Shape();
  plate.moveTo(-w + r, bottom); plate.lineTo(w - r, bottom); plate.quadraticCurveTo(w, bottom, w, bottom + r);
  plate.lineTo(w, -0.022); plate.quadraticCurveTo(w, top, 0, top); plate.quadraticCurveTo(-w, top, -w, -0.022);
  plate.lineTo(-w, bottom + r); plate.quadraticCurveTo(-w, bottom, -w + r, bottom);
  plate.holes.push(hole(0, -0.0085, 0.006));
  tag.add(new THREE.Mesh(cut(plate, 0.005, 0.0014), new THREE.MeshStandardMaterial({ color, roughness: 0.36 })));
  const paper = stationCanvasTexture((g, W, H) => {
    g.fillStyle = '#efe9d8'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#8d8570'; g.lineWidth = 5; g.strokeRect(9, 9, W - 18, H - 18);
    g.fillStyle = '#26262a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(H * 0.44)}px sans-serif`;
    g.fillText(name, W / 2, H * 0.53, W * 0.86);
  }, 256, 0.044, 0.024);
  for (const side of [1, -1]) {
    const label = at(new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.024), new THREE.MeshStandardMaterial({ map: paper, roughness: 0.8 })), 0, -0.066, side * 0.0042);
    label.rotation.y = side > 0 ? 0 : Math.PI;
    tag.add(label);
  }
  tag.rotation.z = -0.16;
  root.add(tag);
  return { root, key, tag };
}

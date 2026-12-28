// 区域をまたいで使う寸法と部品。区域のファイルは、この定数と関数を使い、同じ処理を別の場所に書かない。
// 寸法はm。北が -Z、南が +Z、東が +X、西が -X。待合室の床の中央が原点。

const STATION_SIZE = Object.freeze({
  platformCenter: [0, 0, -33.6], // ホームの床の中央（線路は北側、床より1.1 m下）
  platformHeight: 5.0,
  concourseHeight: 4.0,
  ticketHeight: 3.4,
  waitingHeight: 3.4,
  sideHeight: 3.0,
  tunnelHeight: 2.6,
  doorHeight: 2.4
});

// 照明器具。天井に付く発光する板と、その下の光源（光源は全体で16個まで）
function stationLamp(context, [x, y, z], options = {}) {
  const { THREE } = Metaroom;
  const { size = [1.2, 0.05, 0.32], color = 0xfff1d6, intensity = 1, distance = 9, light = true } = options;
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(size[0], size[1], size[2]),
    new THREE.MeshStandardMaterial({ color: 0xe8e5dc, emissive: color, emissiveIntensity: 0.9, roughness: 0.35 })
  );
  panel.position.set(x, y - size[1] / 2, z); // y は天井の高さ。板の上面を天井に付ける
  context.render.scene.add(panel);
  if (light) context.objects.addLight({ position: [x, y - 0.2, z], color, intensity, distance });
  return panel;
}

// 指定の線分（軸と通る線、範囲）の上にあるか。壁を省く場所の判定に使う
function stationOnLine(line, point, tolerance = 0.01) {
  const [axis, at, from, to] = line;
  const [x, z] = point;
  const on = axis === 'x' ? Math.abs(x - at) < tolerance : Math.abs(z - at) < tolerance;
  const along = axis === 'x' ? z : x;
  return on && along >= from - tolerance && along <= to + tolerance;
}

// 文字や絵を描いた板。色を正しく出すため SRGB を指定する。壁に付けるか、置かれた位置のまま使う
function stationCanvasTexture(draw, pixels, w, h) {
  const { THREE } = Metaroom;
  const canvas = document.createElement('canvas');
  canvas.width = pixels;
  canvas.height = Math.round((pixels * h) / w);
  draw(canvas.getContext('2d'), canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function stationCanvasPanel(context, { size, position, pixels = 1024, draw, emissive = 0.04 }) {
  const { THREE } = Metaroom;
  const [w, h] = size;
  const texture = stationCanvasTexture(draw, pixels, w, h);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7, emissiveMap: texture, emissive: 0xffffff, emissiveIntensity: emissive }));
  mesh.position.set(...position);
  context.render.scene.add(mesh);
  context.objects.attachToWall(mesh);
  return mesh;
}

// 額縁の付いた絵。枠は立体の板で作り、絵は枠の内側に置く。
// 壁の面は axis（'x' は x=at の壁、'z' は z=at の壁）、部屋のほうは dir（-1 か +1）。u は壁に沿う位置、y は中心の高さ。
function stationFramedPicture(context, { axis, at, dir, u, y, size, border = 0.08, depth = 0.16, frame = 0x5b3b22, draw, pixels = 1400 }) {
  const { THREE } = Metaroom;
  const o = context.objects;
  const [w, h] = size;
  const d = depth + 0.01; // 壁の中へ 1 cm 入れて、面を揃えない
  const dc = at + (dir * (depth - 0.01)) / 2;
  const put = (uc, yc, su, sy) => {
    const s3 = axis === 'x' ? [d, sy, su] : [su, sy, d];
    const p3 = axis === 'x' ? [dc, yc, uc] : [uc, yc, dc];
    o.addBox({ size: s3, position: p3, surface: 'wood', color: frame });
  };
  put(u, y + h / 2 + border / 2, w, border);
  put(u, y - h / 2 - border / 2, w, border);
  put(u - (w / 2 + border / 2), y, border, h + 2 * border);
  put(u + (w / 2 + border / 2), y, border, h + 2 * border);
  const texture = stationCanvasTexture(draw, pixels, w, h);
  const { THREE: T } = Metaroom;
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: texture, roughness: 0.6 }));
  const front = at + (dir * depth) / 2;
  if (axis === 'x') {
    mesh.position.set(front, y, u);
    mesh.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  } else {
    mesh.position.set(u, y, front);
    mesh.rotation.y = dir > 0 ? 0 : Math.PI;
  }
  context.render.scene.add(mesh);
  return mesh;
}

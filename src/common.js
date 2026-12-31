// 区域をまたいで使う寸法と部品。区域のファイルは、この定数と関数を使い、同じ処理を別の場所に書かない。
// 寸法はm。北が -Z、南が +Z、東が +X、西が -X。待合室の床の中央が原点。

const STATION_SIZE = Object.freeze({
  platformCenter: [-6, 0, -33.6], // ホームの床の中央（線路は北側、床より1.1 m下）。x -27〜15 で、電車2両分
  platformHeight: 5.0,
  concourseHeight: 4.0,
  ticketHeight: 3.4,
  waitingHeight: 3.4,
  sideHeight: 3.0,
  tunnelHeight: 2.6,
  doorHeight: 2.4
});

// 地上への階段と、地面の高さ。地面は、ホームの天井（5.2）と線路のトンネル（4.8）より高くする
// 米田線の色。壁の帯・看板・路線図・車内の表示は color、駅番号の印は mark を使う
const STATION_LINE = Object.freeze({ color: '#2f6b54', mark: '#d9592b' });
const STATION_SURFACE = Object.freeze({ x: -10, z: -52.6, stairs: 44, rise: 0.12, run: 0.28, top: 5.28, west: -22.32 });

// 部屋の天井。灯具の光を返す明るい色
const STATION_CEILING = Object.freeze({ surface: 'ceiling', color: 0xd8d5cb });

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

// 何か所でも同じ絵を出すときに、1枚を共有する。key は絵の内容が決まる値。描き直す絵には使わない
const STATION_SHARED = new Map();
function stationShared(key, make) {
  if (!STATION_SHARED.has(key)) STATION_SHARED.set(key, make());
  return STATION_SHARED.get(key);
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

// 判子の絵柄（電球・傘・音符・信号機）。点検表（謎）と、後の謎でも使う。
// kind は 'light' | 'umbrella' | 'note' | 'signal'。(cx, cy) を中心に、半径 r の赤い判子として描く。
function stationDrawStamp(g, kind, cx, cy, r) {
  g.save();
  g.translate(cx, cy);
  g.strokeStyle = '#b8322a';
  g.fillStyle = '#b8322a';
  g.lineWidth = r * 0.14;
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
  g.lineWidth = r * 0.1;
  if (kind === 'light') {
    g.beginPath(); g.arc(0, -r * 0.12, r * 0.36, Math.PI * 0.85, Math.PI * 0.15 + Math.PI * 2, false); g.stroke();
    g.fillRect(-r * 0.2, r * 0.22, r * 0.4, r * 0.1);
    g.fillRect(-r * 0.12, r * 0.36, r * 0.24, r * 0.08);
  } else if (kind === 'umbrella') {
    g.beginPath(); g.arc(0, -r * 0.05, r * 0.42, Math.PI, 0); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(0, -r * 0.05); g.lineTo(0, r * 0.4); g.stroke();
    g.beginPath(); g.arc(r * 0.08, r * 0.4, r * 0.08, 0, Math.PI); g.stroke();
  } else if (kind === 'note') {
    g.beginPath(); g.ellipse(-r * 0.2, r * 0.25, r * 0.16, r * 0.12, -0.3, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(r * 0.22, r * 0.14, r * 0.16, r * 0.12, -0.3, 0, Math.PI * 2); g.fill();
    g.fillRect(-r * 0.06, -r * 0.4, r * 0.08, r * 0.62);
    g.fillRect(r * 0.24, -r * 0.5, r * 0.08, r * 0.62);
  } else if (kind === 'signal') {
    g.fillRect(-r * 0.2, -r * 0.45, r * 0.4, r * 0.9);
    g.fillStyle = '#fff';
    [-0.26, 0, 0.26].forEach((y, i) => { g.beginPath(); g.arc(0, r * y, r * 0.09, 0, Math.PI * 2); g.fill(); return i; });
  }
  g.restore();
}

// 物の見た目に、見えない当たり判定の箱を加える。物と一緒に動く。visible を false にすると通り抜けられる
function stationSolid(view, size, position, top = false) {
  const { THREE } = Metaroom;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ visible: false }));
  mesh.position.set(...position);
  mesh.raycast = () => {}; // 奥の部品を押せるようにする
  view.add(view.solid(mesh, { top }));
  return mesh;
}

// 見た目の部品を、物の位置に付け直す。物は位置（操作の距離）を持ち、部品は世界の絶対座標のまま置けるようにする。
// 物を position に置き、部品の座標は絶対座標で作った後にこの関数で包む。
function stationAnchorView(view, position, shift = [0, 0, 0]) {
  const { THREE } = Metaroom;
  const root = new THREE.Group();
  root.position.set(shift[0] - position[0], shift[1] - position[1], shift[2] - position[2]);
  view.children.slice().forEach((child) => root.add(child));
  view.add(root);
  return root;
}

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

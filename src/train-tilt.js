// 坂を走る電車を、線路の勾配に合わせて傾けて見せる。
// 物と人の動きは水平のまま計算し、描く間だけ、車体・乗っている人・車内の物・車内のカメラを同じだけ回す。

// 編成の中央が x のときの傾き（ラジアン）。両方の車両の中央の、線路の高さの差から求める
const stationTrainTilt = (x) => Math.atan2(stationTrackY(x) - stationTrackY(x - STATION_TRAIN_CAR.pitch), STATION_TRAIN_CAR.pitch);

function stationBuildTrainTilt(context, train) {
  const { THREE } = Metaroom, { scene } = context.render, axis = new THREE.Vector3(0, 0, 1);
  const center = new THREE.Vector3(), turn = new THREE.Quaternion(), first = new WeakMap(), moved = new WeakSet();
  let drawing = false;

  const inside = ({ position: p }) => Math.abs(p.x - center.x) < STATION_TRAIN_CAR.pitch + 0.2 && Math.abs(p.z - center.z) < 1.9 && p.y > center.y - 0.3 && p.y < center.y + 3;
  // 電車と一緒に動いている物か。線路脇に置いてある物は動かない
  const rides = (node) => {
    if (!inside(node)) return false;
    if (!first.has(node)) first.set(node, node.position.x);
    else if (Math.abs(node.position.x - first.get(node)) > 0.01) moved.add(node);
    return moved.has(node);
  };
  // 部屋ごとの入れ物（原点にあり、見た目を1つ持つグループ）は、中の物を調べる
  const content = (node) => (node.isGroup && node.children.length === 1 && node.position.lengthSq() === 0 ? node.children[0] : node);

  context.hooks.filter('render:frame', (draw, camera) => () => {
    const angle = train.visible ? stationTrainTilt(train.position.x) : 0;
    if (drawing || Math.abs(angle) < 1e-5 || context.render.renderer?.xr?.isPresenting) return draw(); // 鏡などの、描画の中の描画では二重に回さない
    center.copy(train.position);
    center.x -= STATION_TRAIN_CAR.pitch / 2;
    turn.setFromAxisAngle(axis, angle);
    const nodes = scene.children.map(content).filter((node) => node !== camera && (node === train || rides(node)));
    if (camera && inside(camera)) nodes.push(camera);
    const before = nodes.map(({ position, rotation }) => [position.clone(), rotation.clone()]); // 四元数で戻すと、真後ろを向いた体の rotation.y が変わる
    for (const { position, quaternion } of nodes) {
      position.sub(center).applyQuaternion(turn).add(center);
      quaternion.premultiply(turn);
    }
    drawing = true;
    try {
      return draw();
    } finally {
      drawing = false;
      nodes.forEach((node, k) => {
        node.position.copy(before[k][0]);
        node.rotation.copy(before[k][1]);
        node.updateMatrixWorld(); // 次の描画までの、押す部品の判定に使う
      });
    }
  }, { priority: 100 });
}

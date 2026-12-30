// 電車のつり革。横棒を天井から支え、つり革を棒のまわりに揺らす。
// 揺れは、電車の加速・減速・勾配に対する振り子の動きと、走行の振動を合わせたもの。位置の進みだけから求めるため、ほかの人にも同じように見える。

const STATION_STRAP = Object.freeze({
  bar: 2.1, ceiling: 2.86, z: 0.75, // 客室の床から、横棒と天井まで / 中央から横棒まで
  long: 0.29,       // 棒から輪の中心まで
  damping: 1.1,
  shake: 0.05       // 全速のときの、振動の大きさ（ラジアン）
});

// 支えの付いた横棒と、つり革。room は客室の床が原点。sway(前後の角度, 振動の大きさ, 時刻) で揺らす
function stationTrainStraps(room, steel) {
  const { THREE } = Metaroom, { bar, ceiling, z, long } = STATION_STRAP, spots = [];
  for (const side of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 12.8, 12).rotateZ(Math.PI / 2), steel);
    pipe.position.set(0, bar, side * z);
    room.add(pipe);
    for (const x of [-6.36, -3.2, 0, 3.2, 6.36]) {
      const stay = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, ceiling - bar, 12), steel), cap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 20), steel);
      stay.position.set(x, (ceiling + bar) / 2, side * z);
      cap.position.set(x, ceiling - 0.006, side * z);
      room.add(stay, cap);
    }
    for (let k = 0; k < 16; k += 1) spots.push([-6 + k * 0.8, bar, side * z]);
  }
  const parts = [ // 原点は横棒の中心
    [stationMerge([new THREE.BoxGeometry(0.025, 0.22, 0.008).translate(0, -0.125, 0), new THREE.TorusGeometry(0.02, 0.004, 8, 20).scale(1, 1, 3.2).rotateY(Math.PI / 2)]), 0x3b2f28, 0.8],
    [new THREE.TorusGeometry(0.05, 0.009, 10, 24).rotateY(Math.PI / 2).translate(0, -long, 0), 0xe9e4d6, 0.4]
  ].map(([geometry, color, roughness]) => {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ color, roughness }), spots.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    room.add(mesh);
    return mesh;
  });
  const matrix = new THREE.Matrix4(), turn = new THREE.Euler();
  const sway = (angle, shake, time) => {
    spots.forEach(([x, y, at], k) => {
      const phase = k * 2.4;
      turn.set(shake * (Math.sin(time * 5.3 + phase) + 0.5 * Math.sin(time * 8.7 + phase * 1.7)), 0, angle * (1 + 0.08 * Math.sin(phase)) + shake * 0.6 * Math.sin(time * 6.1 + phase * 1.3));
      matrix.makeRotationFromEuler(turn).setPosition(x, y, at);
      for (const mesh of parts) mesh.setMatrixAt(k, matrix);
    });
    for (const mesh of parts) mesh.instanceMatrix.needsUpdate = true;
  };
  sway(0, 0, 0);
  return sway;
}

// 編成全体のつり革の揺れを進める関数を作る。sways は車両ごとの sway
function stationStrapMotion(sways) {
  const gravity = 9.8, { long, damping, shake } = STATION_STRAP, h = 0.1;
  let angle = 0, speed = 0, rattle = 0, time = 0, still = false;
  return (state, dt) => {
    const at = (offset) => stationTrainX({ ...state, t: state.t + offset }), here = at(0);
    const pace = Math.abs(at(h) - at(-h)) / (2 * h), push = (at(h) - 2 * here + at(-h)) / (h * h);
    const rest = -Math.atan(Math.max(-3, Math.min(3, push)) / gravity) - stationTrainTilt(here); // 釣り合う角度。坂では、鉛直を保つ
    const goal = shake * Math.min(1, pace / 12);
    for (let left = Math.min(dt, 0.1); left > 0; left -= 0.02) { // 描く間隔が長くても、発散しない細かさで進める
      const step = Math.min(left, 0.02);
      speed += ((rest - angle) * gravity / long - speed * damping) * step;
      angle += speed * step;
      rattle += (goal - rattle) * Math.min(1, step * 1.2);
      time += step;
    }
    const quiet = Math.abs(speed) < 1e-3 && Math.abs(angle - rest) < 1e-3 && rattle < 5e-4;
    if (quiet && still) return;
    still = quiet;
    for (const sway of sways) sway(angle, rattle, time);
  };
}

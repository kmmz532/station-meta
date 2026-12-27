// 駅の細部（照明器具・柱・配管・消火器・ごみ箱・広告枠・線路の脇）。
// 同じ形の繰り返しは InstancedMesh にまとめる。
window.Station = window.Station || {};
window.Station.addProps = function (context, THREE, mats) {
  const scene = context.render.scene;
  const H = 2.6;
  const out = { tubes: [], exitLamp: null };

  // ---- 蛍光灯（天井）。同じ形なので InstancedMesh ----
  const tubeGeo = new THREE.BoxGeometry(0.12, 0.05, 1.3);
  const tubeMat = new THREE.MeshBasicMaterial({ color: 0xe9f1ff });
  const tubeSpots = [];
  [-3.2, 0, 3.2].forEach((z) => [-2.3, 2.3].forEach((x) => tubeSpots.push([x, z])));          // ホーム
  [-6, -9, -12].forEach((z) => [-2.3, 2.3].forEach((x) => tubeSpots.push([x, z])));          // 改札
  [-9, -11].forEach((z) => tubeSpots.push([-8.5, z]));                                        // 事務室
  const tubes = new THREE.InstancedMesh(tubeGeo, tubeMat, tubeSpots.length);
  const m4 = new THREE.Matrix4();
  tubeSpots.forEach(([x, z], i) => {
    m4.makeTranslation(x, H - 0.04, z);
    tubes.setMatrixAt(i, m4);
  });
  tubes.instanceMatrix.needsUpdate = true;
  scene.add(tubes);
  // ちらつく蛍光灯（ホームの端の1本だけ、明暗を変える）
  const flicker = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 1.3), new THREE.MeshBasicMaterial({ color: 0xe9f1ff }));
  flicker.position.set(2.3, H - 0.04, 2.8);
  scene.add(flicker);
  out.flicker = flicker;
  // 蛍光灯の傘（天井の金属の枠）
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 3.2), mats.metal(0x6c7178));
  frame.position.set(0, H - 0.02, -6);
  scene.add(frame);

  // ---- 柱（ホームの両側・改札の中央）。角は面取りの代わりに八角形 ----
  [[-4.2, -2.6], [-4.2, 2.6], [4.2, -2.6], [4.2, 2.6]].forEach(([x, z]) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, H, 8), mats.paint(0xc9c6bb));
    pillar.position.set(x, H / 2, z);
    scene.add(pillar);
    context.objects.addCollider(pillar);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.12, 8), mats.paint(0x3b3e44));
    base.position.set(x, 0.06, z);
    scene.add(base);
  });

  // ---- 配管（壁に沿う） ----
  const pipe = (len, axis, x, y, z) => {
    const geo = new THREE.CylinderGeometry(0.035, 0.035, len, 10);
    const m = new THREE.Mesh(geo, mats.metal(0x8f969c));
    if (axis === 'x') m.rotation.z = Math.PI / 2;
    if (axis === 'z') m.rotation.x = Math.PI / 2;
    m.position.set(x, y, z);
    scene.add(m);
  };
  pipe(9, 'z', -4.86, 2.25, -8.5);   // 改札の左の壁
  pipe(5, 'z', 4.86, 2.25, -9.5);    // 改札の右の壁
  pipe(7, 'z', -11.86, 2.2, -9);     // 事務室の奥の壁
  pipe(2.6, 'y', -4.86, 1.3, -6.3);  // 縦の配管

  // ---- 消火器箱（改札の右の壁） ----
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.3), mats.paint(0xb3261e));
  box.position.set(4.9, 1.1, -3.4);
  scene.add(box);
  const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.36, 8), mats.paint(0xd62f26));
  hose.position.set(4.9, 1.05, -3.4);
  hose.rotation.z = Math.PI / 2;
  scene.add(hose);

  // ---- ごみ箱（ホームのベンチの横） ----
  const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.7, 12), mats.metal(0x2f3439));
  bin.position.set(-4.1, 0.35, 3.8);
  scene.add(bin);
  context.objects.addCollider(bin);

  // ---- 広告枠（改札の右の壁） ----
  const adCanvas = document.createElement('canvas');
  adCanvas.width = 256;
  adCanvas.height = 384;
  const g = adCanvas.getContext('2d');
  g.fillStyle = '#1f2a3a';
  g.fillRect(0, 0, 256, 384);
  g.fillStyle = '#f0c24b';
  g.fillRect(20, 20, 216, 120);
  g.fillStyle = '#1b1b1b';
  g.textAlign = 'center';
  g.font = 'bold 40px "Yu Gothic", "Meiryo", sans-serif';
  g.fillText('米田ベーカリー', 128, 80);
  g.font = '24px "Yu Gothic", "Meiryo", sans-serif';
  g.fillText('深夜までの焼きたて', 128, 118);
  g.fillStyle = '#e8e8e8';
  g.font = '28px "Yu Gothic", "Meiryo", sans-serif';
  g.fillText('カレーパン', 128, 210);
  g.fillText('ふかふかメロンパン', 128, 250);
  g.fillStyle = '#ff8a5c';
  g.fillRect(40, 290, 176, 56);
  g.fillStyle = '#1b1b1b';
  g.font = 'bold 26px "Yu Gothic", "Meiryo", sans-serif';
  g.fillText('ご来店おまちしています', 128, 326);
  const adTex = new THREE.CanvasTexture(adCanvas);
  const frameMesh = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.0, 0.7), mats.metal(0x30343a));
  frameMesh.position.set(4.9, 1.6, -10);
  scene.add(frameMesh);
  const ad = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.96), new THREE.MeshBasicMaterial({ map: adTex }));
  ad.position.set(4.86, 1.6, -10);
  ad.rotation.y = -Math.PI / 2;
  scene.add(ad);

  // ---- 非常口の緑の灯（出口の上）と、奥の線路の暗さ ----
  const exitLamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.05), new THREE.MeshBasicMaterial({ color: 0x3bd87a }));
  exitLamp.position.set(-1.6, 2.35, -12.9);
  scene.add(exitLamp);
  out.exitLamp = exitLamp;

  // 線路の奥の看板の柱（ホームの端の架空の表示板）
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.4, 0.1), mats.metal(0x5b6066));
  post.position.set(6.2, 1.2, 4);
  scene.add(post);

  return out;
};

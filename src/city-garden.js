// 市役所前の広場の花壇・生け垣と、鳩の群れ。

// 花壇の範囲 [x0, x1, z0, z1]。出口から市役所までの通路（x 634〜640）と、鐘の置き場（624, 20 の周り）は空ける
const STATION_CITY_BEDS = Object.freeze([
  [621, 631, 0, 3.5], [643, 653, 0, 3.5], [621, 631, 27, 30], [643, 653, 27, 30], [612, 615.5, 8, 26], [658.5, 662, 8, 26]
]);

// 葉の面を箱の表面に敷き詰めた、長さ1 mの生け垣の形。amount は葉の面の数の割合
function stationHedgeShape(amount = 1) {
  const { THREE } = Metaroom;
  let seed = 90217;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const position = [], normal = [], uv = [], color = [];
  const faces = [[[0, 1, 0], [1, 0, 0], [0, 0, 1], 34], [[0, 0, 1], [1, 0, 0], [0, 1, 0], 34], [[0, 0, -1], [1, 0, 0], [0, 1, 0], 34], [[1, 0, 0], [0, 0, 1], [0, 1, 0], 14], [[-1, 0, 0], [0, 0, 1], [0, 1, 0], 14]];
  for (const [out, across, along, count] of faces) for (let k = 0; k < count * amount; k++) {
    const n = new THREE.Vector3(...out), a = random() - 0.5, b = random() - 0.5;
    const at = n.clone().multiplyScalar(0.44 + random() * 0.06).addScaledVector(new THREE.Vector3(...across), a).addScaledVector(new THREE.Vector3(...along), b);
    const face = n.clone().add(new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.9)).normalize();
    const u = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).cross(face).normalize(), v = new THREE.Vector3().crossVectors(face, u);
    const half = 0.15 + random() * 0.05, tone = 0.42 + random() * 0.3 + (at.y + 0.5) * 0.28;
    const shine = n.clone().lerp(face, 0.35).add(new THREE.Vector3(0, 0.25, 0)).normalize();
    for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      const c = at.clone().addScaledVector(u, p * half).addScaledVector(v, q * half);
      position.push(c.x, c.y, c.z); normal.push(shine.x, shine.y, shine.z); uv.push((p + 1) / 2, (q + 1) / 2); color.push(tone * 0.82, tone, tone * 0.8);
    }
  }
  const leaves = new THREE.BufferGeometry();
  for (const [name, data, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', color, 3]]) leaves.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  return leaves;
}

// 生け垣をまとめて置く。runs は [x0, x1, z0, z1, 下端, 高さ]。約1 mごとに区切る
function stationHedges(parent, runs) {
  const { THREE } = Metaroom;
  const pieces = runs.flatMap(([x0, x1, z0, z1, y, h]) => {
    const alongX = x1 - x0 > z1 - z0, length = Math.max(x1 - x0, z1 - z0), wide = Math.min(x1 - x0, z1 - z0), count = Math.max(1, Math.round(length));
    return Array.from({ length: count }, (_, k) => {
      const t = (k + 0.5) / count * length;
      return { at: alongX ? [x0 + t, y + h / 2, (z0 + z1) / 2] : [(x0 + x1) / 2, y + h / 2, z0 + t], size: [length / count, h, wide], turn: alongX ? 0 : Math.PI / 2 };
    });
  });
  const leaves = new THREE.InstancedMesh(stationHedgeShape(), stationTreeMaterials.leaves, pieces.length); // 材質は街路樹と共有
  const dummy = new THREE.Object3D();
  pieces.forEach(({ at, size, turn }, i) => {
    dummy.position.set(...at); dummy.rotation.set(0, turn + (i % 2) * Math.PI, 0); dummy.scale.set(...size); dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
  });
  leaves.userData.floating = true;
  parent.add(leaves);
  stationBoxes(parent, pieces.map(({ at, size, turn }) => ({ at, size: [size[0], size[1] * 0.86, size[2] * 0.84], turn: [0, turn, 0], color: 0x2c3d22 })), { roughness: 1 });
}

// 花壇。石の縁・土・外周の低い生け垣・色ごとに植え分けた花
function stationFlowerBeds(context, plaza) {
  const { THREE } = Metaroom, o = context.objects;
  const runs = [], flowers = [], tufts = [];
  const colors = [0xd8382f, 0xf2c02c, 0xf6f1ea, 0x7a4fb0, 0xe87fa6, 0xf08a35];
  const random = (k) => { const v = Math.sin((k + 1) * 127.1) * 43758.5; return v - Math.floor(v); };
  STATION_CITY_BEDS.forEach(([x0, x1, z0, z1], bed) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    for (const s of [-1, 1]) {
      o.addBox({ size: [w, 0.34, 0.22], position: [cx, 0.17, cz + s * (d / 2 - 0.11)], surface: 'concrete', color: 0xb5ad9c, parent: plaza });
      o.addBox({ size: [0.22, 0.34, d - 0.44], position: [cx + s * (w / 2 - 0.11), 0.17, cz], surface: 'concrete', color: 0xb5ad9c, parent: plaza });
      runs.push([x0 + 0.24, x1 - 0.24, ...(s < 0 ? [z0 + 0.24, z0 + 0.66] : [z1 - 0.66, z1 - 0.24]), 0.26, 0.36]);
      runs.push([...(s < 0 ? [x0 + 0.24, x0 + 0.66] : [x1 - 0.66, x1 - 0.24]), z0 + 0.66, z1 - 0.66, 0.26, 0.36]);
    }
    o.addBox({ size: [w - 0.44, 0.28, d - 0.44], position: [cx, 0.14, cz], surface: 'soil', color: 0x4d3b2a, parent: plaza });
    // 長い辺に沿って、色を帯に分ける
    const step = 0.25, long = Math.max(w, d) - 1.6, short = Math.min(w, d) - 1.6;
    for (let i = 0; i * step <= long; i++) for (let j = 0; j * step <= short; j++) {
      const k = flowers.length, a = i * step - long / 2 + (random(k) - 0.5) * 0.12, b = j * step - short / 2 + (random(k + 9e3) - 0.5) * 0.12;
      const [x, z] = w > d ? [cx + a, cz + b] : [cx + b, cz + a], tall = 0.55 + random(k + 2e3) * 0.09;
      const edge = Math.abs(b) > short / 2 - 0.3;
      flowers.push({ x, z, y: tall, color: colors[edge ? 2 : (Math.floor(i * step / 1.7) + bed) % colors.length], size: 0.85 + random(k + 5e3) * 0.4, turn: random(k + 7e3) * 6.3 });
      if (k % 4 === 0) tufts.push([x, z]);
    }
  });
  stationHedges(plaza, runs);

  // 花。6枚の花びらと、黄色い芯
  const at = [], tint = [], up = new THREE.Vector3();
  for (let k = 0; k < 6; k++) {
    const p = (turn, r, y) => [Math.cos(turn) * r, y, Math.sin(turn) * r], a = k / 6 * Math.PI * 2;
    const [tip, left, right, heart] = [p(a, 0.1, 0.012), p(a + 0.5, 0.075, 0.026), p(a - 0.5, 0.075, 0.026), [0, 0, 0]];
    at.push(...heart, ...left, ...tip, ...heart, ...tip, ...right);
    tint.push(0.5, 0.4, 0.3, 1, 1, 1, 0.9, 0.9, 0.9, 0.5, 0.4, 0.3, 0.9, 0.9, 0.9, 1, 1, 1);
    const [q, r] = [p(a, 0.024, 0.022), p(a + Math.PI / 3, 0.024, 0.022)];
    at.push(0, 0.03, 0, ...r, ...q); tint.push(1.6, 1.3, 0.3, 1.4, 1.1, 0.2, 1.4, 1.1, 0.2);
  }
  const head = new THREE.BufferGeometry();
  head.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  head.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  head.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const petals = new THREE.InstancedMesh(head, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75 }), flowers.length);
  const dummy = new THREE.Object3D(), shade = new THREE.Color();
  flowers.forEach(({ x, y, z, color, size, turn }, i) => {
    dummy.position.set(x, y, z);
    up.set(Math.sin(turn * 5) * 0.4, 1, Math.cos(turn * 3) * 0.4).normalize();
    dummy.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, up);
    dummy.rotateY(turn);
    dummy.scale.setScalar(size); dummy.updateMatrix();
    petals.setMatrixAt(i, dummy.matrix);
    petals.setColorAt(i, shade.set(color).multiplyScalar(0.85 + (i % 7) * 0.03));
  });
  petals.userData.floating = true;
  plaza.add(petals);
  // 花の下の葉。生け垣と同じ形を、平たくして敷く
  const green = new THREE.InstancedMesh(stationHedgeShape(0.3), stationTreeMaterials.leaves, tufts.length);
  tufts.forEach(([x, z], i) => {
    dummy.position.set(x, 0.42, z); dummy.rotation.set(0, i * 2.4, 0); dummy.scale.set(0.75, 0.26, 0.75); dummy.updateMatrix();
    green.setMatrixAt(i, dummy.matrix);
  });
  green.userData.floating = true;
  plaza.add(green);
}

// 鳩。地面をついばみ、人が3 m以内に近づくと飛び立って、離れた所へ降りる。画面ごとに動く。動かす関数 (dt) を返す
function stationPigeons(context, plaza, count = 12) {
  const { THREE } = Metaroom;
  const grounds = [[646, 21.5], [628, 8.5], [637, 24], [654, 8], [607.5, 18], [667, 16], [645, 8]]; // 降りる場所の中央
  const paint = (geometry, color) => {
    const flat = geometry.toNonIndexed(), c = new THREE.Color(color), data = [];
    for (let i = 0; i < flat.attributes.position.count; i++) data.push(c.r, c.g, c.b);
    flat.setAttribute('color', new THREE.Float32BufferAttribute(data, 3));
    return flat;
  };
  const ball = (r, [sx, sy, sz], [x, y, z], tilt = 0) => new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz).rotateX(tilt).translate(x, y, z);
  const tail = new THREE.BoxGeometry(0.07, 0.012, 0.13).rotateX(0.12).translate(0, 0.115, -0.17);
  const legs = [-1, 1].flatMap((s) => [new THREE.CylinderGeometry(0.005, 0.005, 0.07, 6).translate(s * 0.028, 0.035, 0), new THREE.BoxGeometry(0.026, 0.006, 0.05).translate(s * 0.028, 0.004, 0.012)]);
  const parts = [[ball(0.07, [0.92, 0.88, 1.75], [0, 0.125, -0.01], -0.18), 0x8d97a3], [ball(0.042, [0.95, 1.5, 1], [0, 0.185, 0.092], 0.3), 0x4c7068], [ball(0.034, [0.9, 0.95, 1.1], [0, 0.245, 0.118]), 0x66717f],
    [new THREE.ConeGeometry(0.009, 0.036, 8).rotateX(Math.PI / 2 + 0.2).translate(0, 0.24, 0.166), 0x3a3633], [tail, 0x515a66], ...legs.map((leg) => [leg, 0xb5523f]),
    ...[-1, 1].map((s) => [ball(0.006, [1, 1, 1], [s * 0.029, 0.25, 0.128]), 0xd9681f])].map(([geometry, color]) => paint(geometry, color));
  const body = stationMerge(parts), tones = new Float32Array(parts.flatMap((part) => Array.from(part.attributes.color.array)));
  body.setAttribute('color', new THREE.BufferAttribute(tones, 3));
  // 翼。付け根を原点に +X へ伸びる。先と後ろの縁に濃い帯
  const wing = new THREE.PlaneGeometry(0.27, 0.12, 6, 3).rotateX(-Math.PI / 2).translate(0.135, 0, 0), pos = wing.attributes.position, dye = [];
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getX(i) / 0.27, back = pos.getZ(i) < -0.01;
    pos.setZ(i, pos.getZ(i) * (1 - t * t * 0.65) - t * 0.05); pos.setY(i, Math.sin(t * Math.PI) * 0.016);
    const v = t > 0.8 ? 0.12 : back && t > 0.2 && t < 0.7 ? 0.16 : 0.42; dye.push(v, v * 1.06, v * 1.14);
  }
  wing.setAttribute('color', new THREE.Float32BufferAttribute(dye, 3));
  wing.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  const bodies = new THREE.InstancedMesh(body, material, count), wings = new THREE.InstancedMesh(wing, material, count * 2);
  for (const mesh of [bodies, wings]) { mesh.frustumCulled = false; mesh.userData.floating = true; plaza.add(mesh); }
  const shade = new THREE.Color();
  for (let i = 0; i < count; i++) { bodies.setColorAt(i, shade.setScalar(i % 5 === 3 ? 1.5 : 0.8 + (i * 7 % 5) * 0.1)); for (const k of [0, 1]) wings.setColorAt(i * 2 + k, shade); }

  const spot = (bird, [x, z]) => { const a = Math.random() * Math.PI * 2, r = 0.4 + Math.random() * 1.7; bird.tx = x + Math.cos(a) * r; bird.tz = z + Math.sin(a) * r; };
  const birds = Array.from({ length: count }, (_, i) => {
    const bird = { x: 0, y: 0, z: 0, yaw: Math.random() * 6, clock: Math.random() * 9, wait: Math.random() * 3, fly: -1, long: 1, sx: 0, sz: 0, tx: 0, tz: 0, high: 2, home: grounds[i < 8 ? 0 : 1] };
    spot(bird, bird.home); bird.x = bird.tx; bird.z = bird.tz;
    return bird;
  });
  const startle = (bird, px, pz) => {
    const open = grounds.filter(([x, z]) => Math.hypot(x - px, z - pz) > 7).sort((a, b) => Math.hypot(a[0] - bird.x, a[1] - bird.z) - Math.hypot(b[0] - bird.x, b[1] - bird.z));
    bird.home = open[Math.floor(Math.random() * 2)] ?? grounds[0];
    spot(bird, bird.home);
    bird.sx = bird.x; bird.sz = bird.z; bird.fly = -Math.random() * 0.12;
    bird.long = 1.2 + Math.hypot(bird.tx - bird.x, bird.tz - bird.z) / 6.5; bird.high = 2.2 + Math.random() * 1.6;
  };
  const dummy = new THREE.Object3D(), arm = new THREE.Object3D(), matrix = new THREE.Matrix4();
  dummy.rotation.order = arm.rotation.order = 'YXZ';
  return (dt) => {
    const { x: px = 0, y: py = -9, z: pz = 0 } = context.player?.group.position ?? {};
    for (let i = 0; i < count; i++) {
      const bird = birds[i];
      bird.clock += dt;
      let pitch = 0, flap = null;
      if (bird.fly === -1) {
        const near = Math.hypot(bird.x - px, bird.z - pz);
        if (near < 3 && py > -1.5) startle(bird, px, pz);
        const dx = bird.tx - bird.x, dz = bird.tz - bird.z, far = Math.hypot(dx, dz);
        if (bird.wait > 0) { // 立ち止まって、ついばむ
          bird.wait -= dt;
          pitch = Math.max(0, Math.sin(bird.clock * 6.5)) ** 2 * (Math.sin(bird.clock * 0.9 + i) > -0.3 ? 0.85 : 0);
          if (bird.wait <= 0) spot(bird, bird.home);
        } else if (far < 0.05) bird.wait = 1.5 + Math.random() * 4;
        else { // 歩く。首の代わりに体を小さく揺らす
          const turn = Math.atan2(dx, dz) - bird.yaw;
          bird.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 7);
          const go = Math.min(far, dt * 0.32);
          bird.x += dx / far * go; bird.z += dz / far * go;
          pitch = Math.sin(bird.clock * 16) * 0.07;
        }
      }
      if (bird.fly !== -1) {
        bird.fly = bird.fly < 0 ? Math.min(0, bird.fly + dt) : bird.fly + dt / bird.long;
        const t = Math.min(1, Math.max(0, bird.fly)), s = t * t * (3 - 2 * t);
        bird.x = bird.sx + (bird.tx - bird.sx) * s; bird.z = bird.sz + (bird.tz - bird.sz) * s;
        bird.y = Math.sin(Math.PI * t ** 0.8) * bird.high;
        bird.yaw = Math.atan2(bird.tx - bird.sx, bird.tz - bird.sz);
        pitch = -0.5 * Math.cos(Math.PI * t * 0.9);
        flap = Math.sin(bird.clock * (t < 0.75 ? 42 : 30)) * 0.95 + 0.2;
        if (t >= 1) { bird.fly = -1; bird.y = 0; bird.wait = 1 + Math.random() * 3; }
      }
      dummy.position.set(bird.x, bird.y + 0.008, bird.z);
      dummy.rotation.set(pitch, bird.yaw, 0);
      dummy.updateMatrix();
      bodies.setMatrixAt(i, dummy.matrix);
      for (const s of [-1, 1]) {
        arm.position.set(s * 0.045, 0.158, 0.05);
        // 畳んだ翼は体の横に沿わせて後ろへ向ける
        if (flap === null) { arm.rotation.set(-0.12, s > 0 ? 1.5 : Math.PI - 1.5, 0); arm.position.x = s * 0.062; arm.position.y = 0.15; arm.scale.set(0.8, 1, 0.7); arm.rotation.x = s * 1.05; }
        else { arm.rotation.set(0, s > 0 ? 0 : Math.PI, flap); arm.scale.set(1, 1, s); }
        arm.updateMatrix();
        wings.setMatrixAt(i * 2 + (s + 1) / 2, matrix.multiplyMatrices(dummy.matrix, arm.matrix));
      }
    }
    bodies.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
  };
}

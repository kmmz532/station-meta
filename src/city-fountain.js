// 市役所前の広場の噴水。縁に座れる石の水盤と、水があふれて落ちる2段の受け皿。
// 水の粒の位置は、頂点シェーダーが時刻から求める。動かす関数 (dt) を返す。

const STATION_FOUNTAIN = Object.freeze({
  at: [637, 0, 14],
  radius: 4, rim: 0.45, water: 0.34,  // 水盤の外の半径・縁の高さ・水面の高さ
  bowls: [[1.7, 1.5], [0.85, 2.45]], // 受け皿の [半径, 縁の高さ]
  jets: 16
});

function stationBuildFountain(context, plaza) {
  const { THREE } = Metaroom, o = context.objects;
  const { at, radius, rim, water, bowls } = STATION_FOUNTAIN;
  const root = new THREE.Group();
  root.position.set(...at);
  plaza.add(root);
  const stone = 0xc9c1b0, dark = 0x9d9585;
  const lathe = (points, color) => stationMesh(root, new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 72), [0, 0, 0], 'concrete', color);

  // 水盤。踏み石・腰・丸みのある笠石・内側の壁
  lathe([[radius + 0.34, 0], [radius + 0.34, 0.05], [radius + 0.31, 0.07], [radius - 0.1, 0.07]], dark);
  lathe([[radius - 0.02, 0.07], [radius - 0.02, 0.12], [radius - 0.1, 0.16], [radius - 0.1, rim - 0.12]], stone);
  lathe([[radius - 0.1, rim - 0.12], [radius - 0.02, rim - 0.1], [radius, rim - 0.07], [radius, rim - 0.03], [radius - 0.03, rim], [radius - 0.52, rim], [radius - 0.56, rim - 0.03], [radius - 0.56, rim - 0.1], [radius - 0.5, rim - 0.12], [radius - 0.5, 0.05]], 0xd6cebd);
  stationMesh(root, new THREE.CircleGeometry(radius - 0.5, 64), [0, 0.06, 0], 'tile', 0x6fa3ac, [-Math.PI / 2, 0, 0]);
  const joints = []; // 笠石と腰の継ぎ目
  for (let k = 0; k < 24; k++) {
    const a = (k + 0.5) / 24 * Math.PI * 2;
    joints.push({ size: [0.012, 0.008, 0.47], at: [Math.sin(a) * (radius - 0.275), rim - 0.002, Math.cos(a) * (radius - 0.275)], color: 0x8a8272, turn: [0, a, 0] });
    joints.push({ size: [0.014, rim - 0.29, 0.012], at: [Math.sin(a) * (radius - 0.098), 0.24, Math.cos(a) * (radius - 0.098)], color: 0x8a8272, turn: [0, a, 0] });
  }
  stationBoxes(root, joints);

  // 中央の柱と、2段の受け皿
  lathe([[0.95, 0.05], [0.95, 0.5], [0.85, 0.56], [0.6, 0.62], [0.42, 0.78], [0.36, 0.95], [0.44, 1.1], [0.5, 1.16]], stone);
  lathe([[0.4, 1.3], [0.42, 1.5], [0.26, 1.62], [0.2, 1.85], [0.24, 2.02], [0.3, 2.1]], stone);
  for (const [r, top] of bowls) {
    const d = r * 0.21;
    lathe([[r * 0.2, top - d], [r * 0.5, top - d * 0.9], [r * 0.82, top - d * 0.55], [r * 0.97, top - d * 0.2], [r + 0.03, top - 0.05], [r + 0.03, top - 0.012], [r, top], [r - 0.07, top - 0.004], [r - 0.12, top - 0.05], [r * 0.6, top - d * 0.6], [0.1, top - d * 0.7]], 0xd6cebd);
  }
  lathe([[0.16, 2.3], [0.12, 2.42], [0.06, 2.55], [0.045, 2.62], [0.001, 2.62]], 0xb39a5c); // 噴き出し口

  // 水面
  const ripple = stationMisakiRipple();
  ripple.repeat.set(3, 3);
  const surface = new THREE.MeshStandardMaterial({ color: 0x5f9fae, roughness: 0.14, metalness: 0.2, normalMap: ripple, normalScale: new THREE.Vector2(0.5, 0.5), transparent: true, opacity: 0.72, depthWrite: false });
  for (const [r, y] of [[radius - 0.5, water], [bowls[0][0] - 0.05, bowls[0][1] - 0.015], [bowls[1][0] - 0.05, bowls[1][1] - 0.015]]) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 48), surface);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = y;
    root.add(disc);
  }

  // 受け皿の縁から落ちる水の幕。縦の筋の絵を下へ流す
  const veil = stationCanvasTexture((g, W, H) => {
    g.lineCap = 'round';
    for (let i = 0; i < 230; i++) {
      const x = (i * 97.3) % W, y = (i * 61.7) % H, long = H * (0.15 + (i % 7) * 0.07);
      g.strokeStyle = `rgba(236,247,250,${0.12 + (i % 5) * 0.09})`; g.lineWidth = 1 + i % 4;
      for (const dy of [-H, 0]) { g.beginPath(); g.moveTo(x, y + dy); g.lineTo(x, y + dy + long); g.stroke(); }
    }
  }, 512, 1, 0.5);
  veil.wrapS = veil.wrapT = THREE.RepeatWrapping;
  veil.repeat.set(3, 1);
  const sheet = new THREE.MeshStandardMaterial({ map: veil, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.25, emissive: 0xbfe0e8, emissiveIntensity: 0.12 });
  for (const [[r, top], base] of [[bowls[0], water], [bowls[1], bowls[0][1]]]) {
    const curve = Array.from({ length: 9 }, (_, k) => new THREE.Vector2(r + 0.04 + 0.16 * Math.sqrt(1 - k / 8), base + (top - base) * k / 8));
    root.add(new THREE.Mesh(new THREE.LatheGeometry(curve, 64), sheet));
  }
  // 水が落ちる所の泡
  const foam = new THREE.MeshStandardMaterial({ map: stationCanvasTexture((g, W, H) => {
    for (let i = 0; i < 700; i++) {
      const a = i * 2.4, r = W * (0.4 + ((i * 37) % 100 - 50) / 1100);
      g.fillStyle = `rgba(245,252,255,${0.15 + (i % 5) * 0.09})`; g.beginPath(); g.arc(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r, 1 + i % 5, 0, Math.PI * 2); g.fill();
    }
  }, 512, 1, 1), transparent: true, depthWrite: false, roughness: 0.6 });
  for (const [r, y] of [[bowls[0][0] + 0.2, water + 0.012], [bowls[1][0] + 0.2, bowls[0][1] + 0.002]]) {
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(r / 0.4, r / 0.4), foam);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = y;
    root.add(ring);
  }

  const drops = stationFountainDrops(root);

  // 縁は歩いて越えられない高さとし、内側へは入れない。外を向いて座れる席を8つ置く
  const hidden = new THREE.MeshBasicMaterial({ visible: false });
  const shape = (geometry, x, y, z, turn = 0) => {
    const mesh = new THREE.Mesh(geometry, hidden);
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    root.add(mesh);
    return mesh;
  };
  o.addCollider(shape(new THREE.CylinderGeometry(radius, radius, rim, 32), 0, rim / 2, 0));
  o.addCollider(shape(new THREE.CylinderGeometry(radius - 0.55, radius - 0.55, 2.6, 24), 0, 1.3, 0), { top: false });
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * Math.PI * 2, r = radius - 0.25;
    o.addSeat(shape(new THREE.BoxGeometry(0.8, rim, 0.5), Math.sin(a) * r, rim / 2, Math.cos(a) * r, a), { yaw: a, count: 1 });
  }

  return (dt) => {
    ripple.offset.set((ripple.offset.x + dt * 0.05) % 1, (ripple.offset.y + dt * 0.08) % 1);
    veil.offset.y = (veil.offset.y + dt * 1.6) % 1;
    drops.value = (drops.value + dt) % 3600;
  };
}

// 上がって落ちる水の粒。縁の近くの16本と、頂の1本。時刻の uniform を返す
function stationFountainDrops(root) {
  const { THREE } = Metaroom;
  const { water, bowls, jets } = STATION_FOUNTAIN;
  let seed = 4421;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const position = [], velocity = [], life = [];
  const drop = (from, speed, seconds, size) => { position.push(...from); velocity.push(...speed); life.push(random(), seconds, size); };
  const nozzles = [];
  for (let k = 0; k < jets; k++) {
    const a = (k + 0.5) / jets * Math.PI * 2, [s, c] = [Math.sin(a), Math.cos(a)];
    nozzles.push(new THREE.CylinderGeometry(0.022, 0.034, 0.12, 12).translate(s * 3.1, water + 0.03, c * 3.1));
    for (let i = 0; i < 80; i++) {
      const wide = 0.05, pull = -2.05 + (random() - 0.5) * 0.1;
      drop([s * 3.1, water + 0.08, c * 3.1], [s * pull + (random() - 0.5) * wide, 5.45 + (random() - 0.5) * 0.12, c * pull + (random() - 0.5) * wide], 0.82, 0.024 + random() * 0.026);
    }
  }
  stationMesh(root, stationMerge(nozzles), [0, 0, 0], 'brass', 0xa88a4c);
  for (let i = 0; i < 420; i++) {
    const a = random() * Math.PI * 2, r = random() * 0.55, up = 4.7 - r * 0.9 + random() * 0.3;
    drop([0, 2.6, 0], [Math.sin(a) * r, up, Math.cos(a) * r], (up + Math.sqrt(up * up + 19.6 * (2.6 - bowls[1][1]))) / 9.8, 0.024 + random() * 0.034);
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, data] of [['position', position], ['velocity', velocity], ['life', life]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.8, 0), 4.2);
  const time = { value: 0 }, height = { value: 700 }, pixels = new THREE.Vector2();
  const material = new THREE.ShaderMaterial({
    uniforms: { time, height },
    transparent: true, depthWrite: false,
    vertexShader: `uniform float time, height; attribute vec3 velocity, life; varying float fade;
      void main() {
        float t = fract(time / life.y + life.x) * life.y;
        vec4 view = modelViewMatrix * vec4(position + velocity * t - vec3(0.0, 4.9 * t * t, 0.0), 1.0);
        gl_Position = projectionMatrix * view;
        float size = life.z * projectionMatrix[1][1] * height * 0.5 / -view.z;
        gl_PointSize = max(size, 1.5);
        fade = min(1.0, size / 1.5) * 0.75;
      }`,
    fragmentShader: `varying float fade;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(mix(vec3(0.95), vec3(0.6, 0.75, 0.8), d * d), fade * (1.0 - smoothstep(0.55, 1.0, d)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const points = new THREE.Points(geometry, material);
  points.userData.floating = true;
  points.onBeforeRender = (renderer) => { height.value = renderer.getDrawingBufferSize(pixels).y; };
  root.add(points);
  return time;
}

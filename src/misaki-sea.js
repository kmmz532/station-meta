// 線路の北に広がる海（ゆっくり動く波）、岬の岩場、その先の灯台。
// 灯台の光は STATION_MISAKI.pattern の順に、長（1.6 秒）・短（0.45 秒）で光り、間は 0.7 秒、1巡の後は 4 秒消える。
// 時刻は共有の world.time から決めるため、全員の画面で同じ光り方になる。返信灯が解けた後は、ゆっくり点いたままにする。

const STATION_MISAKI_SEA = Object.freeze({
  level: -2.2,                           // 水面の高さ
  base: [352, 5.5, -96],                 // 灯台の根元（岬の頂）
  flashes: [1.6, 0.45, 0.45, 1.6, 0.45], // 長・短の順。STATION_MISAKI.pattern と同じ
  gap: 0.7,                              // 光と光の間
  rest: 4,                               // 1巡の後に消えている時間
  steady: 0.9                            // 返信灯が解けた後の明るさ（0〜1）
});

// 灯台の光の強さ（0〜1）。time は共有の時刻（秒）
function stationMisakiLit(time) {
  const { flashes, gap, rest } = STATION_MISAKI_SEA;
  const span = flashes.reduce((sum, s) => sum + s, 0) + gap * (flashes.length - 1) + rest;
  const t = time % span;
  let at = 0;
  for (const len of flashes) {
    if (t >= at && t < at + len) return 1;
    at += len + gap;
  }
  return 0;
}

// 灯台の見た目の部品（原点は根元の中央）。手前（南）の扉と、頂の灯室が、ホームから見える
function stationMisakiLighthouseClasses() {
  const { THREE, ObjectView, EntityObject } = Metaroom;

  class MisakiLighthouseView extends ObjectView {
    constructor(lighthouse) {
      super(lighthouse);
      const white = new THREE.MeshStandardMaterial({ color: 0xf1efe8, roughness: 0.5 });
      const red = new THREE.MeshStandardMaterial({ color: 0xb8322a, roughness: 0.5 });
      const iron = new THREE.MeshStandardMaterial({ color: 0x2c3236, roughness: 0.4, metalness: 0.6 });
      const add = (geometry, material, position, rotation = [0, 0, 0]) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(...position);
        mesh.rotation.set(...rotation);
        this.add(mesh);
        return mesh;
      };

      // 塔（下が太く、上が細い）と、赤い帯
      add(new THREE.CylinderGeometry(1.5, 2.4, 15, 32), white, [0, 7.5, 0]);
      for (const y of [3.4, 8.2]) add(new THREE.CylinderGeometry(1.95 - (y / 15) * 0.9, 2.06 - (y / 15) * 0.9, 1.0, 32), red, [0, y, 0]);
      // 扉（南側、ホームへ向ける）と、枠と、上の窓
      add(new THREE.BoxGeometry(0.95, 2.1, 0.16), iron, [0, 1.05, 2.28]);
      add(new THREE.BoxGeometry(1.2, 0.12, 0.2), white, [0, 2.2, 2.32]);
      const glassLow = new THREE.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xffb347, emissiveIntensity: 0.6, roughness: 0.2 });
      for (const y of [5.6, 10.6]) add(new THREE.BoxGeometry(0.3, 0.8, 0.12), glassLow, [0, y, 1.9]);

      // 回廊。床と手すり（細い柱と、上の棒）
      add(new THREE.CylinderGeometry(2.5, 2.5, 0.3, 32), iron, [0, 15.15, 0]);
      for (let k = 0; k < 16; k += 1) {
        const a = (k / 16) * Math.PI * 2;
        add(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), iron, [Math.cos(a) * 2.4, 15.6, Math.sin(a) * 2.4]);
      }
      add(new THREE.TorusGeometry(2.4, 0.03, 6, 48), iron, [0, 16.05, 0], [Math.PI / 2, 0, 0]);

      // 灯室。ガラスは発光する材質で、光る間は明るくする
      this.glassMat = new THREE.MeshStandardMaterial({ color: 0xbfe0e8, emissive: 0xfff2c8, emissiveIntensity: 0.05, transparent: true, opacity: 0.85, roughness: 0.1 });
      this.scale.setScalar(1.3); // ホームから遠いため、少し大きくする
      add(new THREE.CylinderGeometry(1.25, 1.25, 2.0, 24), this.glassMat, [0, 16.3, 0]);
      for (let k = 0; k < 8; k += 1) {
        const a = (k / 8) * Math.PI * 2;
        add(new THREE.BoxGeometry(0.06, 2.0, 0.06), iron, [Math.cos(a) * 1.26, 16.3, Math.sin(a) * 1.26]);
      }
      add(new THREE.ConeGeometry(1.6, 1.0, 24), iron, [0, 17.8, 0]);
      add(new THREE.SphereGeometry(0.16, 12, 8), iron, [0, 18.4, 0]);

      // にじむ光（加算の板）。灯室のそばの強い光と、遠くまで広がる薄い光
      const halo = (w, z) => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 256;
        const g = canvas.getContext('2d');
        const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
        grad.addColorStop(0, 'rgba(255,244,205,1)');
        grad.addColorStop(0.25, 'rgba(255,230,160,0.55)');
        grad.addColorStop(1, 'rgba(255,220,140,0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, 256, 256);
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        const material = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
        add(new THREE.PlaneGeometry(w, w), material, [0, 16.3, z]);
        return material;
      };
      this.halo = halo(5, 1.4);
      this.wideHalo = halo(16, 1.9);

      // 海面の反射。灯台の南の水面に、細く長い板を置く（加算）
      this.reflection = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const refl = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 22), this.reflection);
      refl.rotation.x = -Math.PI / 2;
      refl.position.set(0, STATION_MISAKI_SEA.level - STATION_MISAKI_SEA.base[1] + 0.05, 24);
      this.add(refl);
    }

    // 光り方は共有の時刻から決まるため、毎フレーム見る
    animating() { return true; }

    update() {
      const world = this.object.world;
      const accepted = Boolean(world?.object('misaki.beacon')?.state.accepted);
      const on = accepted ? STATION_MISAKI_SEA.steady : stationMisakiLit(world?.time ?? 0);
      this.glassMat.emissiveIntensity = 0.05 + on * 3.2;
      this.halo.opacity = on * 0.95;
      this.wideHalo.opacity = on * 0.35;
      this.reflection.opacity = on * 0.55;
    }
  }

  class MisakiLighthouse extends EntityObject {}
  return { MisakiLighthouse, MisakiLighthouseView };
}

function stationMisakiSea(context, group) {
  const { THREE, surfaceMesh } = Metaroom;
  const { level, base } = STATION_MISAKI_SEA;

  // 海。ホームの北の護岸から先へ広がり、波は時間で少しずつ動く（見た目だけで、規則には関係しない）
  const water = new THREE.PlaneGeometry(160, 158.8, 64, 40);
  const waterMesh = new THREE.Mesh(water, new THREE.MeshStandardMaterial({ color: 0x2d6e7e, roughness: 0.22, metalness: 0.1 }));
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(360, level, -41.2 - 158.8 / 2);
  group.add(waterMesh);
  let clock = 0;
  const flat = water.attributes.position.array.slice();
  context.hooks.on('simulation:tick', (dt = 0) => {
    clock += dt;
    const pos = water.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const x = flat[i * 3], y = flat[i * 3 + 1];
      pos.setZ(i, 0.05 * Math.sin(x * 0.22 + clock * 0.6) + 0.04 * Math.cos(y * 0.31 - clock * 0.5));
    }
    pos.needsUpdate = true;
  });

  // 岬の岩場。大きな塊と、手前の小さな岩。根元は水面の下まで埋める
  const rock = (center, scale, seed, color = 0x5d5950) => {
    const geo = new THREE.IcosahedronGeometry(1, 3);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + 0.16 * Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 - seed) + 0.08 * Math.sin(y * 5.3 + z * 1.9);
      p.setXYZ(i, x * k, y * k, z * k);
    }
    geo.computeVertexNormals();
    const mesh = surfaceMesh(geo, 'concrete', { color });
    mesh.position.set(...center);
    mesh.scale.set(...scale);
    group.add(mesh);
  };
  rock([base[0], -2.0, base[2]], [24, 7.5, 18], 1.2);
  rock([338, -1.8, -66], [4.5, 2.2, 3.5], 2.4);
  rock([368, -1.9, -74], [3.2, 2.0, 2.6], 0.7, 0x6a655b);
  rock([322, -1.9, -82], [5.5, 2.2, 4.0], 3.1, 0x66605a);

  // 灯台は別の物（EntityObject）として置く。光り方は見た目の中で、共有の時刻から決める
  const { MisakiLighthouse, MisakiLighthouseView } = stationMisakiLighthouseClasses();
  const lighthouse = new MisakiLighthouse();
  context.entities.place('misaki.lighthouse', lighthouse, {
    position: [base[0], base[1], base[2]],
    room: STATION_MISAKI.room,
    parent: group,
    view: new MisakiLighthouseView(lighthouse),
    label: '灯台'
  });
}

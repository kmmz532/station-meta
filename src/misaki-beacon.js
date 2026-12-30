// 返信灯と備品箱。台の上に「長」「短」の2つの押しボタン・押した順を示す灯・海へ向いた投光器があり、
// 台の下は扉付きの備品箱。灯台と同じ順に送り返すと受け付け、扉が開いて中が見える。
// 判定は本体の Keypad（id: misaki.beacon）を使う。見た目は KeypadView を使わず、自作の ObjectView で描く。

function stationMisakiBeaconClasses() {
  const { THREE, Keypad, ObjectView, surfaceMesh } = Metaroom;

  // 押した順と、押した値を覚える。判定は Keypad と同じ。断る場合の理由は持たない
  class MisakiBeacon extends Keypad {
    static state = { lastKey: '', presses: 0 };
    static actions = { press: { label: '押す', reach: 2.4, accepts: (key) => key === '長' || key === '短' } };
    press(player, key) {
      if (this.state.accepted) return;
      this.state.lastKey = key;
      this.state.presses += 1;
      super.press(player, key);
    }
  }

  const matte = (color, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const wood = STATION_MISAKI_PLATFORM.wood;
  const pickLens = (key) => (key === '長' ? 0.9 : 0.3);

  class MisakiBeaconView extends ObjectView {
    constructor(beacon) {
      super(beacon);
      const put = (parent, geometry, material, x, y, z, rot = [0, 0, 0]) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.rotation.set(...rot);
        parent.add(mesh);
        return mesh;
      };
      this.pivot = null;
      this.open = 0;
      this.alarm = 0;
      this.flash = 0;
      this.seen = null;

      // 箱の中身が空洞の板組み。内側の奥は、うすく発光させる
      const shell = matte(wood, 0.8);
      put(this, new THREE.BoxGeometry(0.9, 1.0, 0.03), shell, 0, 0.5, 0.235);
      put(this, new THREE.BoxGeometry(0.03, 1.0, 0.5), shell, -0.435, 0.5, 0);
      put(this, new THREE.BoxGeometry(0.03, 1.0, 0.5), shell, 0.435, 0.5, 0);
      put(this, new THREE.BoxGeometry(0.9, 0.03, 0.5), shell, 0, 0.015, 0);
      put(this, new THREE.BoxGeometry(0.9, 0.03, 0.5), shell, 0, 0.985, 0);
      // 扉の枠（前面の開口は x -0.41〜0.41、y 0.05〜0.9）
      for (const [w, h, x, y] of [[0.84, 0.05, 0, 0.925], [0.84, 0.05, 0, 0.025], [0.03, 0.85, -0.425, 0.475], [0.03, 0.85, 0.425, 0.475]]) {
        put(this, new THREE.BoxGeometry(w, h, 0.04), matte(0x4a3420, 0.7), x, y, -0.25);
      }
      this.inner = new THREE.MeshStandardMaterial({ color: 0x1d2a27, emissive: 0x7fe0c0, emissiveIntensity: 0.3, roughness: 0.9 });
      put(this, new THREE.PlaneGeometry(0.84, 0.88), this.inner, 0, 0.475, 0.2, [0, Math.PI, 0]);

      // 扉。左の蝶番を軸に開く（開くと、中の灯が見える）
      this.pivot = new THREE.Group();
      this.pivot.position.set(-0.41, 0.475, -0.25);
      this.add(this.pivot);
      const doorMat = surfaceMesh(new THREE.BoxGeometry(0.82, 0.86, 0.035), 'wood', { color: 0x7a5230 });
      doorMat.position.set(0.41, 0, 0);
      this.pivot.add(doorMat);
      put(this.pivot, new THREE.CylinderGeometry(0.012, 0.012, 0.1, 10), matte(0xc4c9ce, 0.35, 0.8), 0.7, 0, -0.03, [Math.PI / 2, 0, 0]);
      put(this.pivot, new THREE.BoxGeometry(0.05, 0.28, 0.02), matte(0xc4c9ce, 0.35, 0.8), 0.7, 0, -0.03);

      // 台。木の上に金属の天板を載せ、その上に2つの押しボタンと、押した順の灯5つ
      put(this, new THREE.BoxGeometry(1.0, 0.04, 0.7), matte(0x6e7b78, 0.4, 0.5), 0, 1.02, 0);
      const buttonMat = (color) => matte(color, 0.35, 0.1);
      this.lamps = [0, 1, 2, 3, 4].map((i) => {
        const lamp = put(this, new THREE.BoxGeometry(0.09, 0.03, 0.09), new THREE.MeshStandardMaterial({ color: 0x55534c, emissive: 0xffb347, emissiveIntensity: 0.05 }), -0.36 + i * 0.18, 1.045, 0.2);
        return lamp.material;
      });
      for (const [x, label] of [[-0.2, '長'], [0.2, '短']]) {
        const key = put(this, new THREE.CylinderGeometry(0.06, 0.07, 0.07, 28), buttonMat(label === '長' ? 0xc0392b : 0x2f6fb0), x, 1.075, -0.1);
        this.button(key, 'press', label, { label, sound: 'audio/switch' });
        const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.14), new THREE.MeshStandardMaterial({ map: stationCanvasTexture((g, W, H) => { g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, W, H); g.fillStyle = '#1d1d1f'; g.font = `bold ${Math.round(H * 0.7)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, W / 2, H * 0.55); }, 256, 0.14, 0.14), roughness: 0.6 }));
        tag.rotation.x = -Math.PI / 2;
        tag.position.set(x, 1.0415, 0.12);
        this.add(tag);
      }

      // 手掛かりの札。台の北の縁に立てる
      const cardMap = stationCanvasTexture((g, W, H) => {
        g.fillStyle = '#f6f2e4'; g.fillRect(0, 0, W, H);
        g.strokeStyle = '#2f2a24'; g.lineWidth = 8; g.strokeRect(14, 14, W - 28, H - 28);
        g.fillStyle = '#2f2a24'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `bold ${Math.round(H * 0.2)}px "Yu Gothic", sans-serif`; g.fillText('返信灯', W / 2, H * 0.22);
        g.font = `${Math.round(H * 0.13)}px "Yu Gothic", sans-serif`;
        g.fillText('灯台の光と同じ順に、', W / 2, H * 0.47);
        g.fillText('長・短を送り返すこと。', W / 2, H * 0.65);
        g.fillText('返事が合えば、備品箱が開く。', W / 2, H * 0.83);
      }, 1300, 1.3, 0.42);
      // 札は箱の西側に立て、ボタンへの見通しを遮らないようにする
      put(this, new THREE.BoxGeometry(0.05, 1.0, 0.05), matte(0x4f5a57, 0.4, 0.6), -0.95, 0.5, 0.1);
      put(this, new THREE.PlaneGeometry(0.9, 0.29), new THREE.MeshStandardMaterial({ map: cardMap, roughness: 0.7 }), -0.95, 1.2, -0.1, [0, Math.PI, 0]);

      // 海へ向いた投光器（北向き）。柱の上に傾けず載せ、レンズは発光する材質で光らせる
      put(this, new THREE.BoxGeometry(0.08, 0.3, 0.08), matte(0x4f5a57, 0.4, 0.6), 0, 1.18, 0.32);
      put(this, new THREE.CylinderGeometry(0.11, 0.13, 0.32, 24), matte(0x2c3236, 0.4, 0.6), 0, 1.38, 0.1, [Math.PI / 2, 0, 0]);
      this.lens = new THREE.MeshStandardMaterial({ color: 0x3a3f42, emissive: 0xfff0c0, emissiveIntensity: 0, roughness: 0.2 });
      put(this, new THREE.CircleGeometry(0.1, 24), this.lens, 0, 1.38, -0.07, [0, Math.PI, 0]);

      // 箱の床から台まで、通り抜けられないようにする（扉の中は見えるが、人は入れない）
      stationSolid(this, [1.0, 1.05, 0.7], [0, 0.525, 0], false);
    }

    animating() { return this.alarm > 0 || this.flash > 0 || this.open !== this.target(); }

    target() { return this.object.state.accepted ? 1 : 0; }

    update(dt = 0) {
      const { input, accepted, mistakes, presses, lastKey } = this.object.state;
      this.alarm = Math.max(0, this.alarm - dt);
      this.flash = Math.max(0, this.flash - dt);
      if (this.seen) {
        if (presses > this.seen.presses) {
          this.flash = pickLens(lastKey);
          this.playSound(lastKey === '長' ? 'audio/notes:E4' : 'audio/notes:E5');
        }
        if (mistakes > this.seen.mistakes) {
          this.alarm = 1.2;
          this.playSound('audio/error');
        }
        if (accepted && !this.seen.accepted) this.playSound('audio/unlock');
      }
      this.seen = { accepted, mistakes, presses };

      // 扉。受け付けた後だけ、ゆっくり開く（途中から参加した人は、最初から開いた状態で見える）
      const goal = accepted ? 1 : 0;
      const step = dt > 0 ? (dt * 0.8) : 1;
      this.open = goal > this.open ? Math.min(goal, this.open + step) : Math.max(goal, this.open - step);
      this.pivot.rotation.y = this.open * 1.9;

      // 押した順の灯。受け付けた後は全部ともり、断られた間は赤くなる
      this.lamps.forEach((material, i) => {
        if (accepted) {
          material.color.setHex(0x9fe0b0);
          material.emissive.setHex(0x2fbf5a);
          material.emissiveIntensity = 1.2;
          return;
        }
        const lit = i < input.length;
        const alarm = this.alarm > 0;
        material.color.setHex(alarm ? 0x6a2a24 : 0x55534c);
        material.emissive.setHex(alarm ? 0xff3b2e : 0xffb347);
        material.emissiveIntensity = alarm ? 1.4 : lit ? 1.4 : 0.05;
      });
      this.lens.emissiveIntensity = this.flash > 0 ? 3 : 0;
    }
  }

  return { MisakiBeacon, MisakiBeaconView };
}

function stationMisakiBeacon(context, group) {
  const { MisakiBeacon, MisakiBeaconView } = stationMisakiBeaconClasses();
  const beacon = new MisakiBeacon({ code: STATION_MISAKI.pattern, keys: [['長', '短']] });
  context.entities.place('misaki.beacon', beacon, {
    position: STATION_MISAKI.box,
    room: STATION_MISAKI.room,
    parent: group,
    view: new MisakiBeaconView(beacon),
    label: '返信灯'
  });
}

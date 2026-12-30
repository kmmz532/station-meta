// 止まった柱時計（謎1）と、時刻が合ったら開く引き戸。
// 時計は、長針（5分ずつ）と短針（1時間ずつ）のつまみを押して合わせる。答えは0:30。
// 規則（状態の変更）と見た目は分けて書く。クラスは関数の中に書き、ほかのファイルと名前が重ならないようにする。

const STATION_CLOCK_ANSWER = { hour: 0, minute: 30 };

function stationClockClasses() {
  const { THREE, EntityObject, ObjectView, Door, DoorView } = Metaroom;

  class WaitingClock extends EntityObject {
    static state = { hour: 3, minute: 50, solved: false };
    static actions = {
      minute: { label: '進める' },
      hour: { label: '進める' },
      minuteBy: { accepts: (step) => step === 1 || step === -1 }, // ホイール
      hourBy: { accepts: (step) => step === 1 || step === -1 }
    };

    minute() { return this.minuteBy(null, 1); }
    minuteBy(_player, step) {
      if (this.state.solved) return this.refuse('時刻は合っています');
      this.state.minute = (this.state.minute + 5 * step + 60) % 60;
      this.check();
      return undefined;
    }

    hour() { return this.hourBy(null, 1); }
    hourBy(_player, step) {
      if (this.state.solved) return this.refuse('時刻は合っています');
      this.state.hour = (this.state.hour + step + 12) % 12;
      this.check();
      return undefined;
    }

    check() {
      if (this.state.hour === STATION_CLOCK_ANSWER.hour && this.state.minute === STATION_CLOCK_ANSWER.minute) {
        this.state.solved = true;
      }
    }
  }

  // 見た目: 台座・胴・頭の3つに分けた木の箱に、文字盤・振り子の窓・つまみを付ける。状態が変わったら針を動かし、合った時に鐘を鳴らす
  class WaitingClockView extends ObjectView {
    constructor(clock) {
      super(clock);
      this.time = 0;
      this.rang = clock.state.solved;
      const cy = 1.45, wood = 0x6b4426, dark = 0x4f3019;
      this.buildCase(wood, dark);

      const canvas = document.createElement('canvas');
      canvas.width = 1024; canvas.height = 1024;
      this.paintDial(canvas.getContext('2d'));
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      const dial = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.55 }));
      dial.position.set(0, cy, 0.17);
      this.add(dial);
      stationMesh(this, new THREE.TorusGeometry(0.238, 0.011, 14, 64), [0, cy, 0.176], 'brass', 0xc9a24a);

      // 針（文字盤の前）。先を細くし、根元に釣り合いのおもりを付ける
      const hands = new THREE.Group();
      hands.position.set(0, cy, 0.182);
      const handMat = new THREE.MeshStandardMaterial({ color: 0x14110e, roughness: 0.35 });
      const hand = (length, width, ring) => {
        const shape = new THREE.Shape([[-width * 0.35, -0.045], [width * 0.35, -0.045], [width * 0.5, length * 0.55], [width * 1.1, length * 0.7], [0, length], [-width * 1.1, length * 0.7], [-width * 0.5, length * 0.55]].map(([x, y]) => new THREE.Vector2(x, y)));
        const group = new THREE.Group();
        group.add(new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.003, bevelEnabled: false }), handMat));
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(ring, ring, 0.004, 20).rotateX(Math.PI / 2), handMat);
        disc.position.set(0, -0.045, 0.0015);
        group.add(disc);
        return group;
      };
      this.hourHand = hand(0.135, 0.024, 0.014);
      this.minuteHand = hand(0.2, 0.015, 0.01);
      this.minuteHand.position.z = 0.006;
      hands.add(this.hourHand, this.minuteHand);
      stationRod(hands, [0.012, 0.014, 0.014], [0, 0, 0.007], 'brass', 0xc9a24a, [Math.PI / 2, 0, 0]);
      this.add(hands);

      // 振り子（胴の窓の奥で揺れる）
      this.pivot = new THREE.Group();
      this.pivot.position.set(0, 0.86, 0.03);
      stationPart(this.pivot, [0.014, 0.34, 0.006], [0, -0.17, 0], 'wood', dark);
      stationTurned(this.pivot, [[0, -0.012], [0.05, -0.008], [0.062, 0], [0.05, 0.008], [0, 0.012]], [0, -0.35, 0], 'brass', 0xc9a24a).rotation.x = Math.PI / 2;
      this.add(this.pivot);

      // つまみ（文字盤の下。長針と短針）と、名前の札
      this.knobMeshes = [['長針', -0.12], ['短針', 0.12]].map(([name, x]) => {
        stationRod(this, [0.056, 0.06, 0.012], [x, 0.93, 0.206], 'brass', 0xa07c36, [Math.PI / 2, 0, 0], 32);
        const mesh = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.05], [0.03, 0.05], [0.042, 0.042], [0.044, 0.03], [0.026, 0.018], [0.026, 0]].map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 32).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd2a94c, metalness: 0.6, roughness: 0.32, envMap: stationReflection(), side: THREE.DoubleSide }));
        mesh.position.set(x, 0.93, 0.21);
        this.add(mesh);
        const map = stationCanvasTexture((g, W, H) => {
          g.fillStyle = '#efe6cf'; g.fillRect(0, 0, W, H);
          g.strokeStyle = '#8a6a34'; g.lineWidth = 6; g.strokeRect(6, 6, W - 12, H - 12);
          g.fillStyle = '#2b2118'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(H * 0.6)}px serif`;
          g.fillText(name, W / 2, H * 0.54);
        }, 256, 0.14, 0.06);
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.06), new THREE.MeshStandardMaterial({ map, roughness: 0.6 }));
        plate.position.set(x, 0.838, 0.2015);
        this.add(plate);
        return mesh;
      });
      this.button(this.knobMeshes[0], 'minute', undefined, { label: '長針', wheel: 'minuteBy' });
      this.button(this.knobMeshes[1], 'hour', undefined, { label: '短針', wheel: 'hourBy' });
      this.apply();
    }

    // 箱。胴の前面は、つまみの付く板と、振り子の見える窓に分ける
    buildCase(wood, dark) {
      const put = (size, at, color = wood) => stationPart(this, size, at, 'wood', color);
      // 台座
      put([0.72, 0.05, 0.42], [0, 0.025, 0], dark);
      put([0.68, 0.24, 0.39], [0, 0.17, 0]);
      put([0.5, 0.14, 0.012], [0, 0.17, 0.198], dark);
      put([0.72, 0.03, 0.42], [0, 0.305, 0], dark);
      // 胴
      put([0.6, 0.8, 0.02], [0, 0.72, -0.18], 0x3a2616);
      for (const side of [-1, 1]) {
        put([0.03, 0.8, 0.36], [side * 0.285, 0.72, 0]);
        put([0.1, 0.48, 0.03], [side * 0.22, 0.56, 0.18]);
        stationRod(this, [0.012, 0.012, 0.47], [side * 0.163, 0.56, 0.192], 'brass', 0xc9a24a, null, 12);
      }
      put([0.54, 0.05, 0.03], [0, 0.345, 0.18]);
      put([0.54, 0.32, 0.03], [0, 0.96, 0.185]); // つまみの付く板
      const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0.05, depthWrite: false, envMap: stationReflection() });
      const pane = (w, h, y, z) => { const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass); mesh.position.set(0, y, z); mesh.raycast = () => {}; this.add(mesh); };
      pane(0.34, 0.43, 0.585, 0.186);
      // 頭（文字盤の部屋）
      put([0.74, 0.04, 0.42], [0, 1.135, 0], dark);
      put([0.68, 0.72, 0.3], [0, 1.51, -0.03]);
      for (const side of [-1, 1]) {
        put([0.08, 0.6, 0.05], [side * 0.3, 1.45, 0.145]);
        stationRod(this, [0.02, 0.02, 0.5], [side * 0.3, 1.45, 0.185], 'wood', dark);
        for (const y of [-0.26, 0.26]) stationRod(this, [0.027, 0.027, 0.035], [side * 0.3, 1.45 + y, 0.185], 'brass', 0xc9a24a);
        put([0.52, 0.05, 0.05], [0, 1.45 + side * 0.275, 0.145]);
      }
      put([0.76, 0.05, 0.44], [0, 1.895, 0], dark);
      put([0.7, 0.09, 0.4], [0, 1.965, 0]);
      put([0.8, 0.045, 0.47], [0, 2.03, 0], dark);
      pane(0.5, 0.5, 1.45, 0.2);
    }

    // 文字盤。四隅の飾りと、ローマ数字
    paintDial(g) {
      const C = 512;
      g.fillStyle = '#7a5a2a'; g.fillRect(0, 0, 1024, 1024);
      g.strokeStyle = '#c9a24a'; g.lineWidth = 6;
      for (const sx of [0, 1]) for (const sy of [0, 1]) for (const r of [60, 90, 118]) { g.beginPath(); g.arc(sx * 1024, sy * 1024, r, 0, Math.PI * 2); g.stroke(); }
      const face = g.createRadialGradient(C, C, 80, C, C, 490);
      face.addColorStop(0, '#f8f1df'); face.addColorStop(1, '#e9dcbd');
      g.fillStyle = face; g.beginPath(); g.arc(C, C, 486, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#2b2118';
      for (const [r, w] of [[462, 5], [424, 3]]) { g.lineWidth = w; g.beginPath(); g.arc(C, C, r, 0, Math.PI * 2); g.stroke(); }
      for (let i = 0; i < 60; i += 1) {
        const a = (i / 60) * Math.PI * 2, long = i % 5 === 0;
        g.lineWidth = long ? 14 : 5;
        g.beginPath(); g.moveTo(C + Math.sin(a) * 424, C - Math.cos(a) * 424); g.lineTo(C + Math.sin(a) * 462, C - Math.cos(a) * 462); g.stroke();
      }
      g.fillStyle = '#2b2118'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 100px serif';
      ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => {
        const a = (i / 12) * Math.PI * 2;
        g.save(); g.translate(C + Math.sin(a) * 346, C - Math.cos(a) * 346); g.scale(0.82, 1); g.fillText(n, 0, 6); g.restore();
      });
      g.font = '600 40px serif'; g.fillText('米 田 駅', C, C + 170);
    }

    apply() {
      const { hour, minute } = this.object.state;
      this.minuteHand.rotation.z = -(minute / 60) * Math.PI * 2;
      this.hourHand.rotation.z = -((hour % 12) + minute / 60) / 12 * Math.PI * 2;
    }

    // 状態が変わったときと、振り子が動いている間（animating が真の間は毎フレーム）に呼ばれる
    update(dt = 0) {
      this.apply();
      this.time += dt;
      this.pivot.rotation.z = Math.sin(this.time * 2.2) * 0.28;
      if (this.object.state.solved && !this.rang) {
        this.rang = true;
        this.playSound('audio/success', { range: 25 });
      }
    }

    animating() {
      return true;
    }
  }

  // 引き戸は、時計が合うと自分で開く（規則の tick の中で状態を変える）
  class WaitingSlideDoor extends Door {
    awake() {
      return !this.state.open;
    }

    tick() {
      if (!this.state.open && this.world.object('waiting.clock')?.state.solved) this.state.open = true;
    }
  }

  return { WaitingClock, WaitingClockView, WaitingSlideDoor, DoorView };
}

function stationBuildClockAndDoor(context) {
  const { WaitingClock, WaitingClockView, WaitingSlideDoor, DoorView } = stationClockClasses();
  const clock = new WaitingClock();
  context.entities.place('waiting.clock', clock, {
    position: [-4.66, 0, -1.8],
    yaw: Math.PI / 2,
    view: new WaitingClockView(clock),
    label: '柱時計'
  });
  const door = new WaitingSlideDoor({ width: 1.6, height: STATION_SIZE.doorHeight });
  context.entities.place('waiting.door', door, {
    position: [0, 0, -4.1], // 開いた扉は壁の中へ収まる
    view: new DoorView(door, { style: 'slide', surface: 'wood', color: 0x6b4426 }),
    label: '引き戸',
    prompts: () => !door.state.open // 時計が合うと開き、以後は開いたまま
  });
}

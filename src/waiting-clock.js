// 止まった柱時計（謎1）と、時刻が合ったら開く引き戸。
// 時計は、長針（5分ずつ）と短針（1時間ずつ）のつまみを押して合わせる。答えは0:30。
// 規則（状態の変更）と見た目は分けて書く。クラスは関数の中に書き、ほかのファイルと名前が重ならないようにする。

const STATION_CLOCK_ANSWER = { hour: 0, minute: 30 };

function stationClockClasses() {
  const { THREE, EntityObject, ObjectView, Door, DoorView, surfaceMesh } = Metaroom;

  class WaitingClock extends EntityObject {
    static state = { hour: 3, minute: 50, solved: false };
    static actions = {
      minute: { label: '進める' },
      hour: { label: '進める' }
    };

    minute() {
      if (this.state.solved) return this.refuse('時刻は合っています');
      this.state.minute = (this.state.minute + 5) % 60;
      this.check();
      return undefined;
    }

    hour() {
      if (this.state.solved) return this.refuse('時刻は合っています');
      this.state.hour = (this.state.hour + 1) % 12;
      this.check();
      return undefined;
    }

    check() {
      if (this.state.hour === STATION_CLOCK_ANSWER.hour && this.state.minute === STATION_CLOCK_ANSWER.minute) {
        this.state.solved = true;
      }
    }
  }

  // 見た目: 木の箱に文字盤・ガラス・振り子・つまみ。状態が変わったら針を動かし、合った時に鐘を鳴らす
  class WaitingClockView extends ObjectView {
    constructor(clock) {
      super(clock);
      this.time = 0;
      this.rang = clock.state.solved;
      const cx = 0, cy = 1.45;
      const body = surfaceMesh(new THREE.BoxGeometry(0.7, 2.0, 0.4), 'wood', { color: 0x6b4426 });
      body.position.set(0, 1.0, 0);
      const top = surfaceMesh(new THREE.BoxGeometry(0.8, 0.1, 0.46), 'wood', { color: 0x4f3019 });
      top.position.set(0, 2.05, 0);
      this.add(body, top);

      // 文字盤（ローマ数字）
      const canvas = document.createElement('canvas');
      canvas.width = 512; canvas.height = 512;
      const g = canvas.getContext('2d');
      g.fillStyle = '#5b3b22'; g.fillRect(0, 0, 512, 512);
      g.fillStyle = '#f4ecd8'; g.beginPath(); g.arc(256, 256, 252, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#2b2118'; g.lineWidth = 14; g.beginPath(); g.arc(256, 256, 236, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#2b2118'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '600 56px serif';
      const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
      numerals.forEach((n, i) => {
        const a = (i / 12) * Math.PI * 2;
        g.fillText(n, 256 + Math.sin(a) * 176, 256 - Math.cos(a) * 176);
      });
      for (let i = 0; i < 60; i += 1) {
        const a = (i / 60) * Math.PI * 2, len = i % 5 === 0 ? 18 : 8;
        g.lineWidth = i % 5 === 0 ? 5 : 2;
        g.beginPath();
        g.moveTo(256 + Math.sin(a) * (206 - len), 256 - Math.cos(a) * (206 - len));
        g.lineTo(256 + Math.sin(a) * 206, 256 - Math.cos(a) * 206);
        g.stroke();
      }
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const dial = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 }));
      dial.position.set(cx, cy, 0.21);
      this.add(dial);

      // 針（文字盤の前）
      const hands = new THREE.Group();
      hands.position.set(cx, cy, 0.225);
      const handMat = new THREE.MeshStandardMaterial({ color: 0x1c1712, roughness: 0.4 });
      this.hourHand = new THREE.Group();
      this.minuteHand = new THREE.Group();
      const hourMesh = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.15, 0.01), handMat);
      hourMesh.position.y = 0.075;
      const minuteMesh = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.22, 0.01), handMat);
      minuteMesh.position.y = 0.11;
      this.hourHand.add(hourMesh);
      this.minuteHand.add(minuteMesh);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 12), handMat);
      pin.rotation.x = Math.PI / 2;
      hands.add(this.hourHand, this.minuteHand, pin);
      this.add(hands);

      // ガラス扉（前に薄く重なる）
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 1.1), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.05 }));
      glass.position.set(0, 1.2, 0.235);
      this.add(glass);

      // 振り子（箱の中で揺れる）
      this.pivot = new THREE.Group();
      this.pivot.position.set(0, 1.25, 0.1);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.5, 8), handMat);
      rod.position.y = -0.25;
      const bob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.8, roughness: 0.3 }));
      bob.position.y = -0.52;
      this.pivot.add(rod, bob);
      this.add(this.pivot);

      // つまみ（文字盤の下。長針と短針）
      this.knobs = [
        { name: '長針', x: -0.12 },
        { name: '短針', x: 0.12 }
      ];
      this.knobMeshes = this.knobs.map((k) => {
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 20), new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.7, roughness: 0.35 }));
        mesh.rotation.x = Math.PI / 2;
        mesh.position.set(k.x, 0.88, 0.23);
        this.add(mesh);
        return mesh;
      });
      this.button(this.knobMeshes[0], 'minute', undefined, { label: '長針' });
      this.button(this.knobMeshes[1], 'hour', undefined, { label: '短針' });
      this.apply();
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
    position: [0, 0, -4],
    view: new DoorView(door, { style: 'slide', surface: 'wood', color: 0x6b4426 }),
    label: '引き戸',
    prompts: () => !door.state.open // 時計が合うと開き、以後は開いたまま
  });
}

// 機械室と、謎4（照明の仕事）。6本のレバーで電流を組み、最後に主開閉器を入れる。
// 正しい組は「改札・放送・ホーム・換気」（計60）。電流計の緑は58〜62。
// 正しい組で送電すると、非常灯の赤から白へ変わり、換気扇が回り、点検表の「照明」が済む。
// 違う組では火花の音とともに主開閉器が下り、レバーはそのまま残る。
// 規則（状態の変更）と見た目は分けて書く。クラスは関数の中に書き、ほかのファイルと名前が重ならないようにする。

const STATION_LEVERS = Object.freeze([
  { id: 'waiting', name: '待合室', value: 15, z: -24.975 },
  { id: 'gate', name: '改札', value: 20, z: -24.425 },
  { id: 'broadcast', name: '放送', value: 10, z: -23.875 },
  { id: 'platform', name: 'ホーム', value: 25, z: -23.325 },
  { id: 'sign', name: '看板', value: 30, z: -22.775 },
  { id: 'fan', name: '換気', value: 5, z: -22.225 }
]);
const STATION_ANSWER = Object.freeze(['gate', 'broadcast', 'platform', 'fan']);
const STATION_PANEL = Object.freeze({ x: 12.94, y: 1.65, z: -23.6 }); // 分電盤（東の壁）
const STATION_MACHINE = Object.freeze({ x0: 7, x1: 13, z0: -26.5, z1: -20.7, height: 3.0, cz: -23.6 });

function stationMachineClasses() {
  const { THREE, EntityObject, ObjectView, surfaceMesh } = Metaroom;

  // 分電盤。レバー6本と主開閉器。針は、上げたレバーの合計を指す
  class MachinePanel extends EntityObject {
    static state = { waiting: false, gate: false, broadcast: false, platform: false, sign: false, fan: false, power: false, sparks: 0 };
    static actions = {
      pull: { label: '切り替える', reach: 2.4, accepts: (id) => STATION_LEVERS.some((l) => l.id === id) },
      switchMain: { label: '主開閉器', reach: 2.4 }
    };

    pull(_player, id) {
      if (this.state.power) return this.refuse('送電中は動かせません');
      this.state[id] = !this.state[id];
      return undefined;
    }

    switchMain() {
      if (this.state.power) {
        this.state.power = false;
        return undefined;
      }
      const on = STATION_LEVERS.filter((l) => this.state[l.id]).map((l) => l.id).sort();
      const answer = [...STATION_ANSWER].sort();
      if (on.length === answer.length && on.every((id, i) => id === answer[i])) {
        this.state.power = true;
      } else {
        this.state.sparks += 1; // 火花。開閉器は下りたまま
      }
      return undefined;
    }
  }

  // 分電盤の見た目。針・電流計・照明・換気扇を、状態に合わせて動かす
  class MachinePanelView extends ObjectView {
    constructor(panel, { light, emergency, fan }) {
      super(panel);
      this.light = light;
      this.emergency = emergency;
      this.fan = fan;
      this.shown = 0;
      this.lastPower = panel.state.power;
      this.lastSparks = panel.state.sparks;
      const { x, y, z } = STATION_PANEL;
      const plate = surfaceMesh(new THREE.BoxGeometry(0.12, 2.7, 3.8), 'steel', { color: 0xa9b2b6 });
      plate.position.set(x, 1.65, z);
      this.add(plate);
      this.buildFrame(x - 0.06, z);

      // 電流計（一辺 0.9 m）。面は西（-X）を向く
      this.gauge = new THREE.Group();
      this.gauge.position.set(12.87, 2.45, z);
      this.gauge.rotation.y = -Math.PI / 2;
      const dial = new THREE.Mesh(new THREE.CircleGeometry(0.44, 64), new THREE.MeshStandardMaterial({ map: this.dialTexture(), roughness: 0.6, emissive: 0xfff1d6, emissiveIntensity: 0.06 }));
      dial.position.z = 0.012;
      this.gauge.add(dial);
      stationMesh(this.gauge, new THREE.TorusGeometry(0.455, 0.026, 16, 72), [0, 0, 0.014], 'chrome', 0x8d949a);
      stationRod(this.gauge, [0.47, 0.47, 0.02], [0, 0, 0], 'paint', 0x24282c, [Math.PI / 2, 0, 0], 64);
      this.needle = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.011, 0.36, 12).translate(0, 0.13, 0), new THREE.MeshStandardMaterial({ color: 0xb3261e }));
      this.needle.position.set(0, 0, 0.03); // 文字盤の中心を軸に回る
      this.gauge.add(this.needle);
      stationRod(this.gauge, [0.034, 0.038, 0.03], [0, 0, 0.028], 'paint', 0x24282c, [Math.PI / 2, 0, 0], 32);
      this.add(this.gauge);

      // レバー6本。台・腕・握りをまとめて押せる。上げると上の灯が緑になる
      STATION_LEVERS.forEach((lever) => {
        const { root, arm } = this.lever({ x: 12.87, y: 1.35, z: lever.z, plate: [0.03, 0.42, 0.14], length: 0.2, radius: 0.016, color: 0xc0392b });
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 10), new THREE.MeshStandardMaterial({ color: 0x3a4a3e, roughness: 0.3 }));
        lamp.position.set(12.87, 1.63, lever.z);
        this.add(root, lamp, this.labelPlane(lever, 12.87, 1.78, lever.z));
        this.button(root, 'pull', lever.id, { label: `${lever.name}${lever.value}` });
        this[`handle_${lever.id}`] = { arm, lamp };
      });

      // 主開閉器（大きなレバー）
      const main = this.lever({ x: 12.87, y: 0.75, z, plate: [0.05, 0.6, 0.34], length: 0.34, radius: 0.026, color: 0x1d1d1f });
      this.mainHandle = main.arm;
      this.add(main.root);
      this.button(main.root, 'switchMain', undefined, { label: '主開閉器' });
      this.add(this.labelPlane({ name: '主開閉器', value: '' }, 12.87, 1.112, z, [0.34, 0.115]));

      // 分電盤の注意書き（レバーの前から読める大きさ）
      const note = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 0.44), new THREE.MeshStandardMaterial({ map: this.noteTexture(), roughness: 0.7 }));
      note.rotation.y = -Math.PI / 2;
      note.position.set(12.87, 2.45, z - 1.2);
      this.add(note);
      const plaque = new THREE.Group();
      plaque.position.copy(note.position);
      plaque.rotation.y = -Math.PI / 2;
      this.add(plaque);
      stationFrame(null, { at: [0, 0, -0.005], size: [1.32, 0.44], bar: 0.022, depth: 0.02, color: 0x8b9294, parent: plaque });

      stationAnchorView(this, [STATION_PANEL.x, STATION_PANEL.y, STATION_PANEL.z], [0.2, 0, 0]); // 東の壁の面（x 13.2）に合わせて 0.2 m 寄せる
      this.update(0);
    }

    // 盤の外枠・継ぎ目・ねじ・銘板・上の配線管。front は盤の面の x。+X が南になる向きで組む
    buildFrame(front, z) {
      const root = new THREE.Group();
      root.position.set(front, 1.65, z);
      root.rotation.y = -Math.PI / 2; // +Z が手前（西）、+X が南
      this.add(root);
      const w = 3.8, h = 2.7, dark = 0x3c4349;
      stationFrame(null, { at: [0, 0, -0.03], size: [w - 0.08, h - 0.08], bar: 0.06, depth: 0.06, kind: 'paint', color: 0x737c82, parent: root });
      for (const x of [-0.62, 0.62]) stationPart(root, [0.008, 0.76, 0.004], [x, 0.93, 0.001], 'dark', 0x15181a);
      stationPart(root, [w - 0.1, 0.008, 0.004], [0, 0.44, 0.001], 'dark', 0x15181a);
      stationPart(root, [w - 0.1, 0.008, 0.004], [0, -0.56, 0.001], 'dark', 0x15181a);
      // 右上の銘板と通気口、主開閉器の両脇の点検扉
      for (const [x, y, a, b] of [[-1.25, -0.93, 1.1, 0.58], [1.25, -0.93, 1.1, 0.58], [1.25, 0.88, 1.1, 0.7]]) {
        stationPart(root, [a, b, 0.012], [x, y, 0.004], 'paint', 0x9aa4a8);
        stationPart(root, [0.024, 0.11, 0.03], [x + (x > 0 ? -1 : 1) * (a / 2 - 0.06), y, 0.022], 'chrome', 0xb9bdb8);
        for (const s of [-1, 1]) stationPart(root, [0.02, 0.08, 0.016], [x + (x > 0 ? 1 : -1) * (a / 2 - 0.004), y + s * b * 0.32, 0.012], 'chrome', 0x8b9294);
      }
      for (const x of [-1.25, 1.25]) for (let k = 0; k < 6; k++) stationPart(root, [0.5, 0.012, 0.012], [x, -1.1 + k * 0.028, 0.014], 'paint', dark);
      for (const x of [-1.84, -0.7, 0.7, 1.84]) for (const y of [-1.29, 1.29]) stationRod(root, [0.014, 0.014, 0.012], [x, y, 0.033], 'chrome', 0xb9bdb8, [Math.PI / 2, 0, 0], 6);
      const map = stationCanvasTexture((g, W, H) => {
        g.fillStyle = '#1f2a33'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#f1ecdc'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(H * 0.62)}px sans-serif`;
        g.fillText('構内 分電盤', W / 2, H * 0.54);
      }, 640, 0.66, 0.13);
      const name = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.13), new THREE.MeshStandardMaterial({ map, roughness: 0.5 }));
      name.position.set(1.25, 0.98, 0.0115);
      root.add(name);
      // 盤の右端から天井へ上がる配線管（盤の上は天井まで 0 のため、脇を通す）
      for (const [x, r] of [[1.99, 0.022], [2.05, 0.03], [-1.99, 0.022]]) stationRod(root, [r, r, 2.3], [x, 0.18, -0.06], 'paint', 0x8b9294, null, 16);
      for (const x of [2.02, -1.99]) for (const y of [0.9, -0.5]) stationPart(root, [0.16, 0.03, 0.014], [x, y, -0.03], 'chrome', 0x9aa0a6);
      for (const x of [1.99, -1.99]) stationPart(root, [0.2, 0.26, 0.11], [x, -0.99, -0.07], 'paint', 0x737c82);
    }

    // 壁の台から手前（-X）へ伸びる腕。arm.rotation.z が負で上、正で下を向く
    lever({ x, y, z, plate, length, radius, color }) {
      const root = new THREE.Group();
      root.position.set(x, y, z);
      const steel = new THREE.MeshStandardMaterial({ color: 0xb9bec4, metalness: 0.6, roughness: 0.4 });
      const arm = new THREE.Group();
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 12), steel);
      rod.rotation.z = Math.PI / 2;
      rod.position.x = -length / 2;
      const grip = new THREE.Mesh(new THREE.SphereGeometry(radius * 2.4, 18, 12), new THREE.MeshStandardMaterial({ color, roughness: 0.4 }));
      grip.position.x = -length;
      arm.add(rod, grip);
      const [thick, high, wide] = plate, bright = new THREE.MeshStandardMaterial({ color: 0xaab0b4, metalness: 0.55, roughness: 0.4, envMap: stationReflection() });
      const slab = (size, material, at) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material); mesh.position.set(...at); root.add(mesh); };
      slab([thick, high, wide], new THREE.MeshStandardMaterial({ color: 0x2b3035, metalness: 0.2, roughness: 0.55 }), [0, 0, 0]);
      slab([0.006, high * 0.74, Math.max(0.03, wide * 0.22)], new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 1 }), [-thick / 2 - 0.001, 0, 0]);
      for (const s of [-1, 1]) slab([0.012, high * 0.8, 0.012], bright, [-thick / 2 - 0.005, 0, s * Math.max(0.024, wide * 0.15)]);
      for (const sy of [-1, 1]) slab([0.01, 0.014, 0.014], bright, [-thick / 2 - 0.004, sy * (high / 2 - 0.02), 0]);
      root.add(arm);
      return { root, arm };
    }

    labelPlane(lever, x, y, z, [w, h] = [0.44, 0.16]) {
      const canvas = document.createElement('canvas');
      canvas.width = 256; canvas.height = 96;
      const g = canvas.getContext('2d');
      g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, 256, 96);
      g.fillStyle = '#2d2a24'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 48px sans-serif';
      g.fillText(`${lever.name} ${lever.value}`.trim(), 128, 50);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      stationPart(this, [0.012, h + 0.02, w + 0.02], [x + 0.004, y, z], 'paint', 0x3c4349);
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 }));
      plane.rotation.y = -Math.PI / 2;
      plane.position.set(x - 0.004, y, z);
      return plane;
    }

    dialTexture() {
      const canvas = document.createElement('canvas');
      canvas.width = 512; canvas.height = 512;
      const g = canvas.getContext('2d');
      const C = 256, R = 230;
      g.fillStyle = '#f7f4ea'; g.fillRect(0, 0, 512, 512);
      const at = (v) => (-135 + (v / 80) * 270) * Math.PI / 180 - Math.PI / 2;
      g.lineWidth = 36;
      g.strokeStyle = '#2f9a4e';
      g.beginPath(); g.arc(C, C, R - 18, at(58), at(62)); g.stroke();
      g.strokeStyle = '#c0392b';
      g.beginPath(); g.arc(C, C, R - 18, at(62), at(80)); g.stroke();
      g.strokeStyle = '#3b3f45'; g.lineWidth = 6;
      for (let v = 0; v <= 80; v += 10) {
        const a = at(v);
        g.beginPath(); g.moveTo(C + Math.cos(a) * (R - 50), C + Math.sin(a) * (R - 50)); g.lineTo(C + Math.cos(a) * (R - 8), C + Math.sin(a) * (R - 8)); g.stroke();
        g.fillStyle = '#2d2a24'; g.font = '600 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(String(v), C + Math.cos(a) * (R - 84), C + Math.sin(a) * (R - 84));
      }
      g.fillStyle = '#2d2a24'; g.font = '700 40px sans-serif';
      g.fillText('電流 A', C, C + 110);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    }

    noteTexture() {
      const canvas = document.createElement('canvas');
      canvas.width = 1200; canvas.height = 400;
      const g = canvas.getContext('2d');
      g.fillStyle = '#f7e9a8'; g.fillRect(0, 0, 1200, 400);
      g.fillStyle = '#2d2a24'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 58px sans-serif';
      g.fillText('改札・放送・ホームは消さない。', 600, 130);
      g.fillText('残りは、針が緑に収まるように入れる。', 600, 270);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    }

    sum() {
      return STATION_LEVERS.filter((l) => this.object.state[l.id]).reduce((s, l) => s + l.value, 0);
    }

    update(dt) {
      const state = this.object.state;
      // レバーの位置（上げた状態は上へ）
      STATION_LEVERS.forEach((lever) => {
        const handle = this[`handle_${lever.id}`];
        handle.arm.rotation.z = state[lever.id] ? -0.75 : 0.75;
        handle.lamp.material.emissive.set(state[lever.id] ? 0x2fbf5a : 0x000000);
      });
      this.mainHandle.rotation.z = state.power ? -0.75 : 0.75;
      // 針（目標へ滑らかに動く）
      const target = this.sum();
      const step = Math.min(1, (dt || 0) * 6);
      this.shown += (target - this.shown) * (dt ? step : 1);
      const deg = -135 + (this.shown / 80) * 270;
      this.needle.rotation.z = -(deg * Math.PI) / 180;
      // 送電の照明と換気扇
      if (this.light) {
        this.light.color.set(state.power ? 0xfff1d6 : 0xff3b2e);
        this.light.intensity = state.power ? 9 : 4;
      }
      if (this.emergency) {
        this.emergency.material.emissive.set(state.power ? 0xfff1d6 : 0xff3b2e);
      }
      if (this.fan && state.power) this.fan.rotation.z += (dt || 0) * 12;
      // 音（送電と火花は一度だけ）
      if (state.power && !this.lastPower) this.playSound('audio/success', { range: 8 });
      if (state.sparks !== this.lastSparks) {
        this.lastSparks = state.sparks;
        this.playSound('audio/error', { range: 8 });
      }
      this.lastPower = state.power;
    }

    // 針が目標に着くまでと、換気扇が回る間は毎フレーム描く
    animating() {
      return this.object.state.power || Math.abs(this.sum() - this.shown) > 0.05;
    }
  }

  return { MachinePanel, MachinePanelView };
}

function stationBuildMachineRoom(context, room, concourse) {
  const o = context.objects;
  const { THREE } = Metaroom;
  const { MachinePanel, MachinePanelView } = stationMachineClasses();
  const { x0, x1, z0, z1, height, cz } = STATION_MACHINE;
  const cx = (x0 + x1) / 2;

  // 非常灯（赤）と、送電後の照明（白）。光源は1つで、色と強さを変える
  const emergency = stationCeilingLight(context, [cx, height, cz], { size: [1.4, 0.05, 0.4], color: 0xff3b2e, light: false });
  const light = o.addLight({ position: [cx, height - 0.75, cz], color: 0xff3b2e, intensity: 4, distance: 9 });

  // 換気扇（北の壁。送電すると回る）
  // 角い取付枠・丸い風洞・羽根・安全網の順に、手前へ重ねる
  const fanRoot = stationGroup(context, [9.4, 1.9, z0 + 0.3]);
  stationPart(fanRoot, [0.98, 0.98, 0.03], [0, 0, 0.013], 'steel', 0x8b9294);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) stationRod(fanRoot, [0.018, 0.018, 0.014], [sx * 0.44, sy * 0.44, 0.034], 'chrome', 0xb9bdb8, [Math.PI / 2, 0, 0], 6);
  stationRod(fanRoot, [0.41, 0.41, 0.012], [0, 0, 0.03], 'dark', 0x0c0e10, [Math.PI / 2, 0, 0], 48);
  stationMesh(fanRoot, new THREE.CylinderGeometry(0.43, 0.43, 0.15, 48, 1, true).rotateX(Math.PI / 2), [0, 0, 0.1], 'paint', 0x737c82);
  stationMesh(fanRoot, new THREE.TorusGeometry(0.43, 0.014, 12, 60), [0, 0, 0.175], 'chrome', 0x9aa0a6);
  const fan = new THREE.Group();
  fan.position.z = 0.09;
  for (let k = 0; k < 5; k++) {
    const blade = new THREE.Shape();
    blade.moveTo(-0.035, 0.05); blade.quadraticCurveTo(-0.15, 0.24, -0.1, 0.37); blade.quadraticCurveTo(0.03, 0.42, 0.13, 0.35); blade.quadraticCurveTo(0.06, 0.2, 0.04, 0.05);
    const turn = new THREE.Group();
    turn.rotation.z = k * Math.PI * 2 / 5;
    fan.add(turn);
    stationMesh(turn, new THREE.ExtrudeGeometry(blade, { depth: 0.006, bevelEnabled: false }), [0, 0, 0], 'paint', 0xb9bdb8, [0, 0.32, 0]);
  }
  stationTurned(fan, [[0.075, -0.03], [0.075, 0.02], [0.05, 0.045], [0, 0.05]], [0, 0, 0], 'paint', 0x3c4349).rotation.x = Math.PI / 2;
  fanRoot.add(fan);
  for (const r of [0.11, 0.2, 0.29, 0.37]) stationMesh(fanRoot, new THREE.TorusGeometry(r, 0.0035, 6, 48), [0, 0, 0.178], 'chrome', 0xb9bdb8);
  for (let k = 0; k < 4; k++) stationPart(fanRoot, [0.86, 0.008, 0.006], [0, 0, 0.18], 'chrome', 0xb9bdb8, [0, 0, k * Math.PI / 4]);

  // 分電盤（東の壁）と、その中の集めた状態
  const panel = new MachinePanel();
  context.entities.place('machine.panel', panel, {
    position: [STATION_PANEL.x, STATION_PANEL.y, STATION_PANEL.z],
    view: new MachinePanelView(panel, { light, emergency, fan }),
    label: '分電盤'
  });

  // 機械室の扉（西の壁。正しい鍵を持つと開く）
  const { MachineDoor, DoorView } = stationMachineDoorClasses();
  const entry = concourse.doorways.east.find((d) => Math.abs(d.position[2] - cz) < 1);
  const door = new MachineDoor({ width: entry.width, height: entry.height, locked: stationMachineDoorLock });
  context.entities.place('machine.door', door, {
    position: entry.position,
    yaw: entry.yaw,
    view: new DoorView(door, { style: 'swing', surface: 'metal', color: 0x8a9096 }),
    label: '機械室の扉'
  });

  stationMachinePipes(context, z0 + 0.3);
  stationToolRack(context, [7.2, 0, z0 + 1.5]);
  stationSwitchgear(context, [10.4, 0, z1 + 0.3]);
  // 高電圧の標識（西の壁の面に、扉の南側）
  stationPlane(context, { size: [0.8, 0.5], position: [7.212, 1.7, z0 + 4.95], rotationY: Math.PI / 2, pixels: 800, draw: (g, W, H) => stationDrawDangerSign(g, W, H) });
  stationFrame(context, { at: [7.2, 1.7, z0 + 4.95], yaw: Math.PI / 2, size: [0.8, 0.5], bar: 0.02, depth: 0.016, kind: 'paint', color: 0x2d2a24 });
}

// 扉の部品（機械室の扉。MachineDoor は駅員室の関数の中）
function stationMachineDoorClasses() {
  return stationStaffClasses().MachineDoor ? { MachineDoor: stationStaffClasses().MachineDoor, DoorView: Metaroom.DoorView } : null;
}

// 注意の標識（黄色の地に黒い字）
function stationDrawDangerSign(g, W, H) {
  g.fillStyle = '#e0b52e';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#2d2a24';
  g.lineWidth = 10;
  g.strokeRect(12, 12, W - 24, H - 24);
  g.fillStyle = '#2d2a24';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 ${Math.round(H * 0.2)}px sans-serif`;
  g.fillText('高電圧', W / 2, H * 0.35);
  g.font = `600 ${Math.round(H * 0.13)}px sans-serif`;
  g.fillText('関係者以外は入らない', W / 2, H * 0.72);
}

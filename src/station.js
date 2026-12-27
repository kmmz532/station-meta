// 米田駅の脱出。地下の待合室から地上へ出る。
// 謎: 時刻表の運休（×）の分を並べて券売機へ入れる → 切符 → 改札
//     駅員室のメモの順番どおりに分電盤を入れる → 送電 → ホームの柵が開く
//     保管庫の紫外線ライトで光る4桁を、ロッカーへ入れる → バール → 階段のシャッター
function pluginStation() {
  const { THREE, EntityObject, ObjectView, Door, DoorView, surfaceMesh } = Metaroom;

  const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'clear'];

  // 4桁の番号盤。入力が合えば解錠する。
  class Keypad extends EntityObject {
    static state = { input: '', accepted: false };
    static actions = {
      press: { label: '押す', accepts: (k) => typeof k === 'string' && KEYS.includes(k) },
      clear: { label: '消す' }
    };
    constructor(code) { super(); this.code = code; }
    press(_player, k) {
      if (this.state.accepted) return this.refuse('解錠済みです');
      if (k === 'clear') { this.state.input = ''; return; }
      this.state.input = (this.state.input + k).slice(-this.code.length);
      if (this.state.input.length < this.code.length) return;
      if (this.state.input === this.code) { this.state.accepted = true; return; }
      this.state.input = '';
      return this.refuse('番号が違います');
    }
    clear() { this.state.input = ''; }
  }

  class KeypadView extends ObjectView {
    constructor(pad, { label = '番号' } = {}) {
      super(pad);
      const plate = surfaceMesh(new THREE.BoxGeometry(0.34, 0.5, 0.04), 'metal');
      plate.position.set(0, 0, 0.02);
      this.add(plate);
      this.screen = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.01), new THREE.MeshBasicMaterial({ color: 0x223322 }));
      this.screen.position.set(0, 0.19, 0.045);
      this.add(this.screen);
      const keyMat = new THREE.MeshStandardMaterial({ color: 0x2c2f33, roughness: 0.5 });
      KEYS.forEach((k, i) => {
        const col = i % 3, row = Math.floor(i / 3);
        const key = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.05, 0.03), keyMat);
        key.position.set(-0.09 + col * 0.09, 0.05 - row * 0.07, 0.04);
        this.add(key);
        if (k === 'clear') this.button(key, 'clear', undefined, { label: '消す' });
        else this.button(key, 'press', k, { label: k });
      });
      this.label = label;
    }
    update() {
      const { accepted, input } = this.object.state;
      this.screen.material.color.set(accepted ? 0x39ff7a : input ? 0xf2c14e : 0x223322);
    }
  }

  // 切符・バールなど、手に取る物。gate が理由を返す間は取れない。
  class Item extends EntityObject {
    static state = { taken: false };
    static actions = { take: { label: '手に取る' } };
    constructor(gate) { super(); this.gate = gate; }
    take() {
      if (this.state.taken) return this.refuse('もう手に取っています');
      const why = this.gate ? this.gate(this.world) : null;
      if (why) return this.refuse(why);
      this.state.taken = true;
    }
  }

  class ItemView extends ObjectView {
    constructor(item, build) {
      super(item);
      this.body = build();
      this.add(this.body);
    }
    update() { this.body.visible = !this.object.state.taken; }
  }

  // 分電盤。運休・順番の状態は、物の中で1つの規則として持つ。
  const TARGET = 'gls';
  class Breaker extends EntityObject {
    static state = { seq: '', powered: false };
    static actions = { press: { label: '入れる・切る', accepts: (k) => ['g', 'l', 's'].includes(k) } };
    press(_player, k) {
      if (this.state.powered) return this.refuse('送電中です');
      if (this.state.seq.includes(k)) { this.state.seq = this.state.seq.replace(k, ''); return; }
      this.state.seq += k;
      if (this.state.seq.length < 3) return;
      if (this.state.seq === TARGET) { this.state.powered = true; return; }
      this.state.seq = '';
      return this.refuse('順番が違います。最初からやり直してください');
    }
  }

  class BreakerView extends ObjectView {
    constructor(breaker) {
      super(breaker);
      const panel = surfaceMesh(new THREE.BoxGeometry(1.1, 0.8, 0.08), 'steel', { color: 0x596067 });
      this.add(panel);
      this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.035), new THREE.MeshBasicMaterial({ color: 0xff4040 }));
      this.lamp.position.set(0.45, 0.28, 0.06);
      this.add(this.lamp);
      this.levers = {};
      [['g', -0.35], ['l', 0], ['s', 0.35]].forEach(([k, x]) => {
        const lever = surfaceMesh(new THREE.BoxGeometry(0.1, 0.22, 0.05), "metal");
        lever.position.set(x, -0.05, 0.07);
        this.add(lever);
        this.levers[k] = lever;
        this.button(lever, 'press', k, { label: { g: '改札', l: '照明', s: '放送' }[k] });
      });
    }
    update() {
      const { seq, powered } = this.object.state;
      for (const k of ['g', 'l', 's']) this.levers[k].rotation.x = seq.includes(k) ? -0.35 : 0.35;
      this.lamp.material.color.set(powered ? 0x39ff7a : 0xff4040);
    }
  }

  // 両開きの扉の見た目を使う、ロッカー。解錠すると扉が開く。
  class Locker extends EntityObject {
    static state = { open: false };
  }

  class LockerView extends ObjectView {
    constructor(locker, pad) {
      super(locker);
      this.pad = pad;
      const body = surfaceMesh(new THREE.BoxGeometry(0.8, 1.9, 0.5), 'steel', { color: 0x4a5a52 });
      body.position.set(0, 0.95, -0.25);
      this.add(body);
      this.door = new THREE.Group();
      const leaf = surfaceMesh(new THREE.BoxGeometry(0.76, 1.84, 0.04), 'steel', { color: 0x5b6d63 });
      leaf.position.set(0.38, 0, 0);
      this.door.add(leaf);
      this.door.position.set(-0.38, 1.0, 0.02);
      this.add(this.door);
    }
    update() {
      this.door.rotation.y = this.pad.state.accepted ? -1.9 : 0;
    }
  }

  return {
    id: 'station',
    requires: ['daylight'],
    setup(context) {
      const { objects, entities, render } = context;

      // 天井の明かり（部屋ごとに置く）
      const light = (position, intensity = 4, distance = 9, color = 0xffe6c2) =>
        objects.addLight({ position, color, intensity, distance });
      // 点光源の位置は [x, y, z]

      // ========== 待合室（開始の部屋） ==========
      objects.addRoom({
        size: [10, 8], position: [0, 0, -4], height: 3.2, floor: 'floorTile', wall: 'tile', ceiling: 'ceiling',
        openings: { west: [{ width: 1.2 }], north: [{ width: 1.6 }] }
      });
      light([-2.5, 2.9, -2]); light([2.5, 2.9, -2]); light([-2.5, 2.9, -6]); light([2.5, 2.9, -6]);

      // 時刻表（東の壁）。運休の列車に ×
      objects.addText('列車時刻表\n0:05  発  ○\n0:17  発  ×\n0:32  発  ○\n0:48  発  ×\n※ × は運休', {
        wall: true, position: [4.85, 1.7, -3.5], width: 1.3, height: 1.0, background: '#f1efe7', color: '#1b2a33'
      });
      // 券売機（北の壁の手前）
      objects.addBox({ size: [0.7, 1.6, 0.5], position: [3.5, 0.8, -7.6], surface: 'metal', color: 0x9aa3a8 });
      objects.addBox({ size: [0.6, 0.12, 0.05], position: [3.5, 1.28, -7.32], surface: 'metal', color: 0x2a3138 });
      const pad = new Keypad('1748');
      entities.place('ticket-pad', pad, { position: [3.5, 0.9, -7.34], view: new KeypadView(pad), label: '番号' });
      const ticket = new Item((world) => (world.object('ticket-pad').state.accepted ? null : '先に番号を入れてください'));
      entities.place('ticket', ticket, {
        position: [3.5, 0.6, -7.15],
        view: new ItemView(ticket, () => surfaceMesh(new THREE.BoxGeometry(0.14, 0.02, 0.06), 'paper', { color: 0xf4f0d8 })),
        label: '切符'
      });
      objects.addText('券売機\n運休の分を、早い順に続けて入れる', {
        wall: true, position: [1.8, 2.0, -7.9], width: 1.2, height: 0.45, background: '#33475b'
      });
      // ベンチ（背もたれを壁に向ける）
      objects.addBox({ size: [2.2, 0.45, 0.9], position: [-2.5, 0.225, -7.5], surface: 'wood', color: 0x7a5230, seat: true });
      objects.addBox({ size: [2.2, 0.5, 0.06], position: [-2.5, 0.7, -7.98], surface: 'wood', color: 0x7a5230 });

      // ========== 保管庫（暗い。西の部屋） ==========
      objects.addRoom({
        size: [7, 8], position: [-8.5, 0, -4], height: 3.2, floor: 'concrete', wall: 'brick', ceiling: 'ceiling',
        open: ['east']
      });
      // 非常灯（赤）
      light([-11, 2.8, -4], 1.2, 5, 0xff5a4a);
      // 紫外線で光る文字
      const uvSign = objects.addText('3815', {
        wall: true, position: [-11.85, 1.6, -4], width: 0.6, height: 0.3, background: '#160c28', color: '#b8ff8a'
      });
      uvSign.visible = false;
      // 紫外線ライト（棚の上）
      class UvLight extends EntityObject {
        static state = { taken: false, on: false };
        static actions = {
          take: { label: '手に取る' },
          switch: { label: '入れる・切る' }
        };
        take() { if (this.state.taken) return this.refuse('もう手に取っています'); this.state.taken = true; }
        switch() { if (!this.state.taken) return this.refuse('まず手に取ってください'); this.state.on = !this.state.on; }
      }
      class UvLightView extends ObjectView {
        constructor(uv) {
          super(uv);
          this.body = surfaceMesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 14), 'metal', { color: 0x222831 });
          this.body.rotation.x = Math.PI / 2;
          this.lens = new THREE.Mesh(new THREE.CircleGeometry(0.03, 14), new THREE.MeshBasicMaterial({ color: 0x000000 }));
          this.lens.position.z = 0.1;
          this.add(this.body, this.lens);
          this.button(this.body, 'switch', undefined, { label: '入れる・切る' });
        }
        update() {
          const { taken, on } = this.object.state;
          this.visible = !taken;
          this.lens.material.color.set(on ? 0xc38bff : 0x000000);
          if (uvSign) uvSign.visible = on && !taken;
        }
      }
      const uv = new UvLight();
      entities.place('uv-light', uv, { position: [-11.2, 1.2, -2.2], view: new UvLightView(uv), label: '紫外線ライト' });

      // ロッカー（北の壁）。番号が合うと開き、中からバールが出る
      const lockerPad = new Keypad('3815');
      const locker = new Locker();
      entities.place('locker', locker, { position: [-7.5, 0, -7.5], view: new LockerView(locker, lockerPad), label: 'ロッカー' });
      entities.place('locker-pad', lockerPad, { position: [-7.1, 1.3, -7.3], view: new KeypadView(lockerPad), label: '番号' });
      const crowbar = new Item((world) => (world.object('locker-pad').state.accepted ? null : '扉が開いていません'));
      entities.place('crowbar', crowbar, {
        position: [-7.5, 0.04, -6.4],
        view: new ItemView(crowbar, () => surfaceMesh(new THREE.BoxGeometry(0.06, 0.04, 0.6), 'steel', { color: 0x9b3b2e })),
        label: 'バール'
      });
      // 棚
      objects.addBox({ size: [1.6, 1.8, 0.4], position: [-11.1, 0.9, -1.2], surface: 'wood', color: 0x5a4330 });

      // ========== 改札（北の部屋） ==========
      objects.addRoom({
        size: [10, 6], position: [0, 0, -11.2], height: 3.2, floor: 'floorTile', wall: 'tile', ceiling: 'ceiling',
        open: ['south'], openings: { east: [{ width: 1.2 }], north: [{ width: 1.6 }] }
      });
      light([-2.5, 2.9, -10]); light([2.5, 2.9, -10]); light([0, 2.9, -13]);
      const gate = new Door({ width: 1.6, locked: (world) => (world.object('ticket').state.taken ? null : '切符がないと通れません') });
      entities.place('gate', gate, { position: [0, 0, -14.2], view: new DoorView(gate, { style: 'swing', surface: 'metal', window: true }), label: '改札' });
      objects.addText('改札', { wall: true, position: [0, 2.3, -14.1], width: 1.0, height: 0.4, background: '#0d5c8c' });

      // ========== 駅員室（東の部屋） ==========
      objects.addRoom({
        size: [7, 6], position: [8.5, 0, -11.2], height: 3.2, floor: 'floorTile', wall: 'panel', ceiling: 'ceiling',
        open: ['west']
      });
      light([8.5, 2.9, -11]);
      // 机と紙のメモ
      objects.addBox({ size: [1.6, 0.75, 0.8], position: [9.5, 0.375, -9.5], surface: 'wood', color: 0x6b4a2e });
      objects.addText('係員のメモ\n改札は照明より先。放送は最後。', {
        title: '係員のメモ', paper: true, flat: true, position: [9.5, 0.79, -9.5],
        interact: { verb: '読む', name: '係員のメモ', examine: true }
      });
      // 分電盤（北の壁）
      const breaker = new Breaker();
      entities.place('breaker', breaker, { position: [9.5, 1.5, -14.1], view: new BreakerView(breaker), label: '分電盤' });
      objects.addText('改札', { position: [8.9, 1.85, -14.1], width: 0.4, height: 0.2 });
      objects.addText('照明', { position: [9.5, 1.85, -14.1], width: 0.4, height: 0.2 });
      objects.addText('放送', { position: [10.1, 1.85, -14.1], width: 0.4, height: 0.2 });

      // ========== ホーム（南北に長い部屋） ==========
      objects.addRoom({
        size: [20, 12], position: [0, 0, -20.4], height: 3.8, floor: false, wall: 'tile', ceiling: 'ceiling',
        open: ['south'], openings: { north: [{ width: 2.4, height: 2.6 }] }
      });
      objects.addBox({ size: [15, 1.3, 12], position: [2.5, -0.65, -20.4], surface: 'floorTile' });
      objects.addBox({ size: [5, 0.4, 12], position: [-7.5, -1.3, -20.4], surface: 'gravel' });
      objects.addBox({ size: [0.1, 1.0, 12], position: [-5.05, 0.5, -20.4], opacity: 0, color: 0x000000 });
      objects.addBox({ size: [0.2, 0.05, 12], position: [-4.7, 0.025, -20.4], surface: 'tactileBars' });
      light([-4, 3.5, -17]); light([4, 3.5, -17]); light([-4, 3.5, -23]); light([4, 3.5, -23]);
      // 列車（線路の上）
      objects.addBox({ size: [2.2, 0.45, 0.5], position: [6, 0.225, -17.5], surface: 'wood', color: 0x7a5230, seat: true });
      objects.addBox({ size: [2.2, 0.45, 0.5], position: [6, 0.225, -23.5], surface: 'wood', color: 0x7a5230, seat: true });
      objects.addText('米田駅  ホーム', { wall: true, position: [9.8, 2.6, -20.4], width: 1.6, height: 0.5, background: '#1f3b4d' });
      // 階段のシャッター（北の出口）
      const fence = new Door({ width: 2.4, height: 2.6, locked: (world) => (world.object('breaker').state.powered ? null : '電源が入っていません') });
      entities.place('stair-fence', fence, { position: [0, 0, -26.5], view: new DoorView(fence, { style: 'slide', surface: 'metal' }), label: '柵' });

      // ========== 階段（吹き抜け） ==========
      objects.addRoom({
        size: [8, 12], position: [0, 0, -32.6], height: 6.5, floor: false, wall: 'concrete', ceiling: false,
        open: ['south'], openings: { north: [{ width: 2.4, height: 2.6, bottom: 3.6 }] }
      });
      objects.addFloor({ size: [8, 12], position: [0, 0, -32.6], surface: 'tile' });
      const steps = 30, rise = 0.12, tread = 0.28;
      for (let i = 0; i < steps; i++) {
        const top = (i + 1) * rise;
        const z = -26.6 - (i + 0.5) * tread;
        objects.addBox({ size: [2.4, top, tread], position: [0, top / 2, z], surface: 'concrete' });
      }
      objects.addBox({ size: [2.4, 3.6, 2.8], position: [0, 1.8, -36.2], surface: 'concrete' });

      // ========== 地上（出口の外） ==========
      render.scene.add(context.plugin('daylight').createSky({ radius: 110 }));
      objects.addBox({ size: [60, 0.4, 40], position: [0, 3.4, -58.6], surface: 'asphalt' });
      objects.addBox({ size: [60, 0.1, 40], position: [0, -0.05, -58.6], surface: 'earth', opacity: 0 });
      const shutter = new Door({ width: 2.4, height: 2.6, locked: (world) => (world.object('crowbar').state.taken ? null : 'バールがないと開かない') });
      entities.place('shutter', shutter, { position: [0, 3.6, -38.6], view: new DoorView(shutter, { style: 'slide', surface: 'steel', color: 0x8a9096 }), label: 'シャッター' });
    }
  };
}

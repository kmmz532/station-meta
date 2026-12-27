// 米田駅からの脱出。地下の待合室から、地上へ出る。
// 謎1 待合室: 時刻表の運休（×）の分を早い順に並べ、券売機へ入れる → 切符
// 謎2 駅員室: メモの順番（改札 → 照明 → 放送）どおりに分電盤を入れる → 送電 → ホームの柵が開く
// 謎3 保管庫: 紫外線ライトで光る4桁を、ロッカーへ入れる → バール
// 謎4 階段: バールでシャッターを開けて地上へ出る
function pluginStation() {
  const { THREE, EntityObject, ObjectView, Door, DoorView, Keypad, KeypadView, Holdable, surfaceMesh } = Metaroom;

  const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'clear'];
  const WOOD = 0x6b4a2e, DARK_WOOD = 0x4a3324, STEEL = 0x8f989e, CREAM = 0xe9e4d6;

  // ---------- 物の種類 ----------

  // 手に取る物。gate が理由を返す間は取れない。shown が false の間は見えない。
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
    constructor(item, build, shown = () => true) {
      super(item);
      this.body = build();
      this.add(this.body);
      this.shown = shown;
    }
    update() { this.body.visible = !this.object.state.taken && this.shown(); }
  }

  // 紫外線ライト。手に持って入れると、紫外線で光る文字が見える。
  class UvLight extends EntityObject {
    components = { holdable: new Holdable({ offset: { forward: 0.1 } }) };
    static state = { on: false };
    static actions = { toggle: { label: '入れる・切る' } };
    toggle() {
      if (!this.component(Holdable).state.heldBy) return this.refuse('先に手に持ってください');
      this.state.on = !this.state.on;
    }
  }

  class UvLightView extends ObjectView {
    constructor(uv, sign) {
      super(uv);
      this.sign = sign;
      this.body = surfaceMesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 16), 'metal', { color: 0x1f262e });
      this.body.rotation.x = Math.PI / 2;
      this.lens = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }));
      this.lens.position.z = 0.112;
      this.add(this.body, this.lens);
      this.button(this.body, 'toggle', undefined, { label: '入れる・切る' });
    }
    update() {
      const { on } = this.object.state;
      this.lens.material.color.set(on ? 0xc38bff : 0x000000);
      this.sign.visible = on;
    }
  }

  // 分電盤。順番を守って入れると送電する。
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
      const cabinet = surfaceMesh(new THREE.BoxGeometry(1.0, 1.2, 0.2), 'steel', { color: 0x7d878e });
      cabinet.position.set(0, 0, -0.1);
      this.add(cabinet);
      const face = surfaceMesh(new THREE.BoxGeometry(0.9, 1.1, 0.02), 'steel', { color: 0x9aa4aa });
      face.position.set(0, 0, 0.012);
      this.add(face);
      this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.04), new THREE.MeshBasicMaterial({ color: 0xff4040 }));
      this.lamp.position.set(0, 0.42, 0.04);
      this.add(this.lamp);
      this.levers = {};
      [['g', -0.3], ['l', 0], ['s', 0.3]].forEach(([k, x]) => {
        const lever = surfaceMesh(new THREE.BoxGeometry(0.14, 0.26, 0.06), 'metal', { color: 0x2b3137 });
        lever.position.set(x, -0.1, 0.04);
        this.add(lever);
        this.levers[k] = lever;
        this.button(lever, 'press', k, { label: { g: '改札', l: '照明', s: '放送' }[k] });
      });
    }
    update() {
      const { seq, powered } = this.object.state;
      for (const k of ['g', 'l', 's']) this.levers[k].position.y = seq.includes(k) ? -0.02 : -0.18;
      this.lamp.material.color.set(powered ? 0x39ff7a : 0xff4040);
      if (this.wasPowered === false && powered) this.playSound('audio/success');
      this.wasPowered = powered;
    }
  }

  // ロッカー。解錠すると扉が開く。
  class Locker extends EntityObject {
    static state = { open: false };
  }

  class LockerView extends ObjectView {
    constructor(locker, pad) {
      super(locker);
      this.pad = pad;
      const steel = (w, h, d, color) => surfaceMesh(new THREE.BoxGeometry(w, h, d), 'steel', { color });
      // 中空の箱（背板・側板・天板・底板）
      // 板は互いに食い込まないよう、背板は幅の内側、側板と天板・底板は背板と前の面の間に収める
      [[0.84, 1.84, 0.03, 0, 0.95, -0.485], [0.03, 1.84, 0.47, -0.435, 0.95, -0.235], [0.03, 1.84, 0.47, 0.435, 0.95, -0.235],
        [0.84, 0.03, 0.47, 0, 1.885, -0.235], [0.84, 0.03, 0.47, 0, 0.015, -0.235]].forEach(([w, h, d, x, y, z]) => {
        const m = steel(w, h, d, 0x3d4a43); m.position.set(x, y, z); this.add(m);
      });
      // 扉（左の蝶番で開く）
      this.door = new THREE.Group();
      const leaf = steel(0.84, 1.84, 0.03, 0x5d7266);
      leaf.position.set(0.42, 0, 0);
      this.door.add(leaf);
      this.door.position.set(-0.42, 0.95, 0.015);
      this.add(this.door);
    }
    update() {
      this.door.rotation.y = this.pad.state.accepted ? -1.9 : 0;
    }
  }

  // バール。ロッカーの中に立て掛けてあり、扉が開くと見える。手に持てる。
  class Crowbar extends EntityObject {
    components = { holdable: new Holdable({ offset: { forward: 0.1 } }) };
  }

  class CrowbarView extends ObjectView {
    constructor(crowbar, pad) {
      super(crowbar);
      this.pad = pad;
      this.bar = surfaceMesh(new THREE.BoxGeometry(0.05, 0.9, 0.05), 'steel', { color: 0x9b3b2e });
      this.bar.position.y = 0.45;
      this.add(this.bar);
    }
    // 持っている間は、視界をふさがないよう前へ寝かせる
    update() {
      const held = Boolean(this.object.component(Holdable).state.heldBy);
      this.bar.visible = this.pad.state.accepted;
      this.bar.rotation.x = held ? Math.PI / 2 - 0.25 : 0;
      this.bar.position.set(0, held ? 0 : 0.45, held ? 0.2 : 0);
    }
  }

  // ホームの照明。分電盤が送電すると点く。
  class PowerLamp extends EntityObject {
    static state = {};
  }

  class PowerLampView extends ObjectView {
    constructor(lamp, breaker) {
      super(lamp);
      this.breaker = breaker;
      this.panel = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.4), new THREE.MeshBasicMaterial({ color: 0x3a3a38 }));
      this.light = new THREE.PointLight(0xffe6c2, 0, 9);
      this.add(this.panel, this.light);
    }
    update() {
      const on = this.breaker.state.powered;
      this.panel.material.color.set(on ? 0xfff6dd : 0x3a3a38);
      this.light.intensity = on ? 4 : 0;
    }
  }

  // 地上の出口の照明。シャッターが開くと、ゆっくり点く。
  class ExitLight extends EntityObject {
    static state = {};
  }

  class ExitLightView extends ObjectView {
    constructor(lamp, shutter) {
      super(lamp);
      this.shutter = shutter;
      this.panel = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.4), new THREE.MeshBasicMaterial({ color: 0x4a4a46 }));
      this.light = new THREE.PointLight(0xffe2b0, 0, 14);
      this.add(this.panel, this.light);
    }
    // 明るさが変わっている間だけ毎フレーム動かす
    animating() { return Math.abs((this.shutter.state.open ? 6 : 0) - this.light.intensity) > 0.01; }
    update(dt = 0.016) {
      const target = this.shutter.state.open ? 6 : 0;
      this.light.intensity += (target - this.light.intensity) * Math.min(1, dt * 1.5);
      this.panel.material.color.set(this.shutter.state.open ? 0xfff2d6 : 0x4a4a46);
    }
  }

  // 階段の出口のシャッター。バールを手に取ると開けられる。
  class Shutter extends EntityObject {
    static state = { open: false };
    static actions = { toggle: { label: '開ける・閉める' } };
    static collider = (shutter) => (shutter.state.open ? 'none' : { mode: 'hard', size: [2.4, 0.3], height: 2.6, top: false });
    toggle() {
      if (!this.state.open && !this.world.object('crowbar').component(Holdable).state.heldBy) return this.refuse('バールを持って開けてください');
      this.state.open = !this.state.open;
    }
  }

  class ShutterView extends ObjectView {
    constructor(shutter) {
      super(shutter);
      this.slats = new THREE.Group();
      for (let i = 0; i < 26; i++) {
        const slat = surfaceMesh(new THREE.BoxGeometry(2.4, 0.1, 0.05), 'steel', { color: 0x8a9096 });
        slat.position.set(0, 0.05 + i * 0.1, 0);
        this.slats.add(slat);
      }
      this.add(this.slats);
      this.button(this.slats, 'toggle', undefined, { label: '開ける・閉める' });
    }
    // 開閉は少しずつ巻き上げる（毎フレーム動かす間は animating が true）
    target() { return this.object.state.open ? 2.7 : 0; }
    animating() { return Math.abs(this.target() - (this.cur ?? 0)) > 0.005; }
    update(dt = 0.016) {
      const { open } = this.object.state;
      const target = this.target();
      const cur = this.cur ?? 0;
      this.cur = cur + Math.sign(target - cur) * Math.min(Math.abs(target - cur), dt * 0.9);
      this.slats.position.y = this.cur;
      // 出入口の上端より上は、巻き取られたものとして描かない
      for (const slat of this.slats.children) slat.visible = slat.position.y + this.cur < 2.6;
      if (this.wasOpen === false && open) this.playSound('audio/chime');
      this.wasOpen = open;
    }
  }

  // 出口の先の電光掲示板。シャッターが開くと、終わりの文が流れる
  class ExitBoard extends EntityObject {
    static state = {};
  }
  class ExitBoardView extends ObjectView {
    constructor(board, shutter) {
      super(board);
      this.shutter = shutter;
      this.text = '米田駅から出られました。お疲れさまでした。　始発は 5:05 発です。　';
      this.canvas = document.createElement('canvas');
      this.canvas.width = 1024; this.canvas.height = 256;
      this.ctx = this.canvas.getContext('2d');
      this.tex = new THREE.CanvasTexture(this.canvas);
      this.screen = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: this.tex }));
      this.screen.visible = false;
      this.add(this.screen);
      this.t = 0;
    }
    // 開いている間だけ流す
    animating() { return this.shutter.state.open; }
    update(dt = 0.016) {
      const open = this.shutter.state.open;
      this.screen.visible = open;
      if (!open) return;
      const g = this.ctx;
      g.fillStyle = '#0b1a14'; g.fillRect(0, 0, 1024, 256);
      g.font = 'bold 120px sans-serif'; g.fillStyle = '#ffb347'; g.textBaseline = 'middle';
      const w = g.measureText(this.text).width;
      this.t += dt;
      g.fillText(this.text, 1024 - ((this.t * 140) % (w + 1024)), 128);
      this.tex.needsUpdate = true;
    }
  }

  // ---------- 部屋の飾り ----------

  // 天井の照明（見た目）
  function ceilingLamp(scene, x, y, z, w = 1.2) {
    const panel = surfaceMesh(new THREE.BoxGeometry(w, 0.04, 0.5), 'panel', { color: 0xf7f5ea });
    panel.position.set(x, 3.18, z);
    scene.add(panel);
  }

  return {
    id: 'station',
    requires: ['daylight'],
    setup(context) {
      const { objects, entities, render } = context;
      const scene = render.scene;
      const addDecor = (mesh, x, y, z, rotY = 0) => { mesh.position.set(x, y, z); mesh.rotation.y = rotY; scene.add(mesh); return mesh; };
      const box = (w, h, d, color, surface) => surfaceMesh(new THREE.BoxGeometry(w, h, d), surface ?? 'wall', { color });
      const light = (position, intensity = 4, distance = 9, color = 0xffe6c2) =>
        objects.addLight({ position, color, intensity, distance });
      const sign = (text, opts) => objects.addText(text, { background: '#1f3b4d', color: '#ffffff', ...opts });
      // 飾りの部品。同じ物は関数にして、部屋ごとに使い回す
      const poster = (w, h, x, y, z, rotY, draw) => {
        const c = document.createElement('canvas');
        c.width = 512; c.height = Math.round((512 * h) / w);
        draw(c.getContext('2d'), c.width, c.height);
        const tex = new THREE.CanvasTexture(c);
        return addDecor(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true })), x, y, z, rotY);
      };
      // 路線図: 板の上に線と駅の丸印
      const routeMap = (x, y, z, rotY) => poster(1.0, 0.8, x, y, z, rotY, (g, W, H) => {
        g.fillStyle = '#eef2ee'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#1f3b4d'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText('米田駅 路線図', W / 2, 70);
        g.strokeStyle = '#2b7a4b'; g.lineWidth = 14; g.beginPath(); g.moveTo(90, 330); g.lineTo(W - 90, 330); g.stroke();
        ['地上', '改札', 'ホーム'].forEach((name, i) => {
          const px = 90 + i * ((W - 180) / 2);
          g.fillStyle = '#ffffff'; g.beginPath(); g.arc(px, 330, 26, 0, Math.PI * 2); g.fill();
          g.strokeStyle = '#2b7a4b'; g.lineWidth = 8; g.stroke();
          g.fillStyle = '#1f3b4d'; g.font = '36px sans-serif'; g.fillText(name, px, 410);
        });
      });
      // 時計: 文字盤と針（10時8分）
      const clock = (x, y, z, rotY) => poster(0.5, 0.5, x, y, z, rotY, (g, W) => {
        g.clearRect(0, 0, W, W); g.fillStyle = '#f4f1e6'; g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 6, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#222'; g.lineWidth = 14; g.stroke();
        g.lineCap = 'round'; g.strokeStyle = '#111';
        const hand = (deg, len, w) => { const a = (deg - 90) * Math.PI / 180; g.lineWidth = w; g.beginPath(); g.moveTo(W / 2, W / 2); g.lineTo(W / 2 + Math.cos(a) * len, W / 2 + Math.sin(a) * len); g.stroke(); };
        hand(300 + 4, W * 0.25, 18); hand(48, W * 0.36, 10);
        g.fillStyle = '#c1262a'; g.beginPath(); g.arc(W / 2, W / 2, 10, 0, Math.PI * 2); g.fill();
      });
      // 広告の額
      const adPoster = (x, y, z, rotY, text, bg) => poster(0.9, 0.6, x, y, z, rotY, (g, W, H) => {
        g.fillStyle = bg; g.fillRect(0, 0, W, H);
        g.fillStyle = '#ffffff'; g.font = 'bold 56px sans-serif'; g.textAlign = 'center'; g.fillText(text, W / 2, H / 2 + 20);
      });
      // 天井の配管（横なら x、奥行きなら z 方向に伸ばす）
      const pipe = (x, y, z, len, axis = 'x') => {
        const m = addDecor(surfaceMesh(new THREE.CylinderGeometry(0.06, 0.06, len, 12), 'metal', { color: 0x7d878e }), x, y, z);
        if (axis === 'x') m.rotation.z = Math.PI / 2; else m.rotation.x = Math.PI / 2;
        return m;
      };
      // 駅の柱（天井まで）
      const stationPillar = (x, z) => addDecor(box(0.5, 3.2, 0.5, 0xdcd8ca, 'concrete'), x, 1.6, z);
      // 消火器（壁掛け。円筒・頭の弁・ホース・レバーで分かる形）
      const extinguisher = (x, y, z, rotY = 0) => {
        const g = new THREE.Group();
        const body = surfaceMesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 18), 'metal', { color: 0xc1262a });
        const top = surfaceMesh(new THREE.CylinderGeometry(0.035, 0.05, 0.08, 12), 'metal', { color: 0x2b3137 });
        top.position.y = 0.29;
        const hose = surfaceMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 8), 'metal', { color: 0x1a1a1a });
        hose.position.set(0.08, 0.1, 0.02); hose.rotation.z = -0.5;
        const lever = surfaceMesh(new THREE.BoxGeometry(0.03, 0.12, 0.03), 'metal', { color: 0x1a1a1a });
        lever.position.set(0.08, 0.3, 0); lever.rotation.z = 0.3;
        g.add(body, top, hose, lever);
        return addDecor(g, x, y, z, rotY);
      };

      // ========== 待合室（開始の部屋） ==========
      objects.addRoom({
        size: [10, 8], position: [0, 0, -4], height: 3.2, floor: 'floorTile', wall: 'tile', ceiling: 'ceiling',
        openings: { west: [{ width: 1.2 }], north: [{ width: 1.6 }] }
      });
      [[-2.5, -2], [2.5, -2], [-2.5, -6], [2.5, -6]].forEach(([x, z]) => { ceilingLamp(scene, x, 3.12, z); light([x, 2.9, z]); });
      // 時刻表（東の壁）
      objects.addText('米田駅  列車時刻表\n0:05 発   ○\n0:17 発   ×\n0:32 発   ○\n0:48 発   ×\n※ × は運休', {
        wall: true, position: [4.85, 1.7, -3.2], width: 1.8, height: 1.6, background: '#f3f1e8', color: '#1b2a33'
      });
      // ベンチ（背もたれを北の壁へ向ける）
      objects.addModel('models/bench', { height: 0.9, position: [-2.6, 0, -7.2], rotationY: 0, seat: true, collider: true });
      objects.addModel('models/bench', { height: 0.9, position: [2.6, 0, -2.2], rotationY: Math.PI, seat: true, collider: true });
      // 券売機
      objects.addBox({ size: [0.72, 1.7, 0.5], position: [3.5, 0.85, -7.75], surface: 'metal', color: 0xa7b0b5 });
      objects.addBox({ size: [0.6, 0.32, 0.03], position: [3.5, 1.52, -7.49], surface: 'metal', color: 0x1e2f3d });
      objects.addBox({ size: [0.46, 0.04, 0.25], position: [3.5, 0.7, -7.375], surface: 'metal', color: 0x59636a });
      const pad = new Keypad({ code: '1748' });
      entities.place('ticket-pad', pad, { position: [3.5, 1.1, -7.5], view: new KeypadView(pad), label: '番号盤' });
      const ticket = new Item((world) => (world.object('ticket-pad').state.accepted ? null : '先に番号を入れてください'));
      entities.place('ticket', ticket, {
        position: [3.5, 0.72, -7.38],
        view: new ItemView(ticket, () => surfaceMesh(new THREE.BoxGeometry(0.16, 0.012, 0.07), 'paper', { color: 0xf4eedb }), () => pad.state.accepted),
        label: '切符'
      });
      objects.addText('券売機\n番号を入れ、切符を取る', {
        wall: true, position: [1.5, 2.1, -7.95], width: 1.0, height: 0.4, background: '#33475b'
      });
      // 柱
      stationPillar(-4.6, -7.6);
      // 南の壁: 駅の案内図と掲示
      objects.addText('米田駅 構内図\n改札 ↑  保管庫 ←  駅員室 →\n※ 改札の先はホームです', {
        wall: true, position: [-1.8, 1.7, -0.05], width: 1.9, height: 1.2, background: '#eef2f0', color: '#1d2b33'
      });
      objects.addText('消火器 ・ 非常口\n煙が出たら、改札の方へ避難', {
        wall: true, position: [2.6, 1.8, -0.05], width: 1.4, height: 0.8, background: '#c8382f', color: '#ffffff'
      });
      extinguisher(4.2, 0.45, -0.08);
      // ごみ箱
      addDecor(box(0.35, 0.6, 0.35, 0x3a4a52, 'metal'), 4.3, 0.3, -0.7);

      // ========== 保管庫（暗い。西の部屋） ==========
      objects.addRoom({
        size: [7, 8], position: [-8.7, 0, -4], height: 3.2, floor: 'concrete', wall: 'brick', ceiling: 'ceiling',
        open: ['east']
      });
      light([-9.2, 2.9, -4], 0.8, 6, 0xff7a5a);
      light([-8.4, 2.9, -4.5], 2.2, 8, 0xffe0c0);
      // 棚（西の壁）: 通しの板3段と、両端と途中の支柱
      [0.45, 0.95, 1.45].forEach((y) => objects.addBox({ size: [0.4, 0.04, 7.4], position: [-12.0, y, -4.0], surface: 'metal', color: 0x6c767c }));
      [-0.5, -4.0, -7.5].forEach((z) => objects.addBox({ size: [0.4, 1.5, 0.04], position: [-12.0, 0.8, z], surface: 'metal', color: 0x6c767c }));
      objects.addBox({ size: [0.32, 0.28, 0.32], position: [-11.85, 0.61, -2.0], surface: 'wood', color: 0xb99a6b });
      objects.addBox({ size: [0.36, 0.3, 0.3], position: [-11.8, 0.62, -3.3], surface: 'wood', color: 0xb99a6b });
      objects.addBox({ size: [0.3, 0.26, 0.3], position: [-11.85, 1.1, -5.4], surface: 'wood', color: 0xa68a5c });
      objects.addBox({ size: [0.34, 0.3, 0.34], position: [-11.8, 1.62, -6.2], surface: 'wood', color: 0xb99a6b });
      // 紫外線ライトと、その使い方のメモ（棚の上）
      objects.addText('保管庫\n関係者以外立入禁止', { wall: true, position: [-7.7, 2.3, -7.95], width: 1.0, height: 0.4, background: '#6a1d1d' });
      const uvSign = objects.addText('3815', {
        wall: true, position: [-10.4, 1.5, -7.95], width: 0.5, height: 0.25, background: '#160c28', color: '#b8ff8a'
      });
      uvSign.visible = false;
      const uv = new UvLight();
      entities.place('uv-light', uv, { position: [-11.8, 1.5, -2.6], view: new UvLightView(uv, uvSign), label: '紫外線ライト' });
      objects.addText('紫外線ライトで照らすと、文字が光る', {
        title: '作業メモ', paper: true, wall: true, position: [-11.9, 1.75, -5.4], width: 0.5, height: 0.35, interact: { verb: '読む', name: '作業メモ', examine: true }
      });
      // ロッカー（北の壁）。番号が合うと開き、中からバールが出る
      const lockerPad = new Keypad({ code: '3815' });
      const locker = new Locker();
      entities.place('locker', locker, { position: [-7.7, 0, -7.46], view: new LockerView(locker, lockerPad), label: 'ロッカー' });
      entities.place('locker-pad', lockerPad, { position: [-6.7, 1.3, -7.97], view: new KeypadView(lockerPad), label: '番号盤' });
      const crowbar = new Crowbar();
      entities.place('crowbar', crowbar, { position: [-7.7, 0, -7.8], view: new CrowbarView(crowbar, lockerPad), label: 'バール' });

      // ========== 改札（北の部屋） ==========
      objects.addRoom({
        size: [10, 6], position: [0, 0, -11.2], height: 3.2, floor: 'floorTile', wall: 'tile', ceiling: 'ceiling',
        open: ['south'], openings: { east: [{ width: 1.2 }], north: [{ width: 1.6 }] }
      });
      [[-2.5, -10], [2.5, -10], [0, -13]].forEach(([x, z]) => { ceilingLamp(scene, x, 3.12, z); light([x, 2.9, z]); });
      // 改札機（ホームへの出入口の前に並べる）
      objects.addModel('models/turnstile', { height: 1.1, position: [-1.45, 0, -13.1], rotationY: Math.PI / 2, collider: true });
      objects.addModel('models/turnstile', { height: 1.1, position: [1.45, 0, -13.1], rotationY: -Math.PI / 2, collider: true });
      const gate = new Door({ width: 1.6, locked: (world) => (world.object('ticket').state.taken ? null : '切符がないと通れません') });
      entities.place('gate', gate, { position: [0, 0, -14.2], view: new DoorView(gate, { style: 'swing', surface: 'metal', window: true }), label: '改札' });
      objects.addText('改札\n切符を入れてお通りください', { wall: true, position: [0, 2.35, -14.1], width: 1.4, height: 0.5, background: '#0d5c8c' });
      objects.addText('ホーム  →  階段  →  地上', { wall: true, position: [-3.5, 2.5, -14.1], width: 1.5, height: 0.3, background: '#33475b' });

      // ========== 駅員室（東の部屋） ==========
      objects.addRoom({
        size: [7, 6], position: [8.7, 0, -11.2], height: 3.2, floor: 'floorTile', wall: 'wall', ceiling: 'ceiling',
        open: ['west']
      });
      light([8.7, 2.9, -11]);
      // 机・椅子・書類
      objects.addBox({ size: [1.6, 0.75, 0.8], position: [9.6, 0.375, -9.4], surface: 'wood', color: WOOD });
      objects.addBox({ size: [0.5, 0.45, 0.5], position: [9.6, 0.225, -8.2], surface: 'panel', color: 0x3a3f46, seat: true });
      objects.addBox({ size: [0.5, 0.5, 0.05], position: [9.6, 0.7, -8.5], surface: 'panel', color: 0x3a3f46 });
      objects.addBox({ size: [0.5, 0.35, 0.03], position: [9.6, 1.15, -9.85], surface: 'metal', color: 0x2b3137 });
      objects.addBox({ size: [0.46, 0.3, 0.01], position: [9.6, 1.15, -9.83], surface: 'panel', color: 0x2f5d7a });
      objects.addBox({ size: [0.04, 0.25, 0.04], position: [9.6, 0.875, -9.85], surface: 'metal', color: 0x2b3137 });
      // 白板（南の壁）と当番表
      objects.addBox({ size: [2.2, 1.2, 0.04], position: [9.2, 1.6, -8.22], surface: 'metal', color: 0xf1f2ee });
      objects.addText('当番表\n夜間 ○○ ／ 静かな日', { position: [9.2, 1.6, -8.245], rotationY: Math.PI, width: 1.8, height: 0.9, background: '#f4f4ef', color: '#2a3238' });
      objects.addText('鍵の管理 ・ 忘れ物', { position: [6.2, 1.9, -8.245], rotationY: Math.PI, width: 1.0, height: 0.35, background: '#2a6f4a' });
      objects.addText('係員のメモ\n改札は照明より先。放送は最後。', {
        title: '係員のメモ', paper: true, flat: true, position: [10.0, 0.76, -9.3],
        interact: { verb: '読む', name: '係員のメモ', examine: true }
      });
      // 棚（東の壁）
      [-9.9, -10.7, -11.5].forEach((z) => objects.addBox({ size: [0.4, 0.03, 0.7], position: [12.0, 1.6, z], surface: 'wood', color: DARK_WOOD }));
      objects.addBox({ size: [0.3, 0.3, 0.3], position: [11.9, 1.765, -9.9], surface: 'cloth', color: 0xa7b8c4 });
      objects.addBox({ size: [0.3, 0.3, 0.3], position: [11.9, 1.765, -10.7], surface: 'cloth', color: 0xc4a77b });
      // 分電盤（北の壁）
      const breaker = new Breaker();
      entities.place('breaker', breaker, { position: [9.7, 1.45, -14.1], view: new BreakerView(breaker), label: '分電盤' });
      objects.addText('改札', { position: [9.4, 1.7, -14.06], width: 0.22, height: 0.1, background: '#2b3137' });
      objects.addText('照明', { position: [9.7, 1.7, -14.06], width: 0.22, height: 0.1, background: '#2b3137' });
      objects.addText('放送', { position: [10.0, 1.7, -14.06], width: 0.22, height: 0.1, background: '#2b3137' });

      // ========== ホーム（南北に長い部屋） ==========
      objects.addRoom({
        size: [20, 12], position: [0, 0, -20.4], height: 3.2, floor: false, wall: 'tile', ceiling: 'ceiling',
        open: ['south'], openings: { north: [{ width: 2.4, height: 2.6 }] }
      });
      // 床: ホーム（上面 0）と、線路の溝（上面 -1.1）
      objects.addBox({ size: [15, 1.3, 12], position: [2.5, -0.65, -20.4], surface: 'floorTile' });
      objects.addBox({ size: [5, 0.6, 12], position: [-7.5, -1.4, -20.4], surface: 'gravel' });
      // 溝の端と奥の壁（上面 -1.1 から 0 まで）
      objects.addBox({ size: [0.2, 1.1, 12], position: [-10.1, -0.55, -20.4], surface: 'tile' });
      objects.addBox({ size: [5, 1.1, 0.2], position: [-7.5, -0.55, -14.5], surface: 'tile' });
      objects.addBox({ size: [5, 1.1, 0.2], position: [-7.5, -0.55, -26.5], surface: 'tile' });
      // ホームの南の壁（G の幅より外側の部分）
      objects.addWall({ from: [-10, -14.4], to: [-5, -14.4], height: 3.2, surface: "tile" });
      objects.addWall({ from: [5, -14.4], to: [10, -14.4], height: 3.2, surface: "tile" });
      // レールと枕木
      [-8.2, -6.8].forEach((x) => objects.addBox({ size: [0.07, 0.12, 12], position: [x, -1.04, -20.4], surface: 'steel', color: 0x9aa3a8, collider: false }));
      for (let i = 0; i < 16; i++) objects.addBox({ size: [1.8, 0.06, 0.22], position: [-7.5, -1.07, -14.9 - i * 0.7], surface: 'wood', color: 0x5a4330, collider: false });
      // 黄色い点字ブロック（ホームの縁）
      objects.addBox({ size: [0.5, 0.02, 12], position: [-4.75, 0.01, -20.4], surface: 'tactileBars', color: 0xf2c94c });
      // 縁から落ちないための見えない壁
      objects.addBox({ size: [0.2, 1.2, 12], position: [-4.9, 0.6, -20.4], opacity: 0, color: 0x000000 });
      // 非常灯（送電前の弱い明かり）
      [[-4, -17], [4, -17], [-4, -23.5], [4, -23.5]].forEach(([x, z]) => light([x, 2.9, z], 0.35, 7, 0xffb070));
      [[-4, -17], [4, -17], [-4, -23.5], [4, -23.5]].forEach(([x, z], i) => {
        const lamp = new PowerLamp();
        entities.place('platform-lamp-' + i, lamp, { position: [x, 3.18, z], view: new PowerLampView(lamp, breaker), label: '照明', prompts: false });
      });
      // 電車（線路側に止めた車両）
      objects.addModel('models/train', { height: 2.9, position: [-7.5, -1.1, -20.4], rotationY: 0, collider: false });
      objects.addBox({ size: [2.2, 1.9, 12], position: [-7.5, -0.15, -20.4], opacity: 0, color: 0x000000 });
      // ベンチ（ホームの端に、線路を向けて）
      objects.addModel('models/bench', { height: 0.9, position: [2.5, 0, -17.8], rotationY: -Math.PI / 2, seat: true });
      objects.addModel('models/bench', { height: 0.9, position: [2.5, 0, -23], rotationY: -Math.PI / 2, seat: true });
      objects.addText('米田駅  ホーム', { wall: true, position: [9.8, 2.6, -20.4], width: 1.6, height: 0.5, background: '#1f3b4d' });
      // 柵（分電盤の送電で開く）
      const fence = new Door({ width: 2.4, height: 2.6, locked: (world) => (world.object('breaker').state.powered ? null : '電源が入っていません') });
      entities.place('stair-fence', fence, { position: [0, 0, -26.4], view: new DoorView(fence, { style: 'slide', surface: 'metal' }), label: '柵' });

      // ========== 階段（吹き抜け） ==========
      objects.addRoom({
        size: [8, 12], position: [0, 0, -32.6], height: 6.5, floor: false, wall: 'concrete', ceiling: false,
        open: ['south'], openings: { north: [{ width: 2.4, height: 6.0, bottom: 0 }] }
      });
      objects.addFloor({ size: [2.8, 12], position: [-2.6, 0, -32.6], surface: 'tile' });
      objects.addFloor({ size: [2.8, 12], position: [2.6, 0, -32.6], surface: 'tile' });
      const steps = 30, rise = 0.12, tread = 0.28;
      for (let i = 0; i < steps; i++) {
        const top = (i + 1) * rise;
        const z = -26.6 - (i + 0.5) * tread;
        objects.addBox({ size: [2.4, top, tread], position: [0, top / 2, z], surface: 'concrete' });
      }
      objects.addBox({ size: [2.4, 3.6, 4.0], position: [0, 1.8, -37.0], surface: 'concrete' });
      // 階段の手すり（斜めの棒）
      const slope = Math.atan2(3.6, steps * tread);
      const railLen = Math.hypot(3.6, steps * tread);
      [-1.3, 1.3].forEach((x) => {
        const rail = box(0.05, 0.05, railLen, 0xc9c3b0, 'metal');
        rail.position.set(x, 1.1, -26.6 - (steps * tread) / 2 - 0.5 * tread);
        rail.rotation.x = slope;
        scene.add(rail);
      });
      light([0, 5.6, -30], 3, 10);
      const shutter = new Shutter();
      entities.place('shutter', shutter, { position: [0, 3.6, -38.6], view: new ShutterView(shutter), label: 'シャッター' });

      // ========== 地上（出口の外） ==========
      scene.add(context.plugin('daylight').createSky({ radius: 110 }));
      objects.addBox({ size: [60, 0.4, 40], position: [0, 3.4, -59.0], surface: 'asphalt' });
      // 道の両端と奥を建物でふさぎ、地面の端と空の境を見せない
      [-30.5, 30.5].forEach((x) => objects.addBox({ size: [1, 12, 40], position: [x, 9.4, -59.0], surface: 'concrete', color: 0x6f757a }));
      objects.addBox({ size: [60, 11.8, 1], position: [0, 9.3, -79.6], surface: 'concrete', color: 0x6f757a });
      // 歩道・縁石・車線
      [-5.5, 5.5].forEach((x) => {
        objects.addBox({ size: [2.2, 0.1, 40], position: [x, 3.65, -58.9], surface: 'tile', color: 0xc9c6bb });
        objects.addBox({ size: [0.2, 0.2, 40], position: [x > 0 ? x - 1.2 : x + 1.2, 3.7, -58.9], surface: 'concrete', color: 0xb9b6ab });
      });
      for (let z = -41; z > -78; z -= 3) objects.addBox({ size: [0.12, 0.01, 1.4], position: [0, 3.61, z], surface: 'asphalt', color: 0xf1f1ee, collider: false });
      // 植え込みと木
      [[-7, -47], [7, -47], [-7, -62], [7, -62]].forEach(([x, z]) => {
        addDecor(box(1.6, 0.4, 1.6, 0x5a4a3c, 'concrete'), x, 3.8, z);
        const trunk = box(0.25, 1.6, 0.25, 0x4a3426, 'wood');
        addDecor(trunk, x, 4.8, z);
        const crown = new THREE.Mesh(new THREE.SphereGeometry(1.1, 14, 10), new THREE.MeshStandardMaterial({ color: 0x3f6b3a, roughness: 0.9 }));
        addDecor(crown, x, 6.4, z);
      });
      // 街灯の光（頭の位置から地面を照らす）
      [[-4, -42], [4, -42], [-4, -52], [4, -52]].forEach(([x, z]) => light([x, 7.6, z], 7, 14, 0xffd9a0));
      // 周りの建物（地面の端と空の境を隠す）
      [-30, -15, 0, 15, 30].forEach((x) => {
        objects.addBox({ size: [14, 12, 10], position: [x, 9.4, -84], surface: 'concrete', color: 0x7d8288 });
      });
      [-30, 30].forEach((x) => {
        objects.addBox({ size: [10, 10, 40], position: [x, 8.4, -60], surface: 'concrete', color: 0x7d8288 });
      });
      // 地上の明るさ（夜明け前の弱い光。遠くまで届く）
      [[0, -44], [-14, -56], [14, -56], [0, -68]].forEach(([x, z]) => light([x, 7, z], 9, 40, 0xdfe6ff));
      // 街灯
      [[-4, -42], [4, -42], [-4, -52], [4, -52]].forEach(([x, z]) => {
        addDecor(box(0.12, 4.2, 0.12, 0x4d555b, 'metal'), x, 3.6 + 2.1, z);
        addDecor(box(0.5, 0.1, 0.25, 0xf4f1dc, 'metal'), x, 3.6 + 4.2, z);
      });
      objects.addModel('models/bench', { height: 0.9, position: [-6, 3.6, -46], rotationY: Math.PI / 2, seat: true });
      objects.addBox({ size: [0.3, 0.9, 0.3], position: [7, 4.05, -40], surface: 'metal', color: 0x4d555b });
      const exitLight = new ExitLight();
      const exitBoard = new ExitBoard();
      entities.place('exit-board', exitBoard, { position: [0, 7.6, -46], view: new ExitBoardView(exitBoard, shutter), label: '掲示板', prompts: false });
      // 出口の正面で、道をまたぐ門の形の柱に付ける
      objects.addBox({ size: [3.5, 1.1, 0.16], position: [0, 7.6, -46.1], surface: 'metal', color: 0x23292d, collider: false });
      objects.addBox({ size: [8.6, 0.16, 0.16], position: [0, 8.24, -46.1], surface: 'metal', color: 0x3a4248, collider: false });
      [-4.2, 4.2].forEach((x) => objects.addBox({ size: [0.2, 4.56, 0.2], position: [x, 5.88, -46.1], surface: 'metal', color: 0x3a4248 }));
      entities.place("exit-light", exitLight, { position: [7, 4.5, -40], view: new ExitLightView(exitLight, shutter), label: '照明', prompts: false });
      sign('米田駅  東口', { wall: true, position: [0, 6.25, -38.93], width: 2.0, height: 0.45, background: '#1f3b4d' });
      // ---- 飾り（待合室・改札・ホーム・駅員室）----
      // 待合室: 路線図（南の壁）、時計（東の壁）、広告（南の壁）、天井の配管
      routeMap(-4.0, 1.4, -0.01, Math.PI);
      clock(4.99, 2.4, -6.0, -Math.PI / 2);
      adPoster(0.9, 1.5, -0.01, Math.PI, '夜間も開いています', '#245c7a');
      pipe(0, 3.14, -4.0, 9.6, 'x');
      // 改札: 路線図・時計（西の壁）、天井の配管
      routeMap(-4.99, 1.6, -11.2, Math.PI / 2);
      clock(-4.99, 2.4, -13.2, Math.PI / 2);
      pipe(-3.0, 3.14, -11.2, 6.0, 'z');
      // ホーム: 柱2本、駅名標（北の壁の上）、路線図（東の壁）、時計
      stationPillar(7.0, -17.2); stationPillar(7.0, -23.6);
      sign('米田駅', { wall: true, position: [0, 2.7, -26.36], width: 2.6, height: 0.5, background: '#1f3b4d' });
      routeMap(9.99, 1.6, -21.4, -Math.PI / 2);
      clock(9.99, 2.4, -18.5, -Math.PI / 2);
      // 駅員室: 時計・広告（北の壁）、天井の配管
      clock(7.2, 2.4, -14.19, 0);
      adPoster(5.9, 1.5, -14.19, 0, '忘れ物は係員まで', '#5a3d7a');
      pipe(11.0, 3.14, -11.2, 6.0, 'z');

      // 遠くの建物。4面すべてに窓を付け、まとめて1つの描画にする（明かりは光を受けずに見える材質）
      const winLit = [], winDark = [];
      const building = (cx, cz, w, h, d) => {
        objects.addBox({ size: [w, h, d], position: [cx, 3.4 + h / 2, cz], surface: 'concrete', color: 0x8a8f94 });
        const rows = Math.floor(h / 1.2);
        const faces = [
          { len: w, cols: Math.floor(w / 1.4), at: (u) => [cx - w / 2 + 0.7 + u * 1.4, cz + d / 2 + 0.02], ry: 0 },
          { len: w, cols: Math.floor(w / 1.4), at: (u) => [cx - w / 2 + 0.7 + u * 1.4, cz - d / 2 - 0.02], ry: Math.PI },
          { len: d, cols: Math.floor(d / 1.4), at: (u) => [cx + w / 2 + 0.02, cz - d / 2 + 0.7 + u * 1.4], ry: Math.PI / 2 },
          { len: d, cols: Math.floor(d / 1.4), at: (u) => [cx - w / 2 - 0.02, cz - d / 2 + 0.7 + u * 1.4], ry: -Math.PI / 2 }
        ];
        faces.forEach((f, fi) => {
          for (let row = 0; row < rows; row++) for (let col = 0; col < f.cols; col++) {
            const [x, z] = f.at(col);
            const lit = (row * 7 + col * 3 + fi) % 5 === 0;
            (lit ? winLit : winDark).push({ p: [x, 3.4 + 0.9 + row * 1.2, z], ry: f.ry });
          }
        });
      };
      building(-18, -52, 12, 10, 10);
      building(20, -56, 14, 14, 12);
      building(-1, -72, 16, 18, 12);
      const addWindows = (list, color) => {
        if (!list.length) return;
        const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshBasicMaterial({ color }), list.length);
        const o = new THREE.Object3D();
        list.forEach((t, i) => { o.position.set(...t.p); o.rotation.set(0, t.ry, 0); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
        scene.add(mesh);
      };
      addWindows(winLit, 0xf6d58e);
      addWindows(winDark, 0x2b3d4f);
    }
  };
}

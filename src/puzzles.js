// 謎の仕掛け。状態（state）は参加者全員で共有される。見た目は ObjectView が状態から描く。
// 謎の流れ: 改札の番号 → 駅務室の金庫（鍵を得る）→ 機械室の鍵で扉を開け、ブレーカーを順に入れる → 非常口の番号
function stationPuzzles(context, api) {
  const { EntityObject, ObjectView, THREE } = Metaroom;
  const CFG = STATION_CONFIG;

  // 文字を描いたテクスチャ（キーの数字・表示窓）
  function textTexture(text, { w = 128, h = 128, bg = '#d9d6cc', fg = '#1d1d1d', size = 90 } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext('2d');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.font = `bold ${size}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 4);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return { tex, canvas, g };
  }

  // ---- 暗証番号盤 ----
  // 番号を押して、桁数がそろったら判定する。消すで入力を戻せる。
  class CodeLock extends EntityObject {
    static state = { input: '', unlocked: false, wrong: 0 };
    static actions = {
      press: { label: '押す', accepts: (n) => Number.isInteger(n) && n >= 0 && n <= 9 },
      clear: { label: '消す' }
    };
    static code = '';
    static blocked() { return null; }
    press(_player, n) {
      const s = this.state;
      if (s.unlocked) return;
      const reason = this.constructor.blocked(this.world);
      if (reason) return this.refuse(reason);
      const code = this.constructor.code;
      s.input += String(n);
      if (s.input.length < code.length) return;
      if (s.input === code) {
        s.unlocked = true;
        s.input = '';
        return;
      }
      s.input = '';
      s.wrong += 1;
      return this.refuse('番号が違います');
    }
    clear() {
      this.state.input = '';
    }
  }

  class GateLock extends CodeLock {
    static code = CFG.gateCode;
  }
  class SafeLock extends CodeLock {
    static state = { keyTaken: false };
    static actions = {
      take: { label: '鍵を取る' }
    };
    static code = CFG.safeCode;
    static collider = { mode: 'hard', size: [0.9, 0.7], height: 1.0, top: false };
    static blocked(world) {
      return world.object('door-gate').state.open ? null : '先に改札を通ってください';
    }
    take() {
      if (!this.state.unlocked) return this.refuse('金庫は開いていません');
      if (this.state.keyTaken) return;
      this.state.keyTaken = true;
    }
  }
  class ExitLock extends CodeLock {
    static code = CFG.exitCode;
    static blocked(world) {
      return world.object('panel-breaker').state.powered ? null : '電源が入っていません';
    }
  }

  // 暗証番号盤の見た目（板・表示窓・キー）。origin は板の中心。
  class CodeLockView extends ObjectView {
    constructor(lock, { x = 0, y = 0, z = 0 } = {}) {
      super(lock);
      this.pad = new THREE.Group();
      this.pad.position.set(x, y, z);
      this.add(this.pad);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.56, 0.03), new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.5, metalness: 0.4 }));
      this.pad.add(plate);
      const shot = textTexture('', { w: 256, h: 96, bg: '#0b1a12', fg: '#8dffb0', size: 60 });
      this.display = shot;
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.1), new THREE.MeshBasicMaterial({ map: shot.tex }));
      screen.position.set(0, 0.18, 0.02);
      this.pad.add(screen);
      const keys = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['消', '0', '']];
      keys.forEach((row, r) => row.forEach((label, c) => {
        if (!label) return;
        const key = textTexture(label);
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.03), [
          new THREE.MeshStandardMaterial({ color: 0x9aa0a6 }), new THREE.MeshStandardMaterial({ color: 0x9aa0a6 }),
          new THREE.MeshStandardMaterial({ color: 0x9aa0a6 }), new THREE.MeshStandardMaterial({ color: 0x9aa0a6 }),
          new THREE.MeshStandardMaterial({ map: key.tex }), new THREE.MeshStandardMaterial({ color: 0x9aa0a6 })
        ]);
        mesh.position.set((c - 1) * 0.11, 0.02 - r * 0.085, 0.03);
        this.pad.add(mesh);
        if (label === '消') this.button(mesh, 'clear', undefined, { label: '消す' });
        else this.button(mesh, 'press', Number(label), { label });
      }));
      this.lastKey = null;
      this.lastWrong = null; // 初回の読み取りは update で行う
      this.flashUntil = 0;
    }
    update() {
      const s = this.object.state;
      if (this.lastWrong === null) this.lastWrong = s.wrong;
      if (s.wrong !== this.lastWrong) {
        this.lastWrong = s.wrong;
        this.flashUntil = performance.now() + 900;
        api.sound.deny();
      }
      const flash = performance.now() < this.flashUntil;
      const text = s.unlocked ? '解除' : '●'.repeat(s.input.length) || '';
      const key = `${text}|${flash}`;
      if (key === this.lastKey) return;
      this.lastKey = key;
      const { canvas, g, tex } = this.display;
      g.fillStyle = flash ? '#3a0b0b' : (s.unlocked ? '#0c3a1c' : '#0b1a12');
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.fillStyle = flash ? '#ff9b9b' : '#8dffb0';
      g.font = 'bold 60px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(flash ? '番号が違う' : (text || '----'), canvas.width / 2, canvas.height / 2 + 4);
      tex.needsUpdate = true;
    }
  }

  // 金庫（暗証番号盤の裏の箱。上に鍵がある）
  class SafeView extends CodeLockView {
    constructor(lock) {
      super(lock, { y: 0.56, z: 0.36 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, 0.7), new THREE.MeshStandardMaterial({ color: 0x4f5963, roughness: 0.6, metalness: 0.7 }));
      body.position.set(0, 0.5, 0);
      this.add(body);
      this.key = new THREE.Group();
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 8, 16), new THREE.MeshStandardMaterial({ color: 0xd9b45a, metalness: 0.8, roughness: 0.3 }));
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.02), new THREE.MeshStandardMaterial({ color: 0xd9b45a, metalness: 0.8, roughness: 0.3 }));
      shaft.position.set(0.13, 0, 0);
      this.key.add(bow, shaft);
      this.key.position.set(0, 1.08, 0.1);
      this.add(this.key);
      this.button(shaft, 'take', undefined, { label: '鍵を取る' });
      this.shown = false;
      this.taken = false;
    }
    update() {
      super.update();
      const s = this.object.state;
      this.key.visible = !s.keyTaken;
      if (s.unlocked && !this.shown) {
        this.shown = true;
        api.sound.powerUp();
        api.showCard();
      }
      if (s.keyTaken && !this.taken) {
        this.taken = true;
        api.toast('機械室の鍵を手に入れた');
      }
    }
  }

  // ---- 扉 ----
  // 状態に合わせて、当たり判定と板の位置を変える。板は床の下へ下がって開く。
  class Door extends EntityObject {
    static state = { open: false };
    static actions = {};
  }
  class GateDoor extends Door {
    static collider = (d) => (d.state.open ? 'none' : { mode: 'hard', size: [2.4, 0.3], height: 2.2, top: false });
    awake() { return !this.state.open && !!this.world.object('lock-gate')?.state.unlocked; }
    tick() { if (this.world.object('lock-gate')?.state.unlocked) this.state.open = true; }
  }
  class ExitDoor extends Door {
    static collider = (d) => (d.state.open ? 'none' : { mode: 'hard', size: [2.0, 0.3], height: 2.2, top: false });
    awake() { return !this.state.open && !!this.world.object('lock-exit')?.state.unlocked; }
    tick() { if (this.world.object('lock-exit')?.state.unlocked) this.state.open = true; }
  }
  class KeyDoor extends Door {
    static collider = (d) => (d.state.open ? 'none' : { mode: 'hard', size: [2.0, 0.3], height: 2.2, top: false });
    static actions = { unlock: { label: '鍵で開ける' } };
    unlock() {
      if (this.state.open) return;
      if (!this.world.object('lock-safe')?.state.keyTaken) return this.refuse('鍵がかかっています');
      this.state.open = true;
    }
  }

  class DoorView extends ObjectView {
    constructor(door, { width, label }) {
      super(door);
      const mat = new THREE.MeshStandardMaterial({ color: 0x6d747c, roughness: 0.45, metalness: 0.6 });
      this.panel = new THREE.Mesh(new THREE.BoxGeometry(width, 2.1, 0.12), mat);
      this.panel.position.set(0, 1.05, 0);
      this.add(this.panel);
      this.label = label;
      this.wasOpen = null;
    }
    update() {
      const open = this.object.state.open;
      if (this.wasOpen === null) this.wasOpen = open;
      const target = open ? -2.5 : 1.05;
      this.panel.position.y += (target - this.panel.position.y) * 0.2;
      if (open !== this.wasOpen) {
        this.wasOpen = open;
        api.sound.clunk();
      }
    }
  }

  // ---- ブレーカー盤 ----
  class Breakers extends EntityObject {
    static state = { lit: [false, false, false], step: 0, powered: false, wrong: 0 };
    static actions = {
      press: { label: '入れる', accepts: (n) => [1, 2, 3].includes(n) }
    };
    press(_player, n) {
      const s = this.state;
      if (s.powered || s.lit[n - 1]) return;
      if (n === CFG.breakerOrder[s.step]) {
        s.lit[n - 1] = true;
        s.step += 1;
        if (s.step === CFG.breakerOrder.length) s.powered = true;
        return;
      }
      for (let i = 0; i < 3; i++) s.lit[i] = false;
      s.step = 0;
      s.wrong += 1;
      return this.refuse('順番が違います。すべて切れました');
    }
  }
  class BreakersView extends ObjectView {
    constructor(breakers) {
      super(breakers);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.06), new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.7 }));
      this.add(body);
      this.lamps = [];
      for (let n = 1; n <= 3; n++) {
        const x = (n - 2) * 0.22;
        const lampMat = new THREE.MeshStandardMaterial({ color: 0x331111, emissive: 0x000000 });
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), lampMat);
        lamp.position.set(x, 0.3, 0.05);
        this.add(lamp);
        this.lamps.push(lamp);
        const sw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.05), new THREE.MeshStandardMaterial({ color: 0xc8c8c0 }));
        sw.position.set(x, -0.05, 0.05);
        this.add(sw);
        const label = textTexture(String(n), { bg: '#3a3f46', fg: '#eeeeee' });
        const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshBasicMaterial({ map: label.tex }));
        tag.position.set(x, -0.25, 0.04);
        this.add(tag);
        this.button(sw, 'press', n, { label: `${n} を入れる` });
      }
      this.seen = false;
      this.lastWrong = null;
    }
    update() {
      const s = this.object.state;
      if (this.lastWrong === null) this.lastWrong = s.wrong;
      this.lamps.forEach((lamp, i) => {
        const on = s.lit[i] || s.powered;
        lamp.material.color.setHex(on ? 0xffd27a : 0x331111);
        lamp.material.emissive.setHex(on ? 0xffb030 : 0x000000);
      });
      if (s.wrong !== this.lastWrong) {
        this.lastWrong = s.wrong;
        api.sound.deny();
      }
      if (s.powered && !this.seen) {
        this.seen = true;
        api.onPower();
      }
    }
  }

  // ---- 配置 ----
  const place = (id, obj, opts) => context.entities.place(id, obj, opts);
  const gate = new GateLock();
  place('lock-gate', gate, { position: [1.9, 1.3, 0.22], view: new CodeLockView(gate), label: '改札の暗証番号盤' });
  const gateDoor = new GateDoor();
  place('door-gate', gateDoor, { position: [0, 0, 0], view: new DoorView(gateDoor, { width: 2.4 }), label: '改札の扉' });

  const safe = new SafeLock();
  place('lock-safe', safe, { position: [-6.5, 0, -21.2], view: new SafeView(safe), label: '金庫' });

  const keyDoor = new KeyDoor();
  place('door-machine', keyDoor, { position: [4, 0, -10], view: new DoorView(keyDoor, { width: 2.0 }), label: '機械室の扉' });

  const breakers = new Breakers();
  place('panel-breaker', breakers, { position: [7.82, 1.5, -16], yaw: -Math.PI / 2, view: new BreakersView(breakers), label: 'ブレーカー盤' });

  const exitLock = new ExitLock();
  place('lock-exit', exitLock, { position: [5.85, 1.3, -21.8], view: new CodeLockView(exitLock), label: '非常口の暗証番号盤' });
  const exitDoor = new ExitDoor();
  place('door-exit', exitDoor, { position: [4, 0, -22], view: new DoorView(exitDoor, { width: 2.0 }), label: '非常口の扉' });

  return { entities: context.entities };
}

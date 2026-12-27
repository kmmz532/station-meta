// 米田駅の仕掛け（規則と見た目）。script版の Metaroom の部品だけを使う。
// M: Metaroom（グローバル）、hooks: { sfx(名前, オプション), toast(文), onEnd() }

// 路線図の内容。停車（●）の駅のブレーカーを入れると、配電盤の電源が入る。
const STATION_LINE = [
  { id: '01', name: '北見ケ丘', stop: true },
  { id: '02', name: '中央公園', stop: false },
  { id: '03', name: '米田', stop: true },
  { id: '04', name: '桜川', stop: false },
  { id: '05', name: '南浜', stop: true }
];
// 券売機の行先を押す順番（運賃の安い順）
const TICKET_ORDER = ['中央公園', '桜川', '北見ケ丘', '南浜'];
// 非常放送の順番（放送の光る順番と同じ）
const SIMON_ORDER = [1, 3, 2];
// 番号盤の番号（南浜の駅番号）
const KEYPAD_CODE = '05';
// 放送の音の高さ（1・2・3 の順に高くする）
const CHIME_RATE = { 1: 0.8, 2: 1.0, 3: 1.25 };
// 放送塔の光る順番（0 は消灯）。1周 4.8 秒
const SPEAKER_CALL = [1, 0, 3, 0, 2, 0];

function createStationPuzzles(M, hooks) {
  const { THREE, EntityObject, ObjectView, surfaceMesh, Door, DoorView } = M;
  const { sfx, toast, onEnd } = hooks;

  // 名前の板（キャンバスの文字を貼った面）。物の面に付けても宙に浮いた物とみなされない
  function labelMesh(text, width, height) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#1b1f22';
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#e6e6e6';
    g.font = 'bold 60px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 128, 66);
    const map = new THREE.CanvasTexture(c);
    return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map }));
  }

  const powerOk = (world) => STATION_LINE.every((s) => world.object('brk-' + s.id).state.on === s.stop);

  // 配電盤のブレーカー（5つ）
  class Breaker extends EntityObject {
    static state = { on: false };
    static actions = { toggle: { label: '切り替える' } };
    toggle() { this.state.on = !this.state.on; }
  }
  class BreakerView extends ObjectView {
    constructor(breaker) {
      super(breaker);
      const plate = surfaceMesh(new THREE.BoxGeometry(0.22, 0.34, 0.04), 'steel', { color: 0x4a4f55 });
      this.lever = surfaceMesh(new THREE.BoxGeometry(0.07, 0.16, 0.05), 'metal', { color: 0xd0d0d0 });
      this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22 * 0.1, 12, 8), new THREE.MeshBasicMaterial({ color: 0x20260f }));
      this.lamp.position.set(0, 0.13, 0.03);
      const hit = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.32, 0.06), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.z = 0.02;
      this.add(plate, this.lever, this.lamp, hit);
      this.button(hit, 'toggle');
    }
    update() {
      const on = this.object.state.on;
      this.lever.position.y = on ? 0.05 : -0.05;
      this.lamp.material.color.set(on ? 0x9dff5a : 0x20260f);
    }
  }

  // 電源（配電盤の状態から決まる。見た目なし）
  class Power extends EntityObject {
    static state = { ok: false };
    tick() { this.state.ok = powerOk(this.world); }
    awake() { return this.state.ok !== powerOk(this.world); }
  }
  class PowerView extends ObjectView {
    constructor(power) {
      super(power);
      this.seen = null;
    }
    update() {
      const ok = this.object.state.ok;
      if (this.seen === null) this.seen = ok;
      if (ok && !this.seen) {
        toast('ホームの照明が点きました');
        sfx('audio/chime', { volume: 0.7 });
      }
      this.seen = ok;
    }
  }

  // 天井の照明（電源が入ると点く）
  class CeilingLamp extends EntityObject {
    static state = { on: false };
    tick() { this.state.on = this.world.object('power').state.ok; }
    awake() { return this.state.on !== this.world.object('power').state.ok; }
  }
  class CeilingLampView extends ObjectView {
    constructor(lamp) {
      super(lamp);
      const body = surfaceMesh(new THREE.BoxGeometry(1.3, 0.08, 0.28), 'steel', { color: 0xc8cbd0 });
      this.glow = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.02, 0.2), new THREE.MeshBasicMaterial({ color: 0x1a1a1a }));
      this.glow.position.y = -0.05;
      body.userData.floating = true;
      this.glow.userData.floating = true;
      this.light = new THREE.PointLight(0xfff0d8, 0, 9, 1.6);
      this.light.position.y = -0.3;
      this.add(body, this.glow, this.light);
    }
    update() {
      const on = this.object.state.on;
      this.glow.material.color.set(on ? 0xfff6e6 : 0x1a1a1a);
      this.light.intensity = on ? 4 : 0;
    }
  }

  // 放送塔（電源が入ると、1・3・2 の順に光る）
  class Speaker extends EntityObject {
    static state = { lamp: 0 };
    tick() {
      const ok = this.world.object('power').state.ok;
      this.state.lamp = ok ? SPEAKER_CALL[Math.floor(this.world.time / 0.8) % SPEAKER_CALL.length] : 0;
    }
    awake() { return this.world.object('power').state.ok || this.state.lamp !== 0; }
  }
  class SpeakerView extends ObjectView {
    constructor(speaker) {
      super(speaker);
      const box = surfaceMesh(new THREE.BoxGeometry(0.7, 0.3, 0.12), 'steel', { color: 0x3c4248 });
      this.add(box);
      this.lamps = [1, 2, 3].map((n) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: 0x2a0c08 }));
        m.position.set((n - 2) * 0.2, 0, 0.07);
        this.add(m);
        return m;
      });
      this.last = null;
    }
    update() {
      const lamp = this.object.state.lamp;
      if (this.last === null) this.last = lamp;
      this.lamps.forEach((m, i) => m.material.color.set(lamp === i + 1 ? 0xff5a3c : 0x2a0c08));
      if (lamp && lamp !== this.last) sfx('audio/chime', { rate: CHIME_RATE[lamp], volume: 0.6 });
      this.last = lamp;
    }
  }

  // 列車（電源が入ると一度だけ、ホームの外を通過する）
  class Train extends EntityObject {
    static state = { run: 0, done: false };
    tick() {
      if (!this.state.done && this.world.object('power').state.ok) {
        this.state.done = true;
        this.state.run += 1;
      }
    }
    awake() { return !this.state.done && this.world.object('power').state.ok; }
  }
  class TrainView extends ObjectView {
    constructor(train) {
      super(train);
      this.cars = new THREE.Group();
      this.cars.visible = false;
      this.add(this.cars);
      const paint = { color: 0xd9dde3 };
      for (let i = 0; i < 3; i++) {
        const car = new THREE.Group();
        car.position.x = (i - 1) * 6.3;
        const body = surfaceMesh(new THREE.BoxGeometry(6, 2.8, 2.6), 'steel', paint);
        body.position.y = 1.4;
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(6.02, 0.25, 2.62), new THREE.MeshBasicMaterial({ color: 0x2f6fb0 }));
        stripe.position.y = 0.9;
        const window = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.9, 2.64), new THREE.MeshBasicMaterial({ color: 0x0b1420 }));
        window.position.y = 2.0;
        car.add(body, stripe, window);
        this.cars.add(car);
      }
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff8e0 }));
      head.position.set(-9.4, 1.6, 0.8);
      const head2 = head.clone();
      head2.position.z = -0.8;
      this.cars.add(head, head2);
      this.seen = null;
      this.t0 = null;
    }
    update() {
      const run = this.object.state.run;
      if (this.seen === null) this.seen = run;
      if (run !== this.seen) {
        this.seen = run;
        this.t0 = performance.now();
        this.cars.visible = true;
        sfx('audio/door', { rate: 0.45, volume: 0.9 });
      }
      if (this.t0 !== null) {
        const t = (performance.now() - this.t0) / 1000;
        if (t > 7) {
          this.t0 = null;
          this.cars.visible = false;
        } else {
          this.cars.position.x = 34 - t * 9.5;
        }
      }
    }
  }

  // 非常放送の押しボタン（1・2・3）
  class Simon extends EntityObject {
    static state = { seq: '', solved: false, last: 0, count: 0 };
    static actions = { press: { label: '押す', accepts: (n) => [1, 2, 3].includes(n) } };
    press(_player, n) {
      if (this.state.solved) return;
      this.state.last = n;
      this.state.count += 1;
      this.state.seq = (this.state.seq + n).slice(-3);
      this.state.solved = this.state.seq === SIMON_ORDER.join('');
    }
  }
  class SimonView extends ObjectView {
    constructor(simon) {
      super(simon);
      this.add(surfaceMesh(new THREE.BoxGeometry(0.5, 0.36, 0.05), 'steel', { color: 0x3c4248 }));
      this.leds = [];
      [1, 2, 3].forEach((n, i) => {
        const x = (i - 1) * 0.15;
        const key = surfaceMesh(new THREE.BoxGeometry(0.11, 0.11, 0.04), 'metal', { color: 0xd8d8d0 });
        key.position.set(x, -0.06, 0.04);
        this.add(key);
        this.button(key, 'press', n, { label: String(n) });
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: 0x2a0c08 }));
        led.position.set(x, 0.1, 0.05);
        this.add(led);
        this.leds.push(led);
      });
      this.count = null;
    }
    update() {
      const { last, count, solved } = this.object.state;
      if (this.count === null) this.count = count;
      this.leds.forEach((m, i) => m.material.color.set(last === i + 1 ? 0xff5a3c : 0x2a0c08));
      if (count !== this.count) {
        this.count = count;
        if (last) sfx('audio/chime', { rate: CHIME_RATE[last], volume: 0.6 });
      }
      if (solved) sfx('audio/unlock', { volume: 0.5 });
    }
  }

  // 番号盤（2けた）
  class Keypad extends EntityObject {
    static state = { input: '', accepted: false, mistakes: 0 };
    static actions = {
      press: { label: '押す', accepts: (n) => Number.isInteger(n) && n >= 0 && n <= 9 },
      clear: { label: '消す' }
    };
    press(_player, n) {
      if (this.state.accepted) return;
      if (this.state.input.length >= 2) this.state.input = '';
      this.state.input += String(n);
      if (this.state.input.length === 2) {
        if (this.state.input === KEYPAD_CODE) {
          this.state.accepted = true;
        } else {
          this.state.mistakes += 1;
          this.state.input = '';
        }
      }
    }
    clear() { this.state.input = ''; }
  }
  class KeypadView extends ObjectView {
    constructor(keypad) {
      super(keypad);
      this.add(surfaceMesh(new THREE.BoxGeometry(0.42, 0.56, 0.04), 'steel', { color: 0x3c4248 }));
      this.dots = [-0.05, 0.05].map((x) => {
        const d = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.02), new THREE.MeshBasicMaterial({ color: 0x1c2a1c }));
        d.position.set(x, 0.2, 0.03);
        this.add(d);
        return d;
      });
      this.led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), new THREE.MeshBasicMaterial({ color: 0x2a0c08 }));
      this.led.position.set(0, 0.25, 0.03);
      this.add(this.led);
      const layout = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
      layout.forEach((n, i) => {
        const col = i % 3;
        const row = i < 9 ? Math.floor(i / 3) : 3;
        const key = surfaceMesh(new THREE.BoxGeometry(0.085, 0.07, 0.03), 'metal', { color: 0xd8d8d0 });
        key.position.set((col - 1) * 0.12, 0.08 - row * 0.1, 0.03);
        this.add(key);
        this.button(key, 'press', n, { label: String(n) });
      });
      this.count = null;
    }
    update() {
      const { input, accepted, mistakes } = this.object.state;
      if (this.count === null) this.count = mistakes;
      this.dots.forEach((d, i) => d.material.color.set(input.length > i ? 0x9dff5a : 0x1c2a1c));
      this.led.material.color.set(accepted ? 0x9dff5a : 0x2a0c08);
      if (mistakes !== this.count) {
        this.count = mistakes;
        sfx('audio/error', { volume: 0.6 });
      }
    }
  }

  // 券売機（行先を運賃の安い順に押すと、きっぷが出る）
  class TicketMachine extends EntityObject {
    static state = { seq: '', ticket: false };
    static actions = {
      press: { label: '押す', accepts: (name) => TICKET_ORDER.includes(name) }
    };
    press(_player, name) {
      if (this.state.ticket) return;
      const next = this.state.seq ? this.state.seq + ',' + name : name;
      const want = TICKET_ORDER.slice(0, next.split(',').length).join(',');
      if (next !== want) {
        this.state.seq = '';
        return this.refuse('押す順番が違います');
      }
      this.state.seq = next;
      if (next === TICKET_ORDER.join(',')) this.state.ticket = true;
    }
  }
  class TicketMachineView extends ObjectView {
    constructor(machine) {
      super(machine);
      this.add(surfaceMesh(new THREE.BoxGeometry(0.7, 1.7, 0.5), 'steel', { color: 0x6d7378 }));
      this.slot = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.04), new THREE.MeshBasicMaterial({ color: 0x111111 }));
      this.slot.position.set(0, 0.5, 0.26);
      this.led = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: 0x2a0c08 }));
      this.led.position.set(0.2, 1.52, 0.26);
      this.led.userData.floating = true;
      this.slot.userData.floating = true;
      this.add(this.slot, this.led);
      TICKET_ORDER.forEach((name, i) => {
        const key = surfaceMesh(new THREE.BoxGeometry(0.16, 0.1, 0.04), 'metal', { color: 0xd8d8d0 });
        key.position.set(-0.12, 1.25 - i * 0.14, 0.26);
        this.add(key);
        this.button(key, 'press', name, { label: name });
        key.userData.floating = true;
        const label = labelMesh(name, 0.2, 0.09);
        label.position.set(0.1, key.position.y, 0.265);
        label.userData.floating = true;
        this.add(label);
      });
    }
    update() {
      this.led.material.color.set(this.object.state.ticket ? 0x9dff5a : 0x2a0c08);
    }
  }

  // 終電の知らせ（脱出した時に一度だけ）
  class Ending extends EntityObject {
    static state = { done: false };
    tick() {
      if (!this.state.done && this.world.object('exit').state.open) this.state.done = true;
    }
    awake() { return !this.state.done && this.world.object('exit').state.open; }
  }
  class EndingView extends ObjectView {
    constructor(ending) {
      super(ending);
      this.seen = null;
    }
    update() {
      if (this.seen === null) this.seen = this.object.state.done;
      if (this.object.state.done && !this.seen) onEnd();
      this.seen = this.object.state.done;
    }
  }

  // 扉（開け方は作る側で決める）
  const lockedByPower = (world) => (world.object('power').state.ok ? null : '電源が入っていません');
  const lockedByTicket = (world) => (world.object('ticket').state.ticket ? null : 'きっぷが必要です');
  const lockedByKeypad = (world) => (world.object('pad').state.accepted ? null : '番号盤で開きます');
  const lockedByNormal = (world) => (world.object('simon').state.solved ? null : '非常口は、まだ開きません');

  return {
    Breaker, BreakerView, Power, PowerView, CeilingLamp, CeilingLampView,
    Speaker, SpeakerView, Train, TrainView, Simon, SimonView, Keypad, KeypadView,
    TicketMachine, TicketMachineView, Ending, EndingView,
    Door, DoorView, lockedByPower, lockedByTicket, lockedByKeypad, lockedByNormal
  };
}

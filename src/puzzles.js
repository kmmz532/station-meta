// 謎の状態と規則（EntityObject）と、その見た目（ObjectView）。
// 状態は参加者全員で共有する。規則は状態を変えるメソッドの中だけに書く。
// 操作の値は、メソッドの第2引数で届く（第1引数は操作の文脈）。
window.Station = window.Station || {};
window.Station.createPuzzles = function (M) {
  const { EntityObject, ObjectView, THREE, Holdable } = M;

  const KEYPAD_CODE = '352';                  // 駅番号（米田 = 3）と最終電車の分（52）
  const CLOCK_TIME = { hour: 23, minute: 52 };
  const BREAKER_ORDER = [1, 2, 0];            // 青柳台 → 桜ヶ丘 → 月見野（添字は月見野0・青柳台1・桜ヶ丘2）

  const panel = (w, h, d, color) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.2 }));

  // ---- 暗証番号（ホーム側の扉の横の機械。画面のボタンで操作する） ----
  class Keypad extends EntityObject {
    static state = { input: '', solved: false };
    static actions = {
      press: { label: '数字を押す', accepts: (v) => Number.isInteger(v) && v >= 0 && v <= 9 },
      clear: { label: '消す' },
      submit: { label: '決定' },
    };
    press(_ctx, value) {
      if (this.state.solved) return this.refuse('解錠済みです');
      if (this.state.input.length >= 3) return this.refuse('3けたまでです');
      this.state.input += String(value);
    }
    clear() {
      if (this.state.solved) return this.refuse('解錠済みです');
      this.state.input = '';
    }
    submit() {
      if (this.state.solved) return this.refuse('解錠済みです');
      if (this.state.input.length !== 3) return this.refuse('3けた入力してください');
      if (this.state.input !== KEYPAD_CODE) return this.refuse('番号が違います');
      this.state.solved = true;
    }
  }
  class KeypadView extends ObjectView {
    constructor(obj) {
      super(obj);
      this.add(panel(0.42, 0.55, 0.06, 0x2c3138));
    }
    update() {}
  }

  // ---- 時計（針が回る。合わせは隣の画面で行う） ----
  class Clock extends EntityObject {
    static state = { hour: 0, minute: 0, solved: false };
    static actions = {
      set: {
        label: '時刻を合わせる',
        accepts: (v) => v && Number.isInteger(v.hour) && Number.isInteger(v.minute)
          && v.hour >= 0 && v.hour < 24 && v.minute >= 0 && v.minute < 60,
      },
    };
    set(_ctx, value) {
      if (this.state.solved) return this.refuse('時刻は合っています');
      this.state.hour = value.hour;
      this.state.minute = value.minute;
      if (value.hour === CLOCK_TIME.hour && value.minute === CLOCK_TIME.minute) this.state.solved = true;
    }
  }
  class ClockView extends ObjectView {
    constructor(obj) {
      super(obj);
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 32), new THREE.MeshStandardMaterial({ color: 0xf1efe6, roughness: 0.4 }));
      face.rotation.x = Math.PI / 2;
      this.add(face);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 8, 32), new THREE.MeshStandardMaterial({ color: 0x222222 }));
      this.add(ring);
      this.hour = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.2, 0.02), new THREE.MeshBasicMaterial({ color: 0x111111 }));
      this.hour.position.y = 0.1;
      this.minute = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.3, 0.02), new THREE.MeshBasicMaterial({ color: 0x111111 }));
      this.minute.position.y = 0.14;
      const pivotH = new THREE.Group(); pivotH.position.z = 0.04; pivotH.add(this.hour); this.add(pivotH);
      const pivotM = new THREE.Group(); pivotM.position.z = 0.05; pivotM.add(this.minute); this.add(pivotM);
      this.pivotH = pivotH;
      this.pivotM = pivotM;
    }
    update() {
      const { hour, minute, solved } = this.object.state;
      this.pivotH.rotation.z = -((hour % 12) + minute / 60) * (Math.PI / 6);
      this.pivotM.rotation.z = -minute * (Math.PI / 30);
      this.hour.material.color.set(solved ? 0x1f7a3a : 0x111111);
    }
  }

  // ---- 扉・シャッター（need = "物のid.状態名" が真になると開けられる） ----
  // axis は扉の幅の向き（"z" は x 方向に幅がある、"x" は z 方向に幅がある）
  class Door extends EntityObject {
    static state = { open: false, need: '', axis: 'z' };
    static collider = (door) => {
      if (door.state.open) return 'none';
      const size = door.state.axis === 'x' ? [0.2, 2.4] : [2.4, 0.2];
      return { mode: 'hard', size, height: 2.6, top: false };
    };
    static actions = { toggle: { label: '開閉する' } };
    toggle() {
      if (!this.state.open) {
        const [id, prop] = this.state.need.split('.');
        const other = id ? this.world.object(id) : null;
        if (!other || !other.state[prop]) return this.refuse('まだ開きません');
      }
      this.state.open = !this.state.open;
    }
  }
  class DoorView extends ObjectView {
    constructor(obj, color, axis) {
      super(obj);
      const w = axis === 'x' ? 0.12 : 2.4;
      const d = axis === 'x' ? 2.4 : 0.12;
      this.panel = panel(w, 2.6, d, color);
      this.panel.position.y = 1.3;
      this.add(this.panel);
    }
    update() {
      this.panel.position.y = this.object.state.open ? 4.2 : 1.3;
    }
  }

  // ---- 鍵（持てる物。持ったまま棚まで運ぶ） ----
  class KeyItem extends EntityObject {
    components = { holdable: new Holdable() };
  }
  class KeyItemView extends ObjectView {
    constructor(obj) {
      super(obj);
      this.add(panel(0.14, 0.03, 0.06, 0xd7b24a));
    }
    update() {}
  }

  // ---- 事務室の棚（鍵を持っていると開く） ----
  class Cabinet extends EntityObject {
    static state = { open: false };
    static actions = { open: { label: '開ける' } };
    open() {
      if (this.state.open) return;
      const key = this.world.object('keyItem');
      const held = key && key.component ? key.component(Holdable) : null;
      if (!held || !held.state || !held.state.heldBy) return this.refuse('鍵が要ります');
      this.state.open = true;
    }
  }
  class CabinetView extends ObjectView {
    constructor(obj) {
      super(obj);
      this.add(panel(0.5, 2.0, 0.9, 0x5b6a78));
      this.door = panel(0.04, 1.9, 0.86, 0x6f8090);
      this.door.position.set(0.27, 0, 0);
      this.add(this.door);
    }
    update() {
      this.door.rotation.y = this.object.state.open ? -1.6 : 0;
      this.door.position.x = this.object.state.open ? 0.5 : 0.27;
    }
  }

  // ---- 分電盤（日誌の順番どおりに入れる。レバーが倒れる） ----
  class Breakers extends EntityObject {
    static state = { step: 0, solved: false, lit: [false, false, false] };
    static actions = {
      flip: { label: 'レバーを入れる', accepts: (v) => Number.isInteger(v) && v >= 0 && v <= 2 },
    };
    flip(_ctx, index) {
      if (this.state.solved) return this.refuse('電源は入っています');
      const cabinet = this.world.object('cabinet');
      if (!cabinet || !cabinet.state.open) return this.refuse('どの順番か分かりません');
      if (index !== BREAKER_ORDER[this.state.step]) {
        // 順番が違うと全部落ちる。step を 0 に戻す（失敗の印）
        this.state.step = 0;
        this.state.lit = [false, false, false];
        return;
      }
      this.state.lit = this.state.lit.map((v, i) => (i === index ? true : v));
      this.state.step += 1;
      if (this.state.step === BREAKER_ORDER.length) this.state.solved = true;
    }
  }
  class BreakersView extends ObjectView {
    constructor(obj) {
      super(obj);
      this.add(panel(1.2, 0.9, 0.08, 0x3b3b3b));
      this.levers = [0, 1, 2].map((i) => {
        const pivot = new THREE.Group();
        pivot.position.set(-0.32 + i * 0.32, -0.05, 0.06);
        const lever = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), new THREE.MeshStandardMaterial({ color: 0xbfbfbf, metalness: 0.7, roughness: 0.3 }));
        lever.position.y = 0.15;
        pivot.add(lever);
        this.add(pivot);
        return pivot;
      });
      this.lamps = [0, 1, 2].map((i) => {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.04), new THREE.MeshBasicMaterial({ color: 0x551111 }));
        lamp.position.set(-0.32 + i * 0.32, 0.28, 0.06);
        this.add(lamp);
        return lamp;
      });
    }
    update() {
      const { lit } = this.object.state;
      this.levers.forEach((p, i) => { p.rotation.x = lit[i] ? 0 : 0.7; });
      this.lamps.forEach((lamp, i) => lamp.material.color.set(lit[i] ? 0xffcc33 : 0x551111));
    }
  }

  // ---- 出口（シャッターが開いた後、出口へ出ると終わり） ----
  class Exit extends EntityObject {
    static state = { escaped: false };
    static actions = { escape: { label: '外へ出る' } };
    escape() {
      if (this.state.escaped) return;
      const shutter = this.world.object('shutter');
      if (!shutter || !shutter.state.open) return this.refuse('まだ出られません');
      this.state.escaped = true;
    }
  }
  class EmptyView extends ObjectView {}

  return {
    Keypad, KeypadView, Clock, ClockView, Door, DoorView, KeyItem, KeyItemView,
    Cabinet, CabinetView, Breakers, BreakersView, Exit, EmptyView,
    KEYPAD_CODE, CLOCK_TIME, BREAKER_ORDER,
  };
};

// 謎の状態と規則。状態は参加者全員で共有する（EntityObject）。
// 規則は状態を変えるメソッドの中だけに書く。見た目は ObjectView に分ける。
// 使う関数: window.Station.createPuzzles(Metaroom) → 物の種類の一覧
window.Station = window.Station || {};
window.Station.createPuzzles = function (M) {
  const { EntityObject, ObjectView, THREE } = M;
  const tex = window.Station.textures;

  // 答えは規則の中だけに持つ。画面やヒントに直接書かない
  const KEYPAD_CODE = '352';   // 駅番号（米田 = 3）と最終電車の分（52）
  const CLOCK_TIME = { hour: 23, minute: 52 };
  const BREAKER_ORDER = [1, 2, 0]; // 青柳台 → 桜ヶ丘 → 月見野（添字は月見野0・青柳台1・桜ヶ丘2）

  // 状態の値を画面用の板として持つ、小さな共通の作り
  function panel(w, h, d, color) {
    return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  }
  function canvasMaterial(canvas) {
    const t = new THREE.CanvasTexture(canvas);
    return { material: new THREE.MeshBasicMaterial({ map: t }), texture: t };
  }

  // ---- 暗証番号（ホームの改札への扉） ----
  class Keypad extends EntityObject {
    static state = { input: '', solved: false };
    static actions = {
      press: { label: '数字を入力', accepts: (v) => Number.isInteger(v) && v >= 0 && v <= 9 },
      clear: { label: '消去' },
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
      this.add(panel(0.36, 0.5, 0.06, 0x2c3138));
      const { material, texture } = canvasMaterial(tex.keypadDisplay('', false));
      this.screen = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.14), material);
      this.screen.position.set(0, 0.1, 0.04);
      this.add(this.screen);
      this.texture = texture;
      this.shown = '';
    }
    update() {
      const { input, solved } = this.object.state;
      const key = `${input}|${solved}`;
      if (key === this.shown) return;
      this.shown = key;
      this.texture.image = tex.keypadDisplay(input, solved);
      this.texture.needsUpdate = true;
      this.screen.material.color.set(solved ? 0x88ff99 : 0xffffff);
    }
  }

  // ---- 時計（改札の時計） ----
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
      this.add(panel(0.7, 0.7, 0.08, 0x1d1d1d));
      const { material, texture } = canvasMaterial(tex.clockFace(0, 0, false));
      this.face = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), material);
      this.face.position.set(0, 0, 0.045);
      this.add(this.face);
      this.texture = texture;
      this.shown = '';
    }
    update() {
      const { hour, minute, solved } = this.object.state;
      const key = `${hour}:${minute}:${solved}`;
      if (key === this.shown) return;
      this.shown = key;
      this.texture.image = tex.clockFace(hour, minute, solved);
      this.texture.needsUpdate = true;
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

  // ---- 鍵（忘れ物箱の中。取ったら全員で同じ状態になる） ----
  class KeyItem extends EntityObject {
    static state = { taken: false };
    static actions = { take: { label: '拾う' } };
    take() {
      if (this.state.taken) return this.refuse('もう取られています');
      this.state.taken = true;
    }
  }
  class KeyItemView extends ObjectView {
    constructor(obj) {
      super(obj);
      this.add(panel(0.12, 0.04, 0.05, 0xd7b24a));
    }
    update() { this.visible = !this.object.state.taken; }
  }

  // ---- 事務室の棚（鍵が取られていれば開く） ----
  class Cabinet extends EntityObject {
    static state = { open: false };
    static actions = { open: { label: '開ける' } };
    open() {
      if (this.state.open) return;
      const key = this.world.object('keyItem');
      if (!key || !key.state.taken) return this.refuse('鍵がかかっています');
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

  // ---- 分電盤（日誌の順番どおりに入れる） ----
  class Breakers extends EntityObject {
    static state = { step: 0, solved: false, lit: [false, false, false] };
    static actions = {
      flip: { label: '入れる', accepts: (v) => Number.isInteger(v) && v >= 0 && v <= 2 },
    };
    flip(_ctx, index) {
      if (this.state.solved) return this.refuse('電源は入っています');
      const cabinet = this.world.object('cabinet');
      if (!cabinet || !cabinet.state.open) return this.refuse('どの順番か分かりません');
      if (index !== BREAKER_ORDER[this.state.step]) {
        // 順番が違うと全部落ちる。失敗の印として、step を 0 に戻す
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
      const { material, texture } = canvasMaterial(tex.breakerLabels([false, false, false]));
      this.label = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.32), material);
      this.label.position.set(0, 0.2, 0.045);
      this.add(this.label);
      this.texture = texture;
      this.lamps = [0, 1, 2].map((i) => {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.05), new THREE.MeshBasicMaterial({ color: 0x551111 }));
        lamp.position.set(-0.32 + i * 0.32, -0.22, 0.05);
        this.add(lamp);
        return lamp;
      });
      this.shown = '';
    }
    update() {
      const { lit, solved } = this.object.state;
      const key = `${lit.join()}|${solved}`;
      if (key === this.shown) return;
      this.shown = key;
      this.texture.image = tex.breakerLabels(lit);
      this.texture.needsUpdate = true;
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

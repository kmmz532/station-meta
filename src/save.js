// 自動保存と、「最初からやり直す」操作盤（2回押す）。
// 保存するのは、1人で遊ぶ人と、部屋の作成者のブラウザーだけとする。参加者の画面では保存しない。

const STATION_SAVE_KEY = 'station-meta:2';

function stationBuildRestart(context) {
  const { THREE, EntityObject, ObjectView, surfaceMesh } = Metaroom;

  class StationRestart extends EntityObject {
    static state = { until: 0 }; // この時刻までにもう一度押すと、最初に戻る
    static actions = { press: { label: '最初からやり直す', reach: 1.4 } };

    awake() { return this.state.until > 0; }

    tick() { if (this.world.time > this.state.until) this.state.until = 0; }

    press() {
      if (!this.state.until) { this.state.until = this.world.time + 6; return; }
      this.state.until = 0;
      this.world.object('station.record').state.round++;
    }
  }

  // 壁や柱に付ける小さい箱。押しボタンと、上の表示。原点は背面の中央、正面は +Z
  class StationRestartView extends ObjectView {
    constructor(restart) {
      super(restart);
      const box = surfaceMesh(new THREE.BoxGeometry(0.42, 0.44, 0.08), 'steel', { color: 0x8d948f });
      box.position.z = 0.04;
      this.add(box);
      const panel = (draw) => stationCanvasTexture(draw, 700, 0.36, 0.17);
      const say = (lines, back, ink) => panel((g, W, H) => {
        g.fillStyle = back; g.fillRect(0, 0, W, H);
        g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(H * 0.25)}px sans-serif`;
        lines.forEach((line, i) => g.fillText(line, W / 2, H * (0.3 + i * 0.4)));
      });
      this.idle = say(['最初から', 'やり直す'], '#22302b', '#f3efe0');
      this.sure = say(['もう一度押すと', '最初に戻ります'], '#f0b93a', '#2a1c08');
      this.face = new THREE.MeshStandardMaterial({ map: this.idle, emissiveMap: this.idle, emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.6 });
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.17), this.face);
      plate.position.set(0, 0.105, 0.086);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.025, 36).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc9cdd2, metalness: 0.6, roughness: 0.3 }));
      ring.position.set(0, -0.1, 0.09);
      this.knob = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.04, 36).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb8322a, roughness: 0.35 }));
      this.knob.position.set(0, -0.1, 0.115);
      this.add(plate, ring, this.knob);
      this.button(this.knob, 'press', null, { label: '最初からやり直す', sound: 'audio/switch' });
    }

    update() {
      const map = this.object.state.until ? this.sure : this.idle;
      this.face.map = this.face.emissiveMap = map;
    }
  }

  const { top, z } = STATION_SURFACE;
  for (const [name, position, yaw] of [['waiting', [1.55, 1.35, 4], Math.PI], ['exit', [-29.2, top + 1.2, z + 3.6], Math.PI / 2]]) {
    const restart = new StationRestart();
    context.entities.place(`restart.${name}`, restart, { position, yaw, view: new StationRestartView(restart), label: '操作盤' });
  }
  // 駅前の操作盤の柱
  context.objects.addBox({ size: [0.1, 1.5, 0.12], position: [-29.25, top + 0.75, z + 3.6], surface: 'steel', color: 0x3a4a45 });
}

// すべての物を置いた後に呼ぶ
function stationStartSaving(context) {
  const { entities, hooks } = context;
  const multiplayer = context.plugin('multiplayer');
  const initial = entities.save();
  const record = () => entities.get('station.record').state;
  let guest = false, place = null;

  try {
    const saved = JSON.parse(localStorage.getItem(STATION_SAVE_KEY));
    if (saved) {
      // 持ち運ぶ物と、電車に付いた物のほかは、保存した位置を使わず、今の配置に従う
      const { objects } = saved.entities;
      saved.entities.moved = Object.keys(objects).filter((id) => id === 'platform.train' || objects[id].parent || objects[id].following ||
        entities.get(id)?.component(Metaroom.Holdable));
      for (const id of Object.keys(objects)) if (initial.objects[id] && !saved.entities.moved.includes(id)) objects[id].room = initial.objects[id].room;
      // 車内の台は、今の配置に合わせる
      const { x, z } = STATION_TRAIN;
      for (const [id, at, yaw] of [['train.destination', STATION_DEST.at, -Math.PI / 2], ['train.trial', STATION_TRIAL.board, Math.PI / 2]])
        if (objects[id]?.parent) Object.assign(objects[id], { position: { x: at[0] - x, y: at[1], z: at[2] - z }, yaw });
      entities.load(saved.entities);
      place = saved.at;
    }
  } catch (error) { console.warn('保存した進行を読み込めないため、最初から始めます', error); }

  let round = record().round;
  const isGuest = () => multiplayer.isConnected() && !multiplayer.isHost();
  hooks.on('frame', () => {
    const { player } = context;
    if (!player) return;
    if (place) {
      player.group.position.set(...place);
      const room = stationRoomAt(place[0]);
      if (room !== player.rooms.currentId()) player.rooms.enter(room);
      place = null;
    }
    if (record().round === round) return;
    // やり直し。物は作成者の画面で戻し、自分の位置は各自の画面で戻す
    round = record().round;
    if (!isGuest()) {
      const fresh = structuredClone(initial);
      fresh.objects['station.record'].states.self.round = round;
      entities.load(fresh);
    }
    if (player.sitState?.active) player.sitting.standUp();
    player.group.position.set(0, 0, 0);
    STATION_DAWN.minutes = STATION_NIGHT;
  });

  const save = () => {
    guest ||= isGuest();
    if (guest || !context.player) return;
    try {
      localStorage.setItem(STATION_SAVE_KEY, JSON.stringify({ at: place ?? context.player.group.position.toArray(), entities: entities.save() }));
    } catch { /* 保存できない設定のブラウザーでは、保存せずに続ける */ }
  };
  const timer = setInterval(save, 1000);
  context.onDispose(() => clearInterval(timer));
}

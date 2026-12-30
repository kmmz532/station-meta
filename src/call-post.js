// 電車の呼び出し。米田駅のほかの4駅のホームに立つ。ボタンを押すと、電車がその駅へ来る。
// 電車だけが先に帰っても、駅に取り残されないようにする。米田駅では、合図の表（platform-signal.js）で呼ぶ。

const STATION_CALLS = Object.freeze([
  { id: 'kawabata', stop: 0, at: [188.2, 0, -30.36] },
  { id: 'onsen', stop: 1, at: [251.2, 0, -30.36] },
  { id: 'misaki', stop: 2, at: [337.4, 0, -28.9] },
  { id: 'city', stop: 3, at: [634.3, -STATION_CITY.depth, -30.4] }
]);

function stationCallClasses() {
  const { THREE, EntityObject, ObjectView } = Metaroom;

  class StationCall extends EntityObject {
    static state = { calls: 0 }; // 電車を呼んだ回数
    static actions = { call: { label: '電車を呼ぶ', reach: 2.4 } };
    constructor(stop) { super(); this.stop = stop; }

    get train() { return this.world.object('platform.train'); }
    // この駅の電車。'here' は停車中、'coming' は向かっている間
    get status() {
      const { phase, leg, stop } = this.train.state;
      if (phase === 'visiting' && stop === this.stop) return 'here';
      return phase === 'testing' && ((leg === 'tour' && stop === this.stop) || (leg === 'onward' && this.stop === 2)) ? 'coming' : 'away';
    }

    call() {
      const { train, status, world } = this, { phase, passed } = train.state;
      if (status === 'here') return this.refuse('電車は、止まっています');
      if (status === 'coming') return this.refuse('電車は、こちらへ向かっています');
      if (train.riders.length) return this.refuse('電車に、お客様が乗っています');
      if (phase === 'arriving' || phase === 'leaving') return this.refuse('電車が動いています。少し待ってから押してください');
      if (stationOnTrack(world)) return this.refuse('米田駅の線路に人がいます');
      this.state.calls += 1;
      world.object('platform.signal').state.given = false;
      if (stationCleared(world)) train.tour(this.stop, false);
      else if (passed) train.depart('onward');
    }
  }

  // 原点は床で、+Z が立つ人の側。丸い台座の柱に、ボタンの箱と表示を付ける
  class StationCallView extends ObjectView {
    constructor(object) {
      super(object);
      const add = (geometry, kind, color, x, y, z) => {
        const mesh = new THREE.Mesh(geometry, stationMaterial(kind, color, { emissive: color, emissiveIntensity: 0.15 }));
        mesh.position.set(x, y, z);
        this.add(mesh);
        return mesh;
      };
      add(new THREE.CylinderGeometry(0.17, 0.19, 0.04, 32), 'paint', 0x3a4044, 0, 0.02, 0);
      add(new THREE.CylinderGeometry(0.045, 0.045, 0.86, 20), 'chrome', 0xb9bdc0, 0, 0.47, 0);
      add(new THREE.BoxGeometry(0.36, 0.52, 0.14), 'paint', 0xe3b21c, 0, 1.14, 0);
      add(new THREE.BoxGeometry(0.4, 0.03, 0.18), 'paint', 0x3a4044, 0, 1.415, 0);
      add(new THREE.CylinderGeometry(0.085, 0.085, 0.02, 36).rotateX(Math.PI / 2), 'chrome', 0xc6cacd, 0, 1.0, 0.075);
      this.lamp = new THREE.MeshStandardMaterial({ color: 0x2e8b57, emissive: 0x46d483, emissiveIntensity: 0.3, roughness: 0.35 });
      this.knob = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.066, 0.036, 36).rotateX(Math.PI / 2), this.lamp);
      this.knob.position.set(0, 1.0, 0.098);
      this.add(this.knob);
      this.button(this.knob, 'call', null, { label: '呼び出し' });
      this.map = stationCanvasTexture(() => {}, 384, 0.32, 0.22);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.22), new THREE.MeshStandardMaterial({ map: this.map, emissiveMap: this.map, emissive: 0xffffff, emissiveIntensity: 0.7, roughness: 0.5 }));
      face.position.set(0, 1.25, 0.0725);
      this.add(face);
      stationSolid(this, [0.36, 1.43, 0.2], [0, 0.715, 0]);
      this.push = 0;
    }

    animating() { return this.push > 0 || this.object.status !== this.shown; }

    update(dt = 0) {
      const { calls } = this.object.state;
      if (calls > (this.calls ?? calls)) { this.push = 1; this.playSound('audio/notes@0.14:E5 G5 C6', { range: 14 }); }
      this.calls = calls;
      this.push = Math.max(0, this.push - dt * 3);
      this.knob.position.z = 0.098 - 0.018 * Math.sin(this.push * Math.PI);
      const { status } = this.object;
      if (status === this.shown) return;
      this.shown = status;
      this.lamp.emissiveIntensity = { away: 0.3, coming: 1.6, here: 0.8 }[status];
      const { image } = this.map, g = image.getContext('2d'), W = image.width, H = image.height;
      g.fillStyle = '#17211d'; g.fillRect(0, 0, W, H);
      stationCityText(g, '電車の呼び出し', W / 2, H * 0.27, H * 0.19, '#f7f6f0', 'center', W * 0.92);
      stationCityText(g, { away: 'ボタンを押してください', coming: '電車が来ます', here: '停車中です' }[status], W / 2, H * 0.68, H * 0.2, '#ffb03a', 'center', W * 0.92);
      this.map.needsUpdate = true;
    }
  }
  return { StationCall, StationCallView };
}

function stationBuildCallPosts(context) {
  const { StationCall, StationCallView } = stationCallClasses();
  for (const { id, stop, at } of STATION_CALLS) {
    const post = new StationCall(stop);
    context.entities.place(`call.${id}`, post, { position: at, yaw: Math.PI, room: stationRoomAt(at[0]), view: new StationCallView(post), label: '電車の呼び出し' });
  }
}

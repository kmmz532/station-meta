// 米田駅の部屋と、物の配置。仕掛けの中身は puzzles.js にある。
// 座標は m。床の高さは 0、奥（-Z）へ進む。
function pluginStation() {
  const ROUTE_TEXT = [
    '米田駅 路線図（終電の停車）',
    '',
    '01 北見ケ丘   ●',
    '02 中央公園   ○',
    '03 米田       ●',
    '04 桜川       ○',
    '05 南浜       ●',
    '',
    '● 停車　○ 通過'
  ].join('\n');

  const TIMETABLE_TEXT = [
    '米田駅 終電時刻',
    '',
    '0:31  北見ケ丘 方面',
    '0:40  中央公園 方面',
    '0:48  南浜 行き（終電）'
  ].join('\n');

  const HINT_TEXT = [
    '困ったときの手引き',
    '',
    '1. 配電盤のブレーカーは、路線図の記号と駅名を見比べる。',
    '2. 券売機は、運賃表の金額を見る。',
    '3. 番号盤は、発車案内の終電の行先を見て、路線図の駅番号を使う。',
    '4. 放送塔が光る順番を覚えて、非常放送で同じ順番に押す。'
  ].join('\n');

  const FARE_TEXT = [
    '運賃表（米田駅から）',
    '',
    '北見ケ丘　260円',
    '中央公園　140円',
    '桜川　　　190円',
    '南浜　　　330円'
  ].join('\n');

  const DEPART_TEXT = [
    '発車案内',
    '',
    '終電   南浜 行き',
    '0:48   3番線',
    '',
    '改札内の放送をお待ちください'
  ].join('\n');

  const MEMO_TEXT = [
    '非常放送の練習',
    '',
    '放送塔の光る順番を、',
    'そのまま押す。',
    '',
    '非常口は、番号盤の後に開く。'
  ].join('\n');

  return {
    id: 'station',
    requires: ['daylight'],
    setup(context) {
      const { objects, entities, render } = context;
      // ベンチは読み込み後に座席を付ける（addModel は seat を受けないため）
      const benchAt = (pos, rot) => {
        const g = objects.addModel(MODELS.bench, { height: 0.8, position: pos, rotationY: rot });
        Promise.resolve(g.ready).then(() => {
          // 座席は1つの面として付けるため、いちばん大きい部品を使う
          let best = null;
          let size = -1;
          g.traverse((o) => {
            if (!o.isMesh) return;
            const b = new Metaroom.THREE.Box3().setFromObject(o);
            const v = b.getSize(new Metaroom.THREE.Vector3()).length();
            if (v > size) { size = v; best = o; }
          });
          if (best) objects.addSeat(best);
        });
        return g;
      };
      const { surfaceMesh } = Metaroom;
      const sfx = (name, opts) => context.plugin('audio', { optional: true })?.playSfx(name, opts);
      const toast = (text) => context.ui.showToast(text, 4000);

      // 光の数は最初から変えない（変わると表示が一時的に止まる）
      const ambient = objects.addLight({ type: 'ambient', intensity: 0.55, color: 0xc4ccd8 });
      // 空は脱出するまで隠す（窓から見えるため）
      const sky = context.plugin('daylight').createSky({ radius: 110 });
      sky.visible = false;
      render.scene.add(sky);

      const P = createStationPuzzles(Metaroom, {
        sfx,
        toast,
        onPower: (ok) => { ambient.intensity = ok ? 1.0 : 0.55; },
        onEnd: () => {
          sky.visible = true;
          ambient.intensity = 1.2;
          sfx('audio/unlock', { volume: 0.8 });
          sfx('audio/chime', { volume: 0.7, delay: 0.6 });
          toast('米田駅の出口が開きました。地上に出ました');
        }
      });

      // 配電盤・券売機・番号盤・非常放送の手元の明かり（電源の前でも見える）
      const guide = (x, y, z) => objects.addLight({ position: [x, y, z], color: 0xffe2b0, intensity: 0.7, distance: 3.5 });

      // ホーム（A）：中心 z=-6、奥行き 14。線路側は開けている
      objects.addRoom({
        size: [8, 14], position: [0, 0, -6], floor: 'floorTile', wall: 'tile', ceiling: 'ceiling', open: ['east'],
        openings: { north: [{ at: 0, width: 1.6 }] }
      });
      // ホームの縁（線路より1.1 m高い）と線路。縁の先には落ちないよう見えない柵を置く
      objects.addBox({ size: [1.2, 1.3, 14], position: [4.6, -0.65, -6], surface: 'concrete', color: 0x8a8d90 });
      objects.addBox({ size: [0.12, 0.02, 14], position: [3.6, 0.01, -6], surface: 'metal', color: 0xf2c200 });
      objects.addBox({ size: [0.2, 1.6, 14], position: [5.9, 0.8, -6], opacity: 0 });
      objects.addBox({ size: [9.0, 0.2, 40], position: [10.1, -1.2, -6], surface: 'gravel' }).userData.floating = true;
      // 線路の上をふさぐ屋根と、奥の壁（トンネル）
      objects.addBox({ size: [12, 0.2, 14], position: [10, 2.7, -6], surface: 'concrete', color: 0x4a4d52 }).userData.floating = true;
      objects.addBox({ size: [0.4, 8.8, 40], position: [16.2, 3.1, -6], surface: 'concrete', color: 0x4a4d52 }).userData.floating = true;

      benchAt([-3.55, 0, -9.6], Math.PI / 2);
      benchAt([-1.4, 0, -6], -Math.PI / 2);
      benchAt([1.0, 0, -11.5], -Math.PI / 2);
      objects.addText(ROUTE_TEXT, { position: [-3.97, 1.65, -11.1], width: 1.8, height: 1.3, rotationY: Math.PI / 2, background: '#14212b', color: '#f2f2f2' });
      objects.addText(TIMETABLE_TEXT, { title: '時刻表', paper: true, wall: true, position: [-2.6, 1.3, 0.9], interact: { verb: '読む', name: '時刻表', examine: true } });
      objects.addText(HINT_TEXT, { title: '手引き', paper: true, wall: true, position: [2.6, 1.3, 0.9], interact: { verb: '読む', name: '手引き', examine: true } });
      objects.addLight({ position: [0, 2.2, -6], color: 0xff4a2a, intensity: 0.35, distance: 7 });
      guide(-3.2, 2.0, -5.4);

      const power = new P.Power();
      entities.place('power', power, { position: [0, 0, -6], view: new P.PowerView(power) });
      // 配電盤（路線の5駅）
      STATION_LINE.forEach((s, i) => {
        const z = -3.0 - i * 1.2;
        const b = new P.Breaker();
        entities.place('brk-' + s.id, b, { position: [-3.96, 1.45, z], yaw: Math.PI / 2, view: new P.BreakerView(b), label: s.name + 'のブレーカー' });
        objects.addText(s.name, { position: [-3.97, 1.9, z], width: 0.5, height: 0.16, rotationY: Math.PI / 2, background: '#2b2f33', color: '#e8e8e8' });
      });
      objects.addText('配電盤', { position: [-3.97, 2.2, -5.4], width: 0.8, height: 0.2, rotationY: Math.PI / 2, background: '#2b2f33', color: '#e8e8e8' });

      // 天井の照明と放送塔（電源が入ると点く）
      [[-1.5, -3], [1.5, -9]].forEach(([x, z], i) => {
        const l = new P.CeilingLamp();
        entities.place('lamp-' + i, l, { position: [x, 2.56, z], view: new P.CeilingLampView(l) });
      });
      const speaker = new P.Speaker();
      entities.place('speaker', speaker, { position: [3.94, 2.2, -6], yaw: -Math.PI / 2, view: new P.SpeakerView(speaker), label: '放送塔' });

      // 列車（線路の上。電源が入ると、ホームの外を一度通過する）
      const trainModel = objects.addModel(MODELS.train, { height: 3.6, position: [8.5, -1.1, -6], collider: false });
      (trainModel.object ?? trainModel).userData.floating = true;
      const trainAt = (z) => {
        const o = trainModel.object ?? trainModel;
        if (z === null) { o.visible = false; return; }
        o.visible = true;
        o.position.z = z;
      };
      const train = new P.Train();
      entities.place('train', train, { position: [0, 0, 0], view: new P.TrainView(train, trainAt) });

      // 改札への shutter
      const shutter = new P.Door({ width: 1.6, locked: P.lockedByPower });
      entities.place('shutter', shutter, { position: [0, 0, -13.1], view: new P.DoorView(shutter, { style: 'slide', surface: 'metal', color: 0x9aa0a6 }), label: 'シャッター' });

      // 改札内（B）：中心 z=-18.2
      objects.addRoom({
        size: [8, 10], position: [0, 0, -18.2], open: ['south'], floor: 'floorTile', wall: 'tile', ceiling: 'ceiling',
        openings: { north: [{ at: 0, width: 1.6, height: 2.6 }] }
      });
      objects.addBox({ size: [1.6, 0.7, 0.2], position: [0, 2.35, -23.3], surface: 'metal', color: 0x5d636a }).userData.floating = true;
      objects.addLight({ position: [0, 2.4, -18.2], color: 0xfff0d0, intensity: 0.8, distance: 10 });
      objects.addText(FARE_TEXT, { position: [-3.97, 1.75, -15.2], width: 1.2, height: 1.0, rotationY: Math.PI / 2, background: '#1d2a1f', color: '#eef6ee' });
      objects.addText(DEPART_TEXT, { position: [3.97, 2.0, -17.5], width: 2.0, height: 1.2, rotationY: -Math.PI / 2, background: '#0c0c0c', color: '#ffb000' });
      objects.addText('改札', { position: [0, 2.35, -23.17], width: 1.4, height: 0.4, background: '#1d3a5e', color: '#ffffff' });
      objects.addText('乗換案内・ご利用はこちら', { position: [-2.9, 1.7, -23.17], width: 1.3, height: 0.7, background: '#f0efe8', color: '#1d3a5e' });
      objects.addText('米田駅は 改札の内側 です', { position: [2.9, 1.7, -23.17], width: 1.3, height: 0.7, background: '#f0efe8', color: '#1d3a5e' });
      objects.addCylinder({ radius: 0.22, height: 2.6, position: [2.9, 0, -14.8], surface: 'concrete' });
      objects.addBox({ size: [0.9, 1.9, 0.6], position: [-3.1, 0.95, -13.8], surface: 'steel', color: 0x9c2a2a });
      objects.addText('ドリンク', { position: [-2.6, 1.6, -13.8], width: 0.5, height: 0.2, rotationY: Math.PI / 2, background: '#f0efe8', color: '#9c2a2a' });
      guide(-2.6, 1.9, -16.5);

      const ticket = new P.TicketMachine();
      entities.place('ticket', ticket, { position: [-3.2, 0, -16.5], yaw: Math.PI / 2, view: new P.TicketMachineView(ticket), label: '券売機' });

      objects.addModel(MODELS.turnstile, { height: 1.1, position: [-0.6, 0, -22.6] });
      objects.addModel(MODELS.turnstile, { height: 1.1, position: [0.6, 0, -22.6] });
      const gate = new P.Door({ width: 1.6, locked: P.lockedByTicket });
      entities.place('gate', gate, { position: [0, 0, -23.3], view: new P.DoorView(gate, { style: 'swing', surface: 'metal', window: true }), label: '改札機' });

      // 改札外のホール（C）：中心 z=-27.4
      objects.addRoom({
        size: [8, 8], position: [0, 0, -27.4], open: ['south'], floor: 'concrete', wall: 'concrete', ceiling: 'ceiling',
        openings: { north: [{ at: 0, width: 1.6 }] }
      });
      objects.addLight({ position: [0, 2.4, -27.4], color: 0xf2f0e6, intensity: 0.6, distance: 8 });
      objects.addText('関係者以外立入禁止', { position: [-3.97, 1.9, -26.4], width: 1.4, height: 0.3, rotationY: Math.PI / 2, background: '#7a1c1c', color: '#ffffff' });
      objects.addText('米田駅 周辺案内\n\n北見ケ丘・中央公園\n桜川・南浜方面', { position: [-3.97, 1.5, -29.5], width: 1.1, height: 1.0, rotationY: Math.PI / 2, background: '#e9ecef', color: '#2b3035' });
      objects.addText('乗車券は 改札内の券売機で', { position: [3.97, 1.6, -28.0], width: 1.4, height: 0.5, rotationY: -Math.PI / 2, background: '#f5f0c8', color: '#2b3035' });
      objects.addCylinder({ radius: 0.25, height: 2.6, position: [2.5, 0, -23.8], surface: 'concrete' });
      objects.addBox({ size: [0.9, 1.9, 0.6], position: [-3.1, 0.95, -31.0], surface: 'steel', color: 0x2e5e8c });
      objects.addText('飲料', { position: [-2.6, 1.6, -31.0], width: 0.5, height: 0.2, rotationY: Math.PI / 2, background: '#f0efe8', color: '#2e5e8c' });
      benchAt([-1.2, 0, -25.4], Math.PI);

      const pad = new Metaroom.Keypad({ code: '05' });
      entities.place('pad', pad, { position: [1.45, 1.25, -31.37], view: new Metaroom.KeypadView(pad), label: '番号盤' });
      guide(1.45, 1.8, -30.2);
      const staff = new P.Door({ width: 1.6, locked: P.lockedByKeypad });
      entities.place('staff', staff, { position: [0, 0, -31.5], view: new P.DoorView(staff, { style: 'swing', surface: 'wood', color: 0x6b4423 }), label: '駅務室の扉' });

      // 駅務室（D）：中心 z=-34.6
      objects.addRoom({
        size: [6, 6], position: [0, 0, -34.6], open: ['south'], floor: 'concrete', wall: 'concrete', ceiling: 'ceiling',
        openings: { north: [{ at: 0, width: 1.6 }] }
      });
      objects.addLight({ position: [0, 2.4, -34.6], color: 0xfff4e0, intensity: 0.6, distance: 7 });
      objects.addBox({ size: [1.2, 0.75, 0.7], position: [1.2, 0.375, -34.4], surface: 'wood', color: 0x6b4423 });
      objects.addBox({ size: [0.46, 0.46, 0.46], position: [0.2, 0.23, -33.5], surface: 'metal', color: 0x3d4650, seat: true });
      objects.addBox({ size: [0.4, 2.0, 1.4], position: [2.8, 1.0, -34.6], surface: 'steel', color: 0x5d6670 });
      objects.addBox({ size: [0.5, 1.8, 0.5], position: [-2.6, 0.9, -31.9], surface: 'metal', color: 0x7d8790 });
      objects.addText('時計 0:48', { position: [-2.97, 2.1, -33.2], width: 0.5, height: 0.25, rotationY: Math.PI / 2, background: '#111111', color: '#ffb000' });
      objects.addText(MEMO_TEXT, { title: '係員の手引き', paper: true, wall: true, position: [2.95, 1.3, -34.6], interact: { verb: '読む', name: '係員の手引き', examine: true } });
      guide(-2.5, 1.9, -34.6);

      const simon = new P.Simon();
      entities.place('simon', simon, { position: [-2.96, 1.3, -34.6], yaw: Math.PI / 2, view: new P.SimonView(simon), label: '非常放送' });
      const exit = new P.Door({ width: 1.6, locked: P.lockedByNormal });
      entities.place('exit', exit, { position: [0, 0, -37.7], view: new P.DoorView(exit, { style: 'double', surface: 'metal', window: true }), label: '非常口' });
      objects.addText('出口', { position: [0, 2.35, -37.85], width: 0.9, height: 0.28, background: '#1d5e2f', color: '#ffffff' });

      const ending = new P.Ending();
      entities.place('ending', ending, { position: [0, 0, -38.2], view: new P.EndingView(ending) });

      // 地上（外）：階段で1.2 m上がる。道路・歩道・建物・街路樹・街灯
      for (let i = 0; i < 10; i++) {
        objects.addBox({ size: [3.0, 0.12 * (i + 1), 0.3], position: [0, 0.06 * (i + 1), -37.95 - i * 0.3], surface: 'concrete', color: 0xa9a8a2 });
      }
      objects.addBox({ size: [60, 1.2, 6], position: [0, 0.6, -43.8], surface: 'concrete', color: 0xa3a29c }).userData.floating = true;
      objects.addBox({ size: [60, 1.2, 40], position: [0, 0.6, -66.8], surface: 'asphalt' }).userData.floating = true;
      // 建物（窓の列つき）
      [[-17, -50, 10, 16, 0x7a5a48], [19, -52, 12, 22, 0x8c8c94], [-6, -68, 8, 12, 0x6b6f78]].forEach(([x, z, w, h, c]) => {
        objects.addBox({ size: [w, h, 9], position: [x, 1.2 + h / 2, z], surface: 'brick', color: c }).userData.floating = true;
        for (let f = 0; f < 4; f++) {
          for (let k = -1; k <= 1; k++) {
            objects.addBox({ size: [1.6, 1.1, 0.12], position: [x + k * 3.0, 1.2 + 2.6 + f * 3.0, z + 4.52], color: 0x2a3440, surface: 'metal' }).userData.floating = true;
          }
        }
      });
      // 街路樹と街灯
      [[-7, -43], [7, -43], [-7, -58], [7, -58]].forEach(([x, z]) => {
        objects.addCylinder({ radius: 0.12, height: 1.8, position: [x, 1.2, z], surface: 'concrete', color: 0x5a4a3a }).userData.floating = true;
        const crown = new Metaroom.THREE.Mesh(new Metaroom.THREE.SphereGeometry(1.1, 16, 12), new Metaroom.THREE.MeshStandardMaterial({ color: 0x3f7a3a }));
        crown.position.set(x, 3.6, z);
        crown.userData.floating = true;
        render.scene.add(crown);
      });
      [[-3, -45], [3, -55]].forEach(([x, z]) => {
        objects.addCylinder({ radius: 0.06, height: 4.2, position: [x, 1.2, z], surface: 'metal', color: 0x4a4f55 }).userData.floating = true;
        objects.addLight({ position: [x, 5.2, z], color: 0xffe8c0, intensity: 5, distance: 14 });
      });
      objects.addText('米田駅 出口', { position: [0, 2.35, -37.95], width: 1.6, height: 0.4, rotationY: Math.PI, background: '#1d5e2f', color: '#ffffff' });
    }
  };
}

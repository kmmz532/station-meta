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
      const { THREE, surfaceMesh } = Metaroom;
      const sfx = (name, opts) => context.plugin('audio', { optional: true })?.playSfx(name, opts);
      const toast = (text) => context.ui.showToast(text, 4000);
      const P = createStationPuzzles(Metaroom, {
        sfx,
        toast,
        onEnd: () => {
          sky.visible = true;
          toast('米田駅の外に出ました');
        }
      });

      // 光の数は最初から変えない（変わると表示が一時的に止まる）
      objects.addLight({ type: 'ambient', intensity: 0.3, color: 0xc4ccd8 });

      // ホーム（A）：中心 z=-6、奥行き 14。東側は窓から線路が見える
      objects.addRoom({
        size: [8, 14], position: [0, 0, -6], floor: 'floorTile', wall: 'tile', ceiling: 'ceiling', open: ['east'],
        openings: { north: [{ at: 0, width: 1.6 }] }
      });
      // ホームの縁（線路より1.1 m高い）と線路。縁の先には落ちないよう見えない柵を置く
      objects.addBox({ size: [1.2, 1.3, 14], position: [4.6, -0.65, -6], surface: 'concrete', color: 0x8a8d90 });
      objects.addBox({ size: [0.05, 0.02, 14], position: [3.5, 0.01, -6], surface: 'metal', color: 0xf2c200 });
      objects.addBox({ size: [0.2, 1.6, 14], position: [5.9, 0.8, -6], opacity: 0 });
      objects.addBox({ size: [9.0, 0.2, 40], position: [10.1, -1.2, -6], surface: 'gravel' }).userData.floating = true;
      objects.addBox({ size: [0.4, 8.8, 40], position: [16.2, 3.1, -6], surface: 'concrete', color: 0x4a4d52 }).userData.floating = true;
      objects.addModel(MODELS.bench, { height: 0.8, position: [-1.4, 0, -6], rotationY: Math.PI / 2 });
      objects.addText(ROUTE_TEXT, { position: [-3.97, 1.65, -11.1], width: 1.8, height: 1.3, rotationY: Math.PI / 2, background: '#14212b', color: '#f2f2f2' });
      objects.addText(TIMETABLE_TEXT, { title: '時刻表', paper: true, wall: true, position: [-2.6, 1.3, 0.9], interact: { verb: '読む', name: '時刻表', examine: true } });
      objects.addText(HINT_TEXT, { title: '手引き', paper: true, wall: true, position: [2.6, 1.3, 0.9], interact: { verb: '読む', name: '手引き', examine: true } });
      objects.addLight({ position: [0, 2.2, -6], color: 0xff4a2a, intensity: 0.35, distance: 7 });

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

      // 天井の照明と放送塔（電源が入ると動く）
      [[-1.5, -3], [1.5, -9]].forEach(([x, z], i) => {
        const l = new P.CeilingLamp();
        entities.place('lamp-' + i, l, { position: [x, 2.56, z], view: new P.CeilingLampView(l) });
      });
      const speaker = new P.Speaker();
      entities.place('speaker', speaker, { position: [3.86, 2.45, -6], yaw: -Math.PI / 2, view: new P.SpeakerView(speaker), label: '放送塔' });

      // 列車（線路側。電源が入ると通過する）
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
      objects.addLight({ position: [0, 2.5, -18.2], color: 0xfff0d0, intensity: 0.5, distance: 9 });
      objects.addText(FARE_TEXT, { position: [-3.97, 1.75, -13.9], width: 1.2, height: 1.0, rotationY: Math.PI / 2, background: '#1d2a1f', color: '#eef6ee' });
      objects.addText(DEPART_TEXT, { position: [3.97, 2.0, -17.5], width: 2.0, height: 1.2, rotationY: -Math.PI / 2, background: '#0c0c0c', color: '#ffb000' });
      objects.addText('改札', { position: [0, 2.35, -23.17], width: 1.4, height: 0.4, background: '#1d3a5e', color: '#ffffff' });

      const ticket = new P.TicketMachine();
      entities.place('ticket', ticket, { position: [-3.2, 0, -16.5], yaw: Math.PI / 2, view: new P.TicketMachineView(ticket), label: '券売機' });

      objects.addBox({ size: [1.6, 0.7, 0.2], position: [0, 2.35, -23.3], surface: 'metal', color: 0x5d636a }).userData.floating = true;
      objects.addModel(MODELS.turnstile, { height: 1.1, position: [-0.9, 0, -21.6] });
      objects.addModel(MODELS.turnstile, { height: 1.1, position: [0.9, 0, -21.6] });
      const gate = new P.Door({ width: 1.6, locked: P.lockedByTicket });
      entities.place('gate', gate, { position: [0, 0, -23.3], view: new P.DoorView(gate, { style: 'swing', surface: 'metal', window: true }), label: '改札機' });

      // 改札外のホール（C）：中心 z=-27.4
      objects.addRoom({
        size: [8, 8], position: [0, 0, -27.4], open: ['south'], floor: 'concrete', wall: 'concrete', ceiling: 'ceiling',
        openings: { north: [{ at: 0, width: 1.6 }] }
      });
      objects.addLight({ position: [0, 2.5, -27.4], color: 0xf2f0e6, intensity: 0.35, distance: 8 });
      objects.addText('関係者以外立入禁止', { position: [-3.97, 1.9, -26.4], width: 1.4, height: 0.3, rotationY: Math.PI / 2, background: '#7a1c1c', color: '#ffffff' });

      const pad = new P.Keypad();
      entities.place('pad', pad, { position: [1.45, 1.25, -31.37], view: new P.KeypadView(pad), label: '番号盤' });
      const staff = new P.Door({ width: 1.6, locked: P.lockedByKeypad });
      entities.place('staff', staff, { position: [0, 0, -31.5], view: new P.DoorView(staff, { style: 'swing', surface: 'wood', color: 0x6b4423 }), label: '駅務室の扉' });

      // 駅務室（D）：中心 z=-34.6
      objects.addRoom({
        size: [6, 6], position: [0, 0, -34.6], open: ['south'], floor: 'concrete', wall: 'concrete', ceiling: 'ceiling',
        openings: { north: [{ at: 0, width: 1.6 }] }
      });
      objects.addLight({ position: [0, 2.5, -34.6], color: 0xfff4e0, intensity: 0.35, distance: 7 });
      objects.addBox({ size: [1.2, 0.75, 0.7], position: [1.2, 0.375, -34.4], surface: 'wood', color: 0x6b4423 });
      objects.addText(MEMO_TEXT, { title: '係員の手引き', paper: true, wall: true, position: [2.95, 1.3, -34.6], interact: { verb: '読む', name: '係員の手引き', examine: true } });

      const simon = new P.Simon();
      entities.place('simon', simon, { position: [-2.96, 1.3, -34.6], yaw: Math.PI / 2, view: new P.SimonView(simon), label: '非常放送' });
      const exit = new P.Door({ width: 1.6, locked: P.lockedByNormal });
      entities.place('exit', exit, { position: [0, 0, -37.7], view: new P.DoorView(exit, { style: 'double', surface: 'metal', window: true }), label: '非常口' });
      objects.addText('出口', { position: [0, 2.35, -37.85], width: 0.9, height: 0.28, background: '#1d5e2f', color: '#ffffff' });

      const ending = new P.Ending();
      entities.place('ending', ending, { position: [0, 0, -38.2], view: new P.EndingView(ending) });
      

      // 地上（外）
      // 空は脱出するまで隠す（窓から見えるため）
      const sky = context.plugin('daylight').createSky({ radius: 110 });
      sky.visible = false;
      render.scene.add(sky);
      objects.addFloor({ size: [60, 60], position: [0, -0.02, -68], surface: 'asphalt' });
      objects.addBox({ size: [60, 0.12, 6], position: [0, 0.06, -41], surface: 'concrete', color: 0x9c9c98 });
      objects.addBox({ size: [10, 14, 10], position: [-16, 7, -46], surface: 'brick', color: 0x7a5a48 });
      objects.addBox({ size: [12, 18, 10], position: [18, 9, -52], surface: 'wall', color: 0x8c8c94 });
      objects.addLight({ position: [-3, 4, -44], color: 0xffe8c0, intensity: 4, distance: 12 });
    }
  };
}

// 進行の記録（station.record）と、黒電話のヒント。
// 今すべきことは、ほかの物の状態から決める（STATION_STEPS の上から順に、終わっていない最初の項目）。
// 同じ項目で受話器を取るたびに、1回目は見る所、2回目は考え方、3回目は答えを、電話の後ろの表示板に出す。

const stationStateOf = (world, id) => world.object(id)?.state ?? {};
const STATION_STEPS = [
  { id: 'clock', title: '柱時計', done: (w) => stationStateOf(w, 'waiting.clock').solved, hints: [
    '柱時計を、今夜の終電の発車時刻に合わせます。時刻表、日めくり、貼り紙を見比べてください。',
    '日めくりは日曜日です。土休日の終電の時刻に、貼り紙の遅れを加えてください。',
    '0時24分の6分遅れで、0時30分です。長針と短針のつまみを押してください。'] },
  { id: 'coins', title: '硬貨', done: (w) => stationStateOf(w, 'ticket.machine').issued || stationStateOf(w, 'ticket.machine').total >= 250, hints: [
    '切符を買う硬貨が、3枚落ちています。低い所や台の上で、光る物を探してください。',
    '待合室のベンチの下、券売機の返却口、切符売場の電話台の上にあります。',
    '待合室の硬貨は、柱時計のある西の壁の、ベンチの下です。'] },
  { id: 'ticket', title: '切符', done: (w) => stationStateOf(w, 'ticket.machine').issued, hints: [
    '改札の上の札、路線図、運賃表を見比べてください。',
    '使えるのは、岬公園行きだけです。米田から何駅目かを数えてください。',
    '3駅目のため、250円のボタンです。'] },
  { id: 'gate', title: '改札', done: (w) => stationStateOf(w, 'ticket.gate').open, hints: ['券売機から切符を取り、改札を開けてください。'] },
  { id: 'key', title: '機械室の鍵', done: (w) => stationStateOf(w, 'machine.door').unlocked, hints: [
    '機械室の鍵は、駅員室の鍵箱にあります。横の3枚の紙を読んでください。',
    '青い札の鍵は3本あります。下の段で、白い札の隣に掛かる物を選んでください。',
    '下の段の左端、青い札の鍵です。手に持って、機械室の扉を開けてください。'] },
  { id: 'lighting', title: '照明の仕事', done: (w) => stationStateOf(w, 'concourse.progress').lighting, hints: [
    '機械室の分電盤です。注意書きと、電流計の緑の範囲を見てください。',
    '改札・放送・ホームを入れると55です。緑に届くまで、あと少しだけ加えてください。',
    '改札・放送・ホーム・換気を入れ、主開閉器を上げてください。'] },
  { id: 'lost', title: '忘れ物の仕事', done: (w) => stationStateOf(w, 'concourse.progress').lost, hints: [
    '忘れ物取扱所の台帳を読み、曜日ごとの持ち主が、何を忘れたかを考えてください。',
    '抱いて寝る物、晴れると忘れる物、写っている物、風に飛ばされる物です。',
    '月曜は人形、火曜は傘、水曜は写真機、木曜は帽子です。'] },
  { id: 'broadcastKey', title: '放送室の鍵', done: (w) => stationStateOf(w, 'broadcast.door').unlocked, hints: [
    '忘れ物取扱所の区画棚で、引き出しが開いています。中の鍵を取り、放送室の扉を開けてください。'] },
  { id: 'broadcast', title: '放送の仕事', done: (w) => stationStateOf(w, 'concourse.progress').broadcast, hints: [
    '放送室の録音機を再生し、光った板と同じ順にたたいてください。何度でも聞けます。',
    '3音、4音、6音の3回に分かれています。最後の6音は、楽譜帳にも書いてあります。',
    '緑黄赤、次に緑黄赤青、最後に赤黄緑青緑黄の順です。'] },
  { id: 'signal', title: '信号の仕事', done: (w) => stationStateOf(w, 'concourse.progress').signal, hints: [
    '駅員室の配線盤です。横の作業札に、通れない所が書いてあります。',
    '分岐Bと工事区間を避け、2番線へ着く道を作ってください。',
    'Aを下、Cを上、Dを下にして、「進路を開く」を押してください。'] },
  { id: 'arrival', title: '終電', done: (w) => ['stopped', 'testing', 'visiting', 'leaving', 'gone'].includes(stationStateOf(w, 'platform.train').phase), hints: [
    '終業の仕事は終わりました。シャッターの先のホームで、終電を迎えてください。'] },
  { id: 'destination', title: '最後の行先', done: (w) => stationStateOf(w, 'train.destination').chosen !== null, hints: [
    '電車の運転台の手前に、行先の取っ手と、駅長の書き置きがあります。',
    '待合室の絵は、岬の灯台です。扉の上の画面で、灯台の駅番号を確かめてください。',
    '取っ手をM03に合わせて、決めてください。'] },
  { id: 'trial', title: '試運転', done: (w) => stationStateOf(w, 'platform.train').passed, hints: [
    '運転台と反対の端に、点検盤があります。「出発」を押すと、お客様を乗せる前の試運転に出ます。',
    'トンネルの壁に、1から6の点検灯があります。奇数は進行方向の左、偶数は右の窓から見えます。',
    '消えているのは2番と5番です。電車が止まったら、点検盤で2と5を消灯にして、「報告」を押してください。'] },
  { id: 'misaki', title: '岬公園駅', done: (w) => stationStateOf(w, 'platform.train').tested, hints: [
    '合図灯は、岬公園駅の備品箱にあります。箱の前から見える灯台の光に、返信灯で答えてください。',
    '灯台は、長い光と短い光を5回、決まった順に繰り返します。長い休みの次の光が、始まりです。',
    '長、短、短、長、短の順です。合図灯を持って電車に乗り、点検盤の「出発」で米田駅へ戻ってください。'] },
  { id: 'departure', title: '出発の合図', done: (w) => stationStateOf(w, 'platform.signal').given, hints: [
    '岬公園駅で受け取った合図灯を持ち、ホームの西の端にある合図の表を読んでください。',
    '白い丸の中に立って合図します。灯の色は変えられます。車内に人がいると発車できません。',
    '全員が降りてから、合図灯を緑にし、白い丸の中で合図を出してください。'] },
  { id: 'pictures', title: '非常口', done: (w) => stationStateOf(w, 'exit.pictures').solved, hints: [
    '柵が開き、線路の向こうへ渡れます。非常口の札の絵は、点検表の判子と同じです。',
    '駅長の言葉の番号と、札の番号が対応します。灯り、進路、旋律、忘れ物を、絵に置き換えてください。',
    '1から順に、電球、信号機、音符、傘です。'] },
  { id: 'tunnel', title: '暗い通路', done: (w) => stationStateOf(w, 'station.record').seconds !== null, hints: [
    '通路の入口の札を読み、合図灯の色を変えてみてください。',
    '合図灯を緑にして壁に近づくと、矢印が浮かびます。',
    '左、右、左の順に進むと、地上への階段に着きます。'] }
];
// 地上に出たか。出た後は、電車を自由に運転できる
const stationCleared = (world) => (stationStateOf(world, 'station.record').seconds ?? null) !== null;
const stationCurrentStep = (world) => (stationCleared(world) ? null : STATION_STEPS.find((step) => !step.done(world)) ?? null);

function stationRecordClasses() {
  const { EntityObject, ObjectView, THREE, surfaceMesh } = Metaroom;

  // 遊んだ記録。時間は world.time（遊んでいる間だけ進み、保存される）を使う
  class StationRecord extends EntityObject {
    static state = { people: 1, calls: 0, step: '', level: 0, seconds: null, round: 0 };

    awake() { return this.state.seconds === null; }

    tick() {
      const { players } = this.world;
      if (players.length > this.state.people) this.state.people = players.length;
      if (players.some(({ position: p }) => p && p.y > STATION_SURFACE.top - 0.4 && p.x < STATION_SURFACE.west)) this.state.seconds = Math.round(this.world.time);
    }
  }

  class StationPhone extends EntityObject {
    static state = { calls: 0 };
    static actions = { call: { label: '受話器を取る', reach: 2 } };

    call() {
      const record = this.world.object('station.record').state;
      const step = stationCurrentStep(this.world);
      if (!step) return this.refuse('仕事は、すべて終わりました');
      record.level = record.step === step.id ? Math.min(record.level + 1, step.hints.length) : 1;
      record.step = step.id;
      record.calls++;
      this.state.calls++;
    }
  }

  // 黒電話と、後ろの表示板。原点は台の上の面、正面は +Z
  class StationPhoneView extends ObjectView {
    constructor(phone) {
      super(phone);
      this.calls = phone.state.calls;
      this.lift = 0;
      const black = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.22, metalness: 0.1 });
      const chrome = new THREE.MeshStandardMaterial({ color: 0xc9cdd2, roughness: 0.25, metalness: 0.7 });
      const ivory = new THREE.MeshStandardMaterial({ color: 0xf1ead8, roughness: 0.5 });
      const add = (geometry, material, at, parent = this) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(...at); parent.add(mesh); return mesh; };
      // 本体。横から見た形（手前が低い）を幅の方向に押し出す
      const side = new THREE.Shape([[0.11, 0], [0.11, 0.03], [0.02, 0.115], [-0.09, 0.125], [-0.105, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
      const body = new THREE.ExtrudeGeometry(side, { depth: 0.19, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3 });
      body.translate(0, 0.008, -0.095);
      body.rotateY(-Math.PI / 2);
      const base = add(body, black, [0, 0, 0]);
      // 文字盤。穴の並ぶ輪と、中央の札。斜めの面に付ける
      const dial = new THREE.Group();
      dial.position.set(0, 0.094, 0.077);
      dial.rotation.x = -(Math.PI / 2 - Math.atan2(0.085, 0.09));
      this.add(dial);
      this.dial = dial;
      add(new THREE.CylinderGeometry(0.056, 0.058, 0.01, 40).rotateX(Math.PI / 2), chrome, [0, 0, 0], dial);
      for (let k = 0; k < 10; k++) { const a = 0.5 + k * 0.52; add(new THREE.CylinderGeometry(0.0085, 0.0085, 0.004, 18).rotateX(Math.PI / 2), ivory, [Math.cos(a) * 0.042, Math.sin(a) * 0.042, 0.006], dial); }
      add(new THREE.CylinderGeometry(0.022, 0.022, 0.006, 28).rotateX(Math.PI / 2), ivory, [0, 0, 0.006], dial);
      for (const x of [-0.055, 0.055]) add(new THREE.BoxGeometry(0.018, 0.035, 0.05), chrome, [x, 0.145, -0.035]);
      // 受話器
      const handset = this.handset = new THREE.Group();
      this.add(handset);
      add(new THREE.CapsuleGeometry(0.014, 0.17, 6, 18).rotateZ(Math.PI / 2), black, [0, 0.022, 0], handset);
      for (const x of [-0.105, 0.105]) add(new THREE.CylinderGeometry(0.022, 0.032, 0.04, 26), black, [x, 0.002, 0], handset);
      handset.position.set(0, 0.16, -0.035);
      this.button(base, 'call', null, { label: '受話器を取る' });
      this.button(handset, 'call', null, { label: '受話器を取る' });
      // 表示板
      const frame = surfaceMesh(new THREE.BoxGeometry(0.86, 0.54, 0.04), 'wood', { color: 0x5b3b22 });
      frame.position.set(0, 0.6, -0.2);
      this.add(frame);
      for (const x of [-0.24, 0.24]) add(new THREE.BoxGeometry(0.035, 0.36, 0.03), chrome, [x, 0.18, -0.2]);
      this.map = stationCanvasTexture(() => {}, 1024, 0.78, 0.46);
      add(new THREE.PlaneGeometry(0.78, 0.46), new THREE.MeshStandardMaterial({ map: this.map, emissiveMap: this.map, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.6 }), [0, 0.6, -0.174]);
    }

    // 今の項目のヒントだけを出す。済んだ項目の文は残さない
    get shown() {
      const world = this.object.world;
      const { step, level } = stationStateOf(world, 'station.record');
      const now = stationCurrentStep(world);
      return now && now.id === step && level ? `${step}/${level}` : '';
    }

    draw() {
      this.key = this.shown;
      const [id, level] = this.key.split('/');
      const step = STATION_STEPS.find((each) => each.id === id);
      const { image } = this.map, g = image.getContext('2d'), W = image.width, H = image.height;
      g.fillStyle = '#16221d'; g.fillRect(0, 0, W, H);
      g.textBaseline = 'middle'; g.textAlign = 'left';
      g.fillStyle = '#d9b25c'; g.font = `700 ${Math.round(H * 0.105)}px sans-serif`;
      g.fillText(step ? step.title : '駅員案内', W * 0.05, H * 0.13);
      if (step && step.hints.length > 1) { g.textAlign = 'right'; g.fillText(`${level}／${step.hints.length}`, W * 0.95, H * 0.13); g.textAlign = 'left'; }
      g.fillRect(W * 0.05, H * 0.22, W * 0.9, 4);
      g.fillStyle = '#f3efe0'; const size = Math.round(H * 0.112); g.font = `600 ${size}px sans-serif`;
      const text = step ? step.hints[level - 1] : '迷ったときは、受話器を取ってください。取るたびに、くわしくご案内します。';
      const lines = [''];
      for (const letter of text) {
        if (g.measureText(lines.at(-1) + letter).width > W * 0.9 && !'、。」'.includes(letter)) lines.push('');
        lines[lines.length - 1] += letter;
      }
      lines.forEach((line, i) => g.fillText(line, W * 0.05, H * 0.345 + i * size * 1.42));
      this.map.needsUpdate = true;
    }

    update(dt = 0) {
      if (this.key !== this.shown) this.draw();
      const { calls } = this.object.state;
      if (calls !== this.calls) {
        if (calls > this.calls) { this.lift = 1; this.playSound('audio/notes:E5 C5 E5', { range: 12 }); }
        this.calls = calls;
      }
      this.lift = Math.max(0, this.lift - dt / 1.4);
      const up = Math.sin(Math.min(1, (1 - Math.abs(this.lift * 2 - 1)) * 1.6) * Math.PI / 2);
      this.handset.position.y = 0.16 + up * 0.09;
      this.handset.rotation.z = up * 0.35;
    }

    animating() { return this.lift > 0 || this.key !== this.shown; }
  }
  return { StationRecord, StationPhone, StationPhoneView };
}

function stationBuildPhones(context, misaki) {
  const o = context.objects;
  const { StationRecord, StationPhone, StationPhoneView } = stationRecordClasses();
  const record = new StationRecord();
  context.entities.place('station.record', record, { position: [0, 0, 0], view: new Metaroom.ObjectView(record), prompts: false }); // 形のない記録
  // 台。名前・位置・向き・台を作るか（待合室と切符売場の台は、それぞれの区域のファイルにある）
  for (const [name, [x, z], yaw, table, room, parent] of [
    ['waiting', [-3.9, -3.3], 0, false], ['ticket', [-3.72, -9.0], 0, false],
    ['concourse', [6.6, -16.9], -Math.PI / 2, true], ['platform', [-5.4, -27], Math.PI, true],
    ['misaki', [334.4, -29.1], Math.PI, true, STATION_MISAKI.room, misaki]
  ]) {
    if (table) {
      const turned = Math.abs(Math.sin(yaw)) > 0.5;
      const size = (w, h, d) => (turned ? [d, h, w] : [w, h, d]);
      o.addBox({ size: size(0.6, 0.66, 0.46), position: [x, 0.33, z], surface: 'wood', color: 0x5b3b22, parent });
      o.addBox({ size: size(0.66, 0.04, 0.52), position: [x, 0.68, z], surface: 'wood', color: 0x73492a, parent });
    }
    const phone = new StationPhone();
    context.entities.place(`phone.${name}`, phone, { position: [x, 0.7, z], yaw, ...(room && { room, parent }), view: new StationPhoneView(phone), label: '黒電話' });
  }
}

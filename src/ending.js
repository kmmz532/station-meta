// 駅前の、駅長の手紙と、終業の記録（掲示板）。階段を上がった人の正面に置く。

const STATION_LETTER = ['灯りをともし、進路を開き、', '旋律を鳴らし、忘れ物を返して、', '最後の電車を見送ってくれて、', 'ありがとう。', '', '私が三十八年かけて覚えた仕事を、', 'あなたは一晩でやりとげました。', '駅は今日で眠りますが、', '朝は、いつもどおりに来ます。', 'どうぞ、気をつけてお帰りください。'];

function stationBuildEnding(context) {
  const { THREE, ObjectView, EntityObject, surfaceMesh } = Metaroom;
  const o = context.objects;
  const { top, z } = STATION_SURFACE;
  const wood = 0x6b4526;

  // 机と手紙。手紙は書見台に立てかけ、その場でも読める
  const deskX = -27.4;
  o.addBox({ size: [0.62, 0.05, 1.3], position: [deskX, top + 0.755, z], surface: 'wood', color: 0x7a5230 });
  o.addBox({ size: [0.5, 0.12, 1.16], position: [deskX, top + 0.67, z], surface: 'wood', color: wood });
  for (const dx of [-0.24, 0.24]) for (const dz of [-0.56, 0.56]) o.addBox({ size: [0.07, 0.61, 0.07], position: [deskX + dx, top + 0.305, z + dz], surface: 'wood', color: wood });
  const tilt = 0.5, W = 0.44, H = 0.6;
  const stand = new THREE.Group();
  stand.position.set(deskX + 0.08, top + 0.78, z);
  stand.rotation.set(0, Math.PI / 2, 0);
  context.render.scene.add(stand);
  const lean = new THREE.Group();
  lean.rotation.x = -tilt;
  stand.add(lean);
  const board = surfaceMesh(new THREE.BoxGeometry(0.54, 0.64, 0.02), 'wood', { color: 0x4a2f1c });
  board.position.y = 0.32;
  const ledge = surfaceMesh(new THREE.BoxGeometry(0.54, 0.02, 0.05), 'wood', { color: 0x4a2f1c });
  ledge.position.set(0, 0.01, 0.03);
  lean.add(board, ledge);
  const map = stationCanvasTexture((g, w, h) => {
    g.fillStyle = '#f8f3e3'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d8c9a6'; g.lineWidth = 3;
    for (let k = 0; k < 13; k++) { const y = h * (0.165 + k * 0.064); g.beginPath(); g.moveTo(w * 0.08, y); g.lineTo(w * 0.92, y); g.stroke(); }
    g.fillStyle = '#2b2520'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.font = `700 ${Math.round(w * 0.06)}px "Yu Mincho", serif`; g.fillText('最後の駅員さんへ', w * 0.08, h * 0.09);
    g.font = `600 ${Math.round(w * 0.049)}px "Yu Mincho", serif`;
    STATION_LETTER.forEach((line, i) => g.fillText(line, w * 0.08, h * (0.155 + i * 0.064)));
    g.textAlign = 'right'; g.fillText('米田駅 駅長', w * 0.8, h * 0.91);
    g.strokeStyle = '#b8322a'; g.lineWidth = 5; g.strokeRect(w * 0.825, h * 0.868, w * 0.09, w * 0.09);
    g.fillStyle = '#b8322a'; g.textAlign = 'center'; g.font = `700 ${Math.round(w * 0.04)}px "Yu Mincho", serif`; g.fillText('米', w * 0.87, h * 0.913);
  }, 1100, W, H);
  const letter = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.002), [0, 1, 2, 3, 4, 5].map((k) => new THREE.MeshStandardMaterial(k === 4 ? { map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.85 } : { color: 0xf8f3e3, roughness: 0.85 })));
  letter.position.set(0, 0.32, 0.013);
  lean.add(letter);
  o.addInteractable(letter, { verb: '読む', name: '駅長の手紙', examine: true });

  // 終業の記録。最初の1人が地上へ出た時の値を出す
  class StationResults extends EntityObject {}
  class StationResultsView extends ObjectView {
    constructor(results) {
      super(results);
      const box = (size, at, color, surface = 'wood') => { const mesh = surfaceMesh(new THREE.BoxGeometry(...size), surface, { color }); mesh.position.set(...at); this.add(mesh); };
      for (const x of [-0.81, 0.81]) box([0.07, 2.0, 0.07], [x, 1.0, 0], 0x4a2f1c);
      box([1.55, 1.12, 0.05], [0, 1.4, 0], wood);
      // 小屋根・柱の根元・紙の枠・裏の桟と筋交い
      for (const s of [-1, 1]) { box([1.86, 0.035, 0.24], [0, 2.055, s * 0.105], 0x3a4a45, 'steel'); this.children.at(-1).rotation.x = s * 0.36; }
      box([1.8, 0.07, 0.05], [0, 2.02, 0], 0x4a2f1c);
      for (const x of [-0.81, 0.81]) { box([0.2, 0.1, 0.2], [x, 0.05, 0], 0x8f8b80, 'concrete'); box([0.05, 0.05, 0.62], [x, 0.36, -0.2], 0x4a2f1c); this.children.at(-1).rotation.x = -0.9; }
      for (const s of [-1, 1]) { box([1.5, 0.04, 0.03], [0, 1.4 + s * 0.515, 0.036], 0x4a2f1c); box([0.04, 1.07, 0.03], [s * 0.73, 1.4, 0.036], 0x4a2f1c); }
      for (const y of [1.0, 1.4, 1.8]) box([1.55, 0.09, 0.03], [0, y, -0.04], 0x4a2f1c);
      for (const x of [-0.5, 0, 0.5]) box([0.07, 1.12, 0.02], [x, 1.4, -0.064], 0x5a3a22);
      this.map = stationCanvasTexture(() => {}, 1100, 1.42, 0.99);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.99), new THREE.MeshStandardMaterial({ map: this.map, emissiveMap: this.map, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.75 }));
      face.position.set(0, 1.4, 0.031);
      this.add(face);
    }

    get shown() {
      const { seconds, people, calls } = stationStateOf(this.object.world, 'station.record');
      return seconds == null ? '' : `${seconds}/${people}/${calls}`;
    }

    draw() {
      this.key = this.shown;
      const [seconds, people, calls] = this.key.split('/').map(Number);
      const { image } = this.map, g = image.getContext('2d'), W = image.width, H = image.height;
      g.fillStyle = '#f4eddb'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#2f5d50'; g.fillRect(0, 0, W, H * 0.19);
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `700 ${Math.round(H * 0.1)}px "Yu Mincho", serif`; g.fillText('米田駅 終業の記録', W / 2, H * 0.1);
      const rows = this.key
        ? [['かかった時間', `${Math.floor(seconds / 60)}分${String(seconds % 60).padStart(2, '0')}秒`], ['駅員の人数', `${people}人`], ['電話の案内', calls ? `${calls}回` : 'なし']]
        : [['かかった時間', ''], ['駅員の人数', ''], ['電話の案内', '']];
      rows.forEach(([name, value], i) => {
        const y = H * (0.31 + i * 0.165);
        g.fillStyle = '#4c443a'; g.textAlign = 'left'; g.font = `600 ${Math.round(H * 0.072)}px sans-serif`; g.fillText(name, W * 0.07, y);
        g.fillStyle = '#1f1a15'; g.textAlign = 'right'; g.font = `700 ${Math.round(H * 0.095)}px sans-serif`; g.fillText(value, W * 0.93, y);
        g.fillStyle = '#c9bb98'; g.fillRect(W * 0.07, y + H * 0.075, W * 0.86, 3);
      });
      if (this.key) ['light', 'signal', 'note', 'umbrella'].forEach((kind, i) => stationDrawStamp(g, kind, W * (0.2 + i * 0.2), H * 0.86, H * 0.085));
      this.map.needsUpdate = true;
    }

    update() { const first = this.key === undefined; if (this.key !== this.shown) { this.draw(); if (this.key && !first) this.playSound('audio/complete', { range: 30 }); } }

    animating() { return this.key !== this.shown; }
  }
  const results = new StationResults();
  context.entities.place('exit.results', results, { position: [-27.6, top, z - 2.1], yaw: Math.PI / 2 - 0.35, view: new StationResultsView(results), prompts: false });
}

// 待合室の貼り紙・ベンチ・小物。背もたれは壁に向け、ベンチは座れるようにする。
// 腰壁より高い所の貼り紙は、物で隠れないように、前に大きい物を置かない。

function stationBuildWaitingProps(context) {
  const o = context.objects;
  // ベンチ（座れる）。背もたれを壁に向ける
  const bench = (position, rotationY) => o.addModel('models/bench', { width: 1.6, position, rotationY, seat: true });
  bench([-4.3, 0, 1.6], Math.PI / 2);
  bench([1.6, 0, -3.45], 0);
  bench([3.0, 0, 3.45], Math.PI);

  stationPhoneTable(context, [-3.9, -3.3]); // 黒電話の台（電話は phone-hints.js）
  stationUmbrellaStand(context, [4.45, 3.62], undefined, 0);

  // 灰皿（砂の入った柱の灰皿）
  const ash = stationGroup(context, [-2.9, 0, 0.6]);
  o.addCylinder({ radius: 0.18, height: 0.75, position: [-2.9, 0.375, 0.6], opacity: 0 });
  stationTurned(ash, [[0, 0], [0.17, 0], [0.175, 0.012], [0.16, 0.025], [0.05, 0.04], [0.03, 0.06], [0.028, 0.56], [0.045, 0.58], [0.13, 0.6], [0.145, 0.62], [0.145, 0.7], [0.138, 0.705], [0.132, 0.7], [0.13, 0.67]], [0, 0, 0], 'chrome', 0x9aa0a6);
  stationRod(ash, [0.131, 0.131, 0.01], [0, 0.672, 0], 'gravel', 0xb9ad93);

  stationBuildWaitingPosters(context);
  // 掲示板（自立。コルクの板を木の枠で囲み、脚に倒れ止めを付ける）
  o.addBox({ size: [0.96, 1.16, 0.05], position: [-1.8, 1.45, 3.12], opacity: 0 });
  const stand = stationGroup(context, [-1.8, 0, 3.12], Math.PI);
  stationPart(stand, [0.9, 1.1, 0.024], [0, 1.45, 0], 'cloth', 0xb98f5c);
  stationFrame(context, { at: [0, 1.45, -0.02], size: [0.9, 1.1], bar: 0.045, depth: 0.044, kind: 'wood', color: 0x5b3b22, parent: stand });
  for (const sx of [-1, 1]) {
    stationPart(stand, [0.045, 2.02, 0.04], [sx * 0.52, 1.01, 0], 'wood', 0x5b3b22);
    stationPart(stand, [0.06, 0.05, 0.44], [sx * 0.52, 0.025, 0], 'wood', 0x5b3b22);
  }
  stationPart(stand, [1.0, 0.05, 0.03], [0, 0.42, 0], 'wood', 0x5b3b22);
  stationBoardNotes(context);

  stationPlant(context, [-4.4, 3.45], 1.05, 1);
  stationPlant(context, [4.4, -3.4], 1.15, 2);
}

// さようなら米田駅のポスター（南の壁。額入り）
function stationBuildWaitingPosters(context) {
  stationFramedPicture(context, { axis: 'z', at: 4, dir: -1, u: 0, y: 1.9, size: [1.4, 1.9], border: 0.07, depth: 0.18, pixels: 1000, draw: (g, W, H) => stationDrawPoster(g, W, H) });
}

// 掲示板に貼る紙（4枚。列車の案内、落とし物、子どもの絵、営業の終わり）
function stationBoardNotes(context) {
  const { THREE } = Metaroom;
  const notes = [
    { at: [-2.02, 1.72], draw: (g, W, H) => stationDrawNoticeBox(g, W, H, '列車の案内', ['本日は最終日です。', '最終列車は、', '終点まで運転します。']) },
    { at: [-1.58, 1.71], draw: (g, W, H) => stationDrawNoticeBox(g, W, H, '落とし物のお知らせ', ['傘・手袋・かさ袋', '忘れ物取扱所に', '預けています。']) },
    { at: [-2.02, 1.19], draw: stationDrawChildTrain },
    { at: [-1.58, 1.2], draw: (g, W, H) => stationDrawNoticeBox(g, W, H, '営業のお知らせ', ['米田駅は、', '本日で営業を', '終えます。']) }
  ];
  notes.forEach((n) => {
    const w = 0.37, h = 0.46;
    const texture = stationCanvasTexture(n.draw, 512, w, h);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.8 }));
    mesh.position.set(n.at[0], n.at[1], 3.1);
    mesh.rotation.y = Math.PI;
    context.render.scene.add(mesh);
    stationPins(context, { at: [n.at[0], n.at[1], 3.098], yaw: Math.PI, size: [w, h], color: [0xb3261e, 0x2c6fbf][Math.round(n.at[1] * 100) % 2] });
  });
}

// 掲示板の紙の文字
function stationDrawNoticeBox(g, W, H, title, lines) {
  g.fillStyle = '#f7f2e4';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#2d2a24';
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.font = '700 46px sans-serif';
  g.fillText(title, 24, 28);
  g.fillRect(24, 96, W - 48, 4);
  g.font = '500 40px sans-serif';
  lines.forEach((line, i) => g.fillText(line, 24, 124 + i * 62));
}

// 子どもが描いた電車
function stationDrawChildTrain(g, W, H) {
  g.fillStyle = '#fffdf5';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#9bd3f2';
  g.fillRect(0, 0, W, H * 0.55);
  g.fillStyle = '#8fbf6a';
  g.fillRect(0, H * 0.7, W, H * 0.3);
  g.fillStyle = '#e0484b';
  g.fillRect(W * 0.12, H * 0.4, W * 0.76, H * 0.3);
  g.fillStyle = '#f7d24a';
  g.fillRect(W * 0.12, H * 0.62, W * 0.76, H * 0.05);
  g.fillStyle = '#2d5fa8';
  [0.2, 0.42, 0.64].forEach((x) => g.fillRect(W * x, H * 0.46, W * 0.13, H * 0.1));
  g.fillStyle = '#222';
  [0.25, 0.7].forEach((x) => { g.beginPath(); g.arc(W * x, H * 0.72, H * 0.05, 0, Math.PI * 2); g.fill(); });
  g.fillStyle = '#444';
  g.font = '600 34px sans-serif';
  g.textAlign = 'left';
  g.fillText('ぼくの でんしゃ', 16, H * 0.9);
}

// さようなら米田駅のポスター（駅の絵と、長い間ありがとうございました）
function stationDrawPoster(g, W, H) {
  g.fillStyle = '#f5efdc';
  g.fillRect(0, 0, W, H);
  const sky = g.createLinearGradient(0, 0, 0, H * 0.55);
  sky.addColorStop(0, '#8fb7d9');
  sky.addColorStop(1, '#f6d9a8');
  g.fillStyle = sky;
  g.fillRect(0, H * 0.2, W, H * 0.4);
  g.fillStyle = '#2c3f6e';
  g.fillRect(0, 0, W, H * 0.16);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${Math.round(W * 0.085)}px sans-serif`;
  g.fillText('さようなら', W / 2, H * 0.08);
  g.fillStyle = '#8c5a3a';
  g.fillRect(W * 0.18, H * 0.42, W * 0.64, H * 0.2);
  g.fillStyle = '#5e3b24';
  g.fillRect(W * 0.14, H * 0.38, W * 0.72, H * 0.05);
  g.fillStyle = '#f7e7b0';
  [0.26, 0.44, 0.62].forEach((x) => g.fillRect(W * x, H * 0.47, W * 0.1, H * 0.07));
  g.fillStyle = '#2f6b3a';
  g.fillRect(0, H * 0.62, W, H * 0.04);
  g.fillStyle = '#2d2a24';
  g.font = `700 ${Math.round(W * 0.08)}px sans-serif`;
  g.fillText('米田駅', W / 2, H * 0.73);
  g.font = `600 ${Math.round(W * 0.055)}px sans-serif`;
  g.fillText('長い間ありがとうございました', W / 2, H * 0.86);
}

// 待合室の貼り紙・ベンチ・小物。背もたれは壁に向け、ベンチは座れるようにする。
// 腰壁より高い所の貼り紙は、物で隠れないように、前に大きい物を置かない。

function stationBuildWaitingProps(context) {
  const o = context.objects;
  // ベンチ（座れる）。背もたれを壁に向ける
  const bench = (position, rotationY) => o.addModel('models/bench', { width: 1.6, position, rotationY, seat: true });
  bench([-4.3, 0, 1.6], Math.PI / 2);
  bench([1.6, 0, -3.45], 0);
  bench([3.0, 0, 3.45], Math.PI);

  // 黒電話（形だけ。ヒントは後の段階）
  o.addBox({ size: [0.6, 0.7, 0.5], position: [-3.9, 0.35, -3.3], surface: 'wood', color: 0x5b3b22 });
  o.addBox({ size: [0.22, 0.08, 0.18], position: [-3.9, 0.74, -3.3], surface: 'plaster', color: 0x1d1d1f, collider: false });
  o.addBox({ size: [0.24, 0.05, 0.05], position: [-3.9, 0.81, -3.3], surface: 'plaster', color: 0x1d1d1f, collider: false });

  // 傘立て
  o.addCylinder({ radius: 0.16, height: 0.5, position: [4.3, 0.25, 3.5], surface: 'steel', color: 0x3c4046 });
  [[-0.05, 0.05, 0x2f5d8a], [0.05, -0.04, 0x8a2f2f], [0.0, 0.08, 0x3a3a3a]].forEach(([dx, dz, c]) => {
    o.addCylinder({ radius: 0.02, height: 0.7, position: [4.3 + dx, 0.6, 3.5 + dz], color: c, collider: false });
  });

  // 灰皿（砂の入った柱の灰皿）
  o.addCylinder({ radius: 0.2, height: 0.04, position: [-2.9, 0.02, 0.6], surface: 'steel', color: 0x9aa0a6 });
  o.addCylinder({ radius: 0.03, height: 0.9, position: [-2.9, 0.47, 0.6], surface: 'steel', color: 0x9aa0a6 });
  o.addCylinder({ radius: 0.13, height: 0.12, position: [-2.9, 0.98, 0.6], surface: 'steel', color: 0x7d8389 });

  stationBuildWaitingPosters(context);
  // 掲示板（自立。前後に貼り紙ができる板）
  o.addBox({ size: [0.9, 1.1, 0.04], position: [-1.8, 1.45, 3.1], surface: 'wood', color: 0xc1a072 });
  stationBoardNotes(context);
  o.addBox({ size: [0.04, 0.9, 0.04], position: [-2.2, 0.45, 3.1], surface: 'steel', color: 0x6d7278 });
  o.addBox({ size: [0.04, 0.9, 0.04], position: [-1.4, 0.45, 3.1], surface: 'steel', color: 0x6d7278 });

  // 鉢植え（2つ）
  const plant = (x, z) => {
    o.addCylinder({ radius: 0.2, height: 0.36, position: [x, 0.18, z], surface: 'concrete', color: 0x9a6b4a });
    o.addSphere({ radius: 0.34, position: [x, 0.66, z], color: 0x4f7a42 });
    o.addSphere({ radius: 0.22, position: [x + 0.12, 0.9, z - 0.05], color: 0x5f8c4e });
  };
  plant(-4.25, 3.45);
  plant(4.25, -3.3);
}

// さようなら米田駅のポスター（南の壁。額入り）
function stationBuildWaitingPosters(context) {
  stationFramedPicture(context, { axis: 'z', at: 4, dir: -1, u: 0, y: 1.9, size: [1.4, 1.9], border: 0.07, depth: 0.12, pixels: 1000, draw: (g, W, H) => stationDrawPoster(g, W, H) });
}

// 掲示板に貼る紙（4枚。列車の案内、落とし物、子どもの絵、営業の終わり）
function stationBoardNotes(context) {
  const { THREE } = Metaroom;
  const notes = [
    { at: [-2.05, 1.7], draw: (g, W, H) => stationDrawNoticeBox(g, W, H, '列車の案内', ['本日は最終日です。', '最終列車は、', '終点まで運転します。']) },
    { at: [-1.55, 1.7], draw: (g, W, H) => stationDrawNoticeBox(g, W, H, '落とし物のお知らせ', ['傘・手袋・かさ袋', '忘れ物取扱所に', '預けています。']) },
    { at: [-2.05, 1.2], draw: stationDrawChildTrain },
    { at: [-1.55, 1.2], draw: (g, W, H) => stationDrawNoticeBox(g, W, H, '営業のお知らせ', ['米田駅は、', '本日で営業を', '終えます。']) }
  ];
  notes.forEach((n) => {
    const w = 0.36, h = 0.46;
    const texture = stationCanvasTexture(n.draw, 512, w, h);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.8 }));
    mesh.position.set(n.at[0], n.at[1], 3.077);
    mesh.rotation.y = Math.PI;
    context.render.scene.add(mesh);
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

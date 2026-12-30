// 待合室の絵と表示。CanvasTexture で描き、壁に付ける。描く内容は設計書の手掛かりと同じにする。

// 灯台の絵（額の中。岬の灯台・海・夕焼け）
function stationDrawLighthouse(g, W, H) {
  const sky = g.createLinearGradient(0, 0, 0, H * 0.64);
  sky.addColorStop(0, '#2c3f6e');
  sky.addColorStop(0.5, '#d9704a');
  sky.addColorStop(1, '#f5c979');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255, 236, 178, 0.95)';
  g.beginPath(); g.arc(W * 0.7, H * 0.5, H * 0.1, 0, Math.PI * 2); g.fill();
  const sea = g.createLinearGradient(0, H * 0.64, 0, H);
  sea.addColorStop(0, '#2f6585');
  sea.addColorStop(1, '#12314a');
  g.fillStyle = sea;
  g.fillRect(0, H * 0.64, W, H * 0.36);
  g.strokeStyle = 'rgba(255, 240, 210, 0.35)';
  g.lineWidth = 3;
  for (let i = 0; i < 9; i += 1) {
    const y = H * (0.7 + i * 0.03);
    g.beginPath(); g.moveTo(W * (0.1 + (i % 3) * 0.2), y); g.lineTo(W * (0.25 + (i % 3) * 0.2), y); g.stroke();
  }
  // 岬
  g.fillStyle = '#2e3d33';
  g.beginPath();
  g.moveTo(0, H * 0.66); g.lineTo(W * 0.1, H * 0.56); g.lineTo(W * 0.26, H * 0.5);
  g.lineTo(W * 0.42, H * 0.6); g.lineTo(W * 0.55, H * 0.67); g.lineTo(0, H * 0.72);
  g.closePath(); g.fill();
  // 灯台（白い塔に赤い帯、頂上の灯室）
  const base = H * 0.52, top = H * 0.16, bw = W * 0.05, tw = W * 0.032, cx = W * 0.27;
  g.fillStyle = '#f8f5ee';
  g.beginPath(); g.moveTo(cx - bw, base); g.lineTo(cx - tw, top); g.lineTo(cx + tw, top); g.lineTo(cx + bw, base); g.closePath(); g.fill();
  g.fillStyle = '#b8402e';
  [0.36, 0.46].forEach((t) => {
    const y = H * t, half = bw + (tw - bw) * ((base - y) / (base - top));
    g.fillRect(cx - half, y, half * 2, H * 0.04);
  });
  g.fillStyle = '#3a3a3a';
  g.fillRect(cx - tw * 1.2, top - H * 0.05, tw * 2.4, H * 0.05);
  g.fillStyle = '#ffe6a3';
  g.fillRect(cx - tw * 0.9, top - H * 0.045, tw * 1.8, H * 0.035);
  // 光の筋
  const beam = g.createLinearGradient(cx, 0, cx + W * 0.3, 0);
  beam.addColorStop(0, 'rgba(255, 240, 190, 0.45)');
  beam.addColorStop(1, 'rgba(255, 240, 190, 0)');
  g.fillStyle = beam;
  g.beginPath(); g.moveTo(cx, top - H * 0.02); g.lineTo(W * 0.62, H * 0.24); g.lineTo(W * 0.6, H * 0.34); g.closePath(); g.fill();
  // 額縁（木）
}

// 発車時刻表（壁の表。平日の終電 0:41、土休日の終電 0:24）
function stationDrawTimetable(g, W, H) {
  g.fillStyle = '#f3efe2';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#2d2a24';
  g.lineWidth = 8;
  g.strokeRect(14, 14, W - 28, H - 28);
  g.fillStyle = '#2d2a24';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '700 84px sans-serif';
  g.fillText('発車時刻表', W / 2, H * 0.14);
  g.font = '500 44px sans-serif';
  g.fillText('米田駅（最終日）', W / 2, H * 0.24);
  g.strokeRect(70, H * 0.3, W - 140, 4);
  g.textAlign = 'left';
  g.font = '600 62px sans-serif';
  g.fillText('平日', 110, H * 0.44);
  g.fillText('終電', 110, H * 0.58);
  g.textAlign = 'right';
  g.font = '700 120px sans-serif';
  g.fillText('0:41', W - 110, H * 0.52);
  g.textAlign = 'left';
  g.font = '600 62px sans-serif';
  g.fillText('土休日', 110, H * 0.73);
  g.fillText('終電', 110, H * 0.87);
  g.textAlign = 'right';
  g.font = '700 120px sans-serif';
  g.fillText('0:24', W - 110, H * 0.81);
}

// 日めくり（12月31日）
function stationDrawCalendar(g, W, H) {
  g.fillStyle = '#fbf8ef';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#8c2f22';
  g.fillRect(0, 0, W, H * 0.3);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '600 96px sans-serif';
  g.fillText('12月', W / 2, H * 0.15);
  g.fillStyle = '#2d2a24';
  g.font = '800 300px sans-serif';
  g.fillText('31', W / 2, H * 0.52);
  g.font = '600 96px sans-serif';
  g.fillText('日曜日', W / 2, H * 0.9);
  g.strokeStyle = '#8c8577';
  g.lineWidth = 6;
  g.strokeRect(6, 6, W - 12, H - 12);
}

// 貼り紙（紙の板。文字を大きく描く）
function stationDrawNotice(g, W, H, title, lines) {
  g.fillStyle = "#f6f0de";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#2d2a24";
  g.textAlign = "left";
  g.textBaseline = "top";
  g.font = "700 104px sans-serif";
  g.fillText(title, 70, 60);
  g.fillRect(70, 210, W - 140, 8);
  g.font = "600 78px sans-serif";
  lines.forEach((line, i) => g.fillText(line, 70, 250 + i * 104));
}

// 灯台の絵と時刻表と日めくりを、壁に付ける。点検表と貼り紙は、手に取って読める紙にする
function stationBuildWaitingArt(context) {
  const o = context.objects;
  const check = stationCanvasPanel(context, {
    size: [0.52, 0.74], position: [-2.6, 1.7, -3.9], pixels: 1024, emissive: 0.04,
    draw: (g, W, H) => stationDrawNotice(g, W, H, "終業の仕事", ["時計を、今夜の", "終電の発車時刻に", "合わせること。", "合えば、鐘が鳴る。", "", "ほかの仕事は、", "コンコースの", "点検表にある。"])
  });
  stationFrame(context, { at: [-2.6, 1.7, -4], size: [0.52, 0.74], bar: 0.04, depth: 0.03, kind: 'wood', color: 0x5b3b22 });
  o.addInteractable(check, { verb: "読む", name: "点検表", examine: true });
  const notice = stationCanvasPanel(context, {
    size: [0.52, 0.4], position: [3.1, 1.75, -3.9], pixels: 1024, emissive: 0.04,
    draw: (g, W, H) => stationDrawNotice(g, W, H, "お知らせ", ["本日の終電は、", "お別れのため", "6分遅れて", "発車します。"])
  });
  stationPins(context, { at: [3.1, 1.75, -3.99], size: [0.52, 0.4] });
  o.addInteractable(notice, { verb: "読む", name: "貼り紙", examine: true });
  stationFramedPicture(context, { axis: 'x', at: 5, dir: -1, u: -0.5, y: 1.95, size: [2.24, 1.44], pixels: 1400, draw: (g, W, H) => stationDrawLighthouse(g, W, H) });
  stationCanvasPanel(context, { size: [0.9, 1.1], position: [-4.9, 1.85, 2.1], pixels: 720, draw: stationDrawTimetable });
  stationFrame(context, { at: [-5, 1.85, 2.1], yaw: Math.PI / 2, size: [0.9, 1.1], bar: 0.05, depth: 0.045, kind: 'wood', color: 0x5b3b22 });
  // 日めくり。紙の束の厚みと、綴じた台紙
  const pad = stationGroup(context, [5, 1.7, 2.9], -Math.PI / 2);
  stationPart(pad, [0.5, 0.74, 0.012], [0, 0.04, 0.005], 'paper', 0x8c2f22);
  stationPart(pad, [0.42, 0.56, 0.036], [0, 0, 0.026], 'paper', 0xf1ead6);
  stationPart(pad, [0.43, 0.03, 0.046], [0, 0.272, 0.028], 'chrome', 0xb9bdb8);
  stationRod(pad, [0.012, 0.012, 0.02], [0, 0.375, 0.014], 'brass', 0xb8934e, [Math.PI / 2, 0, 0]);
  const day = new Metaroom.THREE.Mesh(new Metaroom.THREE.PlaneGeometry(0.42, 0.56), new Metaroom.THREE.MeshStandardMaterial({ map: stationCanvasTexture(stationDrawCalendar, 512, 0.42, 0.56), roughness: 0.85 }));
  day.position.z = 0.046;
  pad.add(day);
}

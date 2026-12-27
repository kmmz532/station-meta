// 駅の掲示物と床・壁の絵。Canvas で描き、素材ファイルは使わない。
window.Station = window.Station || {};
window.Station.textures = (() => {
  const FONT = '"Yu Gothic", "Meiryo", "Hiragino Sans", sans-serif';

  function canvas(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    return c;
  }

  // 路線図：駅番号つきで、米田（めた）駅を強調する
  function routeMap() {
    return canvas(512, 768, (g, w, h) => {
      g.fillStyle = '#efe6cf';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#1d3a5c';
      g.fillRect(0, 0, w, 96);
      g.fillStyle = '#fff';
      g.font = `bold 44px ${FONT}`;
      g.textAlign = 'center';
      g.fillText('白樺線 路線図', w / 2, 64);
      const stations = ['月見野', '青柳台', '米田（めた）', '桜ヶ丘', '南鶴'];
      g.strokeStyle = '#2f6d4a';
      g.lineWidth = 12;
      g.beginPath();
      g.moveTo(170, 170);
      g.lineTo(170, 170 + 4 * 130);
      g.stroke();
      stations.forEach((name, i) => {
        const y = 170 + i * 130;
        g.fillStyle = name.startsWith('米田') ? '#d9622b' : '#fff';
        g.strokeStyle = '#2f6d4a';
        g.lineWidth = 8;
        g.beginPath();
        g.arc(170, y, 26, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = '#1c1c1c';
        g.font = `bold 40px ${FONT}`;
        g.textAlign = 'left';
        g.fillText(String(i + 1), 120, y + 14);
        g.font = `bold 40px ${FONT}`;
        g.fillText(name, 230, y + 14);
      });
      g.font = `26px ${FONT}`;
      g.fillStyle = '#4a4a4a';
      g.textAlign = 'center';
      g.fillText('数字は駅番号', w / 2, h - 36);
    });
  }

  // 時刻表：最終電車に印をつける
  function timetable() {
    return canvas(512, 768, (g, w, h) => {
      g.fillStyle = '#f4f4ef';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#2b2b2b';
      g.fillRect(0, 0, w, 110);
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.font = `bold 40px ${FONT}`;
      g.fillText('米田駅 発車時刻', w / 2, 60);
      g.font = `26px ${FONT}`;
      g.fillText('白樺線・平日', w / 2, 96);
      const rows = [
        ['21:48', '桜ヶ丘行'],
        ['22:20', '南鶴行'],
        ['22:58', '月見野行'],
        ['23:52', '南鶴行 最終'],
      ];
      rows.forEach(([time, dest], i) => {
        const y = 200 + i * 110;
        g.fillStyle = i === 3 ? '#f6d9c8' : '#ffffff';
        g.fillRect(40, y - 52, w - 80, 92);
        g.fillStyle = '#222';
        g.textAlign = 'left';
        g.font = `bold 50px ${FONT}`;
        g.fillText(time, 70, y + 8);
        g.font = `34px ${FONT}`;
        g.fillText(dest, 240, y + 6);
      });
      g.font = `24px ${FONT}`;
      g.fillStyle = '#555';
      g.textAlign = 'center';
      g.fillText('列車の運行は、天候・車両の状況により変わります', w / 2, h - 40);
    });
  }

  // 非常時の案内
  function notice() {
    return canvas(512, 512, (g, w, h) => {
      g.fillStyle = '#fbf3d6';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#b3261e';
      g.fillRect(0, 0, w, 90);
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.font = `bold 46px ${FONT}`;
      g.fillText('非常時のご案内', w / 2, 62);
      g.fillStyle = '#222';
      g.textAlign = 'left';
      g.font = `30px ${FONT}`;
      const lines = [
        '・駅員が戻るまで、その場でお待ちください。',
        '・非常シャッターは、電源が入ると上がります。',
        '・出口は改札の奥です。',
      ];
      lines.forEach((t, i) => g.fillText(t, 36, 170 + i * 80));
    });
  }

  // 看板（大きな文字）
  function sign(text, bg, fg) {
    return canvas(512, 160, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = fg;
      g.textAlign = 'center';
      g.font = `bold 96px ${FONT}`;
      g.fillText(text, w / 2, 116);
    });
  }

  // 時計の文字盤。時刻は状態から描く
  function clockFace(hour, minute, solved) {
    return canvas(256, 256, (g, w, h) => {
      g.fillStyle = solved ? '#e8f5e3' : '#2a2a2a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = solved ? '#1c1c1c' : '#f2f2f2';
      g.textAlign = 'center';
      g.font = `bold 68px ${FONT}`;
      const hh = String(hour).padStart(2, '0');
      const mm = String(minute).padStart(2, '0');
      g.fillText(`${hh}:${mm}`, w / 2, 130);
      g.font = `22px ${FONT}`;
      g.fillText(solved ? '時刻が合っています' : '時刻を合わせてください', w / 2, 200);
    });
  }

  // 暗証の表示
  function keypadDisplay(input, solved) {
    return canvas(256, 128, (g, w, h) => {
      g.fillStyle = solved ? '#1f5d33' : '#0d1f12';
      g.fillRect(0, 0, w, h);
      g.fillStyle = solved ? '#ecffe6' : '#7dff9b';
      g.textAlign = 'center';
      g.font = `bold 64px ${FONT}`;
      const text = solved ? '解錠' : (input + '___').slice(0, 3);
      g.fillText(text, w / 2, 88);
    });
  }

  // 分電盤の札（3つの名前）
  function breakerLabels(lit) {
    return canvas(384, 128, (g, w, h) => {
      g.fillStyle = '#3b3b3b';
      g.fillRect(0, 0, w, h);
      const names = ['月見野', '青柳台', '桜ヶ丘'];
      names.forEach((name, i) => {
        const x = 64 + i * 128;
        g.fillStyle = lit[i] ? '#f7b733' : '#777';
        g.fillRect(x - 56, 20, 112, 88);
        g.fillStyle = '#111';
        g.textAlign = 'center';
        g.font = `bold 30px ${FONT}`;
        g.fillText(name, x, 76);
      });
    });
  }

  // 床のタイル
  function floorTiles(base, line) {
    return canvas(256, 256, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = line;
      g.lineWidth = 4;
      g.strokeRect(2, 2, w - 4, h - 4);
      g.fillStyle = 'rgba(255,255,255,0.04)';
      g.fillRect(16, 16, w / 2 - 32, h / 2 - 32);
    });
  }

  // 壁の質感（タイルの目地）
  function wallTiles(base, line) {
    return canvas(256, 256, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = line;
      g.lineWidth = 3;
      for (let y = 0; y <= h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    });
  }

  // 日誌（事務室の机の上。近づいて読む）
  function diary() {
    return canvas(512, 683, (g, w, h) => {
      g.fillStyle = '#f3ecd6';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#2a2a2a';
      g.textAlign = 'left';
      g.font = `bold 40px ${FONT}`;
      g.fillText('日誌（事務室）', 40, 80);
      g.font = `30px ${FONT}`;
      const lines = [
        '・非常シャッターの電源は、路線図で',
        '　米田に近い駅から順に入れる。',
        '・同じ距離の駅は、駅番号の小さい方から。',
        '・入れ間違えると、全部落ちる。',
        '　落ちたら最初からやり直す。',
      ];
      lines.forEach((t, i) => g.fillText(t, 40, 160 + i * 64));
      g.font = `26px ${FONT}`;
      g.fillStyle = '#6a6a6a';
      g.fillText('（ここまで）', 40, h - 50);
    });
  }

  return { diary, routeMap, timetable, notice, sign, clockFace, keypadDisplay, breakerLabels, floorTiles, wallTiles };
})();

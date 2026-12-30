// 行先幕。車体の正面と側面に付く、巻いて切り替わる幕。運転台で「決定」した行先が、どの幕にも同じように出る。
// 1本の幕の絵（上から 終電・M01〜M04・米田）を全部の面で共有し、窓の位置を動かして巻く。

const STATION_SIGN = Object.freeze({
  roman: ['Kawabata', 'Meta Onsen', 'Misaki-koen', 'Shiyakusho-mae'],
  seconds: 0.45, // 1つ分を巻く時間
  // [幅, 高さ, x, y, z, 向き]。車体の中央の、車内の床の高さが原点
  faces: [
    [0.98, 0.25, 9.722, 2.66, 0, Math.PI / 2], [0.98, 0.25, -9.412, 2.66, 0, -Math.PI / 2],
    [0.98, 0.25, -5, 2.42, 1.672, 0], [0.98, 0.25, 5, 2.42, 1.672, 0],
    [0.98, 0.25, -5, 2.42, -1.672, Math.PI], [0.98, 0.25, 5, 2.42, -1.672, Math.PI]
  ]
});

function stationTrainSign() {
  const { THREE } = Metaroom;
  const rows = [['終　電', 'Last Train', ''], ...STATION_LINE_STOPS.map(({ no, name }, k) => [`${name} 行き`, STATION_SIGN.roman[k], no]), ['米田 行き', 'Meta', '']];
  const W = 1024, H = 256;
  const map = stationCanvasTexture((g) => rows.forEach(([name, roman, no], k) => {
    const y = k * H;
    g.fillStyle = '#16233f'; g.fillRect(0, y, W, H);
    g.fillStyle = '#0a1120'; g.fillRect(0, y, W, 5); g.fillRect(0, y + H - 5, W, 5); // 幕の継ぎ目
    g.textBaseline = 'middle'; g.textAlign = 'center';
    const middle = no ? W / 2 + 90 : W / 2;
    g.fillStyle = no ? '#ffffff' : '#ffc55c'; g.font = `700 ${name.length > 6 ? 116 : 132}px sans-serif`; g.fillText(name, middle, y + 102, no ? 780 : 940);
    g.fillStyle = '#d8dfeb'; g.font = '600 46px sans-serif'; g.fillText(roman, middle, y + 208);
    if (!no) return;
    g.fillStyle = '#d5482c'; g.beginPath(); g.arc(112, y + H / 2, 88, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.font = '700 74px sans-serif'; g.fillText(no, 112, y + H / 2 + 5);
  }), W, W, H * rows.length);
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.y = 1 / rows.length;
  const cloth = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.75, roughness: 0.6 });
  const frame = new THREE.MeshStandardMaterial({ color: 0x24272a, roughness: 0.5, metalness: 0.5 });

  const group = new THREE.Group();
  for (const [w, h, x, y, z, yaw] of STATION_SIGN.faces) {
    const face = new THREE.Group();
    face.position.set(x, y, z);
    face.rotation.y = yaw;
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, h), cloth);
    sheet.position.z = 0.004;
    face.add(sheet);
    for (const [fw, fh, fx, fy] of [[w + 0.06, 0.03, 0, h / 2 + 0.012], [w + 0.06, 0.03, 0, -h / 2 - 0.012], [0.03, h, w / 2 + 0.015, 0], [0.03, h, -w / 2 - 0.015, 0]]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.04), frame);
      bar.position.set(fx, fy, 0);
      face.add(bar);
    }
    group.add(face);
  }

  let at = null; // 今、窓に出ている所（0 が終電、1〜4 が M01〜M04、5 が米田）
  return {
    group,
    // chosen は選んだ行先（0〜3、米田は4。まだなら null）。巻き始めたときに true を返す
    show(chosen, dt) {
      const goal = chosen === null ? 0 : chosen + 1, before = at;
      at ??= goal; // 途中から見る人には、巻き終わった幕を見せる
      const started = Number.isInteger(at) && at !== goal;
      const step = dt / STATION_SIGN.seconds;
      at = at < goal ? Math.min(goal, at + step) : Math.max(goal, at - step);
      if (at !== before) map.offset.y = 1 - (at + 1) / rows.length;
      return started;
    }
  };
}

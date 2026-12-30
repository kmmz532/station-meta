// 発車標。種別と行先は運転台の設定、下の行は電車の様子に従う。どの駅も、同じ表示を使う。

// stop の駅の表示の絵。電車は status() で、away（いない）・coming（向かっている）・here（停車中）を返す。notes は、その駅だけの案内
function stationDepartureTexture(context, { stop, status, notes = {} }) {
  const amber = '#ffb03a', green = '#7fe06a', map = stationCanvasTexture(() => {}, 768, 1.9, 0.55);
  const texts = { away: '電車は、呼び出しのボタンでまいります', coming: 'まもなく、電車がまいります', here: '発車まで、車内でお待ちください', ...notes };
  const undecided = { kind: '終電', led: amber, name: '行先は車内で決定' };
  let shown = null;
  context.hooks.on('frame', () => {
    const now = status();
    if (!now) return;
    const next = stationDeparture(context.entities.get('train.destination'), stop) ?? undecided;
    const key = [next.kind, next.name, now].join();
    if (key === shown) return;
    shown = key;
    const { width: W, height: H } = map.image, g = map.image.getContext('2d');
    g.fillStyle = '#0c0d0f'; g.fillRect(0, 0, W, H);
    g.fillStyle = STATION_LINE.color; g.fillRect(0, 0, W * 0.09, H);
    stationCityText(g, next.kind, W * 0.13, H * 0.3, H * 0.26, next.led);
    stationCityText(g, next.name, W * 0.36, H * 0.3, H * 0.3, amber, 'left', W * 0.42);
    stationCityText(g, '2両', W * 0.94, H * 0.3, H * 0.22, green, 'right');
    stationCityText(g, now === 'here' && next.last ? '次の行先は、運転台で選べます' : texts[now], W * 0.13, H * 0.74, H * 0.2, green, 'left', W * 0.82);
    map.needsUpdate = true;
  });
  return map;
}

// 天井からつるす、両面の発車標。線路と直角に向ける。spots は中心の位置、top(z) は天井の高さ（どちらも parent の座標）
function stationDepartureBoards(context, parent, spots, top, options) {
  const { THREE } = Metaroom, map = stationDepartureTexture(context, options), items = [];
  const screen = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 1, roughness: 0.4 });
  for (const [x, y, z] of spots) {
    items.push({ size: [0.16, 0.65, 2.0], at: [x, y, z], color: 0x1c1b1b });
    for (const way of [-1, 1]) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.55), screen);
      face.position.set(x + way * 0.085, y, z);
      face.rotation.y = way * Math.PI / 2;
      parent.add(face);
    }
    for (const dz of [-0.6, 0.6]) { const from = y + 0.32, to = top(z + dz); items.push({ size: [0.035, to - from, 0.035], at: [x, (to + from) / 2, z + dz], color: 0x8b8782 }); }
  }
  stationBoxes(parent, items, { roughness: 0.4, metalness: 0.3, emissive: 0x2a2725, emissiveIntensity: 0.5 });
}

// 米田駅の電車の様子
function stationHomeStatus(context) {
  const { phase, leg, stop } = context.entities.get('platform.train')?.state ?? {};
  if (!phase) return null;
  if (phase === 'stopped' || phase === 'leaving') return 'here';
  return phase === 'arriving' || (phase === 'testing' && (leg === 'home' || (leg === 'tour' && stop === STATION_HOME_STOP))) ? 'coming' : phase === 'away' ? 'first' : 'away';
}

// 駅名標。どの駅も同じ割り付けで描く。中央に駅名・かな・ローマ字、路線の色の帯に駅番号、下の左右に隣の駅。
// 路線は、西の端の米田から東へ、STATION_LINE_STOPS の順に並ぶ。

const STATION_BOARD = Object.freeze({ ratio: 1.35 / 4.2, kana: ['かわばた', 'めたおんせん', 'みさきこうえん', 'しやくしょまえ'] });

// stop は STATION_LINE_STOPS の番号（米田は -1）。facing は読む人が向く方角（'north' か 'south'）。隣の駅の左右が決まる
function stationDrawNameBoard(stop, facing) {
  const names = ['米田', ...STATION_LINE_STOPS.map(({ name }) => name)], at = stop + 1;
  const kana = ['めた', ...STATION_BOARD.kana][at], roman = ['Meta', ...STATION_SIGN.roman][at];
  const sides = [names[at - 1], names[at + 1]]; // 西・東
  if (facing === 'south') sides.reverse();
  return (g, W, H) => {
    const text = (value, x, y, size, align = 'center', color = '#17211d', width = 0.6) => {
      g.font = `700 ${Math.round(H * size)}px "Yu Gothic", sans-serif`;
      g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
      g.fillText(value, W * x, H * y, W * width);
    };
    g.fillStyle = '#f7f6f0'; g.fillRect(0, 0, W, H);
    text(names[at].length === 2 ? [...names[at]].join(' ') : names[at], 0.5, 0.27, 0.36);
    text(kana, 0.5, 0.55, 0.1);
    g.fillStyle = STATION_LINE.color; g.fillRect(0, H * 0.67, W, H * 0.13);
    g.fillStyle = STATION_LINE.mark; g.fillRect(W * 0.455, H * 0.65, W * 0.09, H * 0.17);
    if (stop >= 0) text(STATION_LINE_STOPS[stop].no, 0.5, 0.74, 0.125, 'center', '#ffffff', 0.08);
    text(roman, 0.5, 0.91, 0.11, 'center', '#17211d', 0.3);
    text(sides[0] ? `◀ ${sides[0]}` : '終点', 0.03, 0.91, 0.11, 'left', '#17211d', 0.28);
    text(sides[1] ? `${sides[1]} ▶` : '終点', 0.97, 0.91, 0.11, 'right', '#17211d', 0.28);
  };
}

// 絵。駅と向きが同じなら、大きさが違っても1枚を使う
const stationNameMap = (stop, facing) => stationShared(`駅名標${stop}${facing}`, () => stationCanvasTexture(stationDrawNameBoard(stop, facing), 1536, 1, STATION_BOARD.ratio));

// 駅名標の面。原点は板の中央で、+Z が読む側
function stationNameFace(stop, facing, width, glow = 0.45) {
  const { THREE } = Metaroom, height = width * STATION_BOARD.ratio;
  const map = stationNameMap(stop, facing);
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: glow, roughness: 0.4 }));
}

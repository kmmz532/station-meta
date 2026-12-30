// 岬公園駅（M03）。米田駅の東のトンネルを抜けた先の、海辺の小さな無人駅。
// 米田駅とは別の部屋（misaki）とし、group の中の物は、この部屋にいる間だけ表示される。
// 座標は米田駅と続いている。電車は x の位置へ止まる。

const STATION_MISAKI = Object.freeze({
  room: 'misaki',
  x: 330,              // 止まった電車の車体の中央。扉の中心は x 321.94 と 338.06（ホーム側＝南）
  border: 200,         // 部屋が切り替わる位置（トンネルの中）
  mouth: 296,          // トンネルの東の口。ここから東は屋外
  edge: -35.75,        // ホームの線路側（北側）の縁。線路の中心は z -37.6、道床の上面は y -1.1
  platform: { x0: 312, x1: 348, z0: -35.75, z1: -28.5 }, // ホームの範囲。床の上面は y 0
  lighthouse: [352, -96],     // 灯台の [x, z]。海の向こう、北の岬の先
  pattern: ['長', '短', '短', '長', '短'], // 灯台の光り方。返信灯の答え
  box: [330, 0, -29.2],       // 備品箱（返信灯の台）の床の中央。北（-Z）が正面
  lantern: [330, 0.62, -29.25] // 箱の中の、合図灯を置く位置
});

function stationBuildMisaki(context) {
  const { THREE } = Metaroom;
  const group = new THREE.Group();
  group.name = 'misaki';
  context.render.scene.add(group);
  stationMisakiPlatform(context, group);
  stationMisakiSea(context, group);
  stationMisakiBeacon(context, group);
}

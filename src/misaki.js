// 岬公園駅（M03）。米田駅の東のトンネルを抜けた先の、海辺の小さな無人駅。
// 米田駅とは別の部屋（misaki）とし、group の中の物は、この部屋にいる間だけ表示される。
// 座標は米田駅と続いている。電車は x の位置へ止まる。

const STATION_MISAKI = Object.freeze({
  room: 'misaki',
  x: 330,              // 止まった電車の車体の中央。扉の中心は x 321.94 と 338.06（ホーム側＝南）
  border: 200,         // 部屋が切り替わる位置（トンネルの中）
  mouth: 262,          // トンネルの東の口。ここから東は屋外
  cut: 306,            // 掘割（両側の壁の間を走る区間）が終わり、地面の高さになる所
  edge: -35.75,        // ホームの線路側（北側）の縁。線路の中心は z -37.6、道床の上面は y -1.1
  platform: { x0: 312, x1: 348, z0: -35.75, z1: -28.5 }, // ホームの範囲。床の上面は y 0
  lighthouse: [352, -96],     // 灯台の [x, z]。海の向こう、北の岬の先
  pattern: ['長', '短', '短', '長', '短'], // 灯台の光り方。返信灯の答え
  box: [345.4, 0, -34.75],     // 備品箱（返信灯の台）の床の中央。南（ホームの側）が正面。東の扉の先で、止まった電車に灯台が隠れない
  lantern: [345.4, 0.48, -34.7] // 箱の中の棚の、合図灯を置く位置
});

// 位置から決まる部屋
const stationRoomAt = (x) => (x > STATION_MISAKI.border ? STATION_MISAKI.room : 'station');

// 米田駅の線路に人がいるか。ホームの床より低い所にいる人を数える
const stationOnTrack = (world) => world.players.some(({ position: p }) => p && p.y < -0.3 && Math.abs(p.x) < 46 && p.z < -33.6 && p.z > -41.7);

// 米田駅の部屋を登録し、自分の部屋を位置に合わせる。電車に乗っている間は、電車の部屋に従う
function stationBuildRooms(context) {
  context.register('room', 'station', {});
  const wrong = () => {
    const { player } = context, train = context.entities.get('platform.train');
    if (!player || !train) return null;
    const { x } = player.group.position;
    const room = Math.abs(x - train.position.x) < 12 ? train.room : stationRoomAt(x);
    return room && room !== player.rooms.currentId() ? room : null;
  };
  context.hooks.on('player:before-update', () => {
    const room = wrong();
    if (room) context.player.rooms.enter(room);
  }, { active: () => wrong() !== null });
}

function stationBuildMisaki(context) {
  const { THREE } = Metaroom;
  const group = new THREE.Group();
  group.name = 'misaki';
  context.register('room', STATION_MISAKI.room, { group });
  context.render.scene.add(group);
  stationMisakiPlatform(context, group);
  stationMisakiSea(context, group);
  stationMisakiBeacon(context, group);
  return group;
}

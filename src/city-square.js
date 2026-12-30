// 市役所前の広場。地面の高さは0。北に道路、南に市役所があり、四方を建物が囲む。

const STATION_SQUARE = Object.freeze({
  x: [598, 676], z: [-17, 34], // 広場の範囲。西・東の建物の正面と、道路の縁・市役所の正面
  road: [-27, -17], north: -32, // 道路の範囲と、道路の北の建物の正面
  hall: { x: 637, z: 34, width: 44 } // 市役所の正面の中央と幅
});

function stationBuildCitySquare(context, city) {
  const { THREE } = Metaroom, o = context.objects;
  const plaza = new THREE.Group(); // 地上の物。地下では見えないため、階段を上がるときだけ描く
  plaza.name = 'plaza';
  city.add(plaza);
  const { hole, x: exitX, width } = STATION_CITY_EXIT, half = width / 2;
  for (const [x0, x1, z0, z1] of [[540, exitX - half, -60, 60], [exitX + half, 734, -60, 60], [exitX - half, exitX + half, -60, hole[0]], [exitX - half, exitX + half, hole[1], 60]])
    o.addBox({ size: [x1 - x0, 0.2, z1 - z0], position: [(x0 + x1) / 2, -0.1, (z0 + z1) / 2], surface: 'floorTile', color: 0xb9b3a6, parent: plaza });
  stationBuildCityHall(context, plaza);
  const show = () => {
    const { x = 0, y = 0, z = 0 } = context.player?.group.position ?? {};
    plaza.visible = x > STATION_CITY.border && (y > -8 || z > -30.6);
  };
  context.hooks.on('simulation:tick', show);
  show();
}

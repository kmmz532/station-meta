// 地上の駅前。地下通路の階段を上がった所にある。夜明けの空は daylight プラグインで出す。

function stationBuildOutside(context) {
  const o = context.objects;
  // 地面（見た目だけの板。床の高さより下）
  o.addFloor({ size: [220, 220], position: [-30, -0.03, -50], surface: 'asphalt', color: 0x4b4d52 });
  // 駅前の広場。階段の上端（床より3.0 m上）と同じ高さ
  o.addBox({ size: [50, 3, 40], position: [-42, 1.5, -52.6], surface: 'concrete', color: 0xb9b6ad });
  // 広場の縁の石（歩道の段）
  o.addBox({ size: [50, 0.12, 0.8], position: [-42, 3.06, -32.2], surface: 'concrete', color: 0xd8d4c9 });
  // 駅舎（広場の北側。正面は南を向く）
  o.addBox({ size: [44, 9, 8], position: [-42, 7.5, -76.6], surface: 'plaster', color: 0xe6dfd0 });
  // 街路樹（広場の縁に4本）
  [-24, -36, -48, -60].forEach((x) => {
    o.addCylinder({ radius: 0.18, height: 2.4, position: [x, 4.2, -36.2], surface: 'concrete', color: 0x6a6258 });
    o.addSphere({ radius: 1.4, position: [x, 6.2, -36.2], color: 0x5f8a4e });
  });
  return null;
}

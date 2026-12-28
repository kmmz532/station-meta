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

  // 掲示板（自立。前後に貼り紙ができる板）
  o.addBox({ size: [0.9, 1.1, 0.04], position: [-1.8, 1.45, 3.1], surface: 'wood', color: 0xc1a072 });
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

// コンコースと、その東西の4部屋（駅員室・機械室・忘れ物取扱所・放送室）。
// 北はホーム、南は切符売場とつながる。東西の部屋は、コンコースの壁を共有して並べる。

function stationBuildConcourse(context, platform) {
  const o = context.objects;
  const { concourseHeight, doorHeight } = STATION_SIZE;
  const concourse = o.addRoom({
    size: [14, 16],
    height: concourseHeight,
    beside: { room: platform, side: 'south', at: 0 },
    floor: 'floorTile',
    wall: 'plaster',
    ceiling: 'ceiling',
    openings: {
      south: [{ at: 0, width: 2.4, height: doorHeight }], // 改札（札の扉は後の段階）
      east: [
        { at: 5, width: 1.6, height: 2.2 },  // 駅員室（東・南寄り）
        { at: -5, width: 1.6, height: 2.2 }  // 機械室（東・北寄り）
      ],
      west: [
        { at: 5, width: 1.6, height: 2.2 },  // 忘れ物取扱所（西・南寄り）
        { at: -5, width: 1.6, height: 2.2 }  // 放送室（西・北寄り）
      ]
    }
  });
  // 天井の照明（2列）と、柱（点検表の掲示柱は後の段階で付ける）
  [-4.5, 0, 4.5].forEach((dx) => {
    [-22, -16, -10.8].forEach((z) => stationLamp(context, [dx, concourseHeight, z], { intensity: 1, distance: 9, light: dx === 0 }));
  });
  o.addCylinder({ radius: 0.28, height: concourseHeight, position: [-4.5, concourseHeight / 2, -21], color: 0xd9d6cd, surface: 'plaster' });
  o.addCylinder({ radius: 0.28, height: concourseHeight, position: [4.5, concourseHeight / 2, -15.4], color: 0xd9d6cd, surface: 'plaster' });
  return concourse;
}

// 4つの部屋。6 × 6 m、天井は3.0 m。北と南の列を、コンコースの東西に並べる
function stationBuildSideRooms(context, concourse) {
  const o = context.objects;
  const { sideHeight, doorHeight } = STATION_SIZE;
  const rooms = {};
  const side = (name, sideName, at, depth = 6) => {
    const room = o.addRoom({
      size: [6, depth],
      height: sideHeight,
      beside: { room: concourse, side: sideName, at },
      floor: 'floorTile',
      wall: 'plaster',
      ceiling: 'ceiling'
    });
    stationLamp(context, [room.position[0] + (sideName === 'east' ? 0.6 : -0.6), sideHeight, room.position[2]], { size: [1.0, 0.05, 0.3], intensity: 0.8, distance: 6 });
    rooms[name] = room;
    return room;
  };
  side('staff', 'east', 5);        // 駅員室
  side('machine', 'east', -4.9, 5.8);     // 機械室（北の壁を、ホームの壁と重ねない）
  side('lost', 'west', 5);         // 忘れ物取扱所
  side('broadcast', 'west', -4.9, 5.8);   // 放送室（同上）
  return rooms;
}

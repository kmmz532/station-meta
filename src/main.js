// 組み立ては yield の所で区切り、間で画面を更新する。時間のかかる区域は、その中でも区切る（yield*）。
// 米田駅のプラグイン。区域ごとのファイルを、beside の順（広い部屋から）に呼び出す。
function pluginStation() {
  return {
    id: 'station',
    requires: ['daylight', 'multiplayer'],
    *setup(context) {
      stationBuildRooms(context);
      yield;
      const platform = stationBuildPlatform(context);
      yield;
      yield* stationBuildPassingStations(context);
      yield;
      stationBuildPlatformDecor(context);
      yield;
      stationBuildTunnel(context);
      yield;
      stationBuildTrain(context);
      yield;
      stationBuildOverheadLine(context);
      yield;
      stationBuildTrainDestination(context);
      yield;
      stationBuildTrainTrial(context);
      yield;
      stationBuildPlatformSignal(context);
      yield;
      stationBuildExitPictures(context);
      yield;
      stationBuildTunnelArrows(context);
      yield;
      const concourse = stationBuildConcourse(context, platform);
      yield;
      const rooms = stationBuildSideRooms(context, concourse);
      yield;
      stationBuildStaffRoom(context, rooms.staff);
      yield;
      stationBuildSignalBoard(context);
      yield;
      stationBuildMachineRoom(context, rooms.machine, concourse);
      yield;
      stationBuildLostRoom(context, rooms.lost);
      yield;
      stationBuildBroadcastRoom(context, rooms.broadcast, concourse);
      yield;
      stationBuildConcourseDecor(context, concourse);
      yield;
      stationBuildConcourseWalls(context);
      yield;
      const ticket = stationBuildTicket(context, concourse);
      yield;
      const waiting = stationBuildWaiting(context, ticket);
      yield;
      stationWaitingTrim(context);
      yield;
      stationBuildClockAndDoor(context);
      yield;
      stationBuildWaitingArt(context);
      yield;
      stationBuildWaitingProps(context);
      yield;
      stationTicketRoomDecor(context);
      yield;
      stationBuildTicketMachines(context);
      yield;
      stationBuildOutside(context);
      yield;
      stationBuildEnding(context);
      yield;
      const misaki = stationBuildMisaki(context);
      yield;
      stationBuildStamps(context);
      yield;
      stationBuildCallPosts(context);
      yield;
      stationBuildStopGates(context);
      yield;
      stationBuildPhones(context, misaki);
      yield;
      stationBuildRestart(context);
      yield;
      context.render.scene.add(context.plugin('daylight').createSky({ radius: 110 }));
      yield;
      stationBuildNight(context);
      yield;
      stationStartSaving(context); // すべての物を置いた後
    }
  };
}

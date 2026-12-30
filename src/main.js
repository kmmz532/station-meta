// 米田駅のプラグイン。区域ごとのファイルを、beside の順（広い部屋から）に呼び出す。
function pluginStation() {
  return {
    id: 'station',
    requires: ['daylight', 'multiplayer'],
    setup(context) {
      stationBuildRooms(context);
      const platform = stationBuildPlatform(context);
      stationBuildPassingStations(context);
      stationBuildPlatformDecor(context);
      stationBuildTunnel(context);
      stationBuildTrain(context);
      stationBuildOverheadLine(context);
      stationBuildTrainDestination(context);
      stationBuildTrainTrial(context);
      stationBuildPlatformSignal(context);
      stationBuildExitPictures(context);
      stationBuildTunnelArrows(context);
      const concourse = stationBuildConcourse(context, platform);
      const rooms = stationBuildSideRooms(context, concourse);
      stationBuildStaffRoom(context, rooms.staff);
      stationBuildSignalBoard(context);
      stationBuildMachineRoom(context, rooms.machine, concourse);
      stationBuildLostRoom(context, rooms.lost);
      stationBuildBroadcastRoom(context, rooms.broadcast, concourse);
      stationBuildConcourseDecor(context, concourse);
      stationBuildConcourseWalls(context);
      const ticket = stationBuildTicket(context, concourse);
      const waiting = stationBuildWaiting(context, ticket);
      stationWaitingTrim(context);
      stationBuildClockAndDoor(context);
      stationBuildWaitingArt(context);
      stationBuildWaitingProps(context);
      stationTicketRoomDecor(context);
      stationBuildTicketMachines(context);
      stationBuildOutside(context);
      stationBuildEnding(context);
      const misaki = stationBuildMisaki(context);
      stationBuildStamps(context);
      stationBuildCallPosts(context);
      stationBuildStopGates(context);
      stationBuildPhones(context, misaki);
      stationBuildRestart(context);
      context.render.scene.add(context.plugin('daylight').createSky({ radius: 110 }));
      stationBuildNight(context);
      stationStartSaving(context); // すべての物を置いた後
    }
  };
}

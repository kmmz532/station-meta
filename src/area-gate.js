// 待合室と切符売場。待合室の床の中央が原点。切符売場は待合室の北、コンコースの南につながる。

function stationBuildTicket(context, concourse) {
  const o = context.objects;
  const { ticketHeight, doorHeight } = STATION_SIZE;
  const ticket = o.addRoom({
    size: [10, 6],
    height: ticketHeight,
    beside: { room: concourse, side: 'south', at: 0 },
    floor: 'floorTile',
    wall: 'plaster',
    ceiling: 'ceiling',
    openings: {
      south: [{ at: 0, width: 1.6, height: doorHeight }] // 待合室との引き戸（後の段階で扉にする）
    }
  });
  stationLamp(context, [ticket.position[0] - 2, ticketHeight, ticket.position[2]], { intensity: 1.8, distance: 9 });
  stationLamp(context, [ticket.position[0] + 2, ticketHeight, ticket.position[2]], { intensity: 1.8, distance: 9 });
  return ticket;
}

function stationBuildWaiting(context, ticket) {
  const o = context.objects;
  const { waitingHeight } = STATION_SIZE;
  const waiting = o.addRoom({
    size: [10, 8],
    height: waitingHeight,
    beside: { room: ticket, side: 'south', at: 0 },
    floor: 'floorTile',
    wall: 'wall',
    ceiling: 'ceiling',
    openings: {}
  });
  stationLamp(context, [-2.5, waitingHeight, 0], { color: 0xffc98a, intensity: 4.5, distance: 13 });
  stationLamp(context, [2.5, waitingHeight, 0], { color: 0xffc98a, intensity: 4.5, distance: 13 });
  stationLamp(context, [0, waitingHeight, 1.2], { color: 0xffc98a, intensity: 3.5, distance: 11 });
  return waiting;
}

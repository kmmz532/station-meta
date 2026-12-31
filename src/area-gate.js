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
    ceiling: STATION_CEILING,
    openings: {
      south: [{ at: 0, width: 1.6, height: doorHeight }] // 待合室との引き戸（後の段階で扉にする）
    }
  });
  for (const dx of [-2, 2]) stationCeilingLight(context, [ticket.position[0] + dx, ticketHeight, ticket.position[2]], { intensity: 9, distance: 13 });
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
    wall: 'plaster', // 切符売場との間の壁と同じ質感にする
    ceiling: STATION_CEILING,
    openings: {}
  });
  for (const x of [-2.5, 2.5]) stationCeilingLight(context, [x, waitingHeight, 0], { color: 0xffd3a0, intensity: 9, distance: 14 });
  return waiting;
}

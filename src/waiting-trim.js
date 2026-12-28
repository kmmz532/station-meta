// 部屋の内装（腰壁・見切り・回り縁）。待合室と切符売場で同じ部品を使う。
// 壁の内側の面から 3〜6 cm 内側に置き、壁と面を重ねない。角は 15 cm（横の壁）と 10 cm（縦の壁）空ける。

function stationWainscotRoom(context, room) {
  const { x0, x1, z0, z1, H, gaps = {} } = room; // gaps: { north: [[a, b]], south: [[a, b]] }。壁に沿った座標で、腰壁を切る所
  const o = context.objects;
  const wainscot = 1.0;
  const inset = 0.06;
  const thick = 0.06;
  const wood = { surface: 'wood', color: 0x7a5234 };
  const cap = { surface: 'wood', color: 0x5b3b22 };
  const crown = { surface: 'plaster', color: 0xf1ece0 };

  // 区間から gap を引く
  const cut = (from, to, list = []) => list.reduce((segs, [ga, gb]) => segs.flatMap(([a, b]) => {
    if (gb <= a || ga >= b) return [[a, b]];
    const out = [];
    if (ga > a) out.push([a, ga]);
    if (gb < b) out.push([gb, b]);
    return out;
  }), [[from, to]]);

  const alongX = (line, list, name) => cut(x0 + 0.15, x1 - 0.15, list).forEach(([a, b]) => {
    if (b - a < 0.01) return;
    const len = b - a, mid = (a + b) / 2;
    o.addBox({ size: [len, wainscot, thick], position: [mid, wainscot / 2, line], ...wood });
    o.addBox({ size: [len, 0.05, thick + 0.04], position: [mid, wainscot + 0.025, line], ...cap });
    return name;
  });
  const alongZ = (line, list) => cut(z0 + 0.1, z1 - 0.1, list).forEach(([a, b]) => {
    if (b - a < 0.01) return;
    const len = b - a, mid = (a + b) / 2;
    o.addBox({ size: [thick, wainscot, len], position: [line, wainscot / 2, mid], ...wood });
    o.addBox({ size: [thick + 0.04, 0.05, len], position: [line, wainscot + 0.025, mid], ...cap });
  });
  alongX(z0 + inset, gaps.north, 'north');
  alongX(z1 - inset, gaps.south, 'south');
  alongZ(x0 + inset, gaps.west);
  alongZ(x1 - inset, gaps.east);

  // 回り縁（天井と壁の境目）
  const cr = 0.14, cy = H - cr / 2, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  o.addBox({ size: [w - 0.12, cr, 0.08], position: [cx, cy, z0 + 0.05], ...crown });
  o.addBox({ size: [w - 0.12, cr, 0.08], position: [cx, cy, z1 - 0.05], ...crown });
  o.addBox({ size: [0.08, cr, d - 0.12], position: [x0 + 0.05, cy, cz], ...crown });
  o.addBox({ size: [0.08, cr, d - 0.12], position: [x1 - 0.05, cy, cz], ...crown });
}

function stationWaitingTrim(context) {
  stationWainscotRoom(context, { x0: -5, x1: 5, z0: -4, z1: 4, H: STATION_SIZE.waitingHeight, gaps: { north: [[-1.0, 1.0]] } });
}

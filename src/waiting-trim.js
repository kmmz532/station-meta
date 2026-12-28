// 待合室の内装。下1 mは木の腰壁、上は漆喰。幅木・腰壁の見切り・回り縁を付ける。
// 壁の内側の面（x ±5、z -4 と +4）から 3 cm 内側に置き、壁と面を重ねない。

function stationWaitingTrim(context) {
  const o = context.objects;
  const H = STATION_SIZE.waitingHeight;
  const wainscot = 1.0;
  const inset = 0.06; // 壁から内側へのずれ（中心）
  const thick = 0.06;
  const wood = { surface: 'wood', color: 0x7a5234 };
  const cap = { surface: 'wood', color: 0x5b3b22 };
  const crown = { surface: 'plaster', color: 0xf1ece0 };

  // 腰壁（南の窓の所、北の引き戸の所は切る）
  const runs = [
    // [axis, line, from, to]。axis 'x' は z=line の壁に沿う、'z' は x=line の壁に沿う
    ['x', -4 + inset, -4.85, -1.0, 'north'], ['x', -4 + inset, 1.0, 4.85, 'north'],
    ['x', 4 - inset, -4.85, -1.2, 'south'], ['x', 4 - inset, 1.2, 4.85, 'south'],
    ['z', -5 + inset, -3.9, 3.9, 'west'],
    ['z', 5 - inset, -3.9, 3.9, 'east']
  ];
  runs.forEach(([axis, line, from, to]) => {
    const len = to - from, mid = (from + to) / 2;
    if (len <= 0.01) return;
    if (axis === 'x') {
      o.addBox({ size: [len, wainscot, thick], position: [mid, wainscot / 2, line], ...wood });
      o.addBox({ size: [len, 0.05, thick + 0.04], position: [mid, wainscot + 0.025, line], ...cap });
    } else {
      o.addBox({ size: [thick, wainscot, len], position: [line, wainscot / 2, mid], ...wood });
      o.addBox({ size: [thick + 0.04, 0.05, len], position: [line, wainscot + 0.025, mid], ...cap });
    }
  });

  // 回り縁（天井と壁の境目）。壁と天井に接する
  const cr = 0.14, cy = H - cr / 2;
  o.addBox({ size: [10 - 0.12, cr, 0.08], position: [0, cy, -4 + 0.05], ...crown });
  o.addBox({ size: [10 - 0.12, cr, 0.08], position: [0, cy, 4 - 0.05], ...crown });
  o.addBox({ size: [0.08, cr, 8 - 0.12], position: [-5 + 0.05, cy, 0], ...crown });
  o.addBox({ size: [0.08, cr, 8 - 0.12], position: [5 - 0.05, cy, 0], ...crown });
}

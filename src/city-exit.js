// 市役所前駅の出口。ホームの奥の壁から、通路と階段で地上の広場へ上がる。

const STATION_CITY_EXIT = Object.freeze({
  x: STATION_CITY.x - 3.1, // 通路の中央
  width: 2.4,
  height: 2.6,     // 通路と階段の天井の高さ
  start: -28,      // 階段の下の端の z。ここから南（+Z）へ上る
  steps: [38, 37], // 踊り場の手前と先の段数
  rise: 0.12, run: 0.28,
  landing: 1.5,    // 踊り場の奥行き
  hole: [-12, -5.5] // 地面の穴の z の範囲。南の端が、地上への出口
});

function stationBuildCityExit(_context, _city) {}

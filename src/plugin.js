// 駅の脱出ゲームの本体。配置・仕掛け・演出の3つに分けて組み立てる。
function pluginStation() {
  return {
    id: 'station',
    setup(context) {
      const api = { sound: stationSound(), lights: [] };
      stationLayout(context, api);
      const puzzles = stationPuzzles(context, api);
      stationStory(context, api);
      return puzzles;
    }
  };
}

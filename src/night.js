// 夜の屋外。空・月・全体の暗さ・街灯の光を、米田駅の駅前、岬公園駅、市役所前の広場で共に使う。
// 時刻は夜中の 1:10 に始まり、実際の速さで進む（stationNow を daylight プラグインと市役所の時計が読む）。

const STATION_CLOCK = { minutes: 70 }; // 今の時刻。0時からの分
const stationNow = () => new Date(2026, 11, 28, 0, Math.floor(STATION_CLOCK.minutes));

// 場所ごとの、月の [位置, 光を向ける先]
const STATION_MOONS = Object.freeze({
  station: [[-150, 82, -96], [-40, STATION_SURFACE.top, -52]],
  misaki: [[278, 39, -121], [330, 0, -60]], // 海の上の、灯台の左
  city: [[694, 82, -104], [637, 0, 20]]     // 市役所の正面（北向き）に当てる
});

// いる場所の名前と、屋外にいる度合い（0〜1）。地下の駅の明るさとは、階段とトンネルの中で少しずつ入れ替える
function stationOutdoors({ x = 0, y = 0 } = {}) {
  const { smoothstep } = Metaroom.THREE.MathUtils;
  if (x > STATION_CITY.border) return { place: 'city', amount: smoothstep(y, -5, -1) };
  if (x > STATION_MISAKI.border) return { place: 'misaki', amount: smoothstep(x, 205, 245) * (1 - smoothstep(x, 410, 470)) };
  return { place: 'station', amount: smoothstep(y, 1.5, 3.8) };
}

function stationBuildNight(context) {
  const { THREE } = Metaroom, { smoothstep } = THREE.MathUtils, { scene } = context.render;
  const sky = stationNightSky(context), shade = stationNightAmbient(context), lamps = stationLampLights(context);
  const moon = new THREE.DirectionalLight(0x9fbcff, 0);
  scene.add(moon, moon.target);
  const apply = () => {
    const at = context.player?.group.position ?? {}, { x = 0 } = at, { place, amount } = stationOutdoors(at);
    const [from, target] = STATION_MOONS[place];
    moon.position.set(...from);
    moon.target.position.set(...target);
    // 岬公園では、トンネルの口を出てから強める。手前の地下駅には当てない
    moon.intensity = 0.45 * (place === 'misaki' ? smoothstep(x, STATION_MISAKI.mouth + 3, 286) * (1 - smoothstep(x, 380, STATION_CITY.mouth)) : amount);
    shade(amount);
    sky(amount, from);
    lamps(at, amount);
  };
  context.hooks.on('simulation:tick', (dt = 0) => { STATION_CLOCK.minutes += dt / 60; });
  context.hooks.on('frame', apply, { active: () => false });
  apply();
}

// 全体を照らす光（本体の app.lights）を、暗い青にする。amount は 0（元のまま）〜1（夜の屋外）
function stationNightAmbient(context) {
  const { THREE } = Metaroom, { hemisphere, directional } = context.render.lights;
  const looks = [[hemisphere, 'color', 0x86a6f0], [hemisphere, 'groundColor', 0x2c3a58], [directional, 'color', 0x9fbcff]]
    .map(([light, key, night]) => ({ color: light[key], day: light[key].clone(), night: new THREE.Color(night) }));
  const levels = [[hemisphere, 0.2], [directional, 0.1]].map(([light, night]) => ({ light, day: light.intensity, night: light.intensity * night }));
  let last = 0;
  return (amount) => {
    if (amount === last) return;
    last = amount;
    for (const { color, day, night } of looks) color.lerpColors(day, night, amount);
    for (const { light, day, night } of levels) light.intensity = day + (night - day) * amount;
  };
}

// 街灯の光。灯は多いため、近い4本だけを光源で照らす。入れ替わる灯は、明るさが0になってから移る
const STATION_LAMP_PLACES = []; // 灯の [x, y, z]。街灯を立てる関数が加える
function stationLampLights(context) {
  const { THREE } = Metaroom;
  const lights = Array.from({ length: 4 }, () => {
    const light = new THREE.PointLight(0xffd9a0, 0, 20, 1.3);
    context.render.scene.add(light);
    return light;
  });
  return ({ x = 0, y = 0, z = 0 }, amount) => {
    if (!amount) { for (const light of lights) light.intensity = 0; return; }
    const near = STATION_LAMP_PLACES.map((at) => ({ at, far: Math.hypot(at[0] - x, at[1] - y, at[2] - z) })).sort((a, b) => a.far - b.far);
    const edge = near[lights.length]?.far ?? Infinity, shown = near.slice(0, lights.length);
    for (const light of lights) light.lamp = shown.some(({ at }) => at === light.lamp) ? light.lamp : null;
    for (const { at, far } of shown) {
      const light = lights.find(({ lamp }) => lamp === at) ?? lights.find(({ lamp }) => !lamp);
      light.lamp = at;
      light.position.set(...at);
      light.intensity = 16 * amount * Math.min(1, (edge - far) / 4);
    }
  };
}

// 夜空。daylight プラグインの空を暗くする膜・明るい星・月。月のにじみは、灯台の光より弱くする。更新する関数 (屋外の度合い, 月の位置) を返す
function stationNightSky(context) {
  const { THREE } = Metaroom, { scene } = context.render;
  // カメラを中心に、いちばん奥へ描く
  const far = 'vec4 p = projectionMatrix * vec4((modelViewMatrix * vec4(position, 0.0)).xyz, 1.0); p.z = p.w * 0.9999; gl_Position = p;';
  const amount = { value: 0 };
  const layer = (Type, geometry, order, vertexShader, fragmentShader, extra) => {
    const object = new Type(geometry, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { amount }, vertexShader, fragmentShader, ...extra }));
    object.renderOrder = order;
    object.frustumCulled = false;
    scene.add(object);
    return object;
  };
  const veil = layer(THREE.Mesh, new THREE.SphereGeometry(100, 32, 20), -99, `varying vec3 way; void main() { way = position; ${far} }`,
    'varying vec3 way; uniform float amount; void main() { float h = normalize(way).y; gl_FragColor = vec4(mix(vec3(0.012, 0.022, 0.05), vec3(0.002, 0.004, 0.012), smoothstep(0.0, 0.5, h)), amount * 0.82); }', { side: THREE.BackSide });
  const count = 420, at = new Float32Array(count * 3), size = new Float32Array(count);
  for (let k = 0; k < count; k += 1) { // 決まった並びで、空の全体へ散らす
    const y = 0.05 + 0.93 * ((k * 0.7548777) % 1), turn = Math.PI * 2 * ((k * 0.5698403) % 1), ring = Math.sqrt(1 - y * y);
    at.set([ring * Math.cos(turn) * 100, y * 100, ring * Math.sin(turn) * 100], k * 3);
    size[k] = 1 + 2.4 * ((k * 0.3819) % 1) ** 5;
  }
  const points = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(at, 3)).setAttribute('size', new THREE.BufferAttribute(size, 1));
  const stars = layer(THREE.Points, points, -98, `attribute float size; varying float bright; void main() { bright = size; ${far} gl_PointSize = size * 1.5; }`,
    'varying float bright; uniform float amount; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(0.8, 0.88, 1.0, amount * (1.0 - r * r) * min(1.0, 0.3 + bright * 0.25)); }');

  const map = stationCanvasTexture((g, W, H) => {
    const glow = g.createRadialGradient(W / 2, H / 2, W * 0.1, W / 2, H / 2, W / 2);
    glow.addColorStop(0, 'rgba(170,195,255,0.4)');
    glow.addColorStop(0.35, 'rgba(120,150,225,0.12)');
    glow.addColorStop(1, 'rgba(90,120,200,0)');
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    g.beginPath(); g.arc(W / 2, H / 2, W * 0.11, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#f3f1e4'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(150,156,170,0.4)';
    for (const [x, y, r] of [[-0.04, -0.035, 0.04], [0.025, -0.05, 0.026], [0.045, 0.01, 0.03], [-0.02, 0.035, 0.022], [-0.065, 0.02, 0.018]]) { g.beginPath(); g.arc(W * (0.5 + x), H * (0.5 + y), W * r, 0, Math.PI * 2); g.fill(); }
  }, 512, 1, 1);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
  moon.renderOrder = -97;
  moon.scale.setScalar(26);
  scene.add(moon);
  return (night, at) => {
    amount.value = moon.material.opacity = night;
    moon.position.set(...at);
    veil.visible = stars.visible = moon.visible = night > 0.01;
  };
}

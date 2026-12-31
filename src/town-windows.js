// 街の建物の、明かりのついた窓。奥の部屋を、見る向きに合わせて窓の面に描く。
// 部屋の形は作らず、視線が箱の内側のどこに当たるかを画素ごとに求める。描画の回数は増えない。
// 窓の並びは town.js の stationFacades と同じ寸法を使う（幅 11 m、1階あたり 3.1 m、1つの階に5つ）。

const STATION_ROOM_SHADER = /* glsl */`
uniform vec3 roomFacade; // 建物の番号、階の数、パン屋なら1
uniform vec2 roomSize;   // 正面の幅と高さ（m）
float roomDraw = 0.0;

// 箱の内側に当たる所。xy は正面と同じ座標、z は奥への距離。w は当たった面（0 奥、1 横、2 天井、3 床）
vec4 roomHit(vec2 p, vec3 ray, vec4 box, float depth) {
  vec2 wall = vec2(ray.x > 0.0 ? box.z : box.x, ray.y > 0.0 ? box.w : box.y);
  vec2 far = (wall - p) / (sign(ray.xy) * max(abs(ray.xy), 1e-4));
  float back = depth / max(ray.z, 1e-4), t = min(back, min(far.x, far.y));
  return vec4(p + ray.xy * t, ray.z * t, t == back ? 0.0 : t == far.x ? 1.0 : ray.y > 0.0 ? 2.0 : 3.0);
}

float roomBox(vec2 p, vec2 center, vec2 size) { vec2 d = abs(p - center) - size * 0.5; return step(max(d.x, d.y), 0.0); }

// 上の階の部屋。壁紙・腰壁・額・棚・天井の明かり・窓の脇のカーテン
vec3 roomUpstairs(vec2 p, vec3 ray, vec2 corner, float seed) {
  vec2 size = vec2(1.43, 1.6), local = p - corner;
  vec4 hit = roomHit(local, ray, vec4(-0.5, -0.75, size.x + 0.5, size.y + 0.15), 2.6);
  vec3 paper = mix(vec3(0.80, 0.56, 0.32), vec3(0.72, 0.60, 0.42), fract(seed * 0.37));
  vec3 color = paper;
  if (hit.w < 0.5) {
    float side = fract(seed * 0.61) > 0.5 ? 0.35 : 1.05;
    color = mix(color, vec3(0.36, 0.20, 0.10), step(hit.y, 0.05));
    color = mix(color, vec3(0.22, 0.12, 0.07), roomBox(hit.xy, vec2(side, 1.0), vec2(0.52, 0.42)));
    color = mix(color, vec3(0.42, 0.55, 0.52), roomBox(hit.xy, vec2(side, 1.0), vec2(0.42, 0.32)));
    float shelf = roomBox(hit.xy, vec2(1.45 - side, 0.35), vec2(0.62, 1.5));
    float book = floor(hit.x * 17.0), row = fract((hit.y + 0.4) / 0.37);
    vec3 spines = mix(vec3(0.45, 0.16, 0.10), vec3(0.18, 0.30, 0.34), fract(book * 0.618 + floor((hit.y + 0.4) / 0.37) * 0.31));
    color = mix(color, row < 0.14 || row > 0.86 ? vec3(0.26, 0.14, 0.07) : spines, shelf);
  } else if (hit.w > 2.5) color = vec3(0.34, 0.20, 0.11);
  else if (hit.w > 1.5) color = vec3(0.92, 0.76, 0.52);
  vec3 lamp = vec3(size.x * 0.5, size.y - 0.1, 1.2);
  float away = distance(hit.xyz, lamp);
  color *= 0.35 + 1.0 / (0.7 + away * away * 0.9);
  if (hit.w > 1.5 && hit.w < 2.5) color = mix(color, vec3(1.6, 1.35, 0.95), smoothstep(0.24, 0.2, away));
  float edge = min(local.x, size.x - local.x), wide = 0.16 + 0.14 * fract(seed * 0.83);
  float fold = 0.72 + 0.28 * sin(local.x * 62.0);
  return mix(color, mix(vec3(0.56, 0.36, 0.20), vec3(0.34, 0.42, 0.36), step(0.5, fract(seed * 0.29))) * fold, step(edge, wide));
}

// パン屋。奥の壁の棚は正面の絵から取り、手前に台と、天井の明かりを置く
vec3 roomBakery(vec2 p, vec3 ray, vec2 dx, vec2 dy) {
  vec4 box = vec4(0.08 * roomSize.x, 0.5, 0.58 * roomSize.x, 2.2);
  vec4 hit = roomHit(p, ray, box, 0.9);
  vec3 color = hit.w < 0.5 ? textureGrad(map, clamp(hit.xy, box.xy + 0.03, box.zw - 0.03) / roomSize, dx, dy).rgb
    : hit.w < 1.5 ? vec3(0.78, 0.52, 0.28) : hit.w < 2.5 ? vec3(0.95, 0.78, 0.52) : vec3(0.40, 0.23, 0.12);
  float spots = abs(fract(hit.x / 1.1) - 0.5) * 1.1;
  if (hit.w > 1.5 && hit.w < 2.5) color = mix(color, vec3(1.7, 1.45, 1.0), smoothstep(0.13, 0.1, length(vec2(spots, hit.z - 0.45))));
  if (hit.w < 0.5) color *= 0.8 + 0.5 * exp(-spots * spots * 9.0) * smoothstep(0.5, 2.2, hit.y);
  return color;
}

vec3 roomColor() {
  vec2 p = vMapUv * roomSize, dx = dFdx(vMapUv), dy = dFdy(vMapUv);
  vec3 out3 = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz), look = normalize((vec4(-vViewPosition, 0.0) * viewMatrix).xyz);
  vec3 ray = vec3(dot(look, cross(vec3(0.0, 1.0, 0.0), out3)), look.y, max(-dot(look, out3), 0.02));
  if (roomFacade.z > 0.5 && vMapUv.x > 0.08 && vMapUv.x < 0.58 && p.y > 0.5 && p.y < 2.2) { roomDraw = 1.0; return roomBakery(p, ray, dx, dy); }
  float k = floor((vMapUv.x - 0.07) / 0.18), storey = floor((p.y - 0.9) / 3.1);
  vec2 corner = vec2((0.07 + k * 0.18) * roomSize.x, storey * 3.1 + 0.9), local = p - corner;
  if (storey < 1.0 || storey >= roomFacade.y || k < 0.0 || k > 4.0 || local.x > 0.13 * roomSize.x || local.y > 1.6) return vec3(0.0);
  float seed = roomFacade.x * 7.0 + storey * 5.0 + k * 3.0;
  if (mod(seed, 4.0) > 0.5 || abs(local.x - 0.065 * roomSize.x) < 0.045) return vec3(0.0); // 明かりのない窓と、中央の桟
  roomDraw = 1.0;
  return roomUpstairs(p, ray, corner, seed + storey);
}
`;

function stationRoomWindows(material, { kind, floors, width, height, bakery }) {
  const { THREE } = Metaroom;
  const uniforms = { roomFacade: { value: new THREE.Vector3(kind, floors, bakery ? 1 : 0) }, roomSize: { value: new THREE.Vector2(width, height) } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${STATION_ROOM_SHADER}\nvoid main() {`)
      .replace('#include <map_fragment>', '#include <map_fragment>\nvec3 roomLight = roomColor();\ndiffuseColor.rgb = mix(diffuseColor.rgb, roomLight * 0.25, roomDraw);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = mix(totalEmissiveRadiance, emissive * roomLight, roomDraw);');
  };
  material.customProgramCacheKey = () => 'station-room-windows';
  return material;
}

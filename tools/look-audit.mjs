// 立つ位置ごとに6方向を描き、壁や床の隙間（何も描かれない所）と、質感のない単色の材質を、広く見える順に出す。
//   node look-audit.mjs <index.html> [場所の名前...]
// 場所は PLACES に書く。窓や屋外の空も隙間として数えるため、空が見える場所では向き（dir）を見て判断する。
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
// state は始める状態、stand は参加者を立たせる位置（後ろのカメラが壁を消さない、広い所）、spots は見る位置
const PLACES = {
  rooms: { state: 'free', stand: [2.5, 0, -18.4], spots: { 待合室: [0, 1.6, 0], 待合室隅: [4, 1.6, 3], 切符売場: [0, 1.6, -7], コンコース南: [2, 1.6, -12], コンコース北: [-2, 1.6, -24.5], 駅員室: [9, 1.6, -12], 忘れ物: [-9, 1.6, -12], 機械室: [9, 1.6, -22], 放送室: [-9, 1.6, -22] } },
  platform: { state: 'free', stand: [-10, 0, -31], spots: { 西: [-24, 1.6, -30], 中: [-8, 1.6, -31], 東: [10, 1.6, -31] } },
  passage: { state: 'free', stand: [8, 0, -43], spots: { 非常口: [8, 1.6, -43.6], 角: [8, 1.6, -46.6], 折り返し: [3, 1.6, -46.6], 階段前: [3, 1.6, -52.6] } },
  train: { state: 'visiting', stand: [330, 0, -31], spots: { '1両目': [328, 1.9, -37.6], '2両目': [312, 1.9, -37.6], 貫通路: [320.3, 1.9, -37.6] } }
};

// ページの中で動かす部分
async function inspect(spots) {
    const T = Metaroom.THREE, scene = app.scene, R = app.renderer, S = 640;
    scene.updateMatrixWorld(true);
    const swaps = [], ids = [null]; // 物ごとに番号の色を付けて描き、画素から物を調べる
    const inPlayer = (o) => { for (let a = o; a; a = a.parent) if (a === player.group) return true; return false; };
    scene.traverse((m) => {
      if (m.isSprite || m.isPoints || m.isLine) { swaps.push([m, 'visible', m.visible]); m.visible = false; return; }
      if (!m.isMesh) return;
      const mats = [].concat(m.material), mat = mats[0];
      if (m.userData.liveBatch || inPlayer(m) || (mat.transparent && !mat.alphaTest) || !mat.visible) { swaps.push([m, 'visible', m.visible]); m.visible = false; return; }
      const n = ids.length; ids.push(m);
      const flat = new T.MeshBasicMaterial({ side: mat.side, fog: false, toneMapped: false, alphaTest: mat.alphaTest });
      flat.color.setRGB((n & 255) / 255, ((n >> 8) & 255) / 255, 1, T.LinearSRGBColorSpace);
      swaps.push([m, 'material', m.material]); m.material = flat;
      m.__mat = mats;
      if (m.instanceColor) { swaps.push([m, 'instanceColor', m.instanceColor]); m.instanceColor = null; }
    });
    const bg = scene.background, fog = scene.fog, env = scene.environment; scene.background = null; scene.fog = null;
    const target = new T.WebGLRenderTarget(S, S, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }), px = new Uint8Array(S * S * 4);
    const cam = new T.PerspectiveCamera(90, 1, 0.03, 400); cam.layers.enableAll();
    const color = new T.Color(); R.getClearColor(color); const alpha = R.getClearAlpha(); R.setClearColor(0, 0);
    const shadow = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false;
    const dirs = [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0.001],[0,-1,0.001]];
    const seen = new Map(), gaps = [];
    for (const [name, p] of spots) for (const d of dirs) {
      cam.position.set(...p); cam.lookAt(p[0] + d[0], p[1] + d[1], p[2] + d[2]); cam.updateMatrixWorld();
      R.setRenderTarget(target); R.clear(); R.render(scene, cam); R.readRenderTargetPixels(target, 0, 0, S, S, px);
      const holes = [];
      for (let i = 0; i < S * S; i++) {
        const blue = px[i * 4 + 2], id = blue ? px[i * 4] + px[i * 4 + 1] * 256 : 0, m = ids[id];
        const sky = m && [].concat(m.__mat)[0].side === T.BackSide && (m.geometry.boundingSphere?.radius ?? 0) * m.matrixWorld.getMaxScaleOnAxis() > 60;
        if (!m || sky) { holes.push(i); continue; }
        const x = ((i % S) + 0.5) / S * 2 - 1, y = (Math.floor(i / S) + 0.5) / S * 2 - 1;
        seen.set(m, (seen.get(m) ?? 0) + (1 + x * x + y * y) ** -1.5);
      }
      // かたまりごとに、向きを返す
      const left = new Set(holes);
      while (left.size) {
        const first = left.values().next().value, queue = [first]; left.delete(first); let sx = 0, sy = 0, n = 0; const near = new Set();
        while (queue.length) { const i = queue.pop(), x = i % S, y = (i / S) | 0; sx += x; sy += y; n++; for (const [a, b] of [[1,0],[-1,0],[0,1],[0,-1]]) { const X = x + a, Y = y + b, j = Y * S + X; if (X < 0 || Y < 0 || X >= S || Y >= S) continue; if (left.has(j)) { left.delete(j); queue.push(j); } else if (px[j * 4 + 2] && near.size < 4) near.add(px[j * 4] + px[j * 4 + 1] * 256); } }
        const v = new T.Vector3((sx / n + 0.5) / S * 2 - 1, (sy / n + 0.5) / S * 2 - 1, 0.5).unproject(cam).sub(cam.position).normalize();
        gaps.push({ at: name, n, dir: v.toArray().map((k) => +k.toFixed(2)), near: [...near].map((k) => ids[k]).filter(Boolean).map((m) => m.getWorldPosition(new T.Vector3()).toArray().map((k) => +k.toFixed(1)).join()) });
      }
    }
    R.setRenderTarget(null); R.setClearColor(color, alpha); R.shadowMap.autoUpdate = shadow; scene.background = bg; scene.fog = fog;
    const plain = new Map(); let all = 0, bare = 0;
    for (const [m, w] of seen) {
      all += w; const mat = m.__mat; if (mat.some((k) => k.map || k.normalMap || k.emissiveMap || k.bumpMap)) continue;
      const k = mat[0]; bare += w;
      const key = `${k.type.replace('Mesh','').replace('Material','')} #${k.color?.getHexString()} r${k.roughness} m${k.metalness} e${k.emissive?.getHexString() ?? ''}`;
      const e = plain.get(key) ?? { w: 0, list: [] }; e.w += w; e.list.push([w, m]); plain.set(key, e);
    }
    const size = (m) => { m.geometry.computeBoundingBox(); return m.geometry.boundingBox.getSize(new T.Vector3()).toArray().map((v) => +v.toFixed(2)).join('x') + (m.isInstancedMesh ? '*' + m.count : ''); };
    const out = { bare: +(bare / all * 100).toFixed(1), plain: [...plain].sort((a, b) => b[1].w - a[1].w).slice(0, 45).map(([k, e]) => `${(e.w / all * 100).toFixed(2)}% ${k} ×${e.list.length} ` + e.list.sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, m]) => `[${m.getWorldPosition(new T.Vector3()).toArray().map((v) => v.toFixed(1))}] ${size(m)}`).join(' / ')), gaps: gaps.sort((a, b) => b.n - a.n).slice(0, 70) };
    for (const [m, k, v] of swaps.reverse()) m[k] = v;
    return out;
}

const [target, ...names] = process.argv.slice(2);
if (!target || names.some((name) => !PLACES[name])) throw new Error(`使い方: node look-audit.mjs <index.html> [${Object.keys(PLACES).join('|')}]...`);
for (const name of names.length ? names : Object.keys(PLACES)) {
  const { state, stand, spots } = PLACES[name];
  const output = execFileSync(process.execPath, [join(here, 'play-world.mjs'), target, `load:${join(here, 'play/state', `${state}.json`)}`, 'wait:2000',
    `eval:(async () => { player.group.position.set(${stand}); app.invalidate(); await new Promise((done) => setTimeout(done, 2500)); return (${inspect})(${JSON.stringify(Object.entries(spots))}); })()`], { encoding: 'utf8', maxBuffer: 1e8, timeout: 110000 });
  const found = JSON.parse(output.match(/→ (\{"bare".*\})$/m)[1]);
  console.log(`\n== ${name}: 質感のない面 ${found.bare}%、隙間 ${found.gaps.length}か所`);
  for (const line of found.plain.slice(0, 12)) console.log(line);
  for (const { at, n, dir, near } of found.gaps.slice(0, 12)) console.log(`隙間 ${at} ${n}画素 dir ${dir} 近くの物 ${near.join(' ; ')}`);
}

// 場面のテクスチャを、メモリの大きい順に一覧にする。1 m あたりの画素数が多すぎる物を探すときに使う。
//   node tools/texture-audit.mjs index.html [表示する件数]
// 同じ絵を別々に作っている物は、最後にまとめて出す。1枚を共有すれば、その分だけ減らせる。
// 1 m 離れて見たとき、画面に映るのはおよそ 900画素/m。手に取らない物は、それより細かくしても見え方は変わらない。
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { withChrome, wait } from './chrome.mjs';

const [page = 'index.html', count = '60'] = process.argv.slice(2);
const url = /^(https?|file):/.test(page) ? page : pathToFileURL(resolve(page)).href;

await withChrome({ url, timeout: 60000, size: [800, 500] }, async ({ evaluate, until, errors }) => {
  await until('起動', () => typeof app !== 'undefined' && typeof player !== 'undefined' && !app.isPreparing());
  await wait(4000);
  const list = await evaluate(() => {
    const { Vector3 } = Metaroom.THREE;
    // 面の広さと、UV の広さの比から、1 m に並ぶ画素の数を求める
    const density = (mesh, image) => {
      const { position, uv } = mesh.geometry.attributes, index = mesh.geometry.index;
      if (!uv) return 0;
      const p = [new Vector3(), new Vector3(), new Vector3()], total = Math.min((index ?? position).count, 3000);
      let world = 0, pixels = 0;
      for (let i = 0; i + 2 < total; i += 3) {
        const ids = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
        ids.forEach((id, k) => p[k].fromBufferAttribute(position, id).applyMatrix4(mesh.matrixWorld));
        const [u, v] = [ids.map((id) => uv.getX(id)), ids.map((id) => uv.getY(id))];
        world += p[1].sub(p[0]).cross(p[2].sub(p[0])).length() / 2;
        pixels += (Math.abs((u[1] - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (v[1] - v[0])) / 2) * image.width * image.height;
      }
      return world ? Math.sqrt(pixels / world) : 0;
    };
    // 絵の内容の印。同じ絵を別々に作っていないかを調べる
    const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const mark = (image) => {
      if (!(image instanceof HTMLCanvasElement || image instanceof ImageBitmap)) return null;
      [probe.canvas.width, probe.canvas.height] = [image.width, image.height];
      probe.drawImage(image, 0, 0);
      const { data } = probe.getImageData(0, 0, image.width, image.height);
      let hash = 2166136261;
      for (let i = 0; i < data.length; i += 4) hash = Math.imul(hash ^ (data[i] | (data[i + 1] << 8) | (data[i + 2] << 16)), 16777619);
      return `${image.width}x${image.height}:${hash >>> 0}`;
    };
    const found = new Map();
    app.scene.traverse((object) => {
      if (!object.isMesh) return;
      for (const material of [].concat(object.material)) for (const [slot, texture] of Object.entries(material)) {
        const image = texture?.isTexture && texture.image;
        if (!image?.width) continue;
        const entry = found.get(texture.source) ?? { size: [image.width, image.height], mb: (image.width * image.height * 4 * (texture.generateMipmaps ? 4 / 3 : 1)) / 1048576, slots: new Set(), uses: 0, density: 0, name: '', at: null, mark: mark(image) };
        entry.slots.add(slot); entry.uses++;
        if (entry.uses <= 4) entry.density = Math.max(entry.density, density(object, image));
        for (let o = object; o && !entry.name; o = o.parent) entry.name = o.name;
        entry.at ??= object.getWorldPosition(new Vector3()).toArray().map((n) => Number(n.toFixed(1)));
        found.set(texture.source, entry);
      }
    });
    return [...found.values()].map((entry) => ({ ...entry, slots: [...entry.slots].join('+') }));
  });
  list.sort((a, b) => b.mb - a.mb);
  console.log(`${list.length}枚、合計 ${list.reduce((sum, t) => sum + t.mb, 0).toFixed(0)} MB（すべてGPUへ送ったとき）`);
  for (const t of list.slice(0, Number(count))) console.log(`${t.mb.toFixed(1)} MB  ${t.size.join('x')}  ${Math.round(t.density)}画素/m  ${t.uses}か所  ${t.slots}  ${t.name}  [${t.at}]`);
  const same = Object.values(Object.groupBy(list.filter((t) => t.mark), (t) => t.mark)).filter((group) => group.length > 1);
  const extra = (group) => group.slice(1).reduce((sum, t) => sum + t.mb, 0);
  console.log(`同じ絵 ${same.length}組、余分 ${same.reduce((sum, group) => sum + extra(group), 0).toFixed(0)} MB`);
  for (const group of same.sort((a, b) => extra(b) - extra(a))) console.log(`${extra(group).toFixed(1)} MB  ${group.length}枚  ${group[0].size.join('x')}  ${group.map((t) => `${t.name || '-'}[${t.at}]`).slice(0, 6).join(' ')}`);
  if (errors.length) console.log('エラー', errors.slice(0, 3));
});

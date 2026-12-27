// models/ の .glb を、file:// でも読める src/models.js（データURL）にまとめる。
//   node tools/embed-models.mjs
// 出力: const MODELS = { train: 'data:model/gltf-binary;base64,...', ... }
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, dirname, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'models');
const files = (await readdir(dir)).filter((f) => extname(f) === '.glb').sort();
const entries = [];
for (const f of files) {
  const b64 = (await readFile(join(dir, f))).toString('base64');
  entries.push(`  ${basename(f, '.glb')}: 'data:model/gltf-binary;base64,${b64}'`);
}
const out = `// 自動生成（tools/embed-models.mjs）。直接編集しない。\nconst MODELS = {\n${entries.join(',\n')}\n};\n`;
await writeFile(join(root, 'src', 'models.js'), out);
console.log(`書き出し: ${files.length} 件`);

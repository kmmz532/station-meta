// 車内放送の声を作る。文と話者は voice.json に書く。声を変えるときは、speaker を書き換えて実行し直す。
//   1. VOICEVOX か VOICEVOX Nemo を起動する（engine に、そのエンジンのURLを書く。VOICEVOX は 50021 番、Nemo は 50121 番）
//   2. node tools/voice/make-voice.mjs          … assets/voice/*.mp3 と assets/voice-embed.js を作り直す（ffmpeg が必要）
//      node tools/voice/make-voice.mjs --list   … 選べる話者を表示する
//      node tools/voice/make-voice.mjs --kana   … 作らずに、読みとアクセントを表示する
// 話者を変えたときは、その話者の利用規約を確認し、CREDITS.md のクレジットを書き換える。
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const { engine, speaker, voice, stops, lines, accents } = JSON.parse(readFileSync(here('voice.json'), 'utf8'));
const call = async (path, options) => {
  const answer = await fetch(engine + path, options);
  if (!answer.ok) throw new Error(`${path}: ${answer.status} ${await answer.text()}`);
  return answer;
};

const speakers = await (await call('/speakers')).json();
if (process.argv.includes('--list')) {
  for (const { name, styles } of speakers) console.log(`${name}: ${styles.map((style) => style.name).join('・')}`);
  process.exit();
}
const id = speakers.find(({ name }) => name === speaker.name)?.styles.find(({ name }) => name === speaker.style)?.id;
if (id === undefined) throw new Error(`話者「${speaker.name}（${speaker.style}）」がありません。--list で確かめてください`);

const texts = Object.entries(lines).flatMap(([name, text]) => (name.endsWith('*')
  ? stops.map((stop, k) => [name.replace('*', k), text.replaceAll('{stop}', stop.split(':')[1])]) : [[name, text]]));
const reading = process.argv.includes('--kana');
if (!reading) rmSync(here('../../assets/voice'), { recursive: true, force: true });
mkdirSync(here('../../assets/voice'), { recursive: true });
const made = new Map();
const make = async ([name, text]) => {
  const query = await (await call(`/audio_query?speaker=${id}&text=${encodeURIComponent(text)}`, { method: 'POST' })).json();
  // 読みとアクセントを直す。エンジンが付けた読み（カタカナ。' がアクセント、/ が区切り）を、accents の [前, 後] で置き換える
  const kana = accents.reduce((text, [from, to]) => text.replaceAll(from, to), query.kana);
  if (process.argv.includes('--kana')) return console.log(`${name}: ${kana}`);
  if (kana !== query.kana) query.accent_phrases = await (await call(`/accent_phrases?speaker=${id}&is_kana=true&text=${encodeURIComponent(kana)}`, { method: 'POST' })).json();
  Object.assign(query, voice, { prePhonemeLength: 0.05, postPhonemeLength: 0.1, outputStereo: false });
  const wave = Buffer.from(await (await call(`/synthesis?speaker=${id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(query) })).arrayBuffer());
  // 車内のスピーカーの音に近づける（低音と高音を削り、大きさをそろえる）
  const { status, stdout, stderr } = spawnSync('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-af', 'highpass=f=260,lowpass=f=6500,acompressor=threshold=-20dB:ratio=3,volume=2.2,alimiter=limit=0.9',
    '-ar', '24000', '-b:a', '40k', '-f', 'mp3', 'pipe:1'], { input: wave });
  if (status !== 0) throw new Error(String(stderr));
  writeFileSync(here(`../../assets/voice/${name}.mp3`), stdout);
  made.set(name, { url: `data:audio/mpeg;base64,${stdout.toString('base64')}`, seconds: Number(((wave.length - 44) / 2 / query.outputSamplingRate).toFixed(2)) });
};
const rest = [...texts];
await Promise.all([1, 2, 3].map(async () => { while (rest.length) await make(rest.shift()); })); // 3件ずつ並べて作る
if (reading) process.exit();
writeFileSync(here('../../assets/voice-embed.js'), `// tools/voice/make-voice.mjs が作成したファイル。声や文を変えるときは作り直す
globalThis.MetaroomAssets = { ...globalThis.MetaroomAssets,
${texts.map(([name]) => `  "voice/${name}": "${made.get(name).url}"`).join(',\n')}
};
// 放送の長さ（秒）
const STATION_VOICE = Object.freeze(${JSON.stringify(Object.fromEntries(texts.map(([name]) => [name, made.get(name).seconds])))});
`);
console.log(`${texts.length}件を作りました（${speaker.name}・${speaker.style}）`);

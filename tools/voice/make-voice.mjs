// 車内放送の声を作る。文と話者は voice.json に書く。声を変えるときは、speaker を書き換えて実行し直す。
//   1. VOICEVOX か VOICEVOX Nemo を起動する（engine に、そのエンジンのURLを書く。VOICEVOX は 50021 番、Nemo は 50121 番）
//   2. node tools/voice/make-voice.mjs          … assets/voice/*.mp3 と assets/voice-embed.js を作り直す（ffmpeg が必要）
//      node tools/voice/make-voice.mjs --list   … 選べる話者を表示する
//      node tools/voice/make-voice.mjs --kana   … 作らずに、読みとアクセントを表示する
//      node tools/voice/make-voice.mjs --try 出力.html 話者/スタイル …   … 同じ放送を話者ごとに聞き比べるページを作る（assets は変えない）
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
const idOf = ({ name, style }) => {
  const id = speakers.find((each) => each.name === name)?.styles.find((each) => each.name === style)?.id;
  if (id === undefined) throw new Error(`話者「${name}（${style}）」がありません。--list で確かめてください`);
  return id;
};

const texts = Object.entries(lines).flatMap(([name, text]) => (name.endsWith('*')
  ? stops.map((stop, k) => [name.replace('*', k), text.replaceAll('{stop}', stop.split(':')[1])]) : [[name, text]]));
const reading = process.argv.includes('--kana');
const trying = process.argv.indexOf('--try');
if (!reading && trying < 0) rmSync(here('../../assets/voice'), { recursive: true, force: true });
mkdirSync(here('../../assets/voice'), { recursive: true });
const made = new Map();
// 文を読み上げた mp3 と、長さ（秒）。--kana のときは読みを返す
const speak = async (id, text) => {
  const query = await (await call(`/audio_query?speaker=${id}&text=${encodeURIComponent(text)}`, { method: 'POST' })).json();
  // 読みとアクセントを直す。エンジンが付けた読み（カタカナ。' がアクセント、/ が区切り）を、accents の [前, 後] で置き換える
  const kana = accents.reduce((text, [from, to]) => text.replaceAll(from, to), query.kana);
  if (reading) return { kana };
  if (kana !== query.kana) query.accent_phrases = await (await call(`/accent_phrases?speaker=${id}&is_kana=true&text=${encodeURIComponent(kana)}`, { method: 'POST' })).json();
  // アクセントの次の拍が、アクセントの拍より高くなることがある（「米田」が「めた↑」と聞こえる）ため、高さを入れ替える
  for (const { moras, accent } of query.accent_phrases) {
    const [high, low] = [moras[accent - 1], moras[accent]];
    if (low && high.pitch > 0 && low.pitch > high.pitch) [high.pitch, low.pitch] = [low.pitch, high.pitch];
  }
  Object.assign(query, voice, { prePhonemeLength: 0.05, postPhonemeLength: 0.1, outputStereo: false });
  const wave = Buffer.from(await (await call(`/synthesis?speaker=${id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(query) })).arrayBuffer());
  // 車内のスピーカーの音に近づける（低音と高音を削り、大きさをそろえる）
  const { status, stdout, stderr } = spawnSync('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-af', 'highpass=f=260,lowpass=f=6500,acompressor=threshold=-20dB:ratio=3,volume=2.2,alimiter=limit=0.9',
    '-ar', '24000', '-b:a', '40k', '-f', 'mp3', 'pipe:1'], { input: wave });
  if (status !== 0) throw new Error(String(stderr));
  return { mp3: stdout, url: `data:audio/mpeg;base64,${stdout.toString('base64')}`, seconds: Number(((wave.length - 44) / 2 / query.outputSamplingRate).toFixed(2)) };
};

if (trying >= 0) {
  const [out, ...names] = process.argv.slice(trying + 1);
  const voices = names.map((each) => ({ name: each.slice(0, each.lastIndexOf('/')), style: each.slice(each.lastIndexOf('/') + 1) }));
  voices.forEach(idOf); // 無い話者があれば、作る前に止める
  const samples = ['express-2', 'next-2', 'doors'].map((name) => texts.find(([each]) => each === name)[1]);
  const rows = [];
  for (const { name, style } of voices) {
    const id = idOf({ name, style });
    const clips = [];
    for (const text of samples) clips.push(`<td><audio controls preload="none" src="${(await speak(id, text)).url}"></audio></td>`);
    rows.push(`<tr><th>${rows.length + 1}. ${name}<br><small>${style}</small></th>${clips.join('')}</tr>`);
    console.log(`${rows.length}. ${name}（${style}）`);
  }
  writeFileSync(out, `<!DOCTYPE html><html lang="ja"><meta charset="utf-8"><title>車内放送の声の候補</title>
<style>body{font:16px/1.6 sans-serif;margin:24px;color:#222;background:#fff}td,th{border-bottom:1px solid #ccc;padding:8px;text-align:left;vertical-align:top}audio{width:230px}</style>
<h1>車内放送の声の候補</h1><table><tr><th>声</th>${samples.map((text) => `<th>${text}</th>`).join('')}</tr>${rows.join('\n')}</table>
<p>音声: VOICEVOX（${[...new Set(voices.map(({ name }) => name))].join('、')}）</p></html>`);
  process.exit();
}

const id = idOf(speaker);
const make = async ([name, text]) => {
  const spoken = await speak(id, text);
  if (reading) return console.log(`${name}: ${spoken.kana}`);
  writeFileSync(here(`../../assets/voice/${name}.mp3`), spoken.mp3);
  made.set(name, spoken);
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

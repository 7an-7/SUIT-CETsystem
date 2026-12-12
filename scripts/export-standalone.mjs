import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.resolve(process.argv[2] || 'SUIT-CETsystem-offline.html');
const read = (file) => readFile(path.join(root, file), 'utf8');
const json = (value) => JSON.stringify(value).replaceAll('<', '\\u003c');

async function files(directory, extension) {
  const entries = await readdir(path.join(root, directory), { withFileTypes: true });
  return (await Promise.all(entries.map((entry) => {
    const file = path.posix.join(directory, entry.name);
    return entry.isDirectory() ? files(file, extension) : entry.name.endsWith(extension) ? [file] : [];
  }))).flat().sort();
}

const modules = {};
for (const file of [...await files('js', '.js'), ...await files('data', '.js')]) {
  let source = (await read(file)).replace(
    /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"]+\.js)\2/g,
    (_, prefix, quote, specifier) => prefix + quote + 'cet:' + path.posix.join(path.posix.dirname(file), specifier) + quote,
  );
  if (/\bfetch\(|\baudio\.src\s*=/.test(source)) {
    source = "import { readData, mediaUrl } from 'cet:assets';\n" + source
      .replace(/\bfetch\(/g, 'readData(')
      .replace(/\baudio\.src\s*=\s*([^;\n]+);/g, 'audio.src = mediaUrl($1);');
  }
  modules['cet:' + file] = source;
}

modules['cet:assets'] = `
const element = document.getElementById('cet-embedded-assets');
const { data, audio } = JSON.parse(element.textContent);
element.remove();
const key = (url) => url.replace(/^\\.\\//, '');
const urls = new Map();

export async function readData(url) {
  const file = key(url);
  if (!Object.hasOwn(data, file)) return new Response(null, { status: 404 });
  return new Response(data[file], { headers: { 'Content-Type': 'application/json' } });
}

export function mediaUrl(url) {
  const file = key(url);
  if (!Object.hasOwn(audio, file)) return url;
  if (!urls.has(file)) {
    const bytes = Uint8Array.fromBase64 ? Uint8Array.fromBase64(audio[file])
      : Uint8Array.from(atob(audio[file]), (character) => character.charCodeAt(0));
    const type = file.endsWith('.mp3') ? 'audio/mpeg' : 'audio/wav';
    urls.set(file, URL.createObjectURL(new Blob([bytes], { type })));
  }
  return urls.get(file);
}
`;

const assets = { data: {}, audio: {} };
for (const file of await files('data', '.json')) assets.data[file] = await read(file);
for (const file of [...await files('audio', '.mp3'), ...await files('audio', '.wav')]) {
  assets.audio[file] = (await readFile(path.join(root, file))).toString('base64');
}

const bootstrap = `
<script type="application/json" id="cet-embedded-modules">MODULES</script>
<script type="application/json" id="cet-embedded-assets">ASSETS</script>
<script>
(async () => {
  try {
    const element = document.getElementById('cet-embedded-modules');
    const sources = JSON.parse(element.textContent);
    element.remove();
    const map = document.createElement('script');
    map.type = 'importmap';
    map.textContent = JSON.stringify({ imports: Object.fromEntries(
      Object.entries(sources).map(([key, source]) =>
        [key, URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))]),
    ) });
    document.head.append(map);
    await import('cet:js/app.js');
  } catch (error) {
    document.getElementById('app').textContent = '无法初始化备考系统，请使用新版 Edge 或 Chrome 打开此文件。';
    console.error(error);
  }
})();
</script>
`;
const entry = await read('index.html');
const style = await read('css/style.css');
const html = entry
  .replace('<link rel="stylesheet" href="./css/style.css" />', () => '<style>\n' + style + '\n</style>')
  .replace('<script type="module" src="./js/app.js"></script>', () =>
    bootstrap.replace(/MODULES|ASSETS/g, (name) => name === 'MODULES' ? json(modules) : json(assets)));
await writeFile(output, html, 'utf8');
console.log(output);

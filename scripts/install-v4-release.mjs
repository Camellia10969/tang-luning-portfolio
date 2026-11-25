import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const entryHash = '4c5214c114091455555b4399f7ee0da34e394f08ae97ff24c1cfe6ad8661b4da';
const root = fileURLToPath(new URL('../', import.meta.url));
const dist = path.join(root, 'dist');

export function checkV4Entry(bytes) {
  if (createHash('sha256').update(bytes).digest('hex') !== entryHash) {
    throw new Error('The published homepage differs from the supplied Portfolio V4 HTML.');
  }
}

async function install() {
  const bytes = await readFile(path.join(root, 'release', 'portfolio-v4.html'));
  checkV4Entry(bytes);
  const html = bytes.toString('utf8');
  const projectIds = [...html.matchAll(/\bid="(project-[a-z0-9-]+)"/g)].map(([,id]) => id);
  const required = ['project-esg-evidence', 'project-green-finance', 'project-c3c4-materials', 'project-learning-os', 'local-profile', 'collection'];
  for (const id of required) {
    if (!html.includes('id="' + id + '"')) throw new Error('V4 target is missing: ' + id);
  }

  const base = (process.env.BASE_PATH ?? '/').replace(/\/+$/, '') + '/';
  await writeFile(path.join(dist, 'index.html'), bytes);

  const aliases = [['projects', 'collection'], ['profile', 'local-profile'],
    ...projectIds.map(id => ['projects/' + id.slice('project-'.length), id])];
  for (const [route, id] of aliases) {
    const destination = base + '#' + id;
    const directory = path.join(dist, route);
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, 'index.html'), `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8">
    <meta http-equiv="refresh" content="0;url=${destination}">
    <title>唐露宁 · Portfolio V4</title>
  </head>
  <body>
    <main><h1>Portfolio V4</h1><a href="${destination}">打开对应的 V4 页面</a></main>
  </body>
</html>
`);
  }
  console.log('Installed the original V4 HTML and ' + aliases.length + ' route aliases.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await install();

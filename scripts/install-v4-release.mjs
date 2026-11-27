import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const entryHash = '4c5214c114091455555b4399f7ee0da34e394f08ae97ff24c1cfe6ad8661b4da';
const root = fileURLToPath(new URL('../', import.meta.url));
const dist = path.join(root, 'dist');
const mobileStylesheet = 'portfolio-v4-mobile.css';
const featuredStylesheet = 'portfolio-v4-featured.css';
const featuredArt = {
  'project-esg-evidence': {
    file: 'assets/v4-featured/esg.svg',
    width: 1140,
    height: 542,
    alt: '余热回收示意图连起换热器的冷热流向、年报中的高亮关键词与原文核验路径',
  },
  'project-c3c4-materials': {
    file: 'assets/v4-featured/industry.webp',
    width: 1819,
    height: 865,
    alt: 'C3/C4 化工装置线稿，深红路线串起原料、工艺、产品和应用，右侧小窗示意电子级化学品的晶圆应用',
  },
  'project-learning-os': {
    file: 'assets/v4-featured/learning-os.webp',
    width: 1816,
    height: 866,
    alt: '学习笔记与抽出的知识卡放在一起，右侧小花园里的幼苗与成株表现想法的积累',
  },
};
export const v4Resources = [mobileStylesheet, featuredStylesheet, ...Object.values(featuredArt).map(art => art.file)];

function addFeaturedCoverLinks(html) {
  const section = /(<section\b[^>]*\bid="work"[^>]*>)([\s\S]*?)(<\/section>)/;
  const match = html.match(section);
  if (!match) throw new Error('The V4 featured section is missing.');

  let count = 0;
  const cards = match[2].replace(/<article\b[^>]*>[\s\S]*?<\/article>/g, card => {
    const destination = card.match(/<a class="work-link" data-v4-entry="1" href="#(project-[a-z0-9-]+)">([^<]+)<\/a>/);
    const sleeve = /<div class="v4-feature-sleeve">(<div aria-hidden="true" class="v4-feature-disc"><\/div>)([\s\S]*?)<\/div>(?=\s*<span class="work-meta label">)/;
    if (!destination || !sleeve.test(card)) throw new Error('A featured project is missing its cover or route.');

    count++;
    const [, id, title] = destination;
    const label = '通过封面' + title.replace(/\s*↗$/, '');
    const art = featuredArt[id];
    return card.replace(sleeve, (_sleeve, disc, originalArt) => {
      const design = art
        ? `<div class="work-art"><img src="${art.file}" alt="${art.alt}" width="${art.width}" height="${art.height}" loading="lazy" decoding="async"></div>`
        : originalArt;
      return `<a class="v4-feature-sleeve" data-v4-entry="1" href="#${id}" aria-label="${label}">${disc}${design}</a>`;
    });
  });

  if (count !== 4) throw new Error('Expected four V4 featured projects.');
  return html.replace(section, () => match[1] + cards + match[3]);
}

function addDesktopAtlas(html) {
  return html.replace('<section aria-label="Research Atlas / The Final Track" class="atlas-section">', '<section id="research-atlas" aria-label="Research Atlas / The Final Track" class="atlas-section">')
    .replace('&lt;/svg&gt;&lt;div class=&quot;control&quot;&gt;', '&lt;/svg&gt;&lt;div class=&quot;atlas-panel&quot;&gt;&lt;div class=&quot;control&quot;&gt;')
    .replace('&lt;/div&gt;&lt;/div&gt;&lt;div class=&quot;copy&quot;&gt;', '&lt;/div&gt;&lt;/div&gt;&lt;/div&gt;&lt;div class=&quot;copy&quot;&gt;');
}

export async function buildV4Entry() {
  const bytes = await readFile(path.join(root, 'release', 'portfolio-v4.html'));
  if (createHash('sha256').update(bytes).digest('hex') !== entryHash) {
    throw new Error('The supplied Portfolio V4 HTML has changed.');
  }
  const links = [mobileStylesheet, featuredStylesheet].map(file => `<link rel="stylesheet" href="${file}">`).join('\n');
  const atlasLinks = links.replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  return addDesktopAtlas(addFeaturedCoverLinks(bytes.toString('utf8')))
    .replace('</head>', `${links}\n</head>`)
    .replace('&lt;/head&gt;', `${atlasLinks}&lt;/head&gt;`);
}

async function install() {
  const html = await buildV4Entry();
  const projectIds = [...html.matchAll(/\bid="(project-[a-z0-9-]+)"/g)].map(([,id]) => id);
  const required = ['project-esg-evidence', 'project-green-finance', 'project-c3c4-materials', 'project-learning-os', 'local-profile', 'collection'];
  for (const id of required) {
    if (!html.includes('id="' + id + '"')) throw new Error('V4 target is missing: ' + id);
  }

  const base = (process.env.BASE_PATH ?? '/').replace(/\/+$/, '') + '/';
  await writeFile(path.join(dist, 'index.html'), html);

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
  console.log('Installed the V4 homepage and ' + aliases.length + ' route aliases.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await install();

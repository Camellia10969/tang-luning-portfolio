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
  'project-green-finance': {
    file: 'assets/v4-featured/green-finance.svg',
    width: 1140,
    height: 542,
    alt: '2017 年新疆绿色金融试点位置示意，标出克拉玛依市、昌吉回族自治州和哈密市。底图来自 DataV。',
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
const recordCovers = {
  'project-esg-evidence': {
    file: 'assets/v4-records/eye-of-the-storm.jpg',
    title: 'Eye of the Storm（国际版）',
    width: 640,
    height: 640,
    source: 'https://wmg.jp/oneokrock/discography/20288',
  },
  'project-green-finance': {
    file: 'assets/v4-records/ambitions.jpg',
    title: 'Ambitions（国际版）',
    width: 640,
    height: 640,
    source: 'https://wmg.jp/oneokrock/discography/17576',
  },
  'project-c3c4-materials': {
    file: 'assets/v4-records/detox.jpg',
    title: 'DETOX（国际版）',
    width: 640,
    height: 640,
    source: 'https://wmg.jp/oneokrock/discography/30583',
  },
  'project-learning-os': {
    file: 'assets/v4-records/jinsei-boku.jpg',
    title: '人生×僕＝',
    width: 540,
    height: 533,
    source: 'https://www.oneokrock.com/jp/music/%E4%BA%BA%E7%94%9Fx%E5%83%95%EF%BC%9D',
  },
};
export const v4Resources = [
  mobileStylesheet,
  featuredStylesheet,
  ...Object.values(featuredArt).map(art => art.file),
  ...Object.values(recordCovers).map(cover => cover.file),
];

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

function addRecordCovers(html) {
  const section = /(<section\b[^>]*\bid="collection"[^>]*>)([\s\S]*?)(<\/section>)/;
  const archive = html.match(section);
  if (!archive) throw new Error('The V4 record collection is missing.');

  const primaryList = /<ul class="archive-list">([\s\S]*?)<\/ul>/;
  const list = archive[2].match(primaryList);
  if (!list) throw new Error('The first V4 record list is missing.');

  let count = 0;
  const cards = list[1].replace(/<a data-v4-entry="1" href="#(project-[a-z0-9-]+)">/g, (link, id) => {
    const cover = recordCovers[id];
    if (!cover) throw new Error('Could not find the selected album for ' + id);
    count++;
    return link + `<!-- ${cover.source} --><img class="archive-sleeve" src="${cover.file}" width="${cover.width}" height="${cover.height}" alt="" title="ONE OK ROCK — ${cover.title}" loading="lazy" decoding="async">`;
  });
  if (count !== Object.keys(recordCovers).length) throw new Error('Expected four V4 record covers.');

  const updated = archive[2].replace(primaryList, () =>
    '<ul class="archive-list archive-sleeves">' + cards + '</ul>\n<p class="archive-art-credit">封面艺术 · ONE OK ROCK</p>',
  );
  return html.replace(section, () => archive[1] + updated + archive[3]);
}

export async function buildV4Entry() {
  const bytes = await readFile(path.join(root, 'release', 'portfolio-v4.html'));
  if (createHash('sha256').update(bytes).digest('hex') !== entryHash) {
    throw new Error('The supplied Portfolio V4 HTML has changed.');
  }
  const featuredCss = await readFile(path.join(root, 'public', featuredStylesheet), 'utf8');
  const version = createHash('sha256').update(featuredCss.replaceAll('\r\n', '\n')).digest('hex').slice(0, 12);
  const links = [mobileStylesheet, `${featuredStylesheet}?v=${version}`].map(file => `<link rel="stylesheet" href="${file}">`).join('\n');
  const atlasLinks = links.replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const homepage = addFeaturedCoverLinks(bytes.toString('utf8'));
  return addDesktopAtlas(addRecordCovers(homepage))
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

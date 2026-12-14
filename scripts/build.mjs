// Builds the static site into dist/.
// 1. Pulls the latest long videos and Shorts from the YouTube channel's public feeds.
// 2. Renders src/index.html with the videos, fundraisers and links from data/site.json.
// No API keys needed. If YouTube can't be reached, the last saved videos are used.
import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const site = JSON.parse(await readFile(path.join(root, 'data/site.json'), 'utf8'));
const cacheFile = path.join(root, 'data/videos.json');

const esc = (s = '') => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unxml = (s = '') => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

async function fetchFeed(playlistId) {
  const url = `https://www.youtube.com/feeds/videos.xml?playlist_id=${playlistId}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'Mozilla/5.0 philanthropicstudios.com build' } });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  const xml = await res.text();
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
    id: (e.match(/<yt:videoId>([^<]+)/) || [])[1],
    title: unxml((e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || ''),
    published: (e.match(/<published>([^<]+)/) || [])[1],
    views: Number((e.match(/views="(\d+)"/) || [])[1] || 0),
  })).filter(v => v.id);
}

async function getVideos() {
  let cache = { long: [], shorts: [] };
  if (existsSync(cacheFile)) cache = JSON.parse(await readFile(cacheFile, 'utf8'));
  const tail = site.youtubeChannelId.replace(/^UC/, '');
  const [long, shorts] = await Promise.allSettled([fetchFeed('UULF' + tail), fetchFeed('UUSH' + tail)]);
  const next = {
    updated: new Date().toISOString(),
    long: long.status === 'fulfilled' && long.value.length ? long.value : cache.long,
    shorts: shorts.status === 'fulfilled' && shorts.value.length ? shorts.value : cache.shorts,
  };
  if (long.status === 'rejected') console.warn('Long video feed failed, using saved copy:', long.reason.message);
  if (shorts.status === 'rejected') console.warn('Shorts feed failed, using saved copy:', shorts.reason.message);
  await writeFile(cacheFile, JSON.stringify(next, null, 2) + '\n');
  return next;
}

const fmtViews = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M views'
  : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K views'
  : n > 0 ? `${n} views` : '';
const fmtDate = iso => iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/Denver' }) : '';
const money = n => '$' + Number(n).toLocaleString('en-US');

const videoCard = v => `
        <li class="vid">
          <button class="yt" type="button" data-id="${esc(v.id)}" aria-label="Play: ${esc(v.title)}">
            <img src="https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg" alt="" loading="lazy" decoding="async" width="480" height="360">
            <span class="play" aria-hidden="true"></span>
          </button>
          <h3><a href="https://www.youtube.com/watch?v=${esc(v.id)}" target="_blank" rel="noopener">${esc(v.title)}</a></h3>
          <p class="meta">${[fmtViews(v.views), fmtDate(v.published)].filter(Boolean).join(', ')}</p>
        </li>`;

const shortCard = v => `
        <li class="short">
          <a href="https://www.youtube.com/shorts/${esc(v.id)}" target="_blank" rel="noopener">
            <img src="https://i.ytimg.com/vi/${esc(v.id)}/oar2.jpg" onerror="this.onerror=null;this.src='https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg'" alt="" loading="lazy" decoding="async" width="270" height="480">
            <span>${esc(v.title)}</span>
          </a>
        </li>`;

const fundCard = f => `
        <li class="fund">
          <p class="fund-who">${esc(f.person)}${f.location ? `, ${esc(f.location)}` : ''}</p>
          <h3>${esc(f.title)}</h3>
          ${f.blurb ? `<p>${esc(f.blurb)}</p>` : ''}
          ${f.goal ? `<p class="goal">Goal <strong>${money(f.goal)}</strong></p>` : ''}
          <a class="btn btn-ink" href="${esc(f.url)}" target="_blank" rel="noopener">Give to ${esc(f.person)}</a>
        </li>`;

const videos = await getVideos();
const long = videos.long.slice(0, site.latestVideoCount + 1);
const featured = long[0];
const grid = long.slice(1, site.latestVideoCount + 1);
const shorts = videos.shorts.slice(0, site.latestShortsCount);
const uploadsList = 'UULF' + site.youtubeChannelId.replace(/^UC/, '');

const featuredHtml = featured
  ? `<button class="yt yt-hero" type="button" data-id="${esc(featured.id)}" aria-label="Play our newest video: ${esc(featured.title)}">
              <img src="https://i.ytimg.com/vi/${esc(featured.id)}/maxresdefault.jpg" onerror="this.onerror=null;this.src='https://i.ytimg.com/vi/${esc(featured.id)}/hqdefault.jpg'" alt="" fetchpriority="high" width="1280" height="720">
              <span class="play" aria-hidden="true"></span>
            </button>`
  : `<iframe src="https://www.youtube-nocookie.com/embed/videoseries?list=${uploadsList}" title="Newest Philanthropic Studios videos" allow="encrypted-media; picture-in-picture; fullscreen" loading="lazy"></iframe>`;
const featuredCaption = featured
  ? `<a href="https://www.youtube.com/watch?v=${esc(featured.id)}" target="_blank" rel="noopener">${esc(featured.title)}</a>`
  : `Our newest videos`;

const gridHtml = grid.length
  ? `<ul class="vid-grid" role="list">${grid.map(videoCard).join('')}\n      </ul>`
  : `<div class="vid-empty"><iframe src="https://www.youtube-nocookie.com/embed/videoseries?list=${uploadsList}&index=1" title="More Philanthropic Studios videos" allow="encrypted-media; picture-in-picture; fullscreen" loading="lazy"></iframe></div>`;
const shortsHtml = shorts.length
  ? `<div class="shorts-wrap">
        <h3 class="sub-h">Shorts</h3>
        <ul class="shorts" role="list">${shorts.map(shortCard).join('')}\n        </ul>
      </div>`
  : '';

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: site.name,
  url: site.url,
  logo: `${site.url}/assets/img/icon-512.png`,
  email: site.email,
  founder: { '@type': 'Person', name: 'Talmage Bratt' },
  sameAs: Object.values(site.socials).map(u => u.split('?')[0]),
};

let html = await readFile(path.join(root, 'src/index.html'), 'utf8');
const css = await readFile(path.join(root, 'src/styles.css'), 'utf8');
const js = await readFile(path.join(root, 'src/main.js'), 'utf8');
const vars = {
  CSS: css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '\n'),
  JS: js,
  SPRITE: await readFile(path.join(root, 'src/icons.svg'), 'utf8'),
  JSONLD: JSON.stringify(jsonLd),
  URL: site.url,
  EMAIL: esc(site.email),
  YOUTUBE: esc(site.socials.youtube),
  INSTAGRAM: esc(site.socials.instagram),
  TIKTOK: esc(site.socials.tiktok),
  FACEBOOK: esc(site.socials.facebook),
  H_YOUTUBE: esc(site.socialHandles.youtube),
  H_INSTAGRAM: esc(site.socialHandles.instagram),
  H_TIKTOK: esc(site.socialHandles.tiktok),
  H_FACEBOOK: esc(site.socialHandles.facebook),
  FEATURED: featuredHtml,
  FEATURED_CAPTION: featuredCaption,
  VIDEO_GRID: gridHtml,
  SHORTS: shortsHtml,
  FUNDRAISERS: site.fundraisers.map(fundCard).join(''),
  FUNDRAISERS_ALL: esc(site.fundraisersAllUrl),
  CHANNEL_VIDEOS: `https://www.youtube.com/channel/${esc(site.youtubeChannelId)}/videos`,
  YEAR: String(new Date().getFullYear()),
};
html = html.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(path.join(root, 'src/assets'), path.join(dist, 'assets'), { recursive: true });
await writeFile(path.join(dist, 'index.html'), html);
const notFound = await readFile(path.join(root, 'src/404.html'), 'utf8');
await writeFile(path.join(dist, '404.html'), notFound.replace('{{CSS}}', vars.CSS.replace(/url\(assets\//g, 'url(/assets/')));
await writeFile(path.join(dist, 'CNAME'), new URL(site.url).hostname + '\n');
await writeFile(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);
await writeFile(path.join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${site.url}/</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url></urlset>\n`);
await writeFile(path.join(dist, 'site.webmanifest'), JSON.stringify({
  name: site.name, short_name: 'Philanthropic', start_url: '/', display: 'browser',
  background_color: '#FFF38B', theme_color: '#FFF38B',
  icons: [{ src: '/assets/img/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/assets/img/icon-512.png', sizes: '512x512', type: 'image/png' }],
}));
console.log(`Built dist/ with ${videos.long.length} videos and ${videos.shorts.length} Shorts on hand.`);

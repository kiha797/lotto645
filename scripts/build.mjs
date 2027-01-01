// 1) 최신 당첨 기록 받기 2) 화면 묶기 3) 모든 페이지를 HTML 파일로 미리 만들기 4) 배포 설정 만들기
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateSync, crc32 } from 'node:zlib';
import { build } from 'vite';
import { updateDraws } from './update-draws.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
process.chdir(root);
const ORIGIN = 'https://lotto645.labelpos.com';
const ADS_PUBLISHER = process.env.ADSENSE_CLIENT_ID ?? 'ca-pub-2520258098503069';
const D1_ID = process.env.LOTTO_D1_DATABASE_ID?.trim() || 'e700ef17-ca96-4b7f-b6de-116eeb3367bd';
const out = 'dist/client';
const save = async (path, content) => { const full = join(out, path); await mkdir(dirname(full), { recursive: true }); await writeFile(full, content); };

if (!process.env.SKIP_DATA_UPDATE) console.log('당첨 기록:', await updateDraws());
await rm('dist', { recursive: true, force: true });

await build({ logLevel: 'warn', build: { outDir: out, manifest: true, rollupOptions: { input: 'src/client.tsx' } } });
await build({ logLevel: 'warn', publicDir: false, build: { ssr: 'src/server.tsx', outDir: 'dist/ssr', rollupOptions: { output: { entryFileNames: 'server.mjs' } } } });

const server = await import(pathToFileURL(join(root, 'dist/ssr/server.mjs')).href);
const manifest = JSON.parse(await readFile(join(out, '.vite/manifest.json'), 'utf8'));
const entry = manifest['src/client.tsx'];
await rm(join(out, '.vite'), { recursive: true, force: true });

const draws = JSON.parse(await readFile('data/draws.json', 'utf8'));
const data = {
  draws: draws.slice(0, 60).map(({ sales, w3, ...d }) => d),
  popularity: server.numberPopularity(draws),
  evidence: server.popularityEvidence(draws),
  builtAt: new Date().toISOString(),
};
await save('data/draws.json', JSON.stringify(draws.map(({ sales, w3, ...d }) => d)));

const escape = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const json = JSON.stringify(data).replace(/</g, '\\u003c');
const themeScript = "try{var t=localStorage.getItem('lotto-theme');if(t)document.documentElement.dataset.theme=t;else if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.dataset.theme='dark'}catch(e){}";

/** stock.labelpos.com 과 같은 애드센스 로더. 광고 영역이 있는 페이지에만 넣고, 방문자가 끈 경우는 건너뜁니다. */
const adLoader = `<script id="labelpos-adsense-loader">(function(){if(location.hostname!=="${new URL(ORIGIN).hostname}")return;try{if(localStorage.getItem("lotto-ad-consent")==="no")return}catch(e){}if(document.querySelector('script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]'))return;var s=document.createElement("script");s.async=true;s.crossOrigin="anonymous";s.src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADS_PUBLISHER}";document.head.appendChild(s);})();</script>`;

function page(path) {
  const { html, route } = server.render(path, data);
  const title = path === '/' ? route.title : `${route.title} | 로또노트`;
  const url = ORIGIN + (route.path === '/' ? '/' : route.path);
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="naver-site-verification" content="417e333eb00ce62611e22d4277ddfade825bb30b">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${escape(title)}</title>
<meta name="description" content="${escape(route.description)}">
${route.noindex ? '<meta name="robots" content="noindex, follow">' : `<link rel="canonical" href="${url}">`}
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(route.description)}">
<meta property="og:type" content="website">
<meta property="og:locale" content="ko_KR">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${ORIGIN}/icon-512.png">
<meta name="theme-color" content="#12805c">
${/^ca-pub-\d{16}$/.test(ADS_PUBLISHER) ? `<meta name="google-adsense-account" content="${ADS_PUBLISHER}">` : ''}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icon-192.png">
<link rel="manifest" href="/manifest.webmanifest">
<script>${themeScript}</script>
${html.includes('class="ad ad-') && /^ca-pub-\d{16}$/.test(ADS_PUBLISHER) ? adLoader : ''}
${(entry.css ?? []).map(f => `<link rel="stylesheet" href="/${f}">`).join('\n')}
<script type="module" src="/${entry.file}"></script>
</head>
<body>
<div id="root" data-path="${escape(route.path)}">${html}</div>
<script id="page-data" type="application/json">${json}</script>
</body>
</html>
`;
}

for (const r of server.routes) await save(r.path === '/' ? 'index.html' : `${r.path.slice(1)}.html`, page(r.path));
await save('404.html', page('/404'));

const today = data.builtAt.slice(0, 10);
await save('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${server.routes.filter(r => !r.noindex).map(r => `<url><loc>${ORIGIN}${r.path}</loc>${['/', '/history', '/stats'].includes(r.path) ? `<lastmod>${today}</lastmod><changefreq>weekly</changefreq>` : ''}</url>`).join('\n')}
</urlset>
`);
await save('robots.txt', `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);
await save('ads.txt', /^ca-pub-\d{16}$/.test(ADS_PUBLISHER) ? `google.com, ${ADS_PUBLISHER.slice(3)}, DIRECT, f08c47fec0942fa0\n` : '# Publisher ID is not configured.\n');
await save('manifest.webmanifest', JSON.stringify({
  name: '로또노트', short_name: '로또노트', description: '로또 번호 뽑기 · 당첨 확인 · 통계', lang: 'ko', start_url: '/', display: 'standalone',
  background_color: '#f4f5f7', theme_color: '#12805c',
  icons: [192, 512].map(s => ({ src: `/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'any maskable' })),
  shortcuts: [{ name: '번호 뽑기', url: '/' }, { name: '당첨 확인', url: '/check' }],
}));
await save('_headers', `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: camera=(self), microphone=(), geolocation=()

/assets/*
  Cache-Control: public, max-age=31536000, immutable
`);

/** 앱 아이콘(로또 공 모양)을 그림 파일 없이 직접 만듭니다. */
function icon(size) {
  // [중심x, 중심y, 반지름, 색] 을 뒤에서부터 겹쳐 그립니다. 가장자리는 1픽셀만큼 부드럽게 처리합니다.
  const balls = [[.66, .34, .15, [233, 173, 48]], [.68, .67, .12, [77, 148, 218]], [.45, .52, .27, [255, 255, 255]], [.45, .52, .245, [101, 169, 132]], [.45, .52, .09, [255, 255, 255]]];
  const rows = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(size * 3 + 1);
    for (let x = 0; x < size; x++) {
      let color = [242, 248, 245];
      for (const [cx, cy, r, ball] of balls) {
        const cover = Math.min(1, Math.max(0, r * size - Math.hypot(x + .5 - cx * size, y + .5 - cy * size) + .5));
        if (cover) color = color.map((c, i) => Math.round(c + (ball[i] - c) * cover));
      }
      row.set(color, x * 3 + 1);
    }
    rows.push(row);
  }
  const chunk = (type, body) => {
    const head = Buffer.alloc(4); head.writeUInt32BE(body.length);
    const tagged = Buffer.concat([Buffer.from(type), body]);
    const sum = Buffer.alloc(4); sum.writeUInt32BE(crc32(tagged));
    return Buffer.concat([head, tagged, sum]);
  };
  const header = Buffer.alloc(13); header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}
for (const s of [192, 512]) await save(`icon-${s}.png`, icon(s));

// 기존 Cloudflare 배포 명령(npx wrangler deploy --config dist/server/wrangler.json)을 그대로 씁니다.
await mkdir('dist/server', { recursive: true });
await writeFile('dist/server/wrangler.json', JSON.stringify({
  name: 'lotto645',
  main: '../../worker/index.ts',
  compatibility_date: '2026-05-15',
  keep_vars: true,
  assets: { directory: '../client', binding: 'ASSETS', run_worker_first: ['/api/*'], html_handling: 'auto-trailing-slash', not_found_handling: '404-page' },
  d1_databases: [{ binding: 'DB', database_name: 'lotto645-db', database_id: D1_ID }],
  observability: { enabled: true },
}, null, 2));

// 배포 명령에 --config 가 없어도 위 설정을 찾도록 알려줍니다.
await mkdir('.wrangler/deploy', { recursive: true });
await writeFile('.wrangler/deploy/config.json', JSON.stringify({ configPath: '../../dist/server/wrangler.json' }));

console.log(`완료: 페이지 ${server.routes.length + 1}개`);

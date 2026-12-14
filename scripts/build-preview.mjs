#!/usr/bin/env node
/**
 * Builds the shareable web preview into preview/dist: the Expo web export of the app, the legal and
 * support pages from web/, and the Netlify routing and header files for it.
 *
 *   npm run preview:build      build only
 *   npm run preview:deploy     build, then deploy to the preview site (see preview/netlify.toml)
 *
 * The web build is made without EXPO_PUBLIC_API_URL and without mobile/.env, so the app calls the
 * /api of whichever site serves it (see mobile/src/lib/config.ts). Native builds are unaffected.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'preview/dist');

rmSync(DIST, { recursive: true, force: true });

const env = { ...process.env, EXPO_NO_DOTENV: '1', NODE_ENV: 'production' };
delete env.EXPO_PUBLIC_API_URL;
const res = spawnSync('npx expo export --platform web --output-dir ../preview/dist', {
  cwd: join(ROOT, 'mobile'),
  env,
  shell: true,
  stdio: 'inherit',
});
if (res.status !== 0) process.exit(res.status ?? 1);

// Netlify's free plan pins a "Powered by Netlify" badge to the bottom-right corner, over the tab bar.
// When it is there, end the app just above it (the badge sits on a dark strip) so every tab stays tappable.
const indexHtml = join(DIST, 'index.html');
const badgeFix = `<style>
  html.nl-badge, html.nl-badge body { background: #120E0C; }
  html.nl-badge #root { height: calc(100% - 64px); }
</style>
<script>
  new MutationObserver(function (_, observer) {
    if (document.getElementById('nl-badge-frame')) {
      document.documentElement.classList.add('nl-badge');
      observer.disconnect();
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
</script>
</head>`;
writeFileSync(indexHtml, readFileSync(indexHtml, 'utf8').replace('</head>', badgeFix));

// Legal and support pages (the app links to /privacy.html, /terms.html and /support.html).
for (const f of ['privacy.html', 'terms.html', 'support.html', 'styles.css', 'logo.webp', 'apple-touch-icon.png', 'fonts']) {
  if (existsSync(join(ROOT, 'web', f))) cpSync(join(ROOT, 'web', f), join(DIST, f), { recursive: true });
}

// Same pretty URLs as the main site, then every other path falls through to the app (expo-router).
// /api/*, /m/:id and /s/:code are function routes and are matched before these rules.
writeFileSync(
  join(DIST, '_redirects'),
  [
    '/privacy         /privacy.html                 200',
    '/terms           /terms.html                   200',
    '/support         /support.html                 200',
    '/delete-account  /support.html#delete-account  301',
    '/*               /index.html                   200',
    '',
  ].join('\n'),
);

const legalCsp =
  "default-src 'self'; img-src 'self' data:; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
writeFileSync(
  join(DIST, '_headers'),
  [
    // A preview link: keep it out of search engines.
    '/*',
    '  X-Robots-Tag: noindex, nofollow',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  Permissions-Policy: camera=(self), microphone=(), geolocation=(self)',
    // Content-hashed file names: cache forever.
    '/_expo/static/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '/assets/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    ...['/privacy.html', '/terms.html', '/support.html'].flatMap((p) => [p, `  Content-Security-Policy: ${legalCsp}`]),
    '',
  ].join('\n'),
);
writeFileSync(join(DIST, 'robots.txt'), 'User-agent: *\nDisallow: /\n');

const size = (p) => (statSync(p).isDirectory() ? readdirSync(p).reduce((n, f) => n + size(join(p, f)), 0) : statSync(p).size);
const js = join(DIST, '_expo/static/js/web');
const entry = readdirSync(js).filter((f) => f.startsWith('entry-'))[0];
console.log(`\nPreview built in preview/dist: ${(size(DIST) / 1024 / 1024).toFixed(1)} MB total, app code ${(size(join(js, entry)) / 1024 / 1024).toFixed(1)} MB before compression.`);

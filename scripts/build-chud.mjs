#!/usr/bin/env node
/**
 * Builds the web app for chud.ing and puts it in that site's repo:
 *
 *   npm run build:chud -- /path/to/jack-of-all-trade-website
 *
 * The app ends up in <site>/public/kitchen/app/, made for that address (app.config.js) and for
 * the site's own server (src/data/siteApi.ts). The folder is replaced whole, so nothing should be
 * edited there. Nothing is committed, pushed or deployed.
 *
 * The build stops, and the site's folder is left as it was, if the sample data or the Supabase
 * client got into the bundle, or if anything points outside /kitchen/app/.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE_PATH = '/kitchen/app';
const API_BASE = '/api/kitchen';
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));

const problems = [];
function stop(message) {
  console.error(`\nbuild:chud FAILED: ${message}\n`);
  process.exitCode = 1;
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

/**
 * Two kinds of name don't survive the trip to Cloudflare: anything under a node_modules folder is
 * left out by git and by wrangler, and brackets in an address cost a redirect. Rename both, in the
 * files and in what refers to them.
 */
function tidyNames(out) {
  const renames = [];
  for (const file of walk(out)) {
    const from = relative(out, file).split(sep).join('/');
    const to = from.replace('assets/node_modules/', 'assets/lib/').replace(/[[\]]/g, '');
    if (to === from) continue;
    mkdirSync(dirname(join(out, to)), { recursive: true });
    renameSync(file, join(out, to));
    renames.push([from, to]);
  }
  rmSync(join(out, 'assets', 'node_modules'), { recursive: true, force: true });
  for (const file of walk(out).filter((f) => /\.(js|html)$/.test(f))) {
    const before = readFileSync(file, 'utf8');
    const after = renames.reduce((text, [from, to]) => text.split(`${BASE_PATH}/${from}`).join(`${BASE_PATH}/${to}`), before)
      // Images are named by folder, and the file name is put on the end when one is asked for.
      .split(`${BASE_PATH}/assets/node_modules/`).join(`${BASE_PATH}/assets/lib/`);
    if (after !== before) writeFileSync(file, after);
  }
}

function build(site) {
  const out = mkdtempSync(join(tmpdir(), 'mk-chud-'));
  try {
    const result = spawnSync('npx', ['expo', 'export', '-p', 'web', '--output-dir', out], {
      cwd: root,
      stdio: 'inherit',
      env: {
        ...process.env,
        CI: '1',
        EXPO_PUBLIC_BASE_PATH: BASE_PATH,
        EXPO_PUBLIC_API_BASE: API_BASE,
        // Set, and empty, so a .env.local meant for another build has no say here. Share links
        // then use whatever address the page is on.
        EXPO_PUBLIC_SITE_URL: '',
        EXPO_PUBLIC_SUPABASE_URL: '',
        EXPO_PUBLIC_SUPABASE_ANON_KEY: '',
      },
    });
    if (result.status !== 0) return stop(`expo export exited with ${result.status ?? result.signal}.`);
    rmSync(join(out, 'metadata.json'), { force: true });

    tidyNames(out);

    const files = walk(out);
    const html = readFileSync(join(out, 'index.html'), 'utf8');
    const js = files.filter((f) => f.endsWith('.js')).map((f) => readFileSync(f, 'utf8')).join('\n');

    for (const [, url] of html.matchAll(/(?:src|href)="(\/[^"]*)"/g)) {
      if (!url.startsWith(`${BASE_PATH}/`)) problems.push(`index.html points at ${url}`);
    }
    if (!js.includes(API_BASE)) problems.push('the bundle does not name the server');
    if (/node_modules\/|\/\[id\]-/.test(js)) problems.push('a name that Cloudflare would drop is still in use');
    if (js.includes('Crispy Tofu Lettuce Wraps')) problems.push('the sample dishes are in the bundle');
    if (js.includes('signInAnonymously')) problems.push('the Supabase client is in the bundle');
    if (files.some((f) => f.endsWith('.map')) || js.includes('sourceMappingURL=')) problems.push('there are source maps');
    if (problems.length) return stop(problems.join('; '));

    const target = join(site, 'public', ...BASE_PATH.split('/').filter(Boolean));
    rmSync(target, { recursive: true, force: true });
    cpSync(out, target, { recursive: true });

    const bytes = files.reduce((sum, f) => sum + statSync(f).size, 0);
    for (const f of files) console.log(`${String(statSync(f).size).padStart(9)}  ${relative(out, f)}`);
    console.log(`\n${files.length} files, ${(bytes / 1024 / 1024).toFixed(2)} MB, in ${target}`);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

const site = process.argv[2] ? resolve(process.argv[2]) : '';
const config = join(site, 'wrangler.jsonc');
if (!site) stop('say where the site is: npm run build:chud -- /path/to/jack-of-all-trade-website');
else if (!existsSync(config) || !readFileSync(config, 'utf8').includes('"jackofallweb"')) stop(`${site} is not the chud.ing repo (no wrangler.jsonc for jackofallweb).`);
else build(site);

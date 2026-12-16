#!/usr/bin/env node
/**
 * Builds the website with the live demo: dist-website/ holds website/* and the web export of
 * the app under dist-website/app/.
 *
 * The plain `expo export -p web` output only works from a site root: its HTML and bundles load
 * "/_expo/..." and "/assets/..." by absolute path. The demo frame serves it from a sub-folder
 * (and the host may move the whole site under another prefix), so this script makes the export
 * run from ANY folder:
 *   a) root-absolute "/_expo/ and "/assets/ strings become relative, and the favicon link too;
 *   b) app/index.html gets a tiny script that sets <base href> to the folder the page was
 *      loaded from, then rewrites the address to "/" so the router opens on its first screen;
 *   c) the asset URL resolver in the entry bundle resolves against document.baseURI;
 *   d) the build fails if any root-absolute path is left;
 *   e) the fonts are also inlined (app/fonts-inline.js), because a frame with the origin "null"
 *      gets web fonts only from hosts that send CORS headers.
 * A normal deployment at a site root does not need any of this: use `npm run export:web`.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const websiteDir = join(root, 'website');
const outDir = join(root, 'dist-website');
const appDir = join(outDir, 'app');

const BASE_SCRIPT =
  '<script>(function(){var b=location.href.replace(/[#?].*$/,"").replace(/[^/]*$/,"");var e=document.createElement("base");e.href=b;document.head.prepend(e);try{history.replaceState(null,"","/")}catch(x){}})();</script>';
const RESOLVER_OLD = 'return t?new URL(e,t).toString():';
const RESOLVER_NEW = "return 'undefined'!=typeof document?new URL(e,document.baseURI).toString():t?new URL(e,t).toString():";
const CHARSET = '<meta charset="utf-8" />';

function fail(message) {
  console.error(`\nbuild:website FAILED: ${message}\n`);
  process.exit(1);
}

function walk(dir) {
  const files = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files.push(...walk(path));
    else files.push(path);
  }
  return files;
}

function count(text, needle) {
  return text.split(needle).length - 1;
}

if (!existsSync(join(websiteDir, 'index.html'))) fail('website/index.html is missing.');

// 1. Export the app into a temp folder.
const exportDir = mkdtempSync(join(tmpdir(), 'mk-web-export-'));
try {
  console.log(`Exporting the web app into ${exportDir} ...`);
  const result = spawnSync('npx', ['expo', 'export', '-p', 'web', '--output-dir', exportDir], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, CI: '1' },
  });
  if (result.status !== 0) fail(`expo export exited with ${result.status ?? result.signal}.`);
  if (!existsSync(join(exportDir, 'index.html'))) fail('the export has no index.html.');

  // 2. A fresh output folder with the website and the export under app/.
  rmSync(outDir, { recursive: true, force: true });
  cpSync(websiteDir, outDir, { recursive: true });
  cpSync(exportDir, appDir, { recursive: true });
  rmSync(join(appDir, 'metadata.json'), { force: true });
} finally {
  rmSync(exportDir, { recursive: true, force: true });
}

// 3a. Root-absolute paths become relative in every .js file and in app/index.html.
const appIndex = join(appDir, 'index.html');
const jsFiles = walk(appDir).filter((f) => f.endsWith('.js'));
for (const file of [...jsFiles, appIndex]) {
  const before = readFileSync(file, 'utf8');
  let after = before.split('"/_expo/').join('"_expo/').split('"/assets/').join('"assets/');
  if (file === appIndex) after = after.split('href="/favicon.ico"').join('href="favicon.ico"');
  if (after !== before) writeFileSync(file, after);
}

// 3b. The <base> script, right after the charset.
{
  const html = readFileSync(appIndex, 'utf8');
  if (count(html, CHARSET) !== 1) fail(`app/index.html should hold ${CHARSET} exactly once.`);
  writeFileSync(appIndex, html.replace(CHARSET, `${CHARSET}${BASE_SCRIPT}`));
}

// 3c. The asset URL resolver in the entry bundle.
{
  const entries = jsFiles.filter((f) => /(^|[\\/])entry-[^\\/]*\.js$/.test(f));
  if (entries.length !== 1) fail(`expected one entry-*.js bundle, found ${entries.length}.`);
  const entry = entries[0];
  const js = readFileSync(entry, 'utf8');
  const hits = count(js, RESOLVER_OLD);
  if (hits !== 1) {
    fail(
      `the asset resolver text "${RESOLVER_OLD}" was found ${hits} times in ${relative(root, entry)} (expected exactly 1). ` +
        'An SDK update probably changed the bundle; update this script before shipping the demo.',
    );
  }
  writeFileSync(entry, js.replace(RESOLVER_OLD, RESOLVER_NEW));
}

// 3c'. Fonts inline. A frame sandboxed without allow-same-origin has the origin "null", so the
// browser fetches web fonts in CORS mode and refuses them unless the host sends
// Access-Control-Allow-Origin. expo-font adds one @font-face rule per face with insertRule; this
// small classic script (loaded before the bundles, so no CORS) swaps each rule's font URL for a
// data: URI of the same file. Nothing else in the app changes.
{
  const fonts = walk(appDir).filter((f) => /\.(ttf|otf|woff2?)$/i.test(f));
  if (!fonts.length) fail('no font files found in the export; the font inlining step expects some.');
  const mime = { ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2' };
  const data = {};
  for (const file of fonts) {
    const name = file.split(/[\\/]/).pop();
    const ext = name.split('.').pop().toLowerCase();
    data[name] = `data:${mime[ext]};base64,${readFileSync(file).toString('base64')}`;
  }
  const script =
    '(function(){var d=' +
    JSON.stringify(data) +
    ';var P=window.CSSStyleSheet&&CSSStyleSheet.prototype;if(!P||!P.insertRule)return;var i=P.insertRule;' +
    'P.insertRule=function(r,x){try{var n=this.ownerNode;if(typeof r==="string"&&r.indexOf("@font-face")===0&&n&&n.id==="expo-generated-fonts"){' +
    'r=r.replace(/url\\("([^"]*)"\\)/,function(m,u){var f=u.split(/[?#]/)[0].split("/").pop();return d[f]?"url(\\""+d[f]+"\\")":m})}}catch(e){}' +
    'return i.call(this,r,x)}})();\n';
  writeFileSync(join(appDir, 'fonts-inline.js'), script);
  const html = readFileSync(appIndex, 'utf8');
  const firstScript = html.indexOf('<script src="_expo/');
  if (firstScript < 0) fail('could not find the first bundle <script> in app/index.html.');
  writeFileSync(appIndex, html.slice(0, firstScript) + '<script src="fonts-inline.js" defer></script>' + html.slice(firstScript));
  console.log(`Inlined ${fonts.length} font files into app/fonts-inline.js.`);
}

// 3d. Nothing root-absolute may be left.
const allFiles = walk(outDir);
const leftovers = [];
for (const file of allFiles) {
  if (!/\.(js|html|css|json)$/.test(file)) continue;
  const text = readFileSync(file, 'utf8');
  for (const needle of ['"/_expo/', '"/assets/']) {
    const n = count(text, needle);
    if (n) leftovers.push(`${relative(root, file)}: ${n} x ${needle}`);
  }
}
if (leftovers.length) fail(`root-absolute paths remain:\n  ${leftovers.join('\n  ')}`);

const bytes = allFiles.reduce((sum, f) => sum + statSync(f).size, 0);
console.log(`\nWebsite built in ${relative(root, outDir)}/: ${allFiles.length} files, ${(bytes / 1024 / 1024).toFixed(2)} MB (${bytes} bytes).`);

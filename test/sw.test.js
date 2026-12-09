import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const files = Function(`return ${readFileSync('sw.js', 'utf8').match(/const FILES = (\[[^]*?\]);/)[1]}`)();
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));

test('service worker caches every app file that exists', () => {
  for (const f of walk('js').concat(walk('css'))) assert.ok(files.includes(`./${f}`), `${f} missing from sw.js`);
  for (const f of files.filter(f => f !== './')) assert.ok(existsSync(f), `${f} listed but missing`);
});

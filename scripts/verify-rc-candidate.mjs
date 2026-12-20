import assert from 'node:assert/strict';
import { readFileSync, lstatSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const candidate = JSON.parse(readFileSync(path.join(root, 'release/candidate.json')));
assert.match(candidate.filename, /^just-payment-processing-[a-z0-9.-]+\.tgz$/);
const archive = readFileSync(path.join(root, 'release', candidate.filename));
assert.equal(createHash('sha256').update(archive).digest('hex'), candidate.sha256, 'Frozen RC checksum changed');
const tar = gunzipSync(archive); const files = new Map();
for (let offset = 0; offset + 512 <= tar.length;) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every(value => value === 0)) break;
    const text = (start, size) => header.subarray(start, start + size).toString().replace(/\0.*$/s, '');
    const name = text(0, 100); const size = parseInt(text(124, 12).trim(), 8) || 0;
    assert.ok(!name.startsWith('/') && !name.split('/').includes('..'), 'Unsafe archive path');
    files.set(name, tar.subarray(offset + 512, offset + 512 + size));
    offset += 512 + Math.ceil(size / 512) * 512;
}
const manifest = JSON.parse(files.get('package/package.json'));
assert.equal(manifest.version, candidate.version);
for (const entry of Object.values(manifest.exports)) {
    for (const target of typeof entry === 'string' ? [entry] : Object.values(entry)) {
        assert.ok(files.has('package/' + target.replace(/^\.\//, '')), 'Missing exported file: ' + target);
    }
}
for (const [name, content] of files) {
    if (!name.endsWith('.d.ts')) continue;
    for (const match of content.toString().matchAll(/from\s*['"](\.[^'"]+)['"]/g)) {
        const target = path.posix.normalize(path.posix.join(path.posix.dirname(name), match[1])) + '.d.ts';
        assert.ok(files.has(target), 'Missing declaration dependency: ' + target);
    }
}
const installedPath = path.join(root, 'tester-site/node_modules/just-payment-processing');
assert.equal(lstatSync(installedPath).isSymbolicLink(), false, 'Tester must install an archive, not link to source');
const installed = JSON.parse(readFileSync(path.join(installedPath, 'package.json')));
assert.equal(installed.version, candidate.version);
for (const name of ['dist/core.js', 'dist/react.js', 'dist/just-payment-processing.css']) {
    assert.deepEqual(readFileSync(path.join(installedPath, name)), files.get('package/' + name), 'Installed package differs from archive: ' + name);
}
const result = spawnSync(process.execPath, ['headless-smoke.mjs'], { cwd: path.join(root, 'tester-site'), stdio: 'inherit' });
assert.equal(result.status, 0, 'Installed headless consumer failed');
console.log('Frozen RC archive, exports, declarations, installed bytes and headless entry verified. SHA-256: ' + candidate.sha256);

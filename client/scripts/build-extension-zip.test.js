import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

const clientDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const extensionDir = resolve(clientDir, '..', 'extension');
const archiveTargets = [
  { path: resolve(clientDir, 'public', 'gyaansetu-extension.zip'), prefix: 'gyaansetu-extension' },
  { path: resolve(clientDir, 'public', 'accessible-ed-extension.zip'), prefix: 'extension' }
];

function collectExtensionFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = resolve(directory, entry.name);
    if (entry.isDirectory() && entry.name === 'tests') return [];
    if (entry.isDirectory()) return collectExtensionFiles(fullPath);
    return entry.isFile() ? [fullPath] : [];
  });
}

test('served extension archives have forward-slash paths and current extension contents', () => {
  execFileSync(process.execPath, [resolve(clientDir, 'scripts', 'build-extension-zip.js')], { cwd: clientDir });
  const expectedFiles = collectExtensionFiles(extensionDir).sort();
  for (const target of archiveTargets) {
    const archive = readFileSync(target.path);
    const entries = new Map();
    const endRecord = archive.length - 22;
    let offset = archive.readUInt32LE(endRecord + 16);

    while (archive.readUInt32LE(offset) === 0x02014b50) {
      const nameLength = archive.readUInt16LE(offset + 28);
      const extraLength = archive.readUInt16LE(offset + 30);
      const commentLength = archive.readUInt16LE(offset + 32);
      const name = archive.toString('utf8', offset + 46, offset + 46 + nameLength);
      const compressedSize = archive.readUInt32LE(offset + 20);
      const uncompressedSize = archive.readUInt32LE(offset + 24);
      const localOffset = archive.readUInt32LE(offset + 42);
      const localNameLength = archive.readUInt16LE(localOffset + 26);
      const localExtraLength = archive.readUInt16LE(localOffset + 28);
      const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
      const contents = inflateRawSync(archive.subarray(dataOffset, dataOffset + compressedSize));
      assert.equal(contents.length, uncompressedSize, `${name} has the expected uncompressed size`);
      entries.set(name, contents);
      offset += 46 + nameLength + extraLength + commentLength;
    }

    const names = [...entries.keys()];
    const expectedNames = expectedFiles.map((filePath) => (
      `${target.prefix}/${relative(extensionDir, filePath).split(sep).join('/')}`
    ));

    assert.ok(names.length > 0);
    assert.ok(names.includes(`${target.prefix}/manifest.json`));
    assert.ok(names.every((name) => name.startsWith(`${target.prefix}/`) && !name.includes('\\')));
    assert.ok(names.every((name) => !name.startsWith(`${target.prefix}/tests/`)));
    assert.deepEqual(names.sort(), expectedNames.sort());

    for (const filePath of expectedFiles) {
      const name = `${target.prefix}/${relative(extensionDir, filePath).split(sep).join('/')}`;
      assert.deepEqual(entries.get(name), readFileSync(filePath), `${name} matches the current extension file`);
    }
  }
});

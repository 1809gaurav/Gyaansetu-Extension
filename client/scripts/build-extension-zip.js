import { deflateRawSync } from 'node:zlib';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const extensionDir = resolve(scriptDir, '..', '..', 'extension');
const outputDir = resolve(scriptDir, '..', 'public');
const archives = [
  { fileName: 'gyaansetu-extension.zip', prefix: 'gyaansetu-extension' },
  { fileName: 'accessible-ed-extension.zip', prefix: 'extension' }
];

const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit += 1) crc = (crc & 1) ? (0xedb88320 ^ (crc >>> 1)) : (crc >>> 1);
  return crc >>> 0;
});

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function collectFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory() && entry.name === 'tests') return [];
    if (entry.isDirectory()) return collectFiles(fullPath);
    if (!entry.isFile()) throw new Error(`Unsupported extension entry: ${fullPath}`);
    return [fullPath];
  });
}

// SITE_URL (or Render's own URL) points the packaged extension at the hosted site.
const siteUrl = (process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, '');
const site = siteUrl ? new URL(siteUrl).origin : '';

function forSite(name, data) {
  if (!site) return data;
  if (name === 'config.js') {
    return Buffer.from(`globalThis.AED_CONFIG = ${JSON.stringify({
      API_BASE: `${site}/api`, DASHBOARD_URL: `${site}/dashboard`, SIGNUP_URL: `${site}/signup`
    }, null, 2)};\n`);
  }
  if (name === 'manifest.json') {
    const manifest = JSON.parse(data.toString('utf8'));
    manifest.host_permissions.push(`${new URL(site).protocol}//${new URL(site).hostname}/*`);
    return Buffer.from(JSON.stringify(manifest, null, 2));
  }
  return data;
}

function makeArchive(files, archivePrefix) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const filePath of files) {
    const data = forSite(relative(extensionDir, filePath).split(sep).join('/'), readFileSync(filePath));
    const compressed = deflateRawSync(data);
    const entryName = `${archivePrefix}/${relative(extensionDir, filePath).split(sep).join('/')}`;
    const name = Buffer.from(entryName, 'utf8');
    const checksum = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    localParts.push(local, name, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(0x0314, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, name);
    offset += local.length + name.length + compressed.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, centralDirectory, end]);
}

const files = collectFiles(extensionDir).sort();
if (files.length === 0) throw new Error(`No extension files found in ${extensionDir}`);
mkdirSync(outputDir, { recursive: true });
for (const archive of archives) {
  const outputPath = resolve(outputDir, archive.fileName);
  writeFileSync(outputPath, makeArchive(files, archive.prefix));
  console.log(`Built ${outputPath} with ${files.length} files.`);
}

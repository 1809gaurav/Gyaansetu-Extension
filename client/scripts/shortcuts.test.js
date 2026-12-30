import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
const popup = readFileSync(new URL('../../extension/popup/popup.html', import.meta.url), 'utf8');
const popupScript = readFileSync(new URL('../../extension/popup/popup.js', import.meta.url), 'utf8');
const readme = readFileSync(new URL('../../README.md', import.meta.url), 'utf8');

test('download page lists F, G, H, help and Escape in English and Hindi', () => {
  assert.match(app, /Keyboard shortcuts \(English\)/);
  assert.match(app, /कीबोर्ड शॉर्टकट \(हिन्दी\)/);
  for (const key of ['F', 'G', 'H', '?', 'Esc', 'Alt\+Shift\+F', 'Alt\+Shift\+G', 'Alt\+Shift\+H']) {
    assert.ok(app.includes(key), `Download page is missing ${key}`);
  }
  assert.doesNotMatch(app, /Alt\s*\+\s*Shift\s*\+\s*R|Alt\s*\+\s*Shift\s*\+\s*V/);
});

test('popup exposes single-key enablement, remapping, and current shortcut labels', () => {
  assert.match(popup, /Single-key shortcuts \(F, G, H\)/);
  assert.match(popup, /data-remap="focusToggle"/);
  assert.match(popup, /data-remap="voiceToggle"/);
  assert.match(popup, /data-remap="readScreen"/);
  assert.match(popupScript, /That key is already assigned/);
  assert.match(popupScript, /singleKeyShortcuts/);
});

test('README describes the new shortcuts and Chrome reassignment behavior', () => {
  assert.match(readme, /\*\*F\*\* \(focus mode\), \*\*G\*\* \(voice commands\), and \*\*H\*\* \(Read Screen/);
  assert.match(readme, /reassign the backups at `chrome:\/\/extensions\/shortcuts`/);
  assert.doesNotMatch(readme, /Alt\+Shift\+R|Alt\+Shift\+V/);
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const websiteCss = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const popupCss = readFileSync(new URL('../../extension/popup/popup.css', import.meta.url), 'utf8');
const contentCss = readFileSync(new URL('../../extension/content/accessibility.css', import.meta.url), 'utf8');

function readTokens(css, prefix = '--') {
  return Object.fromEntries(
    [...css.matchAll(new RegExp(`${prefix}([\\w-]+):\\s*(#[\\da-fA-F]{6})`, 'g'))]
      .map(([, name, value]) => [name, value])
  );
}

function luminance(hex) {
  const channels = hex.slice(1).match(/.{2}/g).map((channel) => parseInt(channel, 16) / 255);
  const linear = channels.map((channel) => (
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  ));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(foreground, background) {
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

function assertContrast(tokens, foreground, background, minimum) {
  assert.ok(tokens[foreground], `Missing ${foreground} color token`);
  assert.ok(tokens[background], `Missing ${background} color token`);
  const ratio = contrast(tokens[foreground], tokens[background]);
  assert.ok(ratio >= minimum, `${foreground} on ${background}: ${ratio.toFixed(2)}:1 < ${minimum}:1`);
}

test('website palette meets WCAG text, focus, and non-text contrast thresholds', () => {
  const tokens = readTokens(websiteCss);
  assertContrast(tokens, 'ink', 'cream', 7);
  assertContrast(tokens, 'ink-muted', 'cream', 4.5);
  assertContrast(tokens, 'green-700', 'cream', 4.5);
  assertContrast(tokens, 'cream', 'green-800', 7);
  assertContrast(tokens, 'green-300', 'green-800', 4.5);
  assertContrast(tokens, 'error', 'cream-2', 4.5);
  assertContrast(tokens, 'focus', 'cream', 7);
  assertContrast(tokens, 'sand', 'cream', 3);
  assertContrast(tokens, 'sand', 'green-800', 3);
});

test('extension popup and on-page UI use high-contrast cream and green text pairs', () => {
  const popupTokens = readTokens(popupCss);
  const contentTokens = readTokens(contentCss, '--aed-ui-');
  assertContrast(popupTokens, 'ink', 'cream', 7);
  assertContrast(popupTokens, 'green-800', 'cream', 7);
  assertContrast(contentTokens, 'cream', 'green-800', 7);
  assertContrast(contentTokens, 'green-800', 'cream', 7);
});

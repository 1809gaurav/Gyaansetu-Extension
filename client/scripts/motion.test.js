import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { MOTION, particleCountForWidth, reduceParticleCount } from '../src/motion.js';

const effects = readFileSync(new URL('../src/effects.jsx', import.meta.url), 'utf8');
const styles = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

test('ambient motion constants, counts, and adaptive reduction match requirements', () => {
  assert.deepEqual(MOTION, {
    SPEED: 4,
    COUNT_DESKTOP: 260,
    COUNT_MOBILE: 110,
    REPEL_RADIUS: 240,
    REPEL_FORCE: 1.2
  });
  assert.equal(particleCountForWidth(640), 110);
  assert.equal(particleCountForWidth(641), 260);
  assert.equal(reduceParticleCount(260, 20, 32), 260);
  assert.equal(reduceParticleCount(260, 20.1, 32), 208);
  assert.equal(reduceParticleCount(32, 30, 32), 32);
});

test('ambient glyphs cover the requested scripts and only use the green palette', () => {
  const palette = ['#14532D', '#166534', '#1F5A40', '#2E7D57', '#3F9D6B', '#6CC28F'];
  const declaredColors = [...effects.matchAll(/#[\da-fA-F]{6}/g)].map((match) => match[0].toUpperCase());
  assert.deepEqual(declaredColors, palette);
  for (const script of ['Devanagari', 'Bengali', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Gujarati', 'Gurmukhi', 'Odia', 'Japanese', 'Korean', 'Chinese', 'Arabic', 'Cyrillic', 'Greek', 'Thai', 'Latin']) {
    assert.ok(effects.includes(`['${script}',`), `Missing glyph array for ${script}`);
  }
  assert.match(effects, /'ज्ञ', 'क्ष', 'त्र', 'श्र'/);
  assert.ok(effects.includes("'\\u{10FFFF}'"));
  assert.match(effects, /Math\.random\(\) > 0\.88/);
  assert.match(effects, /devicePixelRatio \|\| 1, 2/);
  assert.match(effects, /averageFrameMs/);
  assert.match(effects, /textCells\.has/);
});

test('motion remains reduced by OS preference and stopped while the tab is hidden', () => {
  assert.match(effects, /prefers-reduced-motion: reduce/);
  assert.match(effects, /document\.hidden/);
  assert.match(styles, /\.ambient-canvas \{ position: fixed; z-index: 0/);
});

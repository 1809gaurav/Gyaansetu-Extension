const assert = require('node:assert/strict');
const { create } = require('../commandGuard.js');
const test = require('node:test');

test('command guard prevents duplicate actions for 300 ms only', () => {
  const guard = create(300);
  assert.equal(guard.accept('tab-1:readScreen', 1000, 'single-key'), true);
  assert.equal(guard.accept('tab-1:readScreen', 1299, 'browser-backup'), false);
  assert.equal(guard.accept('tab-1:readScreen', 1300, 'browser-backup'), true);
});

test('a second same-key Read Screen press still reaches the cancel behavior', () => {
  const guard = create(300);
  assert.equal(guard.accept('tab-1:readScreen', 1000, 'single-key'), true);
  assert.equal(guard.accept('tab-1:readScreen', 1100, 'single-key'), true);
});

test('command guard keeps independent tabs and actions separate', () => {
  const guard = create(300);
  assert.equal(guard.accept('tab-1:readScreen', 1000, 'single-key'), true);
  assert.equal(guard.accept('tab-1:voiceToggle', 1001, 'browser-backup'), true);
  assert.equal(guard.accept('tab-2:readScreen', 1001, 'browser-backup'), true);
});

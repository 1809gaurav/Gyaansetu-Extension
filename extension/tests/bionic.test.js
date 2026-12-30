const assert = require('node:assert/strict');
const { splitWord, SKIP_SELECTOR } = require('../bionic.js');
const test = require('node:test');

test('bionic split emphasises the first half of a word', () => {
  assert.deepEqual(splitWord('Reading'), { bold: 'Read', rest: 'ing' });
  assert.deepEqual(splitWord('a'), { bold: 'a', rest: '' });
  assert.deepEqual(splitWord('to'), { bold: 't', rest: 'o' });
  assert.deepEqual(splitWord(''), { bold: '', rest: '' });
});

test('bionic skip list excludes controls, code, and extension UI', () => {
  assert.match(SKIP_SELECTOR, /button/);
  assert.match(SKIP_SELECTOR, /input/);
  assert.match(SKIP_SELECTOR, /textarea/);
  assert.match(SKIP_SELECTOR, /code/);
  assert.match(SKIP_SELECTOR, /pre/);
  assert.match(SKIP_SELECTOR, /\.aed-ui/);
  assert.match(SKIP_SELECTOR, /\.aed-bionic-host/);
  assert.match(SKIP_SELECTOR, /contenteditable/);
});

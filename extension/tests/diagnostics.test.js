const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const { join } = require('node:path');
const test = require('node:test');

const root = join(__dirname, '..');
const diagnosticsCode = readFileSync(join(root, 'diagnostics.js'), 'utf8');
const contentCode = readFileSync(join(root, 'content', 'content.js'), 'utf8');
const voiceCode = readFileSync(join(root, 'content', 'modules', 'voice.js'), 'utf8');

function createContext() {
  const context = { globalThis: {} };
  runInNewContext(diagnosticsCode, context);
  return context.globalThis.AED_DIAGNOSTICS;
}

function parseCommand(phrase) {
  const window = { AED: { modules: {} } };
  runInNewContext(voiceCode, { window, document: {}, setTimeout, clearTimeout, console });
  return JSON.parse(JSON.stringify(window.AED.modules.voice.parse(phrase)));
}

test('settings hashing detects real changes and ignores equivalent objects', () => {
  const diagnostics = createContext();
  const saved = { theme: 'default', fontScale: 100, speechLang: 'en-IN' };
  const hash = diagnostics.settingsHash(saved);
  assert.equal(diagnostics.hasSettingsChanged(hash, { ...saved }), false);
  assert.equal(diagnostics.hasSettingsChanged(hash, { ...saved, fontScale: 125 }), true);
});

test('self-test formatter includes status, details, hints, and total timing', () => {
  const diagnostics = createContext();
  const output = diagnostics.formatSelfTestResults({
    totalMs: 123,
    checks: [
      { ok: true, label: 'API', detail: '200 in 20 ms', hint: '' },
      { ok: false, label: 'Content script', detail: 'No reply', hint: 'Refresh the page after reloading the extension' }
    ]
  });
  assert.match(output, /Gyaansetu self-test — 123 ms/);
  assert.match(output, /PASS API: 200 in 20 ms/);
  assert.match(output, /FAIL Content script: No reply — Fix: Refresh the page after reloading the extension/);
});

test('YouTube mutation handling ignores text nodes in mixed DOM batches', () => {
  const timers = [];
  let mutationCallback;
  const observeTarget = {};
  const AED = {
    started: false,
    adapters: [],
    genericAdapter: { match: () => false, onNavigate: () => {} },
    modules: { focus: { apply: () => {} }, controlBar: { apply: () => {} }, voice: {} },
    isTop: true,
    getPrimaryVideo: () => null,
    resetVideoCache: () => {},
    sendBG: () => Promise.resolve({})
  };
  const document = {
    documentElement: { style: { setProperty: () => {}, removeProperty: () => {} } },
    body: observeTarget,
    querySelector: (selector) => selector === 'ytd-app' ? observeTarget : null,
    addEventListener: () => {}
  };
  class FakeMutationObserver {
    constructor(callback) { mutationCallback = callback; }
    observe() {}
  }
  runInNewContext(contentCode, {
    window: { AED, addEventListener: () => {} },
    document,
    location: { href: 'https://www.youtube.com/watch?v=test' },
    chrome: { runtime: { onMessage: { addListener: () => {} } } },
    AED_DIAGNOSTICS: { settingsHash: () => '' },
    MutationObserver: FakeMutationObserver,
    Node: { ELEMENT_NODE: 1 },
    setTimeout: (callback) => { timers.push(callback); return timers.length; },
    clearTimeout: () => {},
    setInterval: () => 0,
    console
  });

  const element = { nodeType: 1, matches: () => false, querySelector: () => null };
  const text = { nodeType: 3 };
  assert.doesNotThrow(() => mutationCallback([{ addedNodes: [element, text], removedNodes: [] }]));
  assert.doesNotThrow(() => timers[0]());
});

test('voice commands wait for a final speech transcript', () => {
  let recognition;
  let pauseCount = 0;
  class FakeRecognition {
    constructor() { recognition = this; }
    start() {}
    stop() {}
  }
  const video = { pause: () => { pauseCount += 1; } };
  const AED = {
    modules: {},
    settings: { speechLang: 'en-IN' },
    getPrimaryVideo: () => video,
    say: () => {},
    toast: () => {},
    el: () => ({}),
    stopAll: () => {}
  };
  runInNewContext(voiceCode, {
    window: { AED, SpeechRecognition: FakeRecognition },
    document: { querySelector: () => null, documentElement: { append: () => {} } },
    performance: { now: () => 0 },
    setTimeout,
    clearTimeout,
    console
  });
  AED.modules.voice.start();

  const result = (transcript, isFinal) => Object.assign([{ transcript }], { isFinal });
  recognition.onresult({ resultIndex: 0, results: [result('pause', false)] });
  assert.equal(pauseCount, 0);
  recognition.onresult({ resultIndex: 0, results: [result('pause', true)] });
  assert.equal(pauseCount, 1);
});

const phrases = [
  ['pause', { action: 'pause' }],
  ['start', { action: 'play' }],
  ['pastor', { action: 'pause' }],
  ['fast her', { action: 'speedDelta', delta: 0.25 }],
  ['increase speed', { action: 'speedDelta', delta: 0.25 }],
  ['slower', { action: 'speedDelta', delta: -0.25 }],
  ['decrease speed', { action: 'speedDelta', delta: -0.25 }],
  ['skip forward 20 seconds', { action: 'seek', seconds: 20 }],
  ['skip back 15 seconds', { action: 'seek', seconds: -15 }],
  ['read this screen', { action: 'readScreen' }],
  ['रुको', { action: 'pause' }],
  ['चलाओ', { action: 'play' }],
  ['पीछे पांच', { action: 'seek', seconds: -5 }],
  ['आगे दस', { action: 'seek', seconds: 10 }],
  ['शुरू', { action: 'play' }],
  ['roko', { action: 'pause' }]
];

for (const [phrase, expected] of phrases) {
  test(`voice parser recognizes "${phrase}"`, () => {
    assert.deepEqual(parseCommand(phrase), expected);
  });
}

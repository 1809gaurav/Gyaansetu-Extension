const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');
const test = require('node:test');

const contentScript = join(__dirname, '..', 'content', 'content.js');
const popupHtml = readFileSync(join(__dirname, '..', 'popup', 'popup.html'), 'utf8')
  .replace(/<link rel="stylesheet" href="popup\.css">/, '')
  .replace(/<script[^>]*><\/script>/g, '');
const popupScript = join(__dirname, '..', 'popup', 'popup.js');
let browser;

test.before(async () => {
  browser = await chromium.launch({ headless: true });
});

test.after(async () => {
  await browser?.close();
});

async function createPage(settings = {}) {
  const page = await browser.newPage();
  await page.setContent('<input id="typing"><div id="editable" contenteditable="true"></div>');
  await page.evaluate((initialSettings) => {
    window.pageFired = 0;
    window.addEventListener('keydown', (event) => {
      if (event.code === 'KeyF') window.pageFired += 1;
    });
    const state = {
      settings: {
        focusModeEnabled: false,
        singleKeyShortcuts: true,
        singleKeyMappings: { focusToggle: 'KeyF', voiceToggle: 'KeyG', readScreen: 'KeyH' },
        ...initialSettings
      },
      actions: [],
      commands: [],
      commandListener: null
    };
    const AED = {
      started: false,
      adapters: [],
      genericAdapter: { match: () => false, onNavigate: () => {} },
      modules: {
        focus: { apply: () => {} },
        controlBar: { apply: () => {} },
        readScreen: { run: () => state.actions.push('readScreen') },
        voice: { toggle: () => state.actions.push('voiceToggle') }
      },
      isTop: true,
      settings: null,
      getPrimaryVideo: () => ({ getBoundingClientRect: () => ({ width: 400, height: 300 }) }),
      setPref: async (patch) => { Object.assign(state.settings, patch); },
      say: () => {},
      showPanel: () => state.actions.push('help'),
      speak: () => state.actions.push('help-speech'),
      stopAll: () => {},
      closePanel: () => {},
      sendBG: async (message) => {
        if (message.type === 'GET_SETTINGS') {
          AED.settings = state.settings;
          window.settingsReady = true;
          return { settings: state.settings };
        }
        if (message.type === 'KEY_ACTION') {
          state.commands.push(message.name);
          state.commandListener({ type: 'COMMAND', name: message.name });
          return { ok: true };
        }
        return { ok: true };
      }
    };
    window.AED = AED;
    window.testState = state;
    window.AED_DIAGNOSTICS = { settingsHash: (value) => JSON.stringify(value) };
    window.chrome = {
      runtime: {
        onMessage: {
          addListener(listener) { state.commandListener = listener; }
        }
      }
    };
  }, settings);
  await page.addScriptTag({ path: contentScript });
  await page.waitForFunction(() => window.settingsReady);
  return page;
}

test('F, G, H and ? route to one command path; page F handlers are suppressed', async () => {
  const page = await createPage();
  try {
    await page.keyboard.press('f');
    await page.keyboard.press('g');
    await page.keyboard.press('h');
    await page.keyboard.press('Shift+/');
    const state = await page.evaluate(() => ({
      commands: window.testState.commands,
      actions: window.testState.actions,
      pageFired: window.pageFired
    }));
    assert.deepEqual(state.commands, ['focusToggle', 'voiceToggle', 'readScreen', 'help']);
    assert.deepEqual(state.actions, ['voiceToggle', 'readScreen', 'help', 'help-speech']);
    assert.equal(state.pageFired, 0);
  } finally {
    await page.close();
  }
});

test('single-key actions are ignored while typing, with modifiers, and when disabled', async () => {
  const page = await createPage();
  try {
    await page.locator('#typing').focus();
    await page.keyboard.press('f');
    await page.locator('body').click({ position: { x: 400, y: 20 } });
    await page.keyboard.press('Control+g');
    await page.evaluate(() => { window.AED.settings.singleKeyShortcuts = false; });
    await page.keyboard.press('h');
    await page.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        code: 'KeyF',
        key: 'f',
        repeat: true
      }));
    });
    const state = await page.evaluate(() => ({
      commands: window.testState.commands,
      typed: document.querySelector('#typing').value
    }));
    assert.deepEqual(state.commands, []);
    assert.equal(state.typed, 'f');
  } finally {
    await page.close();
  }
});

test('remapped key codes activate the corresponding action', async () => {
  const page = await createPage({
    singleKeyMappings: { focusToggle: 'KeyJ', voiceToggle: 'KeyK', readScreen: 'KeyL' }
  });
  try {
    await page.keyboard.press('j');
    await page.keyboard.press('k');
    await page.keyboard.press('l');
    const commands = await page.evaluate(() => window.testState.commands);
    assert.deepEqual(commands, ['focusToggle', 'voiceToggle', 'readScreen']);
  } finally {
    await page.close();
  }
});

test('capture overlays stay hidden only until capture completion', async () => {
  const page = await createPage();
  try {
    const state = await page.evaluate(async () => {
      const listener = window.testState.commandListener;
      const prepared = await new Promise((resolve) => listener({ type: 'PREPARE_CAPTURE' }, {}, resolve));
      const hiddenDuringCapture = document.documentElement.classList.contains('aed-capturing');
      const restored = await new Promise((resolve) => listener({ type: 'CAPTURE_COMPLETE' }, {}, resolve));
      return {
        prepared,
        hiddenDuringCapture,
        restored,
        visibleAfterCapture: !document.documentElement.classList.contains('aed-capturing')
      };
    });
    assert.deepEqual(state, {
      prepared: { ok: true },
      hiddenDuringCapture: true,
      restored: { ok: true },
      visibleAfterCapture: true
    });
  } finally {
    await page.close();
  }
});

test('popup rejects modifiers and already assigned keys before saving a remap', async () => {
  const page = await browser.newPage();
  try {
    await page.setContent(popupHtml);
    await page.evaluate(() => {
      window.popupSettings = {
        singleKeyShortcuts: true,
        singleKeyMappings: { focusToggle: 'KeyF', voiceToggle: 'KeyG', readScreen: 'KeyH' }
      };
      const listeners = [];
      window.AED_CONFIG = {};
      window.AED_DIAGNOSTICS = { formatSelfTestResults: () => '' };
      window.chrome = {
        runtime: {
          lastError: null,
          onMessage: { addListener: (listener) => listeners.push(listener) },
          sendMessage(message, callback) {
            if (message.type === 'SET_LOCAL') {
              window.popupSettings = { ...window.popupSettings, ...message.patch };
              listeners.forEach((listener) => listener({ type: 'SETTINGS_UPDATED' }));
              callback({ ok: true });
              return;
            }
            callback({ loggedIn: false, settings: window.popupSettings });
          }
        },
        commands: { getAll: async () => [] },
        tabs: { create: () => {} }
      };
    });
    await page.addScriptTag({ path: popupScript });
    await page.waitForSelector('#keys li');
    await page.locator('[data-remap="focusToggle"]').click();
    await page.keyboard.press('Control+j');
    assert.match(await page.locator('#remap-status').textContent(), /unmodified/);
    await page.keyboard.press('g');
    assert.match(await page.locator('#remap-status').textContent(), /already assigned/);
    assert.equal(await page.evaluate(() => window.popupSettings.singleKeyMappings.focusToggle), 'KeyF');
    await page.keyboard.press('j');
    await page.waitForFunction(() => window.popupSettings.singleKeyMappings.focusToggle === 'KeyJ');
    assert.equal(await page.locator('[data-remap="focusToggle"]').textContent(), 'J');
  } finally {
    await page.close();
  }
});

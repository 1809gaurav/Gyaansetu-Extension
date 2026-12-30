const $ = (id) => document.getElementById(id);
const send = (msg) => new Promise((res) => chrome.runtime.sendMessage(msg, (r) => res(chrome.runtime.lastError ? { error: chrome.runtime.lastError.message } : r || {})));
const setLocal = (patch) => send({ type: 'SET_LOCAL', patch });
let lastSelfTest = null;

function ago(ts) {
  if (!ts) return 'Not synced yet';
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 30) return 'Last synced just now';
  if (s < 3600) return `Last synced ${Math.round(s / 60)} min ago`;
  return `Last synced ${Math.round(s / 3600)} h ago`;
}

function paint(status) {
  const s = status.settings || {};
  $('view-login').hidden = status.loggedIn;
  $('view-account').hidden = !status.loggedIn;
  $('logout-btn').hidden = !status.loggedIn;
  if (status.loggedIn) {
    $('acct-email').textContent = status.email || '';
    $('acct-sync').textContent = `${ago(status.lastSync)} · ${status.device}`;
  }
  $('t-contrast').checked = s.theme && s.theme !== 'default';
  $('t-focus').checked = !!s.focusModeEnabled;
  $('t-bar').checked = !!s.controlBarEnabled;
  $('t-captions').checked = !!s.captionsEnabled;
  $('t-bionic').checked = !!s.bionicReadingEnabled;
  $('t-flashes').checked = !!s.visualFlashesEnabled;
  $('t-single-keys').checked = s.singleKeyShortcuts !== false;
  $('font-style').value = s.fontStyle || 'system';
  const mappings = { focusToggle: 'KeyF', voiceToggle: 'KeyG', readScreen: 'KeyH', ...s.singleKeyMappings };
  document.querySelectorAll('[data-remap]').forEach((button) => {
    button.textContent = keyLabel(mappings[button.dataset.remap]);
  });
  $('font-scale').value = s.fontScale || 100;
  $('font-out').textContent = `${s.fontScale || 100}%`;
  $('speech-lang').value = s.speechLang || 'en-IN';
}

async function refresh() { paint(await send({ type: 'GET_STATUS' })); }

async function paintShortcuts() {
  const list = $('keys');
  list.textContent = '';
  const settings = (await send({ type: 'GET_STATUS' })).settings || {};
  const mappings = { focusToggle: 'KeyF', voiceToggle: 'KeyG', readScreen: 'KeyH', ...settings.singleKeyMappings };
  const commands = new Map((await chrome.commands.getAll()).map((command) => [command.name, command.shortcut || 'not set']));
  [
    ['Focus mode', `${keyLabel(mappings.focusToggle)} (backup ${commands.get('focus-toggle') || 'not set'})`],
    ['Voice commands', `${keyLabel(mappings.voiceToggle)} (backup ${commands.get('voice-toggle') || 'not set'})`],
    ['Read Screen (press again to stop)', `${keyLabel(mappings.readScreen)} (backup ${commands.get('read-screen') || 'not set'})`],
    ['Show shortcut list', '? (Shift+/)'],
    ['Stop speech and close panels', 'Esc']
  ].forEach(([description, shortcut]) => {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = description;
    const key = document.createElement('kbd');
    key.textContent = shortcut;
    li.append(name, key);
    list.append(li);
  });
}

function keyLabel(code) {
  if (code?.startsWith('Key')) return code.slice(3);
  if (code?.startsWith('Digit')) return code.slice(5);
  return code || 'unset';
}

function paintSelfTest(result) {
  const list = $('self-test-list');
  list.textContent = '';
  result.checks.forEach((check) => {
    const item = document.createElement('li');
    item.className = check.ok ? 'check-pass' : 'check-fail';
    const icon = document.createElement('span');
    icon.className = 'check-icon';
    icon.setAttribute('aria-label', check.ok ? 'Pass' : 'Fail');
    icon.textContent = check.ok ? '✓' : '✗';
    const content = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = check.label;
    const detail = document.createElement('p');
    detail.textContent = check.detail;
    content.append(title, detail);
    if (check.hint) {
      const hint = document.createElement('small');
      hint.textContent = `Fix: ${check.hint}`;
      content.append(hint);
    }
    item.append(icon, content);
    list.append(item);
  });
  $('self-test-total').textContent = `Completed in ${result.totalMs} ms.`;
}

$('self-test-btn').addEventListener('click', async () => {
  const button = $('self-test-btn');
  const results = $('self-test-results');
  button.disabled = true;
  button.textContent = 'Running self-test…';
  results.hidden = false;
  $('self-test-list').textContent = '';
  $('self-test-total').textContent = 'Checking the active tab and API…';
  try {
    const result = await send({ type: 'SELF_TEST' });
    if (result.error) throw new Error(result.error);
    lastSelfTest = result;
    paintSelfTest(result);
  } catch (error) {
    $('self-test-total').textContent = `Self-test could not complete: ${error.message}`;
  } finally {
    button.disabled = false;
    button.textContent = 'Run self-test';
  }
});

$('self-test-copy').addEventListener('click', async () => {
  if (!lastSelfTest) return;
  try {
    await navigator.clipboard.writeText(AED_DIAGNOSTICS.formatSelfTestResults(lastSelfTest));
    $('self-test-total').textContent = `Completed in ${lastSelfTest.totalMs} ms. Results copied.`;
  } catch (error) {
    $('self-test-total').textContent = `Could not copy results: ${error.message}`;
  }
});

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('email').value.trim();
  const password = $('password').value;
  const msg = $('login-msg');
  if (!email || !password) { msg.textContent = 'Enter your email and password.'; return; }
  msg.textContent = 'Logging in…';
  $('login-btn').disabled = true;
  const res = await send({ type: 'LOGIN', email, password });
  $('login-btn').disabled = false;
  if (res.ok) { $('password').value = ''; msg.textContent = ''; refresh(); }
  else msg.textContent = res.error || 'Login failed.';
});

$('signup-btn').onclick = () => chrome.tabs.create({ url: AED_CONFIG.SIGNUP_URL });
$('dash-btn').onclick = () => chrome.tabs.create({ url: AED_CONFIG.DASHBOARD_URL });
$('keys-btn').onclick = () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
$('logout-btn').onclick = async () => { await send({ type: 'LOGOUT' }); refresh(); };
$('reset-btn').onclick = async () => { await send({ type: 'RESET_LOCAL' }); refresh(); };
$('sync-btn').onclick = async () => {
  $('acct-sync').textContent = 'Syncing…';
  const res = await send({ type: 'SYNC_NOW' });
  if (!res.ok && res.reason === 'network') $('acct-sync').textContent = 'Could not reach the server. Using saved settings.';
  else refresh();
};

$('t-contrast').onchange = (e) => setLocal({ theme: e.target.checked ? 'high-contrast' : 'default' });
$('t-focus').onchange = (e) => setLocal({ focusModeEnabled: e.target.checked });
$('t-bar').onchange = (e) => setLocal({ controlBarEnabled: e.target.checked });
$('t-captions').onchange = (e) => setLocal({ captionsEnabled: e.target.checked });
$('t-bionic').onchange = (e) => setLocal({ bionicReadingEnabled: e.target.checked });
$('t-flashes').onchange = (e) => setLocal({ visualFlashesEnabled: e.target.checked });
$('t-single-keys').onchange = (e) => setLocal({ singleKeyShortcuts: e.target.checked });
$('font-style').onchange = (e) => setLocal({ fontStyle: e.target.value });
$('speech-lang').onchange = (e) => setLocal({ speechLang: e.target.value });
let capturingAction = null;
document.querySelectorAll('[data-remap]').forEach((button) => {
  button.addEventListener('click', () => {
    capturingAction = button.dataset.remap;
    $('remap-status').textContent = 'Press a letter or number, or Escape to cancel.';
  });
});
window.addEventListener('keydown', async (event) => {
  if (!capturingAction) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (event.code === 'Escape') {
    capturingAction = null;
    $('remap-status').textContent = 'Shortcut remapping cancelled.';
    return;
  }
  if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || event.repeat
    || !/^(Key[A-Z]|Digit[0-9])$/.test(event.code)) {
    $('remap-status').textContent = 'Use one unmodified letter or number key.';
    return;
  }
  const settings = (await send({ type: 'GET_STATUS' })).settings || {};
  const mappings = { focusToggle: 'KeyF', voiceToggle: 'KeyG', readScreen: 'KeyH', ...settings.singleKeyMappings };
  if (Object.entries(mappings).some(([action, code]) => action !== capturingAction && code === event.code)) {
    $('remap-status').textContent = 'That key is already assigned. Choose a different key.';
    return;
  }
  mappings[capturingAction] = event.code;
  await setLocal({ singleKeyMappings: mappings });
  capturingAction = null;
  $('remap-status').textContent = 'Shortcut updated.';
  refresh();
});
let fontTimer;
$('font-scale').oninput = (e) => {
  $('font-out').textContent = `${e.target.value}%`;
  clearTimeout(fontTimer);
  fontTimer = setTimeout(() => setLocal({ fontScale: Number(e.target.value) }), 250);
};

chrome.runtime.onMessage.addListener((m) => {
  if (m.type === 'SETTINGS_UPDATED') {
    refresh();
    paintShortcuts();
  }
});
refresh();
paintShortcuts();

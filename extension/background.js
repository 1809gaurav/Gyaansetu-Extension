/* Gyaansetu – background service worker.
   Owns: auth token, profile cache, sync, tab capture, ALL API calls.
   Content scripts and the popup never see the token. */
importScripts('config.js');
importScripts('content/captureGeometry.js');
importScripts('commandGuard.js');

const K = { auth: 'aed_auth', profile: 'aed_profile', local: 'aed_local', lastSync: 'aed_last_sync' };
const SITE_PATTERNS = ['https://*.youtube.com/*', 'https://*.pw.live/*', 'https://*.unacademy.com/*'];
const STALE_MS = 60 * 1000;
const COMMAND_NAMES = {
  'read-screen': 'readScreen',
  'voice-toggle': 'voiceToggle',
  'focus-toggle': 'focusToggle'
};
const VALID_ACTIONS = new Set(['readScreen', 'voiceToggle', 'focusToggle', 'help']);
const commandGuard = AED_COMMAND_GUARD.create(300);
const videoOwners = new Map();
const DEFAULT_PREFS = {
  theme: 'default',
  fontStyle: 'system',
  fontScale: 100,
  ttsSpeed: 1.0,
  speechLang: 'en-IN',
  focusModeEnabled: false,
  controlBarEnabled: false,
  captionsEnabled: false,
  visualFlashesEnabled: false,
  bionicReadingEnabled: false,
  singleKeyShortcuts: true,
  singleKeyMappings: {
    focusToggle: 'KeyF',
    voiceToggle: 'KeyG',
    readScreen: 'KeyH'
  }
};

const getKey = async (k) => (await chrome.storage.local.get(k))[k];
const setKeys = (o) => chrome.storage.local.set(o);

function deviceLabel() {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? 'Edge' : 'Chrome';
  const os = /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'device';
  return `${browser} on ${os}`;
}

function api(path, { method = 'GET', body, token, headers = {}, signal } = {}) {
  return fetch(AED_CONFIG.API_BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers
    },
    body: body ? JSON.stringify(body) : undefined,
    signal
  });
}

/* ---------- settings ---------- */
async function getEffectiveSettings() {
  const cached = await getKey(K.profile);
  const local = (await getKey(K.local)) || {};
  const fromProfile = cached?.profile?.accessibilityPreferences || {};
  return { ...DEFAULT_PREFS, ...fromProfile, ...local };
}

async function broadcast() {
  const settings = await getEffectiveSettings();
  const tabs = await chrome.tabs.query({ url: SITE_PATTERNS });
  for (const t of tabs) chrome.tabs.sendMessage(t.id, { type: 'SETTINGS_UPDATED', settings }).catch(() => {});
  chrome.runtime.sendMessage({ type: 'SETTINGS_UPDATED', settings }).catch(() => {});
}

/* ---------- auth ---------- */
async function login(email, password) {
  let res;
  try {
    res = await api('/auth/login', {
      method: 'POST',
      body: { email, password, client: 'extension', deviceLabel: deviceLabel() }
    });
  } catch (e) {
    return { ok: false, error: 'Could not reach the Gyaansetu server. It may be waking up, so try again in a moment.' };
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, error: data?.error?.message || 'Login failed. Check your email and password.' };
  await setKeys({ [K.auth]: { token: data.token, sessionId: data.sessionId, email: data.user?.email || email } });
  await syncProfile(true);
  return { ok: true };
}

async function logout() {
  const auth = await getKey(K.auth);
  if (auth && auth.sessionId) {
    api(`/user/sessions/${auth.sessionId}`, { method: 'DELETE', token: auth.token }).catch(() => {});
  }
  await chrome.storage.local.remove([K.auth, K.profile, K.local, K.lastSync]);
  await broadcast();
  return { ok: true };
}

/* ---------- sync ---------- */
async function syncProfile(force = false) {
  const auth = await getKey(K.auth);
  if (!auth) return { ok: false, reason: 'logged-out' };
  const cached = await getKey(K.profile);

  try {
    const headers = {};
    if (!force && cached?.etag) headers['If-None-Match'] = cached.etag;
    const res = await api('/user/profile', { token: auth.token, headers });

    if (res.status === 401) {
      await chrome.storage.local.remove([K.auth]);
      await broadcast();
      return { ok: false, reason: 'unauthorized' };
    }
    if (res.status === 304 && cached) {
      await setKeys({ [K.profile]: { ...cached, fetchedAt: Date.now() } });
    } else if (res.ok) {
      const data = await res.json();
      const profile = data.user || data;
      // A newer version saved on the dashboard replaces any quick-toggle overrides.
      if (cached?.profile?.preferencesVersion !== profile.preferencesVersion) {
        const local = (await getKey(K.local)) || {};
        const shortcutPrefs = {};
        if (Object.hasOwn(local, 'singleKeyShortcuts')) shortcutPrefs.singleKeyShortcuts = local.singleKeyShortcuts;
        if (Object.hasOwn(local, 'singleKeyMappings')) shortcutPrefs.singleKeyMappings = local.singleKeyMappings;
        if (Object.keys(shortcutPrefs).length) await setKeys({ [K.local]: shortcutPrefs });
        else await chrome.storage.local.remove([K.local]);
      }
      await setKeys({ [K.profile]: { profile, etag: res.headers.get('ETag'), fetchedAt: Date.now() } });
      await broadcast();
    } else {
      return { ok: false, reason: 'server' };
    }
    api('/extension/heartbeat', { method: 'POST', token: auth.token }).catch(() => {});
    await setKeys({ [K.lastSync]: Date.now() });
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: 'network' }; // keep using the cache
  }
}

async function maybeRefresh() {
  const cached = await getKey(K.profile);
  if (!cached || Date.now() - (cached.fetchedAt || 0) > STALE_MS) syncProfile(false);
}

chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'aed-sync') syncProfile(false); });
chrome.runtime.onInstalled.addListener(() => chrome.alarms.create('aed-sync', { periodInMinutes: 15 }));
chrome.runtime.onStartup.addListener(() => {
  chrome.alarms.create('aed-sync', { periodInMinutes: 15 });
  syncProfile(false);
});

/* ---------- Read Screen: capture, crop, call API ---------- */
function bytesToBase64(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return btoa(bin);
}

function base64Size(base64) {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return base64.length * 0.75 - padding;
}

async function captureAndCrop(tabId, windowId, geometry, sourceFrameId = 0) {
  if (!geometry) throw new Error('Video geometry is unavailable; refusing to capture the full tab.');
  const preparedFrames = [];
  let dataUrl;
  try {
    for (const frameId of new Set([0, sourceFrameId])) {
      const ready = await chrome.tabs.sendMessage(tabId, { type: 'PREPARE_CAPTURE' }, { frameId });
      if (!ready?.ok) throw new Error(`Could not hide frame ${frameId} overlays before capture.`);
      preparedFrames.push(frameId);
    }
    dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: 'jpeg', quality: 85 });
  } finally {
    let restoreError;
    for (const frameId of preparedFrames.reverse()) {
      try {
        const restored = await chrome.tabs.sendMessage(tabId, { type: 'CAPTURE_COMPLETE' }, { frameId });
        if (!restored?.ok) throw new Error(`Could not restore frame ${frameId} overlays after capture.`);
      } catch (error) {
        if (!restoreError) restoreError = error;
      }
    }
    if (restoreError) throw restoreError;
  }

  const blob = await (await fetch(dataUrl)).blob();
  const bmp = await createImageBitmap(blob);
  const crop = globalThis.AED_CAPTURE_GEOMETRY.calculateVideoCrop({
    ...geometry,
    screenshotWidth: bmp.width,
    screenshotHeight: bmp.height
  });
  if (!crop) throw new Error('Video crop rectangle is outside the captured viewport.');
  const { x: sx, y: sy, width: sw, height: sh } = crop.pixelRect;
  const scale = Math.min(1, 1280 / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, w, h);

  // Black-frame check (protected / DRM video often captures as black).
  const px = ctx.getImageData(0, 0, w, h).data;
  let sum = 0, n = 0;
  for (let i = 0; i < px.length; i += 4 * 97) { sum += px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114; n++; }
  const dark = n > 0 && sum / n < 4;

  const out = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
  const base64 = bytesToBase64(new Uint8Array(await out.arrayBuffer()));
  return {
    base64,
    dark,
    width: w,
    height: h,
    sizeBytes: base64Size(base64),
    path: 'tab-screenshot',
    cropRect: crop.pixelRect
  };
}

async function readScreen(sender, {
  geometry,
  lang,
  imageBase64,
  imageWidth,
  imageHeight,
  imageSizeBytes,
  cropRect,
  captureStatus,
  grabMs = 0
}) {
  const auth = await getKey(K.auth);
  if (!auth) return { error: 'Not logged in. Log in from the Gyaansetu popup before using Read Screen.' };

  let cap;
  if (imageBase64) {
    if (imageBase64.length > 1_450_000) return { error: 'This frame is too large to send. Try a smaller video or window.' };
    cap = {
      base64: imageBase64,
      dark: captureStatus === 'black',
      width: imageWidth,
      height: imageHeight,
      sizeBytes: imageSizeBytes,
      path: 'video-frame',
      cropRect
    };
  } else if (captureStatus === 'black') {
    return { error: 'This frame is black or protected. Try the transcript or lecture notes instead.' };
  } else {
    const fallbackStartedAt = Date.now();
    try {
      cap = await captureAndCrop(sender.tab.id, sender.tab.windowId, geometry, sender.frameId ?? 0);
      grabMs += Date.now() - fallbackStartedAt;
    } catch (error) {
      if (captureStatus === 'tainted') {
        return { error: 'This video frame is protected or tainted, and the cropped tab screenshot fallback failed.' };
      }
      return { error: 'Could not capture the video. Refresh the page and try again.' };
    }
  }
  console.info('Read Screen capture:', {
    path: cap.path,
    sizeBytes: cap.sizeBytes,
    width: cap.width,
    height: cap.height,
    cropRect: cap.cropRect
  });
  if (cap.dark) return { error: 'This frame is black or protected. Try the transcript or lecture notes instead.' };
  if (cap.base64.length > 1_450_000) return { error: 'This frame is too large to send. Try a smaller video or window.' };

  const requestStartedAt = Date.now();
  try {
    const res = await api('/ai/read-frame', { method: 'POST', token: auth.token, body: { imageBase64: cap.base64, lang } });
    const roundTripMs = Date.now() - requestStartedAt;
    if (res.status === 401) {
      await chrome.storage.local.remove([K.auth]);
      return { error: 'Not logged in. Your session expired; log in from the Gyaansetu popup again.', grabMs, roundTripMs };
    }
    if (res.status === 429) return { error: 'You are being rate limited. Wait a moment, then try again.', grabMs, roundTripMs };
    if (res.status === 413) return { error: 'This frame is too large to send. Try a smaller video or window.', grabMs, roundTripMs };
    if (res.status === 503) {
      return { error: 'Gyaansetu server is unavailable or waking up. Wait a moment, then try again.', grabMs, roundTripMs };
    }
    if (!res.ok && res.status !== 502 && res.status !== 504) return { error: `The reading service returned HTTP ${res.status}. Try again.`, grabMs, roundTripMs };
    const data = await res.json();
    const reason = data?.details?.reason || data?.error?.reason || (data?.text?.startsWith('Demo:') ? 'demo_mode' : undefined);
    if (reason === 'demo_mode' || data?.text?.startsWith('Demo:')) {
      return { error: 'Gyaansetu server has no vision key configured.', details: { reason: 'missing_key' }, grabMs, roundTripMs };
    }
    if (reason === 'missing_key') {
      return { error: 'Gyaansetu server has no vision key configured.', details: { reason: 'missing_key' }, grabMs, roundTripMs };
    }
    if (reason === 'bad_key') {
      return { error: 'The vision key is not valid.', details: { reason: 'bad_key' }, grabMs, roundTripMs };
    }
    if (reason === 'bad_model') {
      return { error: 'The vision model name is wrong.', details: { reason: 'bad_model' }, grabMs, roundTripMs };
    }
    if (reason === 'rate_limited') {
      return { error: 'The vision provider is rate-limited right now.', details: { reason: 'rate_limited' }, grabMs, roundTripMs };
    }
    if (reason === 'timeout') {
      return { error: 'The vision request timed out.', details: { reason: 'timeout' }, grabMs, roundTripMs };
    }
    if (reason === 'network') {
      return { error: 'Could not reach the vision provider.', details: { reason: 'network' }, grabMs, roundTripMs };
    }
    if (reason === 'provider_error') {
      return { error: 'The vision provider returned an error.', details: { reason: 'provider_error' }, grabMs, roundTripMs };
    }
    if (!data.text || !data.text.trim()) return { error: 'There is no readable text in this frame.', grabMs, roundTripMs };
    return {
      text: data.text,
      spokenText: data.spokenText || data.text,
      audioBase64: data.audioBase64 || null,
      grabMs,
      roundTripMs,
      previewImageBase64: cap.base64,
      capture: {
        path: cap.path,
        width: cap.width,
        height: cap.height,
        sizeBytes: cap.sizeBytes,
        cropRect: cap.cropRect
      }
    };
  } catch (error) {
    return {
      error: 'Could not reach Gyaansetu server. It may be waking up; wait a moment and try again.',
      details: { reason: 'timeout' },
      grabMs,
      roundTripMs: Date.now() - requestStartedAt
    };
  }
}

async function selfTest() {
  const startedAt = Date.now();
  const checks = [];
  const add = (key, label, ok, detail, hint = '') => checks.push({ key, label, ok, detail, hint });
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const auth = await getKey(K.auth);
  add('login', 'Logged in', !!auth, auth ? `Signed in as ${auth.email || 'account'}` : 'No extension token found.', 'Log in in the popup.');

  let apiOrigin;
  try {
    apiOrigin = new URL(AED_CONFIG.API_BASE).origin;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const healthStartedAt = Date.now();
    try {
      const response = await fetch(`${apiOrigin}/health`, { signal: controller.signal });
      const healthMs = Date.now() - healthStartedAt;
      add('api', 'API reachable', response.ok, `HTTP ${response.status} in ${healthMs} ms`, response.ok ? '' : 'Start the API and confirm its /health endpoint.');
    } finally {
      clearTimeout(timer);
    }
  } catch (error) {
    add('api', 'API reachable', false, `Unavailable (${error.name === 'AbortError' ? 'timed out' : error.message}).`, 'Start the API or wait for the server to wake up.');
  }

  let profileStatus = 'not requested';
  let preferencesVersion = 'unavailable';
  if (auth && apiOrigin) {
    try {
      const response = await api('/user/profile', { token: auth.token });
      profileStatus = `HTTP ${response.status}`;
      if (response.ok) {
        const profile = await response.json();
        preferencesVersion = profile.preferencesVersion ?? 'not returned';
      }
    } catch (error) {
      profileStatus = 'network error';
    }
  }
  const profileOk = !!auth && profileStatus === 'HTTP 200';
  add('profile', 'Profile fetch', profileOk, `${profileStatus}; preferencesVersion ${preferencesVersion}`, profileOk ? '' : 'Log in again and confirm the API is reachable.');

  const hostname = (() => {
    try { return new URL(tab?.url || '').hostname.toLowerCase(); } catch (error) { return ''; }
  })();
  const supportedSite = /(^|\.)youtube\.com$|(^|\.)pw\.live$|(^|\.)unacademy\.com$/.test(hostname);
  add('site', 'Supported active tab', supportedSite, hostname || 'No active page URL available.', 'Open YouTube, pw.live, or Unacademy.');

  let ping;
  try {
    if (!tab?.id) throw new Error('No active tab.');
    ping = await chrome.tabs.sendMessage(tab.id, { type: 'PING' });
    if (!ping?.alive) throw new Error(ping?.error || 'No content-script reply.');
    add('content', 'Content script', true, 'PING replied on the active tab.');
  } catch (error) {
    add('content', 'Content script', false, error.message, 'Refresh the page after reloading the extension.');
  }

  const video = ping?.video;
  const videoFound = !!video?.found;
  add(
    'video',
    'Video found',
    videoFound,
    videoFound ? `${video.width} × ${video.height}; readyState ${video.readyState}` : 'No visible video element was found.',
    videoFound ? '' : 'Open a lesson and wait for its video to load.'
  );

  let frame = video?.frame;
  if (videoFound && (!frame?.imageBase64 || frame.status !== 'ok') && tab?.windowId != null) {
    try {
      const fallback = await captureAndCrop(tab.id, tab.windowId, video.geometry);
      frame = {
        status: fallback.dark ? 'black' : 'ok',
        width: fallback.width,
        height: fallback.height,
        sizeBytes: fallback.sizeBytes,
        imageBase64: fallback.base64
      };
    } catch (error) {
      if (!frame) frame = { status: 'unavailable' };
    }
  }
  const frameStatus = frame?.status || 'unavailable';
  const frameSize = frame?.sizeBytes ? `${(frame.sizeBytes / 1024).toFixed(1)} KB` : '0 KB';
  add(
    'frame',
    'Frame grab',
    frameStatus === 'ok' && !!frame?.imageBase64,
    `${frameStatus}; ${frame?.width || 0} × ${frame?.height || 0}; ${frameSize}`,
    frameStatus === 'tainted'
      ? 'The video is protected; the tab screenshot fallback could not read it.'
      : frameStatus === 'black'
        ? 'Try another frame or use the lecture transcript.'
        : 'Play the video and retry the frame grab.'
  );

  if (auth && frameStatus === 'ok' && frame?.imageBase64) {
    const readStartedAt = Date.now();
    try {
      const response = await api('/ai/read-frame', {
        method: 'POST',
        token: auth.token,
        body: { imageBase64: frame.imageBase64, lang: 'en-IN' }
      });
      const responseMs = Date.now() - readStartedAt;
      const data = await response.json().catch(() => ({}));
      const isDemo = typeof data.text === 'string' && data.text.startsWith('Demo:');
      const ok = response.ok && !isDemo;
      add(
        'readFrame',
        'Read-frame round trip',
        ok,
        `HTTP ${response.status} in ${responseMs} ms; Demo: ${isDemo ? 'yes' : 'no'}`,
        isDemo ? 'Server is in demo mode: set VISION_API_KEY.' : response.status === 429 ? 'Wait for the rate limit to reset.' : ok ? '' : 'Check the server logs and vision-provider configuration.'
      );
    } catch (error) {
      add('readFrame', 'Read-frame round trip', false, `Network error: ${error.message}`, 'Check that the API is running and reachable.');
    }
  } else {
    add('readFrame', 'Read-frame round trip', false, 'Skipped because login or a readable frame is missing.', 'Fix the login and frame-grab checks first.');
  }

  const permission = ping?.microphonePermission || 'unavailable';
  const recognition = !!ping?.speechRecognitionAvailable;
  const microphoneOk = permission === 'granted' && recognition;
  add(
    'microphone',
    'Microphone and recognition',
    microphoneOk,
    `Page permission: ${permission}; SpeechRecognition: ${recognition ? 'available' : 'unavailable'}`,
    microphoneOk ? '' : 'Allow microphone access for this page origin and use a browser with SpeechRecognition.'
  );

  const voices = ping?.voices || { count: 0, hasIndianEnglish: false, hasHindi: false };
  const voiceOk = voices.count > 0 && (voices.hasIndianEnglish || voices.hasHindi);
  add(
    'speech',
    'Speech synthesis voices',
    voiceOk,
    `${voices.count} voices; en-IN: ${voices.hasIndianEnglish ? 'yes' : 'no'}; hi-IN: ${voices.hasHindi ? 'yes' : 'no'}`,
    voiceOk ? '' : 'Install or enable a speech voice for English (India) or Hindi.'
  );
  return { checks, totalMs: Date.now() - startedAt };
}

function recordVideoOwner(tabId, frameId, hasVideo, area) {
  let frames = videoOwners.get(tabId);
  if (!frames) {
    frames = new Map();
    videoOwners.set(tabId, frames);
  }
  if (!hasVideo) frames.delete(frameId);
  else frames.set(frameId, { area: Number.isFinite(area) ? area : 0, updatedAt: Date.now() });
  if (frames.size === 0) videoOwners.delete(tabId);
}

function getVideoOwnerFrame(tabId) {
  const frames = videoOwners.get(tabId);
  if (!frames) return 0;
  for (const [frameId, entry] of frames) {
    if (Date.now() - entry.updatedAt > 15_000) frames.delete(frameId);
  }
  const owner = [...frames.entries()].sort((a, b) => b[1].area - a[1].area)[0];
  if (!owner) videoOwners.delete(tabId);
  return owner ? owner[0] : 0;
}

async function dispatchCommand(tabId, name, source) {
  if (!VALID_ACTIONS.has(name) || !commandGuard.accept(`${tabId}:${name}`, Date.now(), source)) return;
  const frameId = name === 'focusToggle' || name === 'help' ? 0 : getVideoOwnerFrame(tabId);
  const message = { type: 'COMMAND', name };
  if (name === 'help') {
    const settings = await getEffectiveSettings();
    const mappings = settings.singleKeyMappings || DEFAULT_PREFS.singleKeyMappings;
    const commands = new Map((await chrome.commands.getAll()).map((command) => [command.name, command.shortcut || 'not set']));
    const keyLabel = (code) => code?.startsWith('Key') ? code.slice(3) : code?.startsWith('Digit') ? code.slice(5) : code || 'unset';
    message.shortcuts = [
      { description: 'Focus mode', shortcut: `${keyLabel(mappings.focusToggle)} (backup ${commands.get('focus-toggle') || 'not set'})` },
      { description: 'Voice commands', shortcut: `${keyLabel(mappings.voiceToggle)} (backup ${commands.get('voice-toggle') || 'not set'})` },
      { description: 'Read Screen; press again to stop', shortcut: `${keyLabel(mappings.readScreen)} (backup ${commands.get('read-screen') || 'not set'})` },
      { description: 'Show this shortcut list', shortcut: '? (Shift+/)' },
      { description: 'Stop speech and close panels', shortcut: 'Esc' }
    ];
  }
  await chrome.tabs.sendMessage(tabId, message, { frameId }).catch(() => {});
}

chrome.tabs.onRemoved.addListener((tabId) => {
  videoOwners.delete(tabId);
  for (const name of VALID_ACTIONS) commandGuard.remove(`${tabId}:${name}`);
});

/* ---------- browser-level backups ---------- */
chrome.commands.onCommand.addListener(async (command, tab) => {
  if (!tab?.id) [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  const name = COMMAND_NAMES[command];
  if (name) await dispatchCommand(tab.id, name, 'browser-backup');
});

/* ---------- message router ---------- */
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    switch (msg.type) {
      case 'GET_SETTINGS': {
        if (msg.refresh) maybeRefresh();
        return { settings: await getEffectiveSettings() };
      }
      case 'GET_STATUS': {
        const auth = await getKey(K.auth);
        return {
          loggedIn: !!auth,
          email: auth?.email || null,
          lastSync: (await getKey(K.lastSync)) || null,
          device: deviceLabel(),
          settings: await getEffectiveSettings()
        };
      }
      case 'LOGIN': return login(msg.email, msg.password);
      case 'LOGOUT': return logout();
      case 'SYNC_NOW': return syncProfile(true);
      case 'SET_LOCAL': {
        // Local overrides only. Dashboard preferences win when preferencesVersion changes.
        // Shortcut mappings are extension-only and are not stored in MongoDB.
        const local = (await getKey(K.local)) || {};
        await setKeys({ [K.local]: { ...local, ...msg.patch } });
        await broadcast();
        return { ok: true };
      }
      case 'RESET_LOCAL': {
        await chrome.storage.local.remove([K.local]);
        await broadcast();
        return { ok: true };
      }
      case 'READ_SCREEN': {
        const result = await readScreen(sender, msg);
        return { ...result, reqId: msg.reqId };
      }
      case 'VIDEO_OWNER': {
        if (sender.tab?.id != null && sender.frameId != null) {
          recordVideoOwner(sender.tab.id, sender.frameId, !!msg.hasVideo, msg.area);
        }
        return { ok: true };
      }
      case 'KEY_ACTION': {
        if (!sender.tab?.id || !VALID_ACTIONS.has(msg.name)) return { error: 'invalid-key-action' };
        await dispatchCommand(sender.tab.id, msg.name, 'single-key');
        return { ok: true };
      }
      case 'SELF_TEST': return selfTest();
      default: return { error: 'unknown-message' };
    }
  })().then(sendResponse).catch((e) => sendResponse({ error: String(e) }));
  return true;
});

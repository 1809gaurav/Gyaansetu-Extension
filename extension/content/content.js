/* Gyaansetu – content bootstrap: settings, commands, observers. Loaded last. */
(() => {
  const AED = window.AED;
  if (!AED || AED.started) return;
  AED.started = true;
  AED.adapter = AED.adapters.find((a) => { try { return a.match(); } catch (e) { return false; } }) || AED.genericAdapter;

  const root = document.documentElement;
  const setAttr = (name, val) => (val == null ? root.removeAttribute(name) : root.setAttribute(name, val));
  let captionsAppliedFor = null;
  let lastSettingsHash = null;

  function ensureFonts() {
    if (document.getElementById('aed-font-faces')) return;
    let lexend;
    let opendyslexic;
    try {
      lexend = chrome.runtime.getURL('assets/fonts/lexend-latin-400-normal.woff2');
      opendyslexic = chrome.runtime.getURL('assets/fonts/opendyslexic-latin-400-normal.woff2');
    } catch (error) {
      return;
    }
    const style = document.createElement('style');
    style.id = 'aed-font-faces';
    style.textContent = `
      @font-face { font-family: "AED Lexend"; src: url("${lexend}") format("woff2"); font-weight: 400; font-style: normal; font-display: swap; }
      @font-face { font-family: "AED OpenDyslexic"; src: url("${opendyslexic}") format("woff2"); font-weight: 400; font-style: normal; font-display: swap; }
    `;
    root.append(style);
  }

  function applySettings() {
    const s = AED.settings;
    if (!s) return;
    ensureFonts();
    setAttr('data-aed-theme', s.theme && s.theme !== 'default' ? s.theme : null);
    setAttr('data-aed-focus', s.focusModeEnabled ? '1' : null);
    setAttr('data-aed-font', s.fontStyle && s.fontStyle !== 'system' ? s.fontStyle : null);
    if (s.fontScale > 100) {
      root.style.setProperty('--aed-font-scale', String(s.fontScale / 100));
      setAttr('data-aed-fontscale', '1');
    } else {
      root.style.removeProperty('--aed-font-scale');
      setAttr('data-aed-fontscale', null);
    }
    AED.modules.focus.apply(!!s.focusModeEnabled);
    AED.modules.controlBar.apply(!!s.controlBarEnabled);
    AED.modules.bionic?.apply(!!s.bionicReadingEnabled);
    AED.modules.flashes?.apply(!!s.visualFlashesEnabled);

    // Auto-enable captions once per page/video so a manual "off" is not fought.
    if (s.captionsEnabled && captionsAppliedFor !== location.href) {
      if (AED.adapter.setCaptions(true)) captionsAppliedFor = location.href;
    }
    if (AED.modules.voice.rec) AED.modules.voice.rec.lang = s.speechLang || 'en-IN';
  }

  function applySettingsIfChanged(settings, force = false) {
    const hash = AED_DIAGNOSTICS.settingsHash(settings);
    if (!force && hash === lastSettingsHash) return false;
    AED.settings = settings;
    lastSettingsHash = hash;
    applySettings();
    return true;
  }

  async function pageDiagnostics() {
    const video = AED.getPrimaryVideo();
    const frame = video ? AED.captureVideoFrame(video) : { status: 'unavailable', width: 0, height: 0 };
    const rect = video?.getBoundingClientRect();
    const geometry = video ? await AED.topFrameRect(AED.videoGeometry(video).elementRect) : null;
    let microphonePermission = 'unavailable';
    try {
      microphonePermission = (await navigator.permissions.query({ name: 'microphone' })).state;
    } catch (error) {}
    const voices = window.speechSynthesis?.getVoices?.() || [];
    return {
      alive: true,
      devicePixelRatio: window.devicePixelRatio || 1,
      video: video ? {
        found: true,
        width: video.videoWidth,
        height: video.videoHeight,
        readyState: video.readyState,
        rect: rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null,
        geometry: geometry ? {
          ...AED.videoGeometry(video),
          elementRect: geometry.rect,
          viewportWidth: geometry.viewportWidth,
          viewportHeight: geometry.viewportHeight
        } : null,
        frame
      } : { found: false, width: 0, height: 0, readyState: 0, frame },
      microphonePermission,
      speechRecognitionAvailable: !!(window.SpeechRecognition || window.webkitSpeechRecognition),
      voices: {
        count: voices.length,
        hasIndianEnglish: voices.some((voice) => voice.lang.toLowerCase() === 'en-in'),
        hasHindi: voices.some((voice) => voice.lang.toLowerCase() === 'hi-in')
      }
    };
  }

  async function load(refresh) {
    const res = await AED.sendBG({ type: 'GET_SETTINGS', refresh: !!refresh });
    if (res.settings) applySettingsIfChanged(res.settings);
  }

  /* ---- commands from the background (keyboard shortcuts) ---- */
  function reportVideoOwner() {
    const video = AED.getPrimaryVideo();
    const rect = video?.getBoundingClientRect();
    AED.sendBG({
      type: 'VIDEO_OWNER',
      hasVideo: !!video,
      area: rect ? rect.width * rect.height : 0
    });
  }

  function handleCommand(msg) {
    switch (msg.name) {
      case 'readScreen': if (AED.getPrimaryVideo()) AED.modules.readScreen.run(); break;
      case 'voiceToggle': if (AED.getPrimaryVideo()) AED.modules.voice.toggle(); break;
      case 'focusToggle':
        if (!AED.isTop) break;
        { const next = !AED.settings?.focusModeEnabled;
          AED.setPref({ focusModeEnabled: next });
          AED.say(next ? 'Focus mode on' : 'Focus mode off'); }
        break;
      case 'help':
        if (!AED.isTop) break;
        {
          const lines = (msg.shortcuts || []).map((shortcut) => `${shortcut.description}: ${shortcut.shortcut}`);
          if (!lines.length) {
            lines.push('Focus mode: F (Alt+Shift+F backup)');
            lines.push('Voice commands: G (Alt+Shift+G backup)');
            lines.push('Read Screen; press again to stop: H (Alt+Shift+H backup)');
            lines.push('Show this shortcut list: ? (Shift+/)');
            lines.push('Stop speech and close panels: Esc');
          }
          lines.push('Say “stop listening” to turn voice commands off');
          const text = lines.join('. ');
          AED.showPanel({ title: 'Gyaansetu shortcuts', text: lines.join('\n') });
          AED.speak(text); }
        break;
    }
  }

  function editableTarget(target) {
    const element = target instanceof Element ? target : document.activeElement;
    if (!(element instanceof Element)) return false;
    return element.matches('input, textarea, select')
      || element.isContentEditable
      || !!element.closest('[contenteditable]:not([contenteditable="false"]), [role~="textbox"], [role~="searchbox"], [role~="combobox"]');
  }

  function onKeyDown(event) {
    if (event.code === 'Escape') {
      if (AED.speaking || AED.audioPlaying || document.querySelector('.aed-panel')) {
        AED.stopAll();
        AED.closePanel();
      }
      return;
    }
    if (event.repeat || editableTarget(event.target)) return;
    const noModifiers = !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey;
    if (event.code === 'Slash' && event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault();
      event.stopImmediatePropagation();
      AED.sendBG({ type: 'KEY_ACTION', name: 'help' });
      return;
    }
    if (!noModifiers || AED.settings?.singleKeyShortcuts === false) return;
    const defaults = { focusToggle: 'KeyF', voiceToggle: 'KeyG', readScreen: 'KeyH' };
    const mappings = { ...defaults, ...AED.settings?.singleKeyMappings };
    const action = Object.keys(defaults).find((name) => mappings[name] === event.code);
    if (!action) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    AED.sendBG({ type: 'KEY_ACTION', name: action });
  }
  window.addEventListener('keydown', onKeyDown, true);

  try {
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
      if (msg.type === 'PREPARE_CAPTURE') {
        root.classList.add('aed-capturing');
        requestAnimationFrame(() => requestAnimationFrame(() => sendResponse({ ok: true })));
        return true;
      }
      if (msg.type === 'CAPTURE_COMPLETE') {
        root.classList.remove('aed-capturing');
        sendResponse({ ok: true });
        return false;
      }
      if (msg.type === 'PING') {
        pageDiagnostics().then(sendResponse).catch((error) => sendResponse({ error: error.message }));
        return true;
      }
      if (msg.type === 'SETTINGS_UPDATED') applySettingsIfChanged(msg.settings);
      else if (msg.type === 'COMMAND') handleCommand(msg);
      return false;
    });
  } catch (e) { return; }

  /* ---- SPA support: apply settings on navigation or when the player element changes ---- */
  let navigationTimer;
  const onNavigate = () => {
    captionsAppliedFor = null;
    clearTimeout(navigationTimer);
    navigationTimer = setTimeout(() => { if (AED.settings) applySettings(); }, 300);
  };
  let observedVideo = AED.getPrimaryVideo();
  reportVideoOwner();
  setInterval(reportVideoOwner, 5000);
  const observeTarget = document.querySelector('ytd-app') || document.body;
  if (observeTarget) {
    let queuedVideoMutations = [];
    let videoCheckScheduled = false;
    const checkVideoMutations = () => {
      videoCheckScheduled = false;
      const records = queuedVideoMutations;
      queuedVideoMutations = [];
      const videoChanged = records.some((record) => [...record.addedNodes, ...record.removedNodes].some((node) =>
        node.nodeType === Node.ELEMENT_NODE && (node.matches('video') || !!node.querySelector('video'))
      ));
      if (!videoChanged) return;
      AED.resetVideoCache();
      const nextVideo = AED.getPrimaryVideo();
      reportVideoOwner();
      if (nextVideo === observedVideo) return;
      observedVideo = nextVideo;
      const applyOnIdle = () => { if (AED.settings) applySettings(); };
      if (window.requestIdleCallback) window.requestIdleCallback(applyOnIdle, { timeout: 1500 });
      else setTimeout(applyOnIdle, 100);
    };
    new MutationObserver((records) => {
      const relevant = records.filter((record) =>
        [...record.addedNodes, ...record.removedNodes].some((node) => node.nodeType === Node.ELEMENT_NODE)
      );
      if (!relevant.length) return;
      queuedVideoMutations.push(...relevant);
      if (videoCheckScheduled) return;
      videoCheckScheduled = true;
      if (window.requestIdleCallback) window.requestIdleCallback(checkVideoMutations, { timeout: 1000 });
      else setTimeout(checkVideoMutations, 100);
    }).observe(observeTarget, { childList: true, subtree: true });
  }
  AED.adapter.onNavigate(onNavigate);

  // Pick up dashboard changes when the user comes back to the tab (background refreshes if the cache is stale).
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) load(true);
    reportVideoOwner();
  });

  load(false);
})();

/* Gyaansetu – content core: shared namespace, helpers, speech, on-page UI. */
(() => {
  if (window.__AED_LOADED__) return;
  window.__AED_LOADED__ = true;

  const AED = (window.AED = {
    settings: null,
    adapter: null,
    adapters: [],
    modules: {},
    isTop: window.top === window,
    speaking: false,
    audioPlaying: false
  });

  /* ---- messaging (content never calls the API and never sees the token) ---- */
  AED.sendBG = (msg) =>
    new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(msg, (r) => {
          if (chrome.runtime.lastError) resolve({ error: chrome.runtime.lastError.message });
          else resolve(r || {});
        });
      } catch (e) {
        resolve({ error: 'context-invalidated' });
      }
    });
  AED.setPref = (patch) => AED.sendBG({ type: 'SET_LOCAL', patch });

  /* ---- small DOM helper ---- */
  AED.el = (tag, props = {}, children = []) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    }
    children.forEach((c) => n.append(c));
    return n;
  };
  const host = () => document.fullscreenElement || document.documentElement;

  /* ---- announcements: hidden live region + visible toast ---- */
  let live;
  AED.announce = (text) => {
    if (!live || !live.isConnected) {
      live = AED.el('div', { class: 'aed-live aed-ui', role: 'status', 'aria-live': 'polite' });
      document.documentElement.append(live);
    }
    live.textContent = '';
    setTimeout(() => (live.textContent = text), 50);
  };

  let toastTimer;
  AED.toast = (text, ms = 3500) => {
    let t = document.querySelector('.aed-toast');
    if (!t) t = AED.el('div', { class: 'aed-toast aed-ui', 'aria-hidden': 'true' });
    host().append(t);
    t.textContent = text;
    t.classList.add('aed-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('aed-show'), ms);
  };

  AED.say = (text, { speak = false, ms } = {}) => {
    AED.announce(text);
    AED.toast(text, ms);
    if (speak) AED.speak(text);
  };

  /* ---- result panel (Read Screen text, shortcut help) ---- */
  AED.closePanel = () => document.querySelector('.aed-panel')?.remove();
  AED.showPanel = ({ title, text, copy = false, footer, imageBase64, capture }) => {
    AED.closePanel();
    const body = AED.el('div', { class: 'aed-panel-body', text });
    const actions = AED.el('div', { class: 'aed-panel-actions' });
    if (copy) {
      actions.append(
        AED.el('button', {
          type: 'button',
          text: 'Copy text',
          onclick: () => navigator.clipboard?.writeText(text).then(() => AED.say('Copied.'))
        })
      );
    }
    actions.append(AED.el('button', { type: 'button', text: 'Close', onclick: () => { AED.stopAll(); AED.closePanel(); } }));
    const panelChildren = [
      AED.el('h2', { text: title }),
      body,
      actions
    ];
    if (footer) panelChildren.push(AED.el('p', { class: 'aed-panel-footer', text: footer }));
    if (imageBase64 && capture) {
      const details = AED.el('details', { class: 'aed-panel-capture' });
      const summary = AED.el('summary', { text: 'Show what was sent' });
      const image = AED.el('img', {
        src: `data:image/jpeg;base64,${imageBase64}`,
        alt: `Exact image sent to the reading service, ${capture.width} by ${capture.height} pixels`
      });
      const crop = capture.cropRect
        ? `${capture.cropRect.x}, ${capture.cropRect.y}, ${capture.cropRect.width} × ${capture.cropRect.height}`
        : 'full video frame';
      const metadata = AED.el('p', {
        text: `${capture.path}; ${capture.width} × ${capture.height}; ${(capture.sizeBytes / 1024).toFixed(1)} KB; crop ${crop}${capture.cropRect ? ' px' : ''}`
      });
      details.append(summary, image, metadata);
      panelChildren.push(details);
    }
    const panel = AED.el('section', { class: 'aed-panel aed-ui', role: 'region', 'aria-label': title }, panelChildren);
    host().append(panel);
    return panel;
  };

  /* ---- video finding (adapter first, then generic largest-visible) ---- */
  let primaryVideo = null;
  let primaryVideoAt = 0;
  let primaryVideoCached = false;
  AED.resetVideoCache = () => { primaryVideoCached = false; };
  AED.getPrimaryVideo = () => {
    if (primaryVideoCached && performance.now() - primaryVideoAt < 500) return primaryVideo;
    const visibleRect = (video) => {
      const rect = video.getBoundingClientRect();
      return rect.width > 120 && rect.height > 80 && rect.bottom > 0 && rect.right > 0
        && rect.top < innerHeight && rect.left < innerWidth ? rect : null;
    };
    let best = null;
    let bestScore = -1;
    try {
      const adapted = AED.adapter?.findVideo?.();
      if (adapted && visibleRect(adapted)) best = adapted;
    } catch (error) {}
    if (!best) {
      for (const video of document.querySelectorAll('video')) {
        const rect = visibleRect(video);
        if (!rect) continue;
        const score = rect.width * rect.height * (video.paused ? 1 : 1.5);
        if (score > bestScore) { best = video; bestScore = score; }
      }
    }
    primaryVideo = best;
    primaryVideoAt = performance.now();
    primaryVideoCached = true;
    return primaryVideo;
  };

  AED.captureVideoFrame = (video) => {
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (video.readyState < 2 || !width || !height) return { status: 'unavailable', width, height };
    const scale = Math.min(1, 1280 / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return { status: 'unavailable', width, height };
    try {
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let brightness = 0;
      let samples = 0;
      for (let i = 0; i < pixels.length; i += 4 * 97) {
        brightness += pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114;
        samples += 1;
      }
      if (samples && brightness / samples < 4) return { status: 'black', width, height };
      const base64 = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
      const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
      return {
        status: 'ok',
        width: canvas.width,
        height: canvas.height,
        imageBase64: base64,
        sizeBytes: base64.length * 0.75 - padding
      };
    } catch (error) {
      return { status: error.name === 'SecurityError' ? 'tainted' : 'unavailable', width, height };
    }
  };

  /* ---- speech output (browser voice, or audio from the server if provided) ---- */
  const chunk = (text) => {
    const parts = text.replace(/\s+/g, ' ').match(/[^.!?\n]+[.!?]?/g) || [text];
    const out = [];
    for (const p of parts) {
      let s = p.trim();
      while (s.length > 200) {
        let cut = s.lastIndexOf(',', 200);
        if (cut < 60) cut = s.lastIndexOf(' ', 200);
        if (cut < 1) cut = 200;
        out.push(s.slice(0, cut + 1).trim());
        s = s.slice(cut + 1).trim();
      }
      if (s) out.push(s);
    }
    return out;
  };

  let audioEl;
  AED.stopAll = () => {
    window.speechSynthesis?.cancel();
    if (audioEl) { audioEl.pause(); audioEl = null; }
    AED.speaking = false;
    AED.audioPlaying = false;
  };

  AED.videoGeometry = (video) => {
    const rect = video.getBoundingClientRect();
    const style = getComputedStyle(video);
    return {
      elementRect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      videoWidth: video.videoWidth,
      videoHeight: video.videoHeight,
      objectFit: style.objectFit,
      objectPosition: style.objectPosition,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight
    };
  };

  const pendingFrameRects = new Map();
  let frameRectId = 0;
  const frameMessageType = 'AED_FRAME_RECT';
  AED.topFrameRect = (rect) => {
    if (AED.isTop) {
      return Promise.resolve({
        rect,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight
      });
    }
    const id = `${Date.now()}-${++frameRectId}-${Math.random()}`;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        pendingFrameRects.delete(id);
        resolve(null);
      }, 1500);
      pendingFrameRects.set(id, (response) => {
        clearTimeout(timer);
        resolve(response);
      });
      window.parent.postMessage({ type: frameMessageType, action: 'request', id, rect }, '*');
    });
  };

  window.addEventListener('message', async (event) => {
    const message = event.data;
    if (!message || message.type !== frameMessageType) return;
    if (message.action === 'response') {
      if (event.source !== window.parent) return;
      pendingFrameRects.get(message.id)?.(message.result || null);
      pendingFrameRects.delete(message.id);
      return;
    }
    if (message.action !== 'request') return;
    const frame = [...document.querySelectorAll('iframe')].find((candidate) => candidate.contentWindow === event.source);
    if (!frame) return;
    const frameRect = frame.getBoundingClientRect();
    const frameBounds = {
      x: frameRect.x + frame.clientLeft,
      y: frameRect.y + frame.clientTop,
      width: frame.clientWidth,
      height: frame.clientHeight
    };
    const left = Math.max(frameBounds.x, frameBounds.x + message.rect.x);
    const top = Math.max(frameBounds.y, frameBounds.y + message.rect.y);
    const right = Math.min(frameBounds.x + frameBounds.width, frameBounds.x + message.rect.x + message.rect.width);
    const bottom = Math.min(frameBounds.y + frameBounds.height, frameBounds.y + message.rect.y + message.rect.height);
    const rect = right > left && bottom > top
      ? { x: left, y: top, width: right - left, height: bottom - top }
      : null;
    if (!rect) {
      event.source.postMessage({ type: frameMessageType, action: 'response', id: message.id, result: null }, '*');
      return;
    }
    const result = AED.isTop
      ? { rect, viewportWidth: window.innerWidth, viewportHeight: window.innerHeight }
      : await AED.topFrameRect(rect);
    event.source.postMessage({ type: frameMessageType, action: 'response', id: message.id, result }, '*');
  });

  AED.speak = (text, { lang, rate } = {}) => {
    AED.stopAll();
    const synth = window.speechSynthesis;
    if (!synth) { AED.toast('Speech is not available in this browser. The text is shown on screen.'); return false; }
    const l = lang || AED.settings?.speechLang || 'en-IN';
    const r = rate || AED.settings?.ttsSpeed || 1;
    const voices = synth.getVoices();
    const voice = voices.find((v) => v.lang === l) || voices.find((v) => v.lang.startsWith(l.split('-')[0]));
    const parts = chunk(text);
    AED.speaking = true;
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p);
      u.lang = l;
      u.rate = r;
      if (voice) u.voice = voice;
      if (i === parts.length - 1) u.onend = u.onerror = () => (AED.speaking = false);
      synth.speak(u);
    });
    return true;
  };

  AED.playAudio = (base64, mime = 'audio/mpeg') =>
    new Promise((resolve) => {
      try {
        AED.stopAll();
        const bin = atob(base64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
        audioEl = new Audio(url);
        audioEl.playbackRate = AED.settings?.ttsSpeed || 1;
        AED.audioPlaying = true;
        audioEl.onended = () => { AED.audioPlaying = false; URL.revokeObjectURL(url); resolve(true); };
        audioEl.onerror = () => { AED.audioPlaying = false; resolve(false); };
        audioEl.play().catch(() => { AED.audioPlaying = false; resolve(false); });
      } catch (e) {
        resolve(false);
      }
    });
})();

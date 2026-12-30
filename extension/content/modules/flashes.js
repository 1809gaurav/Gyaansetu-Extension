/* One gentle visual pulse for play/pause/ended/volume. Never strobes; skipped under reduced motion. */
(() => {
  const AED = window.AED;
  if (!AED) return;

  const MIN_INTERVAL_MS = 900;
  const labels = {
    play: 'Playing',
    pause: 'Paused',
    ended: 'Video ended',
    volumechange: 'Volume changed'
  };

  let boundVideo = null;
  let overlay = null;
  let lastFlashAt = 0;
  const handlers = {};

  function prefersReducedMotion() {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  }

  function ensureOverlay() {
    if (overlay?.isConnected) return overlay;
    overlay = AED.el('div', {
      class: 'aed-flash aed-ui',
      'aria-hidden': 'true'
    });
    document.documentElement.append(overlay);
    return overlay;
  }

  function flash(kind) {
    const now = Date.now();
    if (now - lastFlashAt < MIN_INTERVAL_MS) return;
    lastFlashAt = now;
    AED.announce(labels[kind] || 'Media event');
    if (prefersReducedMotion()) return;
    const el = ensureOverlay();
    el.classList.remove('aed-flash-on');
    void el.offsetWidth;
    el.classList.add('aed-flash-on');
    window.setTimeout(() => el.classList.remove('aed-flash-on'), 700);
  }

  function unbind() {
    if (!boundVideo) return;
    Object.entries(handlers).forEach(([event, handler]) => {
      boundVideo.removeEventListener(event, handler);
    });
    boundVideo = null;
    overlay?.remove();
    overlay = null;
  }

  function bind(video) {
    if (boundVideo === video) return;
    unbind();
    if (!video) return;
    boundVideo = video;
    handlers.play = () => flash('play');
    handlers.pause = () => { if (!video.ended) flash('pause'); };
    handlers.ended = () => flash('ended');
    handlers.volumechange = () => flash('volumechange');
    Object.entries(handlers).forEach(([event, handler]) => {
      video.addEventListener(event, handler);
    });
  }

  AED.modules.flashes = {
    apply(on) {
      if (!AED.isTop) return;
      if (!on) {
        unbind();
        return;
      }
      bind(AED.getPrimaryVideo());
    }
  };
})();

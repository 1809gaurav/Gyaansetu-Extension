/* YouTube adapter. Selectors for focus mode and text regions live in accessibility.css. */
(() => {
  const AED = window.AED;
  if (!AED) return;
  AED.adapters.push({
    name: 'youtube',
    match: () => /(^|\.)youtube\.com$/.test(location.hostname),
    findVideo: () => document.querySelector('video.html5-main-video') || document.querySelector('video'),
    playerContainer: () => document.querySelector('#movie_player'),
    setCaptions(on) {
      const btn = document.querySelector('.ytp-subtitles-button');
      if (!btn || btn.offsetParent === null) return false; // no captions available on this video
      const pressed = btn.getAttribute('aria-pressed') === 'true';
      if (pressed !== on) btn.click();
      return true;
    },
    // YouTube navigates without reloads; this event fires after each navigation.
    onNavigate(cb) { document.addEventListener('yt-navigate-finish', cb); }
  });
})();

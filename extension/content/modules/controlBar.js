/* Floating oversized control bar (motor impairment). Controls the primary <video> directly. */
(() => {
  const AED = window.AED;
  if (!AED) return;

  const buttons = [
    ['Play or pause', '⏯', (v) => (v.paused ? v.play().catch(() => {}) : v.pause())],
    ['Back 10 seconds', '⏪ 10', (v) => (v.currentTime = Math.max(0, v.currentTime - 10))],
    ['Forward 10 seconds', '10 ⏩', (v) => (v.currentTime = Math.min(v.duration || Infinity, v.currentTime + 10))],
    ['Slower', '−', (v) => (v.playbackRate = Math.max(0.25, v.playbackRate - 0.25))],
    ['Faster', '+', (v) => (v.playbackRate = Math.min(4, v.playbackRate + 0.25))],
    ['Captions', 'CC', () => {
      const next = !AED.settings?.captionsEnabled;
      if (AED.adapter?.setCaptions?.(next)) AED.setPref({ captionsEnabled: next });
      else AED.say('Captions are not available on this video');
    }],
    ['Fullscreen', '⛶', (v) => (document.fullscreenElement ? document.exitFullscreen() : (AED.adapter?.playerContainer?.(v) || v).requestFullscreen?.())],
    ['Voice commands', '🎤', () => AED.modules.voice.toggle()]
  ];

  let bar;
  const build = () => {
    bar = AED.el('div', { class: 'aed-bar aed-ui', role: 'toolbar', 'aria-label': 'Gyaansetu video controls' });
    buttons.forEach(([label, text, fn]) =>
      bar.append(
        AED.el('button', {
          type: 'button',
          'aria-label': label,
          title: label,
          text,
          onclick: () => {
            const v = AED.getPrimaryVideo();
            if (!v && label !== 'Voice commands' && label !== 'Captions') return AED.say('No video found');
            fn(v);
          }
        })
      )
    );
    return bar;
  };

  document.addEventListener('fullscreenchange', () => {
    if (bar?.isConnected) (document.fullscreenElement || document.documentElement).append(bar);
  });

  AED.modules.controlBar = {
    apply(on) {
      const exists = bar?.isConnected;
      if (!on || !AED.getPrimaryVideo()) { if (exists) bar.remove(); return; }
      if (!exists) (document.fullscreenElement || document.documentElement).append(bar || build());
    }
  };
})();

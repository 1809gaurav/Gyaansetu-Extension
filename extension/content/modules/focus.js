/* Focus Theatre: the hiding itself is CSS (html[data-aed-focus]); this adds an always-visible exit control. */
(() => {
  const AED = window.AED;
  if (!AED) return;
  AED.modules.focus = {
    apply(on) {
      if (!AED.isTop) return;
      const existing = document.querySelector('.aed-exit-focus');
      if (!on) return existing?.remove();
      if (existing) return;
      document.documentElement.append(
        AED.el('button', {
          class: 'aed-exit-focus aed-ui',
          type: 'button',
          text: 'Exit focus mode',
          onclick: () => { AED.setPref({ focusModeEnabled: false }); AED.announce('Focus mode off'); }
        })
      );
    }
  };
})();

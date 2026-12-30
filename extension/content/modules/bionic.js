/* Applies bionic reading to lecture page text. Restores original text when turned off. */
(() => {
  const AED = window.AED;
  if (!AED || !globalThis.AED_BIONIC) return;
  AED.modules.bionic = {
    apply(on) {
      if (!AED.isTop) return;
      const root = document.body;
      if (!root) return;
      if (!on) {
        globalThis.AED_BIONIC.restore(root);
        return;
      }
      globalThis.AED_BIONIC.apply(root);
    }
  };
})();

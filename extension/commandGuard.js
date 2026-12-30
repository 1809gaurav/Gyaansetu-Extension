((root, factory) => {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AED_COMMAND_GUARD = api;
})(globalThis, () => ({
  create(windowMs = 300) {
    const lastAccepted = new Map();
    return {
      accept(key, now = Date.now(), source) {
        const previous = lastAccepted.get(key);
        if (previous && now - previous.at < windowMs && previous.source !== source) return false;
        lastAccepted.set(key, { at: now, source });
        return true;
      },
      remove(key) {
        lastAccepted.delete(key);
      }
    };
  }
}));

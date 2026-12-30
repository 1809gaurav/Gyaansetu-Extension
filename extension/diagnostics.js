globalThis.AED_DIAGNOSTICS = {
  settingsHash(settings) {
    return JSON.stringify(settings);
  },
  hasSettingsChanged(previousHash, settings) {
    return JSON.stringify(settings) !== previousHash;
  },
  formatSelfTestResults(result) {
    const lines = [`Gyaansetu self-test — ${result.totalMs} ms`];
    for (const check of result.checks) {
      lines.push(`${check.ok ? 'PASS' : 'FAIL'} ${check.label}: ${check.detail}${check.hint ? ` — Fix: ${check.hint}` : ''}`);
    }
    return lines.join('\n');
  }
};

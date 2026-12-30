/* Bionic reading: emphasise the first half of each word. Safe to apply and restore. */
(function (root, factory) {
  const api = factory();
  root.AED_BIONIC = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const SKIP_SELECTOR = [
    'script',
    'style',
    'noscript',
    'textarea',
    'input',
    'select',
    'button',
    'option',
    'code',
    'pre',
    'kbd',
    'samp',
    'svg',
    'canvas',
    'iframe',
    '.aed-ui',
    '.aed-bionic-host',
    '[contenteditable]:not([contenteditable="false"])',
    '[role~="textbox"]',
    '[role~="searchbox"]',
    '[role~="combobox"]'
  ].join(', ');

  function splitWord(word) {
    if (!word) return { bold: '', rest: '' };
    const n = Math.max(1, Math.ceil(word.length / 2));
    return { bold: word.slice(0, n), rest: word.slice(n) };
  }

  function shouldSkipNode(node, root) {
    const el = node.parentElement;
    if (!el || !root.contains(el)) return true;
    if (el.closest(SKIP_SELECTOR)) return true;
    if (el.isContentEditable) return true;
    return false;
  }

  function fillHost(document, host, text) {
    const parts = text.split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        host.appendChild(document.createTextNode(part));
        continue;
      }
      const { bold, rest } = splitWord(part);
      const strong = document.createElement('span');
      strong.className = 'aed-bionic-bold';
      strong.textContent = bold;
      host.appendChild(strong);
      if (rest) host.appendChild(document.createTextNode(rest));
    }
  }

  function restore(root) {
    if (!root || !root.querySelectorAll) return 0;
    const hosts = [...root.querySelectorAll('.aed-bionic-host')];
    hosts.forEach((host) => {
      const original = host.getAttribute('data-aed-original');
      host.replaceWith(root.ownerDocument.createTextNode(original == null ? host.textContent : original));
    });
    return hosts.length;
  }

  function apply(root) {
    if (!root || !root.ownerDocument) return 0;
    restore(root);
    const document = root.ownerDocument;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !/\S/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
        if (shouldSkipNode(node, root)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      const host = document.createElement('span');
      host.className = 'aed-bionic-host';
      host.setAttribute('data-aed-original', node.nodeValue);
      fillHost(document, host, node.nodeValue);
      node.parentNode.replaceChild(host, node);
    });
    return nodes.length;
  }

  return { SKIP_SELECTOR, splitWord, shouldSkipNode, apply, restore };
});

'use strict';

const VimCore = (() => {
  const alphabet = 'asdfjklqweruiopcvnm';

  /** @param {number} count */
  function hintLabels(count) {
    let width = 1;
    while (alphabet.length ** width < count) width++;
    return Array.from({length: count}, (_, index) => {
      let label = '';
      for (let i = 0; i < width; i++) {
        label = alphabet[index % alphabet.length] + label;
        index = Math.floor(index / alphabet.length);
      }
      return label;
    });
  }

  /** @param {string} value */
  function hostnamePattern(value) {
    const input = value.trim().toLowerCase();
    if (!input || /[\s:/?#@\\]/u.test(input)) throw new Error('Enter a hostname, such as example.org.');
    const wildcard = input.startsWith('*.');
    const raw = wildcard ? input.slice(2) : input;
    if (!raw || raw.includes('*') || raw.includes('%')) throw new Error('Enter a hostname or *.example.org.');
    const hostname = new URL(`https://${raw}`).hostname.replace(/\.$/u, '');
    if (!hostname || !/^[a-z0-9_-]+(?:\.[a-z0-9_-]+)*$/u.test(hostname)) throw new Error('Enter a valid hostname.');
    return wildcard ? `*.${hostname}` : hostname;
  }

  /** @param {string} hostname @param {readonly string[]} patterns */
  function isExcluded(hostname, patterns) {
    const host = hostname.toLowerCase().replace(/\.$/u, '');
    return patterns.some(pattern => pattern.startsWith('*.') ? host.endsWith(`.${pattern.slice(2)}`) : host === pattern);
  }

  /** @param {string} value
   * @returns {{type: 'empty' | 'invalid'} | {type: 'url' | 'search', value: string}}
   */
  function destination(value) {
    const input = value.trim();
    if (!input) return {type: 'empty'};
    const explicit = /^https?:\/\//iu.test(input);
    const looksLikeHost = /^(?:localhost|(?:[\p{L}\p{N}-]+\.)+[\p{L}\p{N}-]+)(?::\d+)?(?:[/?#]|$)/iu.test(input);
    if (!/\s/u.test(input) && (explicit || looksLikeHost)) {
      try {
        const url = new URL(explicit ? input : `https://${input}`);
        if (!url.username && !url.password && ['http:', 'https:'].includes(url.protocol)) return {type: 'url', value: url.href};
      } catch { /* Fall through to a plain search. */ }
    }
    // Don't hand a pasted URL containing credentials or a URL for a different scheme to search.
    if (explicit || /^[a-z][a-z\d+.-]*:/iu.test(input) && !/^(?:localhost|(?:[\p{L}\p{N}-]+\.)+[\p{L}\p{N}-]+):\d+(?:[/?#]|$)/iu.test(input)) return {type: 'invalid'};
    return {type: 'search', value: input};
  }

  /** @param {number} index @param {number} delta @param {number} count */
  function neighbourIndex(index, delta, count) {
    return count ? (index + delta + count) % count : -1;
  }

  return Object.freeze({hintLabels, hostnamePattern, isExcluded, destination, neighbourIndex});
})();

if (typeof module === 'object') module.exports = VimCore;

'use strict';

(() => {
  const editable = 'input, textarea, select, [role="textbox"], [role="searchbox"], [role="combobox"], [role="spinbutton"]';
  const clickable = 'a[href], area[href], button, summary, input:not([type="hidden"]), textarea, select, [role="button"], [role="link"], [onclick]';
  /** @type {ReadonlyMap<string, VimAction>} */
  const tabActions = new Map([['J', 'previous'], ['K', 'next'], ['x', 'close'], ['X', 'restore'], ['H', 'back'], ['L', 'forward']]);
  const scrollKeys = new Set(['j', 'k', 'd', 'u', 'g', 'G']);
  let enabled = false;
  let settingsRevision = 0;
  /** @type {Mode | null} */
  let mode = null;
  /** @type {HTMLDivElement | null} */
  let host = null;
  /** @type {HTMLInputElement | null} */
  let field = null;
  /** @type {{target: HTMLElement | SVGElement, label: string, badge: HTMLSpanElement}[]} */
  let rows = [];
  let prefix = '';
  let gTime = -Infinity;
  let lastFind = '';

  const uiCss = `
    :host { all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none; color: #f9fafb; font: 16px system-ui, sans-serif; direction: ltr; }
    .badge { position: absolute; box-sizing: border-box; min-width: 20px; text-align: center; border: 1px solid #342419; border-radius: 4px; background: #ffd166; color: #241a10; padding: 2px 4px; box-shadow: 0 1px 3px #0009; font: bold 13px ui-monospace, monospace; }
    .panel { pointer-events: auto; box-sizing: border-box; max-width: 560px; width: calc(100% - 24px); position: absolute; top: 9vh; left: 50%; transform: translateX(-50%); display: grid; gap: 10px; background: #172033; color: #f9fafb; padding: 16px; border-radius: 12px; border: 1px solid #526278; box-shadow: 0 12px 38px #0008; }
    .panel label { font-weight: 650; }
    .panel input { box-sizing: border-box; width: 100%; min-width: 0; background: #0e1522; border: 1px solid #68788f; color: #f9fafb; border-radius: 7px; padding: 10px; font: inherit; }
    .panel input:focus-visible { outline: 2px solid #ffd166; outline-offset: 2px; }
    .help { min-height: 1.3em; margin: 0; color: #c5d0df; font-size: 13px; }
    .legend { position: absolute; bottom: 12px; left: 12px; border-radius: 6px; background: #172033; color: #f9fafb; padding: 7px 10px; font: 13px system-ui, sans-serif; }
  `;

  /** @param {KeyboardEvent} event */
  function stop(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  function close() {
    mode = null;
    rows = [];
    prefix = '';
    field = null;
    host?.remove();
    host = null;
  }

  /** @param {unknown} exclusions */
  function setExclusions(exclusions) {
    enabled = !VimCore.isExcluded(location.hostname, Array.isArray(exclusions) ? exclusions.filter(item => typeof item === 'string') : []);
    if (!enabled) { close(); gTime = -Infinity; }
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.exclusions) {
      settingsRevision++;
      setExclusions(changes.exclusions.newValue);
    }
  });
  chrome.storage.local.get({exclusions: []}).then(({exclusions}) => {
    if (!settingsRevision) setExclusions(exclusions);
  }).catch(() => {});

  /** @param {Mode} nextMode */
  function makeUi(nextMode) {
    close();
    mode = nextMode;
    host = document.createElement('div');
    const shadow = host.attachShadow({mode: 'closed'});
    const style = document.createElement('style');
    style.textContent = uiCss;
    shadow.append(style);
    document.documentElement.append(host);
    return shadow;
  }

  /** @param {Element} element */
  function hintRect(element) {
    if (element.closest('[inert], [aria-hidden="true"], [disabled], [aria-disabled="true"]')) return null;
    const style = getComputedStyle(element);
    if (style.visibility !== 'visible' || style.pointerEvents === 'none' || style.opacity === '0') return null;
    for (const r of element.getClientRects()) {
      const x = Math.max(0, r.left);
      const y = Math.max(0, r.top);
      const right = Math.min(innerWidth, r.right);
      const bottom = Math.min(innerHeight, r.bottom);
      if (right - x < 3 || bottom - y < 3) continue;
      const above = document.elementFromPoint((x + right) / 2, (y + bottom) / 2);
      if (above && (element === above || element.contains(above))) return {x, y};
    }
    return null;
  }

  function showHints() {
    const targets = [];
    for (const target of document.querySelectorAll(clickable)) {
      const rect = hintRect(target);
      if (rect && (target instanceof HTMLElement || target instanceof SVGElement)) targets.push({target, ...rect});
      if (targets.length === 500) break;
    }
    const shadow = makeUi('hints');
    const labels = VimCore.hintLabels(targets.length);
    const used = new Set();
    rows = targets.map(({target, x, y}, i) => {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = labels[i].toUpperCase();
      x = Math.min(x, Math.max(0, innerWidth - 36));
      y = Math.min(y, Math.max(0, innerHeight - 24));
      // Offset nearby badges so links in a row are still distinguishable.
      const slots = Math.max(1, Math.floor(innerHeight / 22));
      const column = Math.floor(x / 35);
      const origin = Math.floor(y / 22);
      for (let step = 0; step < slots; step++) {
        const slot = (origin + step) % slots;
        const id = `${column}:${slot}`;
        if (used.has(id)) continue;
        used.add(id);
        if (step) y = slot * 22;
        break;
      }
      badge.style.left = `${x}px`;
      badge.style.top = `${y}px`;
      shadow.append(badge);
      return {target, label: labels[i], badge};
    });
    const legend = document.createElement('div');
    legend.className = 'legend';
    legend.setAttribute('role', 'status');
    legend.textContent = rows.length ? 'Type a hint • Esc to cancel' : 'No visible targets • Esc to close';
    shadow.append(legend);
  }

  /** @param {HTMLElement | SVGElement} target */
  function activate(target) {
    if (!target.isConnected) return;
    const focusable = target.matches('input, textarea, select, button, a[href], summary, [tabindex]');
    if (focusable) target.focus({preventScroll: true});
    if (target instanceof HTMLElement) target.click();
    else target.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true}));
  }

  /** @param {VimAction} action @param {string} [value] */
  function send(action, value) {
    chrome.runtime.sendMessage({channel: 'vim-browser', action, value}).catch(() => {});
  }

  /** @param {string} query @param {boolean} backwards */
  function find(query, backwards) {
    if (!query || typeof window.find !== 'function') return false;
    const matched = window.find(query, false, backwards, true, false, false, false);
    lastFind = query;
    return matched;
  }

  /** @param {'open' | 'find'} nextMode */
  function showPrompt(nextMode) {
    const shadow = makeUi(nextMode);
    const panel = document.createElement('section');
    panel.className = 'panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'vim-label');
    const label = document.createElement('label');
    label.id = 'vim-label';
    label.htmlFor = 'vim-input';
    label.textContent = nextMode === 'open' ? 'Open a URL or search' : 'Find in page';
    field = document.createElement('input');
    field.id = 'vim-input';
    field.type = 'text';
    field.spellcheck = false;
    field.autocomplete = 'off';
    field.maxLength = nextMode === 'open' ? 8192 : 1024;
    if (nextMode === 'find') field.value = lastFind;
    const help = document.createElement('p');
    help.className = 'help';
    help.id = 'vim-help';
    help.setAttribute('role', 'status');
    help.textContent = nextMode === 'open' ? 'Enter to open in this tab. Esc to cancel.' : 'Enter for next, Shift+Enter for previous. Esc to close.';
    field.setAttribute('aria-describedby', help.id);
    panel.append(label, field, help);
    shadow.append(panel);
    field.focus();
    field.select();
    field.addEventListener('keydown', event => {
      event.stopPropagation();
      if (!event.isTrusted || event.isComposing || event.key !== 'Enter') return;
      event.preventDefault();
      const value = field?.value.trim();
      if (!value) return;
      if (nextMode === 'open') {
        if (VimCore.destination(value).type === 'invalid') {
          help.textContent = 'Enter an HTTP or HTTPS address, or write a search term.';
          return;
        }
        close();
        send('open', value);
      } else {
        const matched = find(value, event.shiftKey);
        help.textContent = matched ? 'Match found. Enter for next, Shift+Enter for previous.' : 'No matches.';
      }
    });
  }

  /** @param {string} key */
  function scrollByKey(key) {
    const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    const amt = key === 'j' || key === 'k' ? 72 : Math.round(innerHeight / 2);
    if (key === 'g' || key === 'G') {
      window.scrollTo({top: key === 'g' ? 0 : document.scrollingElement?.scrollHeight ?? 0, behavior: smooth});
    } else {
      window.scrollBy({top: key === 'k' || key === 'u' ? -amt : amt, behavior: smooth});
    }
  }

  window.addEventListener('keydown', event => {
    if (!enabled || !event.isTrusted || event.defaultPrevented || event.isComposing) return;
    const {key} = event;
    if (mode && key === 'Escape') { stop(event); close(); return; }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (mode === 'open' || mode === 'find') return;
    if (mode === 'hints') {
      if (key === 'Tab') { close(); return; }
      if (key === 'Backspace') { stop(event); prefix = prefix.slice(0, -1); }
      else if (/^[a-z]$/iu.test(key)) {
        stop(event);
        if (event.repeat) return;
        prefix += key.toLowerCase();
      } else if (key.length === 1) { stop(event); close(); return; }
      else return;
      const remaining = rows.filter(row => {
        const match = row.label.startsWith(prefix);
        row.badge.hidden = !match;
        return match;
      });
      if (!remaining.length) close();
      else if (remaining.length === 1 && remaining[0].label === prefix) {
        const {target} = remaining[0];
        close();
        activate(target);
      }
      return;
    }
    if (event.composedPath().some(node => node instanceof Element && (node instanceof HTMLElement && node.isContentEditable || node.matches(editable))) || document.designMode === 'on') {
      gTime = -Infinity;
      return;
    }
    const action = tabActions.get(key);
    if (!scrollKeys.has(key) && !action && !['f', 'o', '/', 'n', 'N'].includes(key)) {
      gTime = -Infinity;
      return;
    }
    if (key !== 'g') gTime = -Infinity;
    stop(event);
    if (scrollKeys.has(key)) {
      if (key === 'g') {
        if (event.repeat) return;
        const now = performance.now();
        if (now - gTime < 750) { gTime = -Infinity; scrollByKey('g'); }
        else gTime = now;
      } else scrollByKey(key);
    } else if (!event.repeat) {
      if (key === 'f') showHints();
      else if (key === 'o' || key === '/') showPrompt(key === 'o' ? 'open' : 'find');
      else if (key === 'n' || key === 'N') find(lastFind, key === 'N');
      else if (action) send(action);
    }
  }, true);

  window.addEventListener('scroll', () => { if (mode === 'hints') close(); }, {capture: true, passive: true});
  window.addEventListener('resize', () => { if (mode === 'hints') close(); });
  window.addEventListener('pointerdown', event => { if (host && event.target !== host) close(); }, true);
  window.addEventListener('blur', () => { close(); gTime = -Infinity; });
})();

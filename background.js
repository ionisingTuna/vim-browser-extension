'use strict';

importScripts('core.js');

chrome.action.onClicked.addListener(() => { void chrome.runtime.openOptionsPage(); });

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || typeof sender.tab?.id !== 'number' || sender.frameId !== 0 || !isVimMessage(message)) return;
  const {id: tabId, windowId} = sender.tab;
  const run = async () => {
    const active = await chrome.tabs.get(tabId);
    // Ignore actions from background tabs.
    if (!active.active) return;
    switch (message.action) {
      case 'previous':
      case 'next': {
        const tabs = (await chrome.tabs.query({windowId: windowId})).sort((a, b) => a.index - b.index);
        const index = tabs.findIndex(candidate => candidate.id === tabId);
        if (index < 0) return;
        const next = tabs[VimCore.neighbourIndex(index, message.action === 'next' ? 1 : -1, tabs.length)];
        if (typeof next?.id === 'number' && next.id !== tabId) await chrome.tabs.update(next.id, {active: true});
        break;
      }
      case 'close':
        if (!active.pinned) await chrome.tabs.remove(tabId);
        break;
      case 'restore': {
        const [closed] = await chrome.sessions.getRecentlyClosed({maxResults: 1});
        const sessionId = closed?.tab?.sessionId ?? closed?.window?.sessionId;
        if (sessionId) await chrome.sessions.restore(sessionId);
        break;
      }
      case 'back': await chrome.tabs.goBack(tabId); break;
      case 'forward': await chrome.tabs.goForward(tabId); break;
      case 'open': {
        if (typeof message.value !== 'string' || message.value.length > 8192) return;
        const result = VimCore.destination(message.value);
        if (result.type === 'url') await chrome.tabs.update(tabId, {url: result.value});
        if (result.type === 'search') await chrome.search.query({tabId: tabId, text: result.value});
        break;
      }
    }
  };
  run().then(() => respond({ok: true}), () => respond({ok: false}));
  return true;
});

/** @param {unknown} value @returns {value is VimMessage} */
function isVimMessage(value) {
  if (!value || typeof value !== 'object' || !('channel' in value) || value.channel !== 'vim-browser' || !('action' in value)) return false;
  if (value.action === 'open') return 'value' in value && typeof value.value === 'string';
  return ['previous', 'next', 'close', 'restore', 'back', 'forward'].some(action => action === value.action);
}

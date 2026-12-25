'use strict';

importScripts('core.js');

chrome.action.onClicked.addListener(() => { void chrome.runtime.openOptionsPage(); });

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || !sender.tab?.id || sender.frameId !== 0 || message?.channel !== 'vim-browser') return;
  const tab = sender.tab;
  const run = async () => {
    const active = await chrome.tabs.get(tab.id);
    // Ignore actions from background tabs.
    if (!active.active) return;
    switch (message.action) {
      case 'previous':
      case 'next': {
        const tabs = (await chrome.tabs.query({windowId: tab.windowId})).sort((a, b) => a.index - b.index);
        const index = tabs.findIndex(candidate => candidate.id === tab.id);
        if (index < 0) return;
        const next = tabs[VimCore.neighbourIndex(index, message.action === 'next' ? 1 : -1, tabs.length)];
        if (next && next.id !== tab.id) await chrome.tabs.update(next.id, {active: true});
        break;
      }
      case 'close':
        if (!active.pinned) await chrome.tabs.remove(tab.id);
        break;
      case 'restore': {
        const [closed] = await chrome.sessions.getRecentlyClosed({maxResults: 1});
        const sessionId = closed?.tab?.sessionId ?? closed?.window?.sessionId;
        if (sessionId) await chrome.sessions.restore(sessionId);
        break;
      }
      case 'back': await chrome.tabs.goBack(tab.id); break;
      case 'forward': await chrome.tabs.goForward(tab.id); break;
      case 'open': {
        if (typeof message.value !== 'string' || message.value.length > 8192) return;
        const result = VimCore.destination(message.value);
        if (result.type === 'url') await chrome.tabs.update(tab.id, {url: result.value});
        if (result.type === 'search') await chrome.search.query({tabId: tab.id, text: result.value});
        break;
      }
    }
  };
  run().then(() => respond({ok: true}), () => respond({ok: false}));
  return true;
});

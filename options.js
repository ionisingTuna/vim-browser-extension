'use strict';

const form = document.getElementById('sites-form');
const sites = document.getElementById('sites');
const status = document.getElementById('status');
const save = document.getElementById('save');
document.getElementById('version').textContent = `v${chrome.runtime.getManifest().version}`;

chrome.storage.local.get({exclusions: []}).then(({exclusions}) => {
  sites.value = exclusions.join('\n');
  sites.disabled = false;
  save.disabled = false;
}).catch(() => { status.textContent = 'Could not load exclusions. Reopen settings and try again.'; });

sites.addEventListener('input', () => { status.textContent = ''; });
form.addEventListener('submit', async event => {
  event.preventDefault();
  save.disabled = true;
  try {
    const exclusions = [...new Set(sites.value.split('\n').filter(line => line.trim()).map(VimCore.hostnamePattern))];
    await chrome.storage.local.set({exclusions});
    sites.value = exclusions.join('\n');
    status.textContent = 'Saved. Open pages update immediately.';
  } catch (error) {
    status.textContent = `Not saved. ${error.message}`;
  } finally { save.disabled = false; }
});

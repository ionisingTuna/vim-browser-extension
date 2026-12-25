'use strict';

const form = document.getElementById('sites-form');
const sites = document.getElementById('sites');
const saveStatus = document.getElementById('status');
const save = document.getElementById('save');
const version = document.getElementById('version');
if (!version || !(form instanceof HTMLFormElement) || !(sites instanceof HTMLTextAreaElement) || !(save instanceof HTMLButtonElement) || !saveStatus) {
  throw new Error('Vim Browser settings could not start.');
}
version.textContent = `v${chrome.runtime.getManifest().version}`;

chrome.storage.local.get({exclusions: []}).then(({exclusions}) => {
  sites.value = Array.isArray(exclusions) ? exclusions.filter(item => typeof item === 'string').join('\n') : '';
  sites.disabled = false;
  save.disabled = false;
}).catch(() => { saveStatus.textContent = 'Could not load exclusions. Reopen settings and try again.'; });

sites.addEventListener('input', () => { saveStatus.textContent = ''; });
form.addEventListener('submit', async event => {
  event.preventDefault();
  save.disabled = true;
  try {
    const exclusions = [...new Set(sites.value.split('\n').filter(line => line.trim()).map(VimCore.hostnamePattern))];
    await chrome.storage.local.set({exclusions});
    sites.value = exclusions.join('\n');
    saveStatus.textContent = 'Saved. Open pages update immediately.';
  } catch (error) {
    saveStatus.textContent = `Not saved. ${error instanceof Error ? error.message : 'Try again.'}`;
  } finally { save.disabled = false; }
});

'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {hintLabels, hostnamePattern, isExcluded, destination, neighbourIndex} = require('./core.js');

test('hints are unique, equal-width and alphabetic at each capacity', () => {
  for (const count of [0, 1, 18, 19, 324, 325, 500]) {
    const labels = hintLabels(count);
    assert.equal(new Set(labels).size, count);
    for (const label of labels) {
      assert.match(label, /^[a-z]+$/u);
      assert.equal(label.length, labels[0].length);
    }
  }
});

test('disabled sites match only a hostname or the explicit subdomain pattern', () => {
  const patterns = ['Example.org', '*.other.org', 'bücher.example'].map(hostnamePattern);
  assert.deepEqual(patterns, ['example.org', '*.other.org', 'xn--bcher-kva.example']);
  assert.equal(isExcluded('example.org.', patterns), true);
  assert.equal(isExcluded('cdn.example.org', patterns), false);
  assert.equal(isExcluded('a.b.other.org', patterns), true);
  assert.equal(isExcluded('other.org', patterns), false);
  assert.equal(isExcluded('notother.org', patterns), false);
  for (const input of ['https://example.org', 'example.org/a', '*.x*.org', 'a b', '%41.de']) assert.throws(() => hostnamePattern(input));
});

test('omnibar sends HTTP URLs and plain search but rejects unsafe URL schemes or credentials', () => {
  assert.deepEqual(destination(' https://example.org/path '), {type: 'url', value: 'https://example.org/path'});
  assert.deepEqual(destination('example.org?q=test'), {type: 'url', value: 'https://example.org/?q=test'});
  assert.deepEqual(destination('localhost:8000'), {type: 'url', value: 'https://localhost:8000/'});
  assert.deepEqual(destination('browser extension'), {type: 'search', value: 'browser extension'});
  for (const input of ['javascript:alert(1)', 'file:///tmp/a', 'data:text/html,a', 'https://a:b@example.org/', 'https://']) {
    assert.deepEqual(destination(input), {type: 'invalid'});
  }
});

test('tab cycling wraps and handles an empty strip', () => {
  assert.equal(neighbourIndex(0, -1, 4), 3);
  assert.equal(neighbourIndex(3, 1, 4), 0);
  assert.equal(neighbourIndex(1, -1, 4), 0);
  assert.equal(neighbourIndex(0, 1, 0), -1);
});

test('manifest points at the files needed by Chrome and uses no broad tabs permission', () => {
  const manifest = JSON.parse(fs.readFileSync(`${__dirname}/manifest.json`, 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.ok(!manifest.permissions.includes('tabs'));
  for (const name of [manifest.background.service_worker, manifest.options_ui.page, ...manifest.content_scripts[0].js]) {
    assert.ok(fs.existsSync(`${__dirname}/${name}`));
  }
});

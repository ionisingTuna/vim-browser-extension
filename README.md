# Vim Browser

Vim-style keyboard navigation for Chrome. An independent Manifest V3 extension inspired by Vimium, written from scratch with no runtime dependencies.

[Project site and install guide](https://ionisingtuna.github.io/vim-browser-extension/)

## Preview

[Watch the short promo video](./vim-browser-demo.mp4) · [Link hints](./vim-browser-hints.png) · [Find in page](./vim-browser-find.png) · [Settings](./vim-browser-settings.png)

![Vim Browser showing the find overlay and a highlighted result](./vim-browser-find.png)

## Install v0.1.0

1. Download this branch as a ZIP using GitHub's **Code** menu, then extract it. If you have a local clone, use the repository folder directly.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Choose **Load unpacked** and select the folder containing `manifest.json`.
4. Reload an ordinary web page you already had open. Use **f** to show link hints. Click the extension's toolbar icon for the full shortcut list and per-site exclusions.

## Try it: follow a link

On a regular web page, press <kbd>f</kbd>, then type the letters shown over the link or control you want. Press <kbd>Esc</kbd> to cancel. Press <kbd>j</kbd> / <kbd>k</kbd> to scroll or <kbd>/</kbd> to find text.

```mermaid
flowchart TD
    accTitle: Following a link with the keyboard
    accDescr: Press f to show letter hints. Type the full hint to activate its target, or press Escape to cancel.
    Press["Press f"] --> Hints["Letter hints appear"]
    Hints -->|Type the full hint| Activate["Open link or activate control"]
    Hints -->|Press Esc| Cancel["Dismiss hints"]
```

## Shortcuts

| Keys | What they do |
| --- | --- |
| `f` | Show letter hints on visible links and controls. Type a hint to follow the link or activate the control. |
| `j` / `k` | Scroll down / up. |
| `d` / `u` | Scroll half a page down / up. |
| `gg` / `G` | Jump to the top / bottom of the page. |
| `J` / `K` | Previous / next tab in the current window, wrapping at the ends. |
| `x` / `X` | Close the current unpinned tab / restore the last closed tab or window. |
| `H` / `L` | Go back / forward in the current tab's history. |
| `o` | Open a URL or search using Chrome's default search engine, in the current tab. |
| `/` | Find text on the page. Enter finds the next match; Shift+Enter finds the previous one. |
| `n` / `N` | Repeat the last find forwards / backwards. |
| `Esc` | Close the overlay or cancel hints. |

Use Shift for capital letters. Page shortcuts pause in editable fields. In settings, add `example.org` to disable shortcuts on that hostname, or `*.example.org` to disable them on subdomains. Add both to exclude the whole domain.

## Privacy and limits

Vim Browser uses page access on HTTP and HTTPS to show keyboard hints, scroll and find text. It does not collect browsing data or make network requests itself. Exclusions are saved in local Chrome extension storage. An explicit search goes to Chrome's default search provider. The browser's session permission is used to restore closed tabs and windows.

Chrome blocks extensions from running on internal pages and some protected sites, including the Chrome Web Store. This version works in the main document only. It does not support hints inside frames or website shadow roots, scrollable subpanels, custom keybindings or full Vimium parity. Hints cover up to 500 visible controls.

## How it works

The [content script](./content.js) handles page actions directly and sends browser-level commands to the [service worker](./background.js). The [options page](./options.js) saves site exclusions in Chrome's local extension storage, which the content script reads and watches for changes.

```mermaid
flowchart TD
    accTitle: Vim Browser extension architecture
    accDescr: The content script handles scroll, hints and find on the page. It sends browser commands to the service worker, which calls Chrome APIs. Settings writes site exclusions to local storage, which the content script reads.
    Keyboard["Keyboard input"] --> Page["Page script"]
    Page --> Local["Scroll, hints, find"]
    Page --> Worker["Service worker"]
    Worker --> Chrome["Chrome APIs"]
    Settings["Options page"] --> Storage["Local storage"]
    Storage -->|Site exclusions| Page
```

## Check

The extension does not need a build step or runtime dependencies. To run the same checks as CI, use Node.js 22:

```sh
npm ci --ignore-scripts
npm run typecheck
npm test
```

The TypeScript compiler checks strict JSDoc types on every implementation file. `npm test` checks hint labels, site exclusions, destination parsing, tab cycling and the manifest.

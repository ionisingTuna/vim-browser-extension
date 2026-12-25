declare const VimCore: typeof import('./core.js');

type Mode = 'hints' | 'open' | 'find';
type TabAction = 'previous' | 'next' | 'close' | 'restore' | 'back' | 'forward';
type VimAction = TabAction | 'open';
type VimMessage = {channel: 'vim-browser'} & ({action: TabAction} | {action: 'open', value: string});

interface Window {
  find?: (query: string, caseSensitive: boolean, backwards: boolean, wrap: boolean, wholeWord: boolean, searchFrames: boolean, showDialog: boolean) => boolean;
}

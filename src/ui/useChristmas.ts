import { useSyncExternalStore } from 'react';
import { loadPrefs, PREFS_EVENT } from './persist';

function subscribe(onChange: () => void) {
  window.addEventListener(PREFS_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(PREFS_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

export function useChristmas(): boolean {
  return useSyncExternalStore(subscribe, () => loadPrefs().christmas === true, () => false);
}

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const client = () => true;
const server = () => false;

// Opening a file chooser requires a user gesture. A click before React
// attaches the handler cannot reliably be replayed, especially on mobile.
export function useHydrated() {
  return useSyncExternalStore(subscribe, client, server);
}

// Install and update hooks for the PWA. The service worker precaches the build, so an installed app
// keeps running the old version until the new worker takes over; then we offer a reload.

import { useEffect, useState } from 'react';

interface InstallEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(f => f());
addEventListener('beforeinstallprompt', event => { event.preventDefault(); deferred = event as InstallEvent; changed(); });
addEventListener('appinstalled', () => { deferred = null; changed(); });

export const standalone = () => matchMedia('(display-mode: standalone)').matches
  || (navigator as Navigator & { standalone?: boolean }).standalone === true;
// iPhones and iPads (iPadOS reports itself as a Mac with touch).
const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** How this browser can install the app: a native prompt, the iOS Share sheet, or not at all. */
export function useInstall(): { kind: 'prompt' | 'ios' | null; install: () => void } {
  const [, redraw] = useState(0);
  useEffect(() => {
    const f = () => redraw(x => x + 1);
    listeners.add(f);
    return () => { listeners.delete(f); };
  }, []);
  if (standalone()) return { kind: null, install: () => {} };
  if (deferred) return { kind: 'prompt', install: () => { deferred?.prompt(); deferred = null; changed(); } };
  return { kind: apple() ? 'ios' : null, install: () => {} };
}

let updateReady = false;
/** Registers the service worker; checks for a new build whenever the app comes back to the front. */
export function registerWorker() {
  if (!('serviceWorker' in navigator)) return;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // The very first install also takes control; only a replaced worker means a new build, and only
    // a page still running an older script than the current index.html needs the reload.
    if (!hadController) return;
    const script = document.querySelector<HTMLScriptElement>('script[type="module"][src]');
    const mine = script ? new URL(script.src).pathname.split('/').pop()! : '';
    fetch('./', { cache: 'no-store' }).then(r => r.text()).then(html => {
      if (!mine || !html.includes(mine)) { updateReady = true; changed(); }
    }).catch(() => {});
  });
  navigator.serviceWorker.register('./sw.js').then(reg => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => { /* offline install is optional */ });
}

export function useUpdateReady(): boolean {
  const [, redraw] = useState(0);
  useEffect(() => {
    const f = () => redraw(x => x + 1);
    listeners.add(f);
    return () => { listeners.delete(f); };
  }, []);
  return updateReady;
}

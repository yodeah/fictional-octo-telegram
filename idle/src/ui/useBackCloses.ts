// The phone's Back button closes what is open on top. Each open layer holds one extra history entry
// with the same address as the screen under it; `state.layer` says how many are stacked there.
import { useEffect, useRef } from 'react';

const layers: (() => void)[] = [];
/** True while our own history.go() is on its way: it is asynchronous. */
let moving = false;

const depth = (): number => history.state?.layer ?? 0;

/** Whether the current entry belongs to a layer, so a new screen should replace it. */
export const onLayerEntry = () => depth() > 0;

/** Makes history hold as many extra entries as there are open layers. */
function sync() {
  if (moving) return;
  const extra = layers.length - depth();
  if (extra < 0) {
    moving = true;
    history.go(extra);
  } else {
    for (let n = depth() + 1; n <= layers.length; n++) history.pushState({ layer: n }, '');
  }
}

addEventListener('popstate', () => {
  if (moving) {
    moving = false;
    sync();
  } else if (depth() > layers.length) {
    // An entry left behind by a layer that a link navigated away from: step over it.
    history.back();
  } else {
    while (layers.length > depth()) layers.pop()!();
  }
});
// A reload with a layer open leaves its entry current.
queueMicrotask(sync);

export function useBackCloses(open: boolean, close: () => void) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!open) return;
    const layer = () => latest.current();
    layers.push(layer);
    // Deferred, so a layer that remounts in the same tick keeps its entry.
    queueMicrotask(sync);
    return () => {
      const at = layers.indexOf(layer);
      if (at >= 0) layers.splice(at, 1);
      queueMicrotask(sync);
    };
  }, [open]);
}

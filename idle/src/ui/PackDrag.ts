import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { EquipSlot } from '../rules/shade.ts';

/** slot is where the item sits (equipped) or its own slot (in the pack). A pack weapon can also drop on the secondary slot. */
type Move = { from: 'pack' | 'equipped'; key: string; slot: EquipSlot };

export function usePackDrag(onDrop: (move: Move, to: EquipSlot | 'pack') => void) {
  const [active, setActive] = useState<{ move: Move; x: number; y: number } | null>(null);

  const cancel = useRef<(() => void) | null>(null);
  useEffect(() => () => cancel.current?.(), []);

  function start(event: PointerEvent<HTMLAnchorElement>, move: Move) {
    if (event.button !== 0 || !event.isPrimary || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    // On touch, let the name scroll the page and reserve the picture for dragging.
    if (event.pointerType === 'touch' && !(event.target as Element).closest('.item-art')) return;
    cancel.current?.();
    const link = event.currentTarget;
    const { clientX, clientY, pointerId } = event;
    let dragging = false, frame = 0, y = clientY;
    const tracking = new AbortController();
    const options = { signal: tracking.signal };
    cancel.current = clear;

    function advance(pointer: globalThis.PointerEvent) {
      if (pointer.pointerId !== pointerId) return;
      if (!dragging && Math.hypot(pointer.clientX - clientX, pointer.clientY - clientY) < 7) return;
      if (!dragging) {
        dragging = true;
        link.setPointerCapture(pointerId);
        frame = requestAnimationFrame(scroll);
      }
      pointer.preventDefault();
      y = pointer.clientY;
      setActive({ move, x: pointer.clientX, y: pointer.clientY });
    }

    function scroll() {
      const top = Math.max(0, 100 - y);
      const bottom = Math.max(0, y - window.innerHeight + 72);
      if (top || bottom) window.scrollBy(0, Math.max(-14, Math.min(14, (bottom - top) / 4)));
      frame = requestAnimationFrame(scroll);
    }

    function finish(pointer: globalThis.PointerEvent) {
      if (pointer.pointerId !== pointerId) return;
      clear();
      if (!dragging || pointer.type !== 'pointerup') return;
      // A captured pointer can dispatch a click on the original item after the drop.
      link.addEventListener('click', preventClick, { capture: true, once: true });
      setTimeout(() => link.removeEventListener('click', preventClick, true), 0);
      const target = document.elementFromPoint(pointer.clientX, pointer.clientY)?.closest<HTMLElement>('[data-pack-drop]');
      const to = target?.dataset.packDrop as EquipSlot | 'pack' | undefined;
      if (to && to === (move.from === 'pack' ? move.slot : 'pack')) onDrop(move, to);
      else if (to === 'reserve' && move.from === 'pack' && move.slot === 'weapon') onDrop(move, to);
    }

    function clear() {
      cancel.current = null;
      tracking.abort();
      cancelAnimationFrame(frame);
      if (link.hasPointerCapture(pointerId)) link.releasePointerCapture(pointerId);
      if (dragging) setActive(null);
    }

    function preventClick(click: Event) { click.preventDefault(); }

    window.addEventListener('pointermove', advance, options);
    window.addEventListener('pointerup', finish, options);
    window.addEventListener('pointercancel', finish, options);
    window.addEventListener('blur', clear, options);
  }

  return { active, start };
}

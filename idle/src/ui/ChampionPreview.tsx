import { useEffect, useRef, useState } from 'react';
import { loadHades } from '../fight/FightView.tsx';
import type { Loadout } from '../rules/combat.ts';
import type { SimEntry } from '../rules/build.ts';
import { describe, itemName, type Slot } from '../rules/gear.ts';
import { Icon } from './icons.tsx';

const slots = [
  ['weapon', 'Weapon'], ['reserve', 'Secondary'], ['shield', 'Offhand'], ['head', 'Head'], ['armor', 'Armor'], ['charm', 'Charm']
] as const;

export function EquippedGear({ loadout, remove }: { loadout: Loadout; remove?: (slot: Slot | 'reserve') => void }) {
  return (
    <ul className="equipped-list">
      {slots.map(([slot, label]) => {
        const key = loadout[slot] ?? null;
        return (
          <li key={slot}>
            <div><small>{label}</small><strong>{key ? itemName(key) : 'Empty'}</strong>{key && <small>{describe(key)}</small>}</div>
            {key && remove && <button aria-label={`Remove ${label.toLowerCase()}`} onClick={() => remove(slot)}>Remove</button>}
          </li>
        );
      })}
    </ul>
  );
}

export function ChampionPreview({ name, entry, walking = false, inspect = false }: {
  name: string; entry: SimEntry; walking?: boolean; inspect?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const [direction, setDirection] = useState(1);
  const [walk, setWalk] = useState(false);
  function turn(step: number) {
    setWalk(false);
    setDirection(current => (current + step + 8) % 8);
  }
  const { kit, armor, weapon, reserve, shield, weaponTier, reserveTier, weaponLook, reserveLook, appearance } = entry;
  const appearanceKey = JSON.stringify(appearance);

  useEffect(() => {
    const surface = canvas.current!;
    const ctx = surface.getContext('2d');
    if (!ctx) return;
    let cancelled = false, frame = 0;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const spec = { team: 0, appearance, kit, armor, weapon, spare: reserve, weaponTier, spareTier: reserveTier, weaponLook, spareLook: reserveLook, shield: shield === 'none' ? null : shield, cracks: 0, frozen: false };
    setFailed(false);
    loadHades().then(({ Sprites }) => {
      if (cancelled) return;
      const start = performance.now();
      let drawn: CanvasImageSource | undefined;
      const draw = (now: number) => {
        const t = now / 1000;
        const moving = inspect ? walk : walking && !motion.matches;
        const angle = inspect ? (now - start) * .0016 : t * 1.65;
        const x = moving ? Math.sin(angle) : 0;
        const facing = inspect ? direction * Math.PI / 4 - angle * Number(moving)
          : moving ? (Math.cos(angle) >= 0 ? .48 : 2.66) : .86;
        const progress = motion.matches && !moving ? 0 : t * (moving ? 1.3 : .65);
        const sprite = Sprites.get(spec, facing, moving ? 'run' : 'idle', null, progress);
        if (!moving && drawn === sprite.image) return;
        drawn = sprite.image;
        const feetX = surface.width / 2 + (inspect ? 42 : 115) * x, feetY = 340 + 18 * x;
        const unit = inspect ? 96 : 105;
        ctx.clearRect(0, 0, surface.width, surface.height);
        ctx.fillStyle = '#060a0caa';
        ctx.beginPath();
        ctx.ellipse(feetX, feetY, 46, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(sprite.image, feetX + sprite.x * unit, feetY + sprite.y * unit, sprite.w * unit, sprite.h * unit);
      };
      const tick = (now: number) => {
        draw(now);
        frame = requestAnimationFrame(tick);
      };
      tick(performance.now());
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; cancelAnimationFrame(frame); };
  }, [kit, armor, weapon, reserve, shield, weaponTier, reserveTier, weaponLook, reserveLook, walking, inspect, direction, walk, appearanceKey]);

  return (
    <div className="champion-preview">
      <canvas ref={canvas} width={560} height={400} role="img" aria-label={`${name} in their equipped gear`} />
      {inspect && !failed && <div className="preview-controls" role="group" aria-label="Inspect equipped gear">
        <button type="button" onClick={() => turn(-1)}><Icon name="counterBash" size={16} />Turn left</button>
        <button type="button" aria-pressed={walk} onClick={() => setWalk(value => !value)}><Icon name="dash" size={16} />Walk</button>
        <button type="button" onClick={() => turn(1)}><Icon className="turn-right" name="counterBash" size={16} />Turn right</button>
      </div>}
      {failed && <p role="status">Champion preview unavailable.</p>}
    </div>
  );
}

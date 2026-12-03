import { useEffect, useRef } from 'react';
import { loadHades, type SpriteSpec } from '../fight/FightView.tsx';
import type { SimFighter } from '../rules/build.ts';

// A small 2.5D render of a fighter as the arena draws them, with the secondary weapon on the model.
// It paints once, from the same sprites the bouts use.
export function FighterPortrait({ fighter, facing = .8 }: { fighter: SimFighter; facing?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const e = fighter.entry;
  const key = JSON.stringify([e.kit, e.armor, e.weapon, e.reserve, e.shield, e.appearance, e.weaponLook, e.reserveLook, e.enemyLook, e.weaponTier, e.reserveTier]);
  useEffect(() => {
    let alive = true;
    loadHades().then(({ Sprites }) => {
      const ctx = ref.current?.getContext('2d');
      if (!alive || !ctx) return;
      const spec = { team: 0, kit: e.kit, armor: e.armor, weapon: e.weapon, spare: e.reserve, shield: e.shield === 'none' ? null : e.shield,
        cracks: 0, frozen: false, appearance: e.appearance, weaponLook: e.weaponLook, spareLook: e.reserveLook, enemyLook: e.enemyLook,
        weaponTier: e.weaponTier, spareTier: e.reserveTier } as SpriteSpec;
      const s = Sprites.get(spec, facing, 'idle', null, 0), scale = 48;
      ctx.clearRect(0, 0, 160, 160);
      ctx.drawImage(s.image, 80 + s.x * scale, 136 + s.y * scale, s.w * scale, s.h * scale);
    }).catch(() => {});
    return () => { alive = false; };
  }, [key, facing]); // eslint-disable-line react-hooks/exhaustive-deps
  return <span className="fighter-portrait" aria-label={`${fighter.name} as the arena draws them`}><canvas ref={ref} width={160} height={160} /></span>;
}

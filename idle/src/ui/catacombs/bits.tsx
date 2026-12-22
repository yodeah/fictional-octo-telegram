// Small pieces the catacomb screens share.

import { useEffect, useRef } from 'react';
import { loadHades, type SpriteSpec } from '../../fight/FightView.tsx';
import { BOONS, RANKS, type BoonId, type CreatureId, type Run } from '../../rules/catacombs.ts';
import { Icon, type IconName } from '../icons.tsx';

const boonIcons: Record<BoonId, IconName> = {
  heavy: 'heavyHand', stone: 'brace', breath: 'secondWind', mending: 'lantern', bane: 'skull', favor: 'coin',
  ember: 'ashStep', storm: 'snapDraw', leech: 'lastStand', ward: 'ward', fury: 'pit', swift: 'dash'
};

export function BoonIcon({ id, size = 18 }: { id: BoonId; size?: number }) {
  return <span className="boon-icon" style={{ color: BOONS[id].color }}><Icon name={boonIcons[id]} size={size} /></span>;
}

export function HeldBoons({ run, names = false }: { run: Run; names?: boolean }) {
  if (!run.boons.length) return <p className="held-boons muted">No boons yet</p>;
  return (
    <ul className="held-boons" aria-label="Boons held">
      {run.boons.map(b => {
        const label = `${BOONS[b.id].name} (${RANKS[b.rank]}): ${BOONS[b.id].text(b.rank)}`;
        return <li key={b.id} title={label} aria-label={label}><BoonIcon id={b.id} />{names && <span>{BOONS[b.id].name} <small>{RANKS[b.rank]}</small></span>}</li>;
      })}
    </ul>
  );
}

/** The champion's carried life between rooms. */
export function LifeBar({ hp, max }: { hp: number; max: number }) {
  return (
    <div className="bar life-bar" role="meter" aria-label="Life" aria-valuemin={0} aria-valuemax={max} aria-valuenow={hp}>
      <i style={{ width: `${Math.max(0, hp / max * 100)}%` }} /><span>{Math.ceil(hp)} / {max} life</span>
    </div>
  );
}

/** The painted part of a sprite, which has room to spare around it. */
function inked(image: HTMLCanvasElement): [number, number, number, number] {
  const { width, height } = image;
  const copy = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d', { willReadFrequently: true })!;
  copy.drawImage(image, 0, 0);
  const { data } = copy.getImageData(0, 0, width, height);
  let left = width, top = height, right = 0, bottom = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3] < 128) continue;
    left = Math.min(left, x); right = Math.max(right, x + 1);
    top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
  }
  return right ? [left, top, right - left, bottom - top] : [0, 0, width, height];
}

/** A creature as the arena draws it, fitted into a small square. */
export function CreaturePortrait({ id, elite = false }: { id: CreatureId; elite?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let alive = true;
    loadHades().then(({ Sprites }) => {
      const ctx = ref.current?.getContext('2d');
      if (!alive || !ctx) return;
      const s = Sprites.get({ monster: id, elite, frozen: false } as unknown as SpriteSpec, .8, 'idle', null, 0);
      const [x, y, w, h] = inked(s.image as HTMLCanvasElement);
      const scale = 138 / Math.max(w, h);
      ctx.clearRect(0, 0, 144, 144);
      ctx.drawImage(s.image, x, y, w, h, 72 - w * scale / 2, 72 - h * scale / 2, w * scale, h * scale);
    }).catch(() => {});
    return () => { alive = false; };
  }, [id, elite]);
  return <canvas ref={ref} className="creature-portrait" width={144} height={144} aria-hidden="true" />;
}

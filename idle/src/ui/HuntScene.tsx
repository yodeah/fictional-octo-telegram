import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { loadHades, type SpriteSpec, type SpritePose } from '../fight/FightView.tsx';
import { HuntFight } from '../fight/HuntFight.tsx';
import { enemyTier, zones, type Enemy } from '../rules/enemies.ts';
import { quarryLooks } from '../rules/build.ts';
import type { Shade } from '../rules/shade.ts';
import { useBackCloses } from './useBackCloses.ts';
import { stageArt } from './LocationArt.ts';

const enemySpec = (e: Enemy): SpriteSpec => ({
  team: 1, kit: e.kit, enemyLook: quarryLooks[e.id], armor: e.armor, weapon: e.weapon, spare: e.weapon,
  weaponTier: enemyTier(e), shield: e.shield, cracks: 0, frozen: false
});

type Sprites = Awaited<ReturnType<typeof loadHades>>['Sprites'];
function paint(ctx: CanvasRenderingContext2D, sprites: Sprites, spec: SpriteSpec, facing: number, pose: SpritePose,
  shape: string | null, progress: number, x: number, y: number, scale: number) {
  const s = sprites.get(spec, facing, pose, shape, progress);
  ctx.drawImage(s.image, x + s.x * scale, y + s.y * scale, s.w * scale, s.h * scale);
}

// Paint a still or a four-frame strip on first sight. CSS animates the strip without a render loop.
export const EnemyPortrait = memo(function EnemyPortrait({ enemy, still = false, large = false }: { enemy: Enemy; still?: boolean; large?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    let alive = true;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      observer.disconnect();
      loadHades().then(({ Sprites }) => {
        const ctx = canvas.getContext('2d');
        if (!alive || !ctx) return;
        if (large) {
          const sprite = Sprites.get(enemySpec(enemy), .8, 'idle', null, 0);
          const scale = Math.min(canvas.width / sprite.w, canvas.height / sprite.h);
          const width = sprite.w * scale, height = sprite.h * scale;
          ctx.drawImage(sprite.image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
          return;
        }
        if (still) {
          paint(ctx, Sprites, enemySpec(enemy), .8, 'idle', null, 0, 38, 70, 25);
          return;
        }
        for (let i = 0; i < 4; i++) {
          ctx.save(); ctx.beginPath(); ctx.rect(i * 160, 0, 160, 160); ctx.clip();
          paint(ctx, Sprites, enemySpec(enemy), .8, 'run', null, i / 4, i * 160 + 72, 140, 50);
          ctx.restore();
        }
      }).catch(() => {});
    });
    observer.observe(canvas.parentElement!);
    return () => { alive = false; observer.disconnect(); };
  }, [enemy, still, large]);
  if (large) return <canvas className="enemy-plate" ref={ref} width={480} height={330} role="img" aria-label={`Portrait of ${enemy.name}`} />;
  if (still) return <span className="enemy-portrait still" aria-hidden="true"><canvas ref={ref} width={80} height={80} /></span>;
  return <span className="enemy-portrait" aria-hidden="true" style={{ backgroundImage: `url("${stageArt[enemy.zone]}")` }}><canvas ref={ref} width={640} height={160} /></span>;
});

// Seconds: one attack, the fall, when the body starts to fade, how long that takes, and the next
// enemy's walk in. A cycle leaves at least LOOT_SECONDS after the kill, which fits all of them.
const SWING = 1.6, FALL = .7, FADE_AT = 1.7, FADE = .5, ENTER = .8;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

// One attack: wind up, strike, recover. `beat` runs from 0 to 1.
const attack = (beat: number): [SpritePose, number] => beat < .3 ? ['windup', beat / .3]
  : beat < .55 ? ['active', (beat - .3) / .25] : ['recover', (beat - .55) / .45];

export function HuntScene({ shade, enemy, ttk, cycle }: { shade: Shade; enemy: Enemy; ttk: number; cycle: number }) {
  const [expanded, setExpanded] = useState(false);
  const [manual, setManual] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const count = shade.kills - (shade.huntStartKills ?? 0);
  const visible = count < 5 || manual || expanded;
  useBackCloses(expanded, () => setExpanded(false));
  useLayoutEffect(() => { if (expanded) dialog.current?.showModal(); }, [expanded]);
  const label = zones.find(z => z.id === enemy.zone)?.name;
  if (!visible) return <button onClick={() => setManual(true)}>Show live hunt</button>;
  return <div className="hunt-preview">
    {expanded ? <dialog ref={dialog} className="hunt-expanded" onClose={() => setExpanded(false)}>
      <div className="row"><h2>{enemy.name}</h2><button onClick={() => dialog.current?.close()}>Close full screen</button></div>
      <HuntFight shade={shade} enemy={enemy} ttk={ttk} cycle={cycle} />
      <p>{label} · {shade.carry < ttk ? 'Fighting' : 'Enemy defeated'}</p>
    </dialog> : <>
      <HuntFight shade={shade} enemy={enemy} ttk={ttk} cycle={cycle} />
      <div className="row"><small>{label} · Hunt {count + 1}</small><button onClick={() => setExpanded(true)}>Full screen</button>
        {manual && <button onClick={() => setManual(false)}>Hide</button>}</div>
    </>}
  </div>;
}

import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { loadHades, type SpriteSpec, type SpritePose } from '../fight/arena.ts';
import { HuntView } from '../fight/HuntFight3D.tsx';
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

export function HuntScene({ shade, enemy, ttk, cycle, hurt, swapped }: { shade: Shade; enemy: Enemy; ttk: number; cycle: number; hurt: number; swapped: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const [manual, setManual] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const count = shade.kills - (shade.huntStartKills ?? 0);
  const visible = count < 5 || manual || expanded;
  useBackCloses(expanded, () => setExpanded(false));
  // The fight stays where it is in the page, in the same dialog, whether that lies in the card or over the screen: moved, the 3D one would load anew.
  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (expanded) {
      node.removeAttribute('open');
      node.showModal();
    } else {
      node.close();
      node.setAttribute('open', '');
    }
  }, [expanded, visible]);
  const label = zones.find(z => z.id === enemy.zone)?.name;
  if (!visible) return <button onClick={() => setManual(true)}>Show live hunt</button>;
  return <div className="hunt-preview">
    <dialog ref={dialog} className={expanded ? 'hunt-expanded' : 'hunt-inline'} role={expanded ? undefined : 'group'} aria-label="Live hunt" onClose={() => { if (!dialog.current?.open) setExpanded(false); }}>
      {expanded && <div className="row"><h2>{enemy.name}</h2><button onClick={() => dialog.current?.close()}>Close full screen</button></div>}
      <HuntView key="fight" shade={shade} enemy={enemy} ttk={ttk} cycle={cycle} hurt={hurt} swapped={swapped} />
      {expanded ? <p>{label} · {shade.carry < ttk ? 'Fighting' : 'Enemy defeated'}</p>
        : <div className="row"><small>{label} · Hunt {count + 1}</small><button onClick={() => setExpanded(true)}>Full screen</button>
          {manual && <button onClick={() => setManual(false)}>Hide</button>}</div>}
    </dialog>
  </div>;
}

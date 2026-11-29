import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { loadHades, type SpriteSpec, type SpritePose } from '../fight/FightView.tsx';
import { shadeFighter } from '../rules/build.ts';
import { zones, type Enemy } from '../rules/enemies.ts';
import { weapons } from '../rules/gear.ts';
import type { Shade } from '../rules/shade.ts';
import { stageArt } from './Encyclopedia.tsx';

const enemySpec = (e: Enemy): SpriteSpec => ({
  team: 1, kit: e.kit, armor: e.armor, weapon: e.weapon, spare: e.weapon, shield: e.shield, cracks: 0, frozen: false
});

type Sprites = Awaited<ReturnType<typeof loadHades>>['Sprites'];
function paint(ctx: CanvasRenderingContext2D, sprites: Sprites, spec: SpriteSpec, facing: number, pose: SpritePose,
  shape: string | null, progress: number, x: number, y: number, scale: number) {
  const s = sprites.get(spec, facing, pose, shape, progress);
  ctx.drawImage(s.image, x + s.x * scale, y + s.y * scale, s.w * scale, s.h * scale);
}

// Bake four poses on first sight. CSS cycles the strip without a render loop per list row.
export const EnemyPortrait = memo(function EnemyPortrait({ enemy }: { enemy: Enemy }) {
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
        for (let i = 0; i < 4; i++) {
          ctx.save(); ctx.beginPath(); ctx.rect(i * 80, 0, 80, 80); ctx.clip();
          paint(ctx, Sprites, enemySpec(enemy), .8, 'run', null, i / 4, i * 80 + 36, 70, 25);
          ctx.restore();
        }
      }).catch(() => {});
    });
    observer.observe(canvas.parentElement!);
    return () => { alive = false; observer.disconnect(); };
  }, [enemy]);
  return <span className="enemy-portrait" aria-hidden="true"><canvas ref={ref} width={320} height={80} /></span>;
});

function Battlefield({ shade, enemy, ttk, large }: { shade: Shade; enemy: Enemy; ttk: number; large: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [sprites, setSprites] = useState<Sprites | null>(null);
  useEffect(() => {
    let alive = true;
    loadHades().then(h => { if (alive) setSprites(h.Sprites); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const [portrait, setPortrait] = useState(() => matchMedia('(orientation: portrait)').matches);
  useEffect(() => {
    if (!large) return;
    const orientation = matchMedia('(orientation: portrait)');
    const change = () => setPortrait(orientation.matches);
    change();
    orientation.addEventListener('change', change);
    return () => orientation.removeEventListener('change', change);
  }, [large]);
  const t = shade.carry;
  useLayoutEffect(() => {
    const canvas = ref.current!, ctx = canvas.getContext('2d');
    if (!ctx || !sprites) return;
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const hero = shadeFighter(shade).entry;
    const player = { ...hero, team: 0, spare: hero.reserve, shield: hero.shield === 'none' ? null : hero.shield, cracks: 0, frozen: false };
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fallen = t >= ttk;
    const cycle = reduced ? 0 : t % 1.6 / 1.6;
    const fighters = [player, enemySpec(enemy)];
    const ranged = fighters.some(s => weapons[s.weapon]?.style !== 'melee');
    fighters.forEach((spec, side) => {
      const beat = (cycle + .5 * side) % 1;
      const down = side === 1 && fallen;
      const pose = down ? 'dead' : fallen || reduced ? 'idle' : beat < .3 ? 'windup' : beat < .55 ? 'active' : 'recover';
      const progress = down ? Math.min(1, (t - ttk) * 2) : pose === 'windup' ? beat / .3 : pose === 'active' ? (beat - .3) / .25 : Math.max(0, (beat - .55) / .45);
      const distance = Math.max(ranged ? .19 : .10, h / w * (ranged ? .30 : .22));
      const facing = side ? Math.PI - .3 : .3;
      const shot = weapons[spec.weapon]?.style !== 'melee';
      const step = pose === 'active' && !shot ? .035 * Math.sin(progress * Math.PI) : 0;
      const x = w * (.5 + (side ? 1 : -1) * (distance - step)), y = h * .84;
      ctx.fillStyle = '#100b18a8'; ctx.beginPath(); ctx.ellipse(x,y,w*.045,h*.022,0,0,Math.PI*2);ctx.fill();
      paint(ctx, sprites, spec, facing, pose, shot ? 'bolt' : 'arc', progress, x, y, h * .235);
      if (shot && pose === 'active') {
        const dx = (side ? -1 : 1) * w * distance * 2;
        ctx.beginPath(); ctx.moveTo(x + dx * progress, y - h * .23);
        ctx.lineTo(x + dx * (progress + .12), y - h * .23); ctx.strokeStyle = '#ffda8a';ctx.lineWidth = h * .014;ctx.stroke();
      }
    });
  }, [t, sprites, shade, enemy, ttk, large, portrait]);
  return <canvas className="hunt-field" style={{ backgroundImage: `url(${stageArt[enemy.zone]})` }} ref={ref}
    width={large ? 960 : 480} height={large ? (portrait ? 1000 : 420) : 210} aria-label={`${shade.name} hunting ${enemy.name}`} />;
}

export function HuntScene({ shade, enemy, ttk }: { shade: Shade; enemy: Enemy; ttk: number }) {
  const [expanded, setExpanded] = useState(false);
  const [manual, setManual] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const count = shade.kills - (shade.huntStartKills ?? 0);
  const visible = count < 5 || manual || expanded;
  useLayoutEffect(() => { if (expanded) dialog.current?.showModal(); }, [expanded]);
  const label = zones.find(z => z.id === enemy.zone)?.name;
  if (!visible) return <button onClick={() => setManual(true)}>Show live hunt</button>;
  return <div className="hunt-preview">
    {expanded ? <dialog ref={dialog} className="hunt-expanded" onClose={() => setExpanded(false)}>
      <div className="row"><h2>{enemy.name}</h2><button onClick={() => dialog.current?.close()}>Close full screen</button></div>
      <Battlefield shade={shade} enemy={enemy} ttk={ttk} large />
      <p>{label} · {shade.carry < ttk ? 'Fighting' : 'Enemy defeated'}</p>
    </dialog> : <>
      <Battlefield shade={shade} enemy={enemy} ttk={ttk} large={false} />
      <div className="row"><small>{label} · Hunt {count + 1}</small><button onClick={() => setExpanded(true)}>Full screen</button>
        {manual && <button onClick={() => setManual(false)}>Hide</button>}</div>
    </>}
  </div>;
}

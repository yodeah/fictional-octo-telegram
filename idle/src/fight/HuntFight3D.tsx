// The live hunt in 3D. Until its fighters are there, and wherever they cannot be shown, the hunt is drawn in the 2D arena (HuntFight.tsx).
// As there, the fight is only a picture of a kill that the formulas have settled.

import { useEffect, useRef, useState } from 'react';
import type { Enemy } from '../rules/enemies.ts';
import { arenas, huntFigures, type HuntArena, type HuntFigures } from '../rules/figures.ts';
import { planSolid, SOLID_RATE, type SolidPlan } from '../rules/huntBout.ts';
import type { Shade } from '../rules/shade.ts';
import { huntStage, type HuntStage, type SolidHunt } from '../adapters/huntStage.ts';
import { watchedBoutOpen } from './FightView.tsx';
import { cycleTime, faded, HuntFight, huntSeed } from './HuntFight.tsx';
import { huntClock, playHunt } from './hitStop.ts';

// Milliseconds of each picture that go into working out a bout: the next one on the side, and the one everybody waits for.
const ASIDE = 3, AWAITED = 12;

// Without WebGL 2, or on a device that is too slow, it is not tried again during this visit.
let hopeless = false;

interface FailedHunt { id: string; retryOnline: boolean }

interface Props { shade: Shade; enemy: Enemy; ttk: number; cycle: number; hurt: number; swapped: boolean }

/** The live hunt, in 3D if both have a figure and the device can draw them. */
export function HuntView({ shade, enemy, ttk, cycle, hurt, swapped }: Props) {
  const figures = hopeless ? null : huntFigures(shade, enemy, swapped), arena = arenas[enemy.zone];
  const key = figures && arena + JSON.stringify(figures);
  const [shown, setShown] = useState<string | null>(null), [failed, setFailed] = useState<FailedHunt | null>(null);
  const solid = !!key && failed?.id !== key, here = solid && shown === key;
  useEffect(() => {
    if (!failed?.retryOnline || failed.id !== key) return;
    const retry = () => { setShown(null); setFailed(null); };
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [failed, key]);
  return <div className="hunt-view">
    {solid && <Solid shade={shade} enemy={enemy} ttk={ttk} cycle={cycle} hurt={hurt} figures={figures!} arena={arena} id={key} here={here} onReady={setShown} onFail={setFailed} />}
    {!here && <HuntFight shade={shade} enemy={enemy} ttk={ttk} cycle={cycle} />}
  </div>;
}

interface SolidProps {
  shade: Shade; enemy: Enemy; ttk: number; cycle: number; hurt: number; figures: HuntFigures; arena: HuntArena; id: string;
  here: boolean; onReady: (id: string) => void; onFail: (failure: FailedHunt) => void;
}

function Solid({ shade, enemy, ttk, cycle, hurt, figures, arena, id, here, onReady, onFail }: SolidProps) {
  const host = useRef<HTMLDivElement>(null), stage = useRef<Promise<HuntStage> | null>(null);
  const timing = useRef({ ttk, cycle, hurt });
  timing.current = { ttk, cycle, hurt };

  useEffect(() => {
    let alive = true, frame = 0, hunt: SolidHunt | null = null;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const giveUp = (error: unknown, reason: 'load' | 'device' | 'bout') => {
      if (!alive) return;
      alive = false;
      hopeless ||= reason === 'device';
      console.warn('This hunt is shown in 2D.', error);
      onFail({ id, retryOnline: reason === 'load' });
    };

    function play(hunt: SolidHunt) {
      // The bout on the picture, and the one being worked out: which kill each is for.
      let now: { kill: number; plan: SolidPlan; bout: ReturnType<SolidHunt['bout']> } | null = null, clock = huntClock();
      let next: { kill: number; work: ReturnType<typeof planSolid>; plan?: SolidPlan | null } | null = null;
      const plan = (kill: number, budget: number) => {
        if (next?.kill !== kill) next = { kill, work: planSolid(hunt.bout, huntSeed(shade, enemy, kill), timing.current.ttk, timing.current.hurt) };
        for (const until = performance.now() + budget; next.plan === undefined && performance.now() < until;) {
          const { done, value } = next.work.next();
          if (done) next.plan = value as SolidPlan | null;
        }
        return next.plan;
      };
      const draw = () => {
        if (!alive || !host.current) return;
        frame = requestAnimationFrame(draw);
        // Whatever goes wrong in there, nobody is left before an empty window.
        try { picture(host.current); } catch (error) { giveUp(error, 'bout'); }
      };
      const picture = (host: HTMLDivElement) => {
        // A watched bout on top has the eye, and the graphics chip.
        if (watchedBoutOpen()) return;
        const { ttk, cycle } = timing.current, t = cycleTime(shade, cycle);
        if (now?.kill !== shade.kills) {
          const found = plan(shade.kills, AWAITED);
          host.style.opacity = '0';
          if (found === undefined) return;
          if (!found) return giveUp(new Error('No bout fits this kill'), 'bout');
          now = { kill: shade.kills, plan: found, bout: hunt.bout(found.seed, found.life) };
          clock = huntClock();
          hunt.show(now.bout);
          onReady(id);
        } else if (t > ttk) plan(shade.kills + 1, ASIDE);
        hunt.draw(playHunt(now.bout, now.plan.kill, clock, t, ttk, !still, SOLID_RATE));
        host.style.opacity = still ? '1' : String(faded(t, cycle));
        if (hunt.slow) giveUp(new Error('This device is too slow for 3D'), 'device');
      };
      draw();
    }

    stage.current ??= huntStage(host.current!);
    // Nobody fetches the arena of a hunt that is over before the page is there.
    stage.current.then(one => alive ? one.open(figures, arena) : null).then(one => {
      if (!one) return;
      hunt = one;
      if (alive) play(one);
      else one.leave();
    }).catch(error => {
      giveUp(error, (error as { told?: string }).told ? 'device' : 'load');
    });
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      hunt?.leave();
    };
  }, [shade, enemy, arena, id]);

  return <div className={`arena-host hunt-arena hunt-solid${here ? '' : ' waiting'}`} ref={host} />;
}

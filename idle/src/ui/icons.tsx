// Small line icons for the menu and tabs, drawn for this game. 24 × 24, stroked in currentColor.

import type { ReactNode } from 'react';
import type { MilestoneId } from '../rules/milestones.ts';

export type IconName = MilestoneId | 'dash' | 'arena' | 'hunt' | 'shade' | 'pack' | 'sutler' | 'board' | 'pit' | 'skull' | 'install' | 'coin' | 'lantern' | 'eye' | 'bell' | 'forge' | 'tutorial' | 'menu' | 'gate' | 'fish' | 'scroll' | 'stair' | 'lock';

const paths: Record<IconName, ReactNode> = {
  dash: <path d="M3 8h13l-3-3m3 3-3 3M5 13h16l-3-3m3 3-3 3M3 18h10" />,
  bash: <path d="M12 3 5 6v5c0 4 3 7 7 10 4-3 7-6 7-10V6zm-4 9 2 2 5-5" />,
  drivingBash: <path d="m3 6 6 6-6 6m6-12 6 6-6 6m6-12 6 6-6 6" />,
  counterBash: <path d="M5 9h8a5 5 0 0 1 0 10h-3M5 9l4-4M5 9l4 4m7-8h4" />,
  shieldbreaker: <path d="M12 3 5 6v5c0 4 3 7 7 10 4-3 7-6 7-10V6zm0 0-3 8 6 2-3 8" />,
  lastStand: <path d="M12 20 4 12C-1 5 8 2 12 8c4-6 13-3 8 4zm-5-8h3l2-3 2 5 2-2h2" />,
  sureCut: <><circle cx="12" cy="12" r="7" /><path d="M12 2v5m0 10v5M2 12h5m10 0h5" /></>,
  findTheGap: <path d="M5 3v18m14-18v18M8 16l8-8m-4 0h4v4" />,
  mastersTiming: <><circle cx="12" cy="13" r="7" /><path d="M10 3h4m-2 0v3m5 1 2-2m-7 4v5l3 2" /></>,
  heavyHand: <path d="m3 18 2 3 9-9 4 2 3-5-8-6-4 5 3 3z" />,
  followThrough: <path d="m4 6 7 6-7 6zm9 0 7 6-7 6z" />,
  sunder: <path d="m3 19 8-8m-2-2 4 4 7-7-4-4zm4 11h7m-6-2 2 2m4-5-2 2" />,
  earthshaker: <path d="M2 19h20L13 5l-4 6-2-2zm10-7 1 2-2 2 2 3" />,
  brace: <path d="M12 3 5 6v5c0 4 3 7 7 10 4-3 7-6 7-10V6zm0 4v9M9 10h6" />,
  steadyGuard: <path d="M5 8h14v11H5zm14 3h2v5h-2M9 4h6m-2 6-3 4h4l-3 3" />,
  secondWind: <path d="M2 12h5l3-7 4 14 2-7h6" />,
  holdFast: <><circle cx="12" cy="5" r="2" /><path d="M12 7v14M8 10h8M3 13v3c0 3 4 5 9 5s9-2 9-5v-3m-18 0 3 3m15-3-3 3" /></>,
  snapDraw: <path d="m14 2-9 11h6l-1 9 9-12h-6z" />,
  pinningShot: <path d="m9 4 11 11m-2-13 4 4-4 4-1 4-7-7 4-1zM11 13l-7 7" />,
  deadeye: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /><path d="M12 1v4m0 14v4M1 12h4m14 0h4" /></>,
  ashStep: <path d="M7 17c-3-1-3-5-1-6 2 1 2 2 2 3 1-3 4 2-1 3zm9-8c-3-1-3-5-1-6 2 1 2 2 2 3 1-3 4 2-1 3zm1 8 2 2m-7 1 1 2" />,
  ward: <path d="M12 3 4 7v6c0 3 4 6 8 8 4-2 8-5 8-8V7zm0 4 1 4 4 1-4 1-1 4-1-4-4-1 4-1z" />,
  echo: <path d="M4 10v4m4-7v10m4-14v18m4-14v10m4-7v4" />,
  bell: <><path d="M5 17h14l-2-3V10a5 5 0 0 0-10 0v4z" fill="currentColor" fillOpacity=".18" /><path d="M10 20q2 2 4 0M12 3v2M8 14h8" /></>,
  forge: <><path d="M3 10h18l-3 5h-4v3l3 2H7l3-2v-3H7z" fill="currentColor" fillOpacity=".2" /><path d="m6 3 2 3m4-5v4m6-2-2 3" /></>,
  // A crested helmet over the arena wall.
  arena: <><path d="M6 13a6 6 0 0 1 12 0v4H6z" /><path d="M12 7V3m-3 1.5h6M9 13h6M9 17v3m6-3v3" /></>,
  // Two crossed blades.
  hunt: <><path d="M4 4l10 10m-2.5 1.5l3 3M14 14l2-2" /><path d="M20 4L10 14m2.5 1.5l-3 3M10 14l-2-2" /><path d="M4 4l3 .5M4 4l.5 3M20 4l-3 .5M20 4l-.5 3" /></>,
  // A hooded shade.
  shade: <><path d="M12 3c-4 0-6 3.5-6 7.5V21l2-1.5 2 1.5 2-1.5 2 1.5 2-1.5 2 1.5V10.5C18 6.5 16 3 12 3z" /><path d="M9.5 11h.01M14.5 11h.01" strokeWidth="2.6" /></>,
  // A banded loot chest.
  pack: <><path d="M3 10a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v9H3z" fill="currentColor" fillOpacity=".16" /><path d="M3 11h7m4 0h7M7 5.5V11m10-5.5V11" /><rect x="10" y="10" width="4" height="5" rx="1" /></>,
  // An open guidebook.
  tutorial: <><path d="M12 6.5C9.5 4.5 6.5 4 3 5v13c3.5-1 6.5-.5 9 1.5 2.5-2 5.5-2.5 9-1.5V5c-3.5-1-6.5-.5-9 1.5z" fill="currentColor" fillOpacity=".16" /><path d="M12 6.5v13M6 8.5c1.1 0 2.1.2 3 .7m-3 3c1.1 0 2.1.2 3 .7m6-3.7c.9-.5 1.9-.7 3-.7m-3 4.4c.9-.5 1.9-.7 3-.7" /></>,
  // A merchant's balance.
  sutler: <><path d="M12 4v16m-5 0h10M5 7h14" /><path d="M5 7l-2.5 6h5zm14 0l-2.5 6h5z" /></>,
  // A laurel wreath.
  board: <><path d="M8 20c-3-2-4.5-5-4.5-9M16 20c3-2 4.5-5 4.5-9" /><path d="M4 14c1.6.2 2.8-.6 3.4-2M3.6 10c1.4.5 2.7 0 3.4-1.2M20 14c-1.6.2-2.8-.6-3.4-2M20.4 10c-1.4.5-2.7 0-3.4-1.2" /><path d="M12 6l1.2 2.4 2.6.4-1.9 1.8.5 2.6L12 12l-2.4 1.2.5-2.6-1.9-1.8 2.6-.4z" /></>,
  // A tongue of fire over coals.
  pit: <><path d="M12 3c1 3 4 4.5 4 8.5a4 4 0 0 1-8 0c0-2 1-3 2-4 0 1.5.6 2.5 1.6 2.8C11 8 11 5.5 12 3z" /><path d="M5 20h14M7 17.5h10" /></>,
  skull: <><path d="M12 3a7 7 0 0 0-7 7c0 2.6 1.3 4 2.5 4.8V18h9v-3.2c1.2-.8 2.5-2.2 2.5-4.8a7 7 0 0 0-7-7z" /><path d="M9 11h.01M15 11h.01" strokeWidth="3" /><path d="M10 18v3m4-3v3" /></>,
  install: <><path d="M12 4v11m-4-4l4 4 4-4" /><path d="M5 17v3h14v-3" /></>,
  coin: <><circle cx="12" cy="12" r="8" /><path d="M12 7.5v9M9.5 9.5h5M9.5 14.5h5" /></>,
  // A hanging lantern.
  lantern: <><path d="M12 2v3M9 5h6l1 3v9l-1 3H9l-1-3V8z" /><path d="M8 8h8M8 17h8" /><path d="M12 10.5c.9 1 .9 2.5 0 3.5-.9-1-.9-2.5 0-3.5z" /></>,
  fish: <><path d="M3 12c3-5 9-6 13-2l4-3v10l-4-3c-4 4-10 3-13-2z" fill="currentColor" fillOpacity=".16" /><path d="M7.5 10.5h.01" strokeWidth="2.6" /></>,
  // A rolled quest scroll.
  scroll: <><path d="M7 4h11a2 2 0 0 1 2 2v2h-4v10a2 2 0 0 1-4 0v-2H4v2a2 2 0 0 0 2 2h8" /><path d="M7 4a2 2 0 0 0-2 2v10M9 8h4m-4 4h4" /></>,
  menu: <path d="M4 6.5h16M4 12h16M4 17.5h16" />,
  // Steps going down: the Catacombs.
  stair: <path d="M3 5h5v5h5v5h5v5h3M3 20h9m-9-5h4" />,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  // An arched gate: back to the title menu.
  gate: <><path d="M4 21V10a8 8 0 0 1 16 0v11" /><path d="M8 21v-9a4 4 0 0 1 8 0v9M2.5 21h19" /></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" /></>
};

export function Icon({ name, size = 22, className = '' }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg className={`icon ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

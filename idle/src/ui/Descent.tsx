import { useEffect, useRef } from 'react';
import { zones } from '../rules/enemies.ts';
import { travel } from '../rules/farm.ts';
import { locationGate, locationOf } from '../rules/locations.ts';
import { sutlers } from '../rules/shop.ts';
import type { Game } from '../state/store.ts';
import { stageArt } from './LocationArt.ts';

type Props = { game: Game; say: (message: string | null) => void };

export function Descent({ game, say }: Props) {
  const { shade } = game;
  const here = locationOf(shade);
  const zone = zones.find(place => place.id === here)!;
  const heading = useRef<HTMLHeadingElement>(null);
  const focusOnArrival = useRef(false);
  useEffect(() => {
    if (focusOnArrival.current) {
      focusOnArrival.current = false;
      heading.current?.focus();
    }
  }, [here]);
  return <section className="card descent" aria-labelledby="descent-title">
    <div className="arrival">
      <img src={stageArt[here]} alt="" />
      <div className="arrival-copy">
        <h2 id="descent-title" ref={heading} tabIndex={-1}>{zone.name}</h2>
        <p>{zone.arrival}</p>
        <a href="#grind/sutler">Trade with {sutlers[here].name} →</a>
      </div>
    </div>
    <ul className="descent-route" aria-label="Travel between locations">
      {zones.map(place => {
        const gate = locationGate(shade, place.id);
        const current = place.id === here;
        return <li key={place.id} aria-current={current ? 'location' : undefined}>
          <div><strong>{place.name}</strong>
            <small>{current ? 'You are here' : gate ?? 'Open for travel'}</small>
          </div>
          {!current && !gate && <button aria-label={`Travel to the ${place.name}`}
            onClick={() => {
              const error = game.act((s, now) => travel(s, place.id, now));
              if (!error) focusOnArrival.current = true;
              say(error);
            }}>Travel</button>}
        </li>;
      })}
    </ul>
  </section>;
}

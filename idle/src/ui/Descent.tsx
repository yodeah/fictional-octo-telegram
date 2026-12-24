import { useEffect, useRef, useState } from 'react';
import { zones, type LocationId } from '../rules/enemies.ts';
import { travel } from '../rules/farm.ts';
import { locationGate, locationOf } from '../rules/locations.ts';
import { sutlers } from '../rules/shop.ts';
import type { Game } from '../state/store.ts';
import { stageArt } from './LocationArt.ts';
import route from './art/stages/descent.jpg';

type Props = { game: Game; say: (message: string | null) => void };

export function Descent({ game, say }: Props) {
  const { shade } = game;
  const here = locationOf(shade);
  const [preview, setPreview] = useState<LocationId | null>(null);
  const currentZone = zones.find(place => place.id === here)!;
  const zone = zones.find(place => place.id === preview) ?? currentZone;
  const heading = useRef<HTMLHeadingElement>(null);
  const focusOnArrival = useRef(false);
  useEffect(() => {
    if (focusOnArrival.current) {
      focusOnArrival.current = false;
      heading.current?.focus();
    }
  }, [here]);
  return <section className="card descent" aria-labelledby="descent-title">
    <img className="descent-map" src={route} alt="The ferry route leads from the flooded temple through the forge to the garden." width="1440" height="480" />
    <ul className="descent-route" aria-label="Travel between locations">
      {zones.map(place => {
        const gate = locationGate(shade, place.id);
        const current = place.id === here;
        return <li key={place.id} aria-current={current ? 'location' : undefined}>
          <div><button className="stage-preview" aria-pressed={zone.id === place.id}
            onClick={() => setPreview(current ? null : place.id)}>{place.name}</button>
            <small>{current ? 'You are here' : gate ?? 'Open for travel'}</small>
          </div>
          {!current && !gate && <button aria-label={`Travel to the ${place.name}`}
            onClick={() => {
              const error = game.act((s, now) => travel(s, place.id, now));
              if (!error) {
                setPreview(null);
                focusOnArrival.current = true;
              }
              say(error);
            }}>Travel</button>}
        </li>;
      })}
    </ul>
    <div className="arrival" data-location={zone.id}>
      <img src={stageArt[zone.id]} alt="" />
      <div className="arrival-copy">
        <h2 id="descent-title" ref={heading} tabIndex={-1}>{zone.name}</h2>
        <p>{preview ? zone.blurb : zone.arrival}</p>
        {preview ? <button onClick={() => setPreview(null)}>Back to {currentZone.name}</button>
          : <a href="#grind/sutler">Trade with {sutlers[here].name} →</a>}
      </div>
    </div>
  </section>;
}

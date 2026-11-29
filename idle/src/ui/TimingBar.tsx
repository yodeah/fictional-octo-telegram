import { useEffect, useRef } from 'react';

/** A marker sweeps back and forth; pressing while it is inside the bright band is a clean strike. */
export function TimingBar({ label, period = 1100, band = .22, disabled, onStrike, tutor }: {
  label: string; tutor?: string; period?: number; band?: number; disabled?: boolean; onStrike: (clean: boolean) => void;
}) {
  const marker = useRef<HTMLElement>(null);
  const start = useRef(performance.now());
  const at = (t: number) => { const p = ((t - start.current) / period) % 2; return p < 1 ? p : 2 - p; };
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      if (marker.current) marker.current.style.left = `${at(performance.now()) * 100}%`;
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [period]);
  const strike = () => onStrike(Math.abs(at(performance.now()) - .5) <= band / 2);
  return <div className="timing">
    <div className="timing-bar" aria-hidden="true">
      <span className="timing-band" style={{ left: `${(.5 - band / 2) * 100}%`, width: `${band * 100}%` }} />
      <i ref={marker} />
    </div>
    <button data-tutor={tutor} disabled={disabled} onClick={strike}>{label}</button>
  </div>;
}

import { useEffect, useState } from 'react';

export default function LoadingTransition({ active, durationMs = 5500 }) {
  const [rendered, setRendered] = useState(active);

  useEffect(() => {
    let timer;
    if (active) setRendered(true);
    else timer = window.setTimeout(() => setRendered(false), 350);
    return () => window.clearTimeout(timer);
  }, [active]);

  if (!rendered) return null;
  return (
    <div className={`loading-transition ${active ? 'is-active' : 'is-leaving'}`} role="status" aria-live="polite" aria-label="Loading page" aria-hidden={!active}>
      <div className="hexagon-stage" aria-hidden="true">
        <svg className="hexagon-trace" viewBox="0 0 220 190">
          {[0, 1, 2].map((layer) => {
            const inset = layer * 19;
            const points = `110,${8 + inset} ${190 - inset},${50 + inset / 2} ${190 - inset},${140 - inset / 2} 110,${182 - inset} ${30 + inset},${140 - inset / 2} ${30 + inset},${50 + inset / 2}`;
            return <polygon key={layer} className={`trace-polygon trace-layer-${layer}`} points={points} />;
          })}
        </svg>
        <span className="hexagon-core">W</span>
      </div>
      <strong className="loading-brand">WebNova</strong>
      <span className="loading-copy">Loading...</span>
      <span className="visually-hidden">Transition duration {Math.round(durationMs / 100) / 10} seconds</span>
    </div>
  );
}

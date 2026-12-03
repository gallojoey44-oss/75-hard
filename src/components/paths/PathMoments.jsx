import { useEffect, useId, useRef } from 'react';
import { lookOf, RECOGNITION_COPY } from '../../data/paths/framework';

/**
 * The moments that mark progress, drawn in the Path's look: a star igniting,
 * a bud opening, a seal pressed onto the trail. They mark something the
 * person noticed in their own life, never a count, and they are brief and
 * quiet: no confetti, no points, nothing to collect.
 */

/** The art for an ability becoming the person's own. */
function IgniteArt({ look, id }) {
  if (look === 'grove') {
    return (
      <svg className="pm-art grove" viewBox="0 0 240 200" aria-hidden="true">
        <defs>
          <radialGradient id={`${id}g`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopOpacity="0.6" style={{ stopColor: 'var(--pth-mark, #EEF0FF)' }} />
            <stop offset="1" stopOpacity="0" style={{ stopColor: 'var(--pth-accent)' }} />
          </radialGradient>
        </defs>
        <ellipse cx="120" cy="178" rx="92" ry="14" fill="#152B2D" />
        <circle cx="120" cy="86" r="70" fill={`url(#${id}g)`} className="pm-glow" />
        <path d="M120 176 V96" className="pm-stem" />
        <path d="M120 150 q -22 -4 -28 -20 M120 158 q 22 -4 28 -20" className="pm-leaves" />
        {/* Each petal is placed by its own group and animated inside it, so
            the animation never replaces where the petal sits. */}
        <g transform="translate(120 86)">
          {[0, 45, 90, 135].map((r, i) => (
            <g key={r} transform={`rotate(${r})`}>
              <ellipse rx="9" ry="20" className="pm-petal" style={{ animationDelay: `${0.55 + i * 0.12}s` }} />
            </g>
          ))}
          <circle r="7" className="pm-heart" />
        </g>
      </svg>
    );
  }
  if (look === 'ink') {
    return (
      <svg className="pm-art ink" viewBox="0 0 240 200" aria-hidden="true">
        <defs>
          <radialGradient id={`${id}g`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#F2C879" stopOpacity="0.32" />
            <stop offset="1" stopColor="#F2C879" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="120" cy="100" r="86" fill={`url(#${id}g)`} />
        <path d="M24 170 C 70 150, 96 136, 120 100 C 140 70, 180 54, 216 30" className="pm-trail" />
        <circle cx="120" cy="100" r="48" className="pm-splash" />
        <g transform="translate(120 100)">
          <g className="pm-seal">
            <rect x="-30" y="-30" width="60" height="60" rx="10" />
            <circle r="15" className="pm-seal-mark" />
            <circle r="4.5" className="pm-seal-dot" />
          </g>
        </g>
      </svg>
    );
  }
  return (
    <svg className="pm-art stars" viewBox="0 0 240 200" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}g`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopOpacity="0.8" style={{ stopColor: 'var(--pth-glow, #CFFAF0)' }} />
          <stop offset="0.35" stopOpacity="0.3" style={{ stopColor: 'var(--pth-accent)' }} />
          <stop offset="1" stopOpacity="0" style={{ stopColor: 'var(--pth-accent)' }} />
        </radialGradient>
      </defs>
      <g className="pm-far">
        <circle cx="34" cy="40" r="1" /><circle cx="210" cy="30" r="1.2" /><circle cx="196" cy="168" r="0.9" /><circle cx="22" cy="150" r="1.1" />
      </g>
      <path d="M120 100 L58 146" className="pm-line" />
      <path d="M120 100 L192 62" className="pm-line" style={{ animationDelay: '0.9s' }} />
      <circle cx="58" cy="146" r="4" className="pm-near" />
      <circle cx="192" cy="62" r="4" className="pm-near" style={{ animationDelay: '1.2s' }} />
      <circle cx="120" cy="100" r="74" fill={`url(#${id}g)`} className="pm-glow" />
      <circle cx="120" cy="100" r="22" className="pm-ring" />
      <path d="M120 72 L126.5 93.5 L148 100 L126.5 106.5 L120 128 L113.5 106.5 L92 100 L113.5 93.5 Z" className="pm-star" />
    </svg>
  );
}

/**
 * The moment an ability becomes the person's own. `next` is the ability
 * suggested next, if any; `offer` a stage their answers now point to.
 */
export function RecognitionMoment({ spec, ability, next = null, offer = null, onContinue }) {
  const look = lookOf(spec);
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const btn = useRef(null);
  useEffect(() => { btn.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className={`pm-veil pm-${look.id}`} role="dialog" aria-modal="true" aria-labelledby={`${id}h`} data-testid="recognition-moment" data-ability={ability.id} data-look={look.id}>
      <div className="pm-card">
        <IgniteArt look={look.id} id={id} />
        <div className="pm-kicker">{look.momentKicker}</div>
        <h2 className="pm-title" id={`${id}h`}>{ability.name}</h2>
        <p className="pm-line">{look.momentLine}</p>
        {offer && <p className="pm-note" data-testid="moment-stage">{RECOGNITION_COPY.stage(offer)}</p>}
        {next && <p className="pm-note dim" data-testid="moment-next">{RECOGNITION_COPY.next(next)}</p>}
        <button type="button" ref={btn} className="pth-btn primary wide" onClick={onContinue} data-testid="moment-continue">{RECOGNITION_COPY.continue}</button>
      </div>
    </div>
  );
}

/**
 * The head of the screen after a practice: the ability it built, glowing a
 * little brighter, in the Path's look. `lit` when that ability is already the
 * person's own.
 */
export function CompletionArt({ spec, lit = false, night = false }) {
  const look = lookOf(spec).id;
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg className={`pc-art ${look}${lit ? ' lit' : ''}${night ? ' night' : ''}`} viewBox="0 0 360 150" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}g`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopOpacity={night ? 0.35 : 0.7} style={{ stopColor: 'var(--pth-glow, #CFFAF0)' }} />
          <stop offset="0.35" stopOpacity={night ? 0.12 : 0.26} style={{ stopColor: 'var(--pth-accent)' }} />
          <stop offset="1" stopOpacity="0" style={{ stopColor: 'var(--pth-accent)' }} />
        </radialGradient>
      </defs>
      <circle cx="180" cy="78" r="64" fill={`url(#${id}g)`} className="pc-glow" />
      {look === 'grove' ? (
        <g transform="translate(180 92)">
          <path d="M0 40 V0" stroke="#7FB7A0" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M0 22 q -16 -3 -20 -15 M0 28 q 16 -3 20 -15" fill="none" stroke="#7FB7A0" strokeWidth="2.2" strokeLinecap="round" />
          {lit
            ? <g transform="translate(0 -8)" style={{ fill: 'var(--pth-mark, #EEF0FF)' }}><ellipse rx="6" ry="12" /><ellipse rx="12" ry="6" /><ellipse rx="9" ry="9" transform="rotate(45)" /><circle r="4" style={{ fill: 'var(--pth-accent)' }} /></g>
            : <ellipse cy="-8" rx="7" ry="11" opacity="0.9" style={{ fill: 'var(--pth-accent)' }} />}
        </g>
      ) : look === 'ink' ? (
        <g transform="translate(180 78)">
          <path d="M-150 54 C -90 40, -40 30, 0 0 C 40 -28, 100 -40, 150 -56" fill="none" stroke="#EFE6D2" strokeOpacity="0.3" strokeWidth="2" strokeDasharray="1 7" strokeLinecap="round" />
          {lit
            ? <g><rect x="-15" y="-15" width="30" height="30" rx="6" style={{ fill: 'var(--pth-mark, #B8432A)' }} /><circle r="7.5" fill="none" stroke="#F6E9DF" strokeWidth="2" /><circle r="2.2" fill="#F6E9DF" /></g>
            : <g><circle r="14" fill="none" strokeWidth="1.8" style={{ stroke: 'var(--pth-accent)' }} /><circle r="7" fill="#13100C" stroke="#EFE6D2" strokeWidth="1.5" /></g>}
        </g>
      ) : (
        <g transform="translate(180 78)">
          <path d="M-86 42 L0 0 L96 -24" fill="none" strokeOpacity="0.35" strokeDasharray="3 5" style={{ stroke: 'var(--pth-accent)' }} />
          <circle cx="-86" cy="42" r="4.5" fill="#0B1A1C" strokeOpacity="0.7" style={{ stroke: 'var(--pth-accent)' }} />
          <circle cx="96" cy="-24" r="4.5" fill="#0B1A1C" strokeOpacity="0.7" style={{ stroke: 'var(--pth-accent)' }} />
          {lit
            ? <path d="M0 -20 L5 -5 L20 0 L5 5 L0 20 L-5 5 L-20 0 L-5 -5 Z" style={{ fill: 'var(--pth-mark, #F2FFFB)' }} />
            : <g><circle r="9" fillOpacity="0.5" strokeWidth="1.6" style={{ fill: 'var(--pth-accent)', stroke: 'var(--pth-glow, #BFF5E8)' }} /><circle r="3.4" style={{ fill: 'var(--pth-glow, #BFF5E8)' }} /></g>}
        </g>
      )}
    </svg>
  );
}

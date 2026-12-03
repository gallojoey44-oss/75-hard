import { useEffect, useId, useMemo, useRef } from 'react';
import { STAGES, lookOf, TOWARD_COPY, EXPLORE_COPY } from '../../data/paths/framework';
import {
  towardAbility, practicedAbilities, abilityStatus, abilityBuilders, triedTechniques, variationKey,
  visiblePractices, experienceKey, stageOf,
} from '../../utils/paths';

/**
 * A Path's skill tree, drawn in its look: stars in a night sky, plants in a
 * moonlit garden, or stations along an ink trail. Every Path is laid out the
 * same way, so a new Path needs content, not code: its abilities sit in four
 * bands, Discover at the bottom and Embrace at the top, with refinements for
 * someone who stays with it ("experiences") above them all.
 *
 * Each ability shows where the person is with it, from what they have done
 * and said, never from a count:
 *   recognized   they noticed it in their own life (lit, in bloom, sealed)
 *   toward       what they're working toward, chosen or suggested
 *   practicing   something they've done builds it
 *   ahead        still to come; open to explore at any time
 * Small marks beside an ability are its techniques: lit once tried. Nothing
 * here is locked, and tapping anything opens it.
 */

const VW = 360;
const EXP_H = 92;          // the experiences band, at the top
const BAND_H = 118;        // each stage band
const PAD = 16;
const VH = EXP_H + BAND_H * STAGES.length + PAD;

const SPREAD = { 1: [0.5], 2: [0.29, 0.71], 3: [0.17, 0.5, 0.83], 4: [0.13, 0.38, 0.62, 0.87] };
const spread = (n) => SPREAD[n] || Array.from({ length: n }, (_, i) => (i + 0.5) / n);

/** Where each ability sits, in the tree's own units. */
export function treeLayout(spec, look) {
  const pos = {};
  let seq = 0;
  STAGES.forEach((st, b) => {
    const list = (spec?.abilities || []).filter(a => a.stage === st.id);
    const xs = spread(list.length);
    const bandTop = EXP_H + BAND_H * (STAGES.length - 1 - b);
    list.forEach((a, i) => {
      let x = xs[i] * VW;
      let y = bandTop + BAND_H * 0.36;
      if (look === 'stars') {
        // A constellation: a little irregular, the same every time.
        const j = ((seq * 37) % 17) - 8;
        x += j * 1.4;
        y += (i % 2 ? 12 : -6) + (((seq * 13) % 9) - 4);
      } else if (look === 'ink') {
        // A trail switching back and forth as it climbs: left to right in
        // one band, right to left in the next, rising a little as it goes.
        const k = b % 2 ? list.length - 1 - i : i;
        x = xs[k] * VW;
        y = bandTop + BAND_H * (0.6 - (0.24 * i) / Math.max(1, list.length - 1));
      } else {
        // A garden: plants along each terrace.
        y += 14 + (i % 2 ? 6 : 0);
      }
      pos[a.id] = { x: Math.max(30, Math.min(VW - 30, x)), y, band: b, index: seq, inBand: list.length };
      seq += 1;
    });
  });
  return pos;
}

/** Constellation lines: each star to its nearest neighbour in the band below. */
function constellation(spec, pos) {
  const edges = [];
  const key = (a, b) => [a, b].sort().join('|');
  const seen = new Set();
  const add = (a, b) => { const k = key(a, b); if (!seen.has(k)) { seen.add(k); edges.push([a, b]); } };
  const bands = STAGES.map(st => (spec.abilities || []).filter(a => a.stage === st.id).map(a => a.id));
  for (let b = 1; b < bands.length; b++) {
    for (const id of bands[b]) {
      const near = [...bands[b - 1]].sort((p, q) => Math.abs(pos[p].x - pos[id].x) - Math.abs(pos[q].x - pos[id].x))[0];
      if (near) add(id, near);
    }
    for (const id of bands[b - 1]) {
      if (!edges.some(([p, q]) => p === id || q === id)) {
        const near = [...bands[b]].sort((p, q) => Math.abs(pos[p].x - pos[id].x) - Math.abs(pos[q].x - pos[id].x))[0];
        if (near) add(id, near);
      }
    }
  }
  return edges;
}

/** One stretch of a smooth curve (Catmull-Rom as a cubic Bézier), from p1 to p2. */
function curveTo(p0, p1, p2, p3) {
  const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
  const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
  return `C${c1.x.toFixed(1)} ${c1.y.toFixed(1)}, ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
}

/** A smooth curve through points. */
function smoothPath(points) {
  if (points.length < 2) return '';
  let d = `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    d += ` ${curveTo(points[i - 1] || points[i], points[i], points[i + 1], points[i + 2] || points[i + 1])}`;
  }
  return d;
}

/** Everything the tree draws, from the person's state. */
export function treeModel(spec, state, faithOn = false) {
  const toward = towardAbility(spec, state, faithOn)?.ability?.id || null;
  const practiced = practicedAbilities(spec, state);
  const tried = triedTechniques(state);
  const abilities = (spec.abilities || []).map(a => {
    const b = abilityBuilders(spec, a.id, faithOn);
    const techniques = b.practices.filter(x => x.variation).map(x => ({
      practice: x.practice, variation: x.variation, tried: tried.has(`${x.practice.id}:${variationKey(x.variation)}`),
    }));
    return { ability: a, status: abilityStatus(spec, state, a.id, { toward, practiced }), techniques, tools: b.tools };
  });
  const recognized = new Set(abilities.filter(x => x.status === 'recognized').map(x => x.ability.id));
  const experiences = visiblePractices(spec, faithOn).filter(p => (p.deeper || []).length).map(p => {
    const keys = p.deeper.map((_, i) => experienceKey(p.id, i));
    return {
      practice: p,
      count: keys.length,
      tried: keys.filter(k => state?.experiences?.[k]).length,
      // Within reach once an ability this practice builds is the person's own.
      near: (p.builds || []).some(id => recognized.has(id)) || keys.some(k => state?.experiences?.[k]),
    };
  });
  return { toward, abilities, experiences, stage: stageOf(spec, state) };
}

// ── Drawing each look's marks ───────────────────────────────────────────────

function StarMark({ status, id }) {
  if (status === 'recognized') {
    return (
      <g className="st-node lit">
        <circle r="24" fill={`url(#${id}lit)`} className="st-glow" />
        <path d="M0 -11 L2.8 -2.8 L11 0 L2.8 2.8 L0 11 L-2.8 2.8 L-11 0 L-2.8 -2.8 Z" style={{ fill: 'var(--pth-mark, #F2FFFB)' }} />
      </g>
    );
  }
  if (status === 'toward') {
    return (
      <g className="st-node toward">
        <circle r="20" fill="none" strokeOpacity="0.7" strokeWidth="1.3" strokeDasharray="3 4" className="st-orbit" style={{ stroke: 'var(--pth-accent)' }} />
        <circle r="7.5" strokeWidth="1.7" style={{ fill: 'var(--pth-bg, #070914)', stroke: 'var(--pth-glow, #BFF5E8)' }} />
        <circle r="2.8" style={{ fill: 'var(--pth-glow, #BFF5E8)' }} />
      </g>
    );
  }
  if (status === 'practicing') {
    return (
      <g className="st-node practicing">
        <circle r="16" fill={`url(#${id}kin)`} />
        <circle r="5.2" fillOpacity="0.45" strokeWidth="1.2" style={{ fill: 'var(--pth-accent)', stroke: 'var(--pth-accent)' }} />
      </g>
    );
  }
  return <g className="st-node ahead"><circle r="4.6" stroke="#9AA3D8" strokeOpacity="0.6" strokeWidth="1.1" style={{ fill: 'var(--pth-bg, #070914)' }} /></g>;
}

function GroveMark({ status, id }) {
  const stem = (h) => <path d={`M0 10 v-${h}`} stroke="#7FB7A0" strokeWidth="2.2" strokeLinecap="round" />;
  const leaves = (y) => <path d={`M0 ${y} q -10 -2 -13 -10 M0 ${y + 4} q 10 -2 13 -10`} fill="none" stroke="#7FB7A0" strokeWidth="1.9" strokeLinecap="round" />;
  if (status === 'recognized') {
    return (
      <g className="st-node lit">
        <circle cy="-16" r="24" fill={`url(#${id}lit)`} className="st-glow" />
        {stem(26)}{leaves(0)}
        <g transform="translate(0 -18)" style={{ fill: 'var(--pth-mark, #EEF0FF)' }}>
          <ellipse rx="5" ry="9" /><ellipse rx="9" ry="5" /><ellipse rx="7" ry="7" transform="rotate(45)" />
        </g>
        <circle cy="-18" r="3" style={{ fill: 'var(--pth-accent)' }} />
      </g>
    );
  }
  if (status === 'toward') {
    return (
      <g className="st-node toward">
        <circle cx="16" cy="-14" r="16" fill={`url(#${id}lamp)`} className="ns-flicker" />
        <rect x="12" y="-19" width="8" height="11" rx="2.5" fill="#FFCB7A" />
        {stem(22)}{leaves(2)}
        <ellipse cy="-15" rx="5.5" ry="8.5" opacity="0.9" style={{ fill: 'var(--pth-accent)' }} />
      </g>
    );
  }
  if (status === 'practicing') {
    return <g className="st-node practicing">{stem(14)}<path d="M0 0 q -9 -2 -12 -9 M0 2 q 9 -2 12 -9" fill="none" stroke="#7FB7A0" strokeWidth="1.8" strokeLinecap="round" /></g>;
  }
  return (
    <g className="st-node ahead">
      <ellipse cy="8" rx="6.5" ry="4" fill="#3A3324" />
      <path d="M0 5 c -1 -4 1 -7 3 -8" fill="none" stroke="#7FB7A0" strokeOpacity="0.55" strokeWidth="1.3" strokeLinecap="round" />
    </g>
  );
}

function InkMark({ status, id }) {
  if (status === 'recognized') {
    return (
      <g className="st-node lit">
        <circle r="22" fill={`url(#${id}lit)`} className="st-glow" />
        <rect x="-13" y="-13" width="26" height="26" rx="5" className="st-seal" style={{ fill: 'var(--pth-mark, #B8432A)' }} />
        <circle r="6.5" fill="none" stroke="#F6E9DF" strokeWidth="1.8" />
        <circle r="1.9" fill="#F6E9DF" />
      </g>
    );
  }
  if (status === 'toward') {
    return (
      <g className="st-node toward">
        <circle r="20" fill={`url(#${id}lamp)`} className="ns-flicker" />
        <circle r="13" fill="none" strokeWidth="1.6" style={{ stroke: 'var(--pth-accent)' }} />
        <circle r="7" stroke="#EFE6D2" strokeOpacity="0.85" strokeWidth="1.4" style={{ fill: 'var(--pth-bg, #13100C)' }} />
      </g>
    );
  }
  if (status === 'practicing') {
    return (
      <g className="st-node practicing">
        <circle r="15" fill={`url(#${id}wash)`} />
        <circle r="7" fill="#EFE6D2" fillOpacity="0.32" stroke="#EFE6D2" strokeOpacity="0.7" strokeWidth="1.3" />
      </g>
    );
  }
  return <g className="st-node ahead"><circle r="7" stroke="#EFE6D2" strokeOpacity="0.45" strokeWidth="1.3" style={{ fill: 'var(--pth-bg, #13100C)' }} /></g>;
}

const MARKS = { stars: StarMark, grove: GroveMark, ink: InkMark };

/** A technique beside its ability: lit once tried, softly pulsing when it's what to try next. */
function techniqueSpots(n) {
  const angles = [-140, -40, 150, 30];
  return Array.from({ length: Math.min(n, 4) }, (_, i) => {
    const a = (angles[i] * Math.PI) / 180;
    return { x: Math.cos(a) * 25, y: Math.sin(a) * 21 };
  });
}

function ExperienceMark({ look, near, tried }) {
  if (look === 'grove') {
    return (
      <g className={`st-exp${near ? ' near' : ''}${tried ? ' tried' : ''}`}>
        <circle r="13" className="st-exp-glow" />
        <g transform="translate(0 -2)"><ellipse rx="3" ry="5.5" /><ellipse rx="5.5" ry="3" /></g>
        <path d="M0 4 v9" className="st-exp-stem" />
      </g>
    );
  }
  if (look === 'ink') {
    return (
      <g className={`st-exp${near ? ' near' : ''}${tried ? ' tried' : ''}`}>
        <circle r="13" className="st-exp-glow" />
        <path d="M-8 5 L0 -7 L8 5 Z" className="st-exp-peak" />
      </g>
    );
  }
  return (
    <g className={`st-exp${near ? ' near' : ''}${tried ? ' tried' : ''}`}>
      <circle r="14" className="st-exp-glow" />
      <circle cx="-4" cy="2" r="1.6" /><circle cx="3" cy="-3" r="2" /><circle cx="5" cy="4" r="1.3" />
    </g>
  );
}

/**
 * The tree. `onNode(abilityId)` and `onExperience(practiceId)` open what was
 * tapped. `mini` draws a small, still version (for cards), with no buttons.
 */
export default function SkillTree({ spec, state, faithOn = false, onNode = null, onExperience = null, mini = false }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const look = lookOf(spec).id;
  const copy = lookOf(spec);
  const pos = useMemo(() => treeLayout(spec, look), [spec, look]);
  const model = treeModel(spec, state, faithOn);
  const Mark = MARKS[look] || StarMark;
  const byId = Object.fromEntries(model.abilities.map(x => [x.ability.id, x]));
  const hereIdx = STAGES.findIndex(s => s.id === model.stage.id);
  const status = (aid) => byId[aid]?.status;

  const lines = look === 'stars' ? constellation(spec, pos) : [];
  const trail = look === 'ink'
    ? [...(spec.abilities || [])].sort((a, b) => pos[a.id].index - pos[b.id].index).map(a => ({ ...pos[a.id], id: a.id }))
    : [];
  const expXs = spread(model.experiences.length);

  return (
    <div className={`st st-${look}${mini ? ' mini' : ''}`} data-testid={mini ? 'skill-tree-mini' : 'skill-tree'} data-look={look}>
      <svg className="st-svg" viewBox={mini ? `0 ${EXP_H - 10} ${VW} ${VH - EXP_H + 10}` : `0 0 ${VW} ${VH}`} aria-hidden="true" focusable="false">
        <defs>
          <radialGradient id={`${id}lit`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopOpacity="0.85" style={{ stopColor: 'var(--pth-glow, #CFFAF0)' }} />
            <stop offset="0.38" stopOpacity="0.32" style={{ stopColor: 'var(--pth-accent)' }} />
            <stop offset="1" stopOpacity="0" style={{ stopColor: 'var(--pth-accent)' }} />
          </radialGradient>
          <radialGradient id={`${id}kin`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopOpacity="0.34" style={{ stopColor: 'var(--pth-accent)' }} />
            <stop offset="1" stopOpacity="0" style={{ stopColor: 'var(--pth-accent)' }} />
          </radialGradient>
          <radialGradient id={`${id}lamp`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#FFCB7A" stopOpacity="0.5" />
            <stop offset="1" stopColor="#FFCB7A" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}wash`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#EFE6D2" stopOpacity="0.26" />
            <stop offset="1" stopColor="#EFE6D2" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* The bands: where the person is, softly marked. */}
        {STAGES.map((st, b) => {
          const top = EXP_H + BAND_H * (STAGES.length - 1 - b);
          return (
            <g key={st.id} className={`st-band${b === hereIdx ? ' here' : ''}`}>
              {b === hereIdx && <rect x="0" y={top + 4} width={VW} height={BAND_H - 8} rx="18" className="st-band-here" />}
              {look === 'grove'
                ? <path d={`M0 ${top + BAND_H * 0.62} C ${VW * 0.3} ${top + BAND_H * 0.55}, ${VW * 0.65} ${top + BAND_H * 0.7}, ${VW} ${top + BAND_H * 0.6}`} className="st-terrace" />
                : <path d={`M0 ${top + BAND_H} Q ${VW / 2} ${top + BAND_H - 16} ${VW} ${top + BAND_H}`} className="st-rule" />}
            </g>
          );
        })}

        {/* Stars: constellation lines, lit where both ends are recognized. */}
        {lines.map(([a, b]) => {
          const both = status(a) === 'recognized' && status(b) === 'recognized';
          const one = status(a) === 'recognized' || status(b) === 'recognized';
          return <line key={`${a}-${b}`} x1={pos[a].x} y1={pos[a].y} x2={pos[b].x} y2={pos[b].y} className={`st-line${both ? ' lit' : one ? ' half' : ''}`} data-a={a} data-b={b} />;
        })}

        {/* Ink: the trail, inked where it runs between sealed stations. */}
        {trail.length > 1 && <path d={smoothPath(trail)} className="st-trail" />}
        {trail.length > 1 && trail.slice(0, -1).map((p, i) => {
          const q = trail[i + 1];
          if (status(p.id) !== 'recognized' || status(q.id) !== 'recognized') return null;
          return <path key={p.id} d={`M${p.x.toFixed(1)} ${p.y.toFixed(1)} ${curveTo(trail[i - 1] || p, p, q, trail[i + 2] || q)}`} className="st-trail inked" />;
        })}

        {/* Experiences: refinements for someone who stays with it. */}
        {!mini && model.experiences.map((e, i) => (
          <g key={e.practice.id} transform={`translate(${(expXs[i] * VW).toFixed(1)} ${EXP_H * 0.5}) scale(1.35)`}>
            <ExperienceMark look={look} near={e.near} tried={e.tried > 0} />
          </g>
        ))}

        {/* Abilities, with their techniques beside them. */}
        {model.abilities.map(({ ability, status: st, techniques }) => {
          const p = pos[ability.id];
          return (
            <g key={ability.id} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})${mini ? ' scale(2.3)' : ''}`} data-ability={ability.id}>
              {techniqueSpots(techniques.length).map((s, i) => {
                const t = techniques[i];
                const fresh = !t.tried && st === 'toward';
                return <circle key={i} cx={s.x} cy={s.y} r={t.tried ? 2.3 : 1.9} className={`st-tech${t.tried ? ' tried' : ''}${fresh ? ' fresh' : ''}`} />;
              })}
              <Mark status={st} id={id} />
            </g>
          );
        })}
      </svg>

      {!mini && (
        <>
          <div className="st-exp-label" aria-hidden="true">
            <span className="st-kicker">{copy.experiences}</span>
          </div>
          {STAGES.map((st, b) => (
            <span
              key={st.id}
              className={`st-stage-label${b === hereIdx ? ' here' : ''}`}
              style={{ top: `${((EXP_H + BAND_H * (STAGES.length - 1 - b) + 10) / VH) * 100}%` }}
              aria-hidden="true"
            >
              {st.name}
            </span>
          ))}
          {model.abilities.map(({ ability, status: st, techniques }) => {
            const p = pos[ability.id];
            const label = st === 'recognized' ? copy.recognized : st === 'toward' ? copy.toward : st === 'practicing' ? copy.practicing : copy.ahead;
            const tried = techniques.filter(t => t.tried).length;
            return (
              <button
                key={ability.id}
                type="button"
                className={`st-node-btn ${st}`}
                // A stage with many abilities gets narrower labels, so they never overlap.
                style={{ left: `${(p.x / VW) * 100}%`, top: `${((p.y - 22) / VH) * 100}%`, width: `${Math.min(31, Math.floor(100 / Math.max(1, p.inBand)) - 3)}%` }}
                onClick={() => onNode?.(ability.id)}
                data-testid={`tree-node-${ability.id}`}
                data-status={st}
                aria-label={`${ability.name}. ${label}. ${STAGES.find(s => s.id === ability.stage)?.name}.${techniques.length ? ` ${tried} of ${techniques.length} techniques tried.` : ''}`}
              >
                <span className="st-hit" aria-hidden="true" />
                <span className="st-name">{ability.name}</span>
              </button>
            );
          })}
          {model.experiences.map((e, i) => (
            <button
              key={e.practice.id}
              type="button"
              className={`st-exp-btn${e.near ? ' near' : ''}`}
              style={{ left: `${expXs[i] * 100}%`, top: `${((EXP_H * 0.5 - 22) / VH) * 100}%` }}
              onClick={() => onExperience?.(e.practice.id)}
              data-testid={`tree-exp-${e.practice.id}`}
              aria-label={`${copy.experiences}: ${e.practice.name}. ${e.tried} of ${e.count} tried.`}
            />
          ))}
        </>
      )}
    </div>
  );
}

/** The key under the tree, in the Path's own words. */
export function TreeLegend({ spec }) {
  const copy = lookOf(spec);
  return (
    <ul className={`st-legend st-${copy.id}`} aria-label="Key">
      <li><span className="st-key lit" aria-hidden="true" />{copy.recognized}</li>
      <li><span className="st-key toward" aria-hidden="true" />{copy.toward}</li>
      <li><span className="st-key practicing" aria-hidden="true" />{copy.practicing}</li>
      <li><span className="st-key ahead" aria-hidden="true" />{copy.ahead}</li>
      <li><span className="st-key tech" aria-hidden="true" />{copy.technique}</li>
    </ul>
  );
}

/** A bottom sheet, closed with its button, a tap outside, or Escape. */
export function Sheet({ onClose, children, testid, labelledBy }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose?.(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return (
    <div className="pth-sheet-wrap" onClick={onClose} role="presentation">
      <div
        className="pth-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        ref={ref}
        onClick={(e) => e.stopPropagation()}
        data-testid={testid}
      >
        <div className="pth-sheet-grip" aria-hidden="true" />
        <button type="button" className="pth-sheet-close" onClick={onClose} aria-label="Close">✕</button>
        {children}
      </div>
    </div>
  );
}

/**
 * One ability: what it looks like in daily life, how you'll know, something
 * to try, the practices and tools that build it, and the person's own answer.
 */
export function AbilitySheet({ spec, state, ability, model, faithOn, onClose, onRecognize, onNotYet, onClear, onToward, onTool, onPractice, shortDate }) {
  const copy = lookOf(spec);
  const entry = model.abilities.find(x => x.ability.id === ability.id);
  const st = entry?.status || 'ahead';
  const answer = state?.abilities?.[ability.id] || null;
  const b = abilityBuilders(spec, ability.id, faithOn);
  const stage = STAGES.find(s => s.id === ability.stage);
  const label = st === 'recognized' ? copy.recognized : st === 'toward' ? copy.toward : st === 'practicing' ? copy.practicing : copy.ahead;
  const headId = `ability-h-${ability.id}`;
  const tool = b.tools[0] || null;
  const practices = b.practices.slice(0, 4);
  return (
    <Sheet onClose={onClose} testid="ability-sheet" labelledBy={headId}>
      <div className="pth-sheet-body" data-ability={ability.id} data-status={st}>
        <div className="pth-card-kicker">{label} · {stage?.name}</div>
        <h3 className="pth-sheet-h" id={headId}>{ability.name}</h3>
        <p className="pth-p">{ability.daily}</p>
        <div className="pth-sheet-sec"><span className="pth-label">{TOWARD_COPY.knowWhen}</span><p className="pth-p">{ability.knowWhen}</p></div>
        <div className="pth-sheet-sec"><span className="pth-label">{TOWARD_COPY.tryThis}</span><p className="pth-p">{ability.tryThis}</p></div>

        {(tool || practices.length > 0) && state && (
          <div className="pth-sheet-sec">
            <span className="pth-label">{EXPLORE_COPY.builds}</span>
            <div className="pth-chips wrap">
              {tool && (
                <button type="button" className="pth-chip accent" onClick={() => onTool(tool.id)} data-testid="ability-practice">
                  {TOWARD_COPY.practiceIt(tool.name, tool.time)}
                </button>
              )}
              {practices.map(({ practice, variation }) => (
                <button
                  key={`${practice.id}:${variation ? variationKey(variation) : ''}`}
                  type="button"
                  className={`pth-chip${!tool && !variation && practice === practices[0].practice ? ' accent' : ''}`}
                  onClick={() => onPractice(practice.id, variation ? variationKey(variation) : null)}
                  data-testid={!tool && practices[0].practice === practice && !variation ? 'ability-practice' : undefined}
                >
                  {variation ? `${practice.name} · ${variation.name}` : practice.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {state && (
          st === 'recognized' ? (
            <div className="pth-sheet-answer" data-testid="ability-recognized">
              <p className="pth-small">{TOWARD_COPY.recognizedOn(shortDate(answer?.on))}</p>
              <button type="button" className="pth-link" onClick={onClear} data-testid="ability-clear">{TOWARD_COPY.changeAnswer}</button>
            </div>
          ) : (
            <div className="pth-sheet-answer">
              {answer?.status === 'not_yet' && <p className="pth-small dim">{TOWARD_COPY.notYetOn(shortDate(answer.on))}</p>}
              <div className="pth-run-actions start">
                <button type="button" className="pth-btn primary" onClick={onRecognize} data-testid="ability-yes">{TOWARD_COPY.noticed}</button>
                {st !== 'toward' && <button type="button" className="pth-btn ghost" onClick={onToward} data-testid="ability-toward">{TOWARD_COPY.workToward}</button>}
              </div>
              {answer?.status !== 'not_yet' && (
                <button type="button" className="pth-link" onClick={onNotYet} data-testid="ability-not-yet">Not yet</button>
              )}
            </div>
          )
        )}
      </div>
    </Sheet>
  );
}

/** A practice's refinements, each marked tried or not, by the person alone. */
export function ExperienceSheet({ spec, state, practice, onClose, onToggle, onOpenPractice }) {
  const copy = lookOf(spec);
  const headId = `exp-h-${practice.id}`;
  return (
    <Sheet onClose={onClose} testid="experience-sheet" labelledBy={headId}>
      <div className="pth-sheet-body" data-practice={practice.id}>
        <div className="pth-card-kicker">{copy.experiences}</div>
        <h3 className="pth-sheet-h" id={headId}>{practice.name}</h3>
        <p className="pth-small">{copy.experiencesLine}</p>
        <ul className="pth-exp-list">
          {practice.deeper.map((d, i) => {
            const key = experienceKey(practice.id, i);
            const on = !!state?.experiences?.[key];
            return (
              <li key={key}>
                <span className="pth-exp-text">{d}</span>
                {state && (
                  <button
                    type="button"
                    className={`pth-chip small${on ? ' on' : ''}`}
                    aria-pressed={on}
                    onClick={() => onToggle(key, !on)}
                    data-testid={`experience-${practice.id}-${i}`}
                  >
                    {on ? `✓ ${EXPLORE_COPY.tried}` : EXPLORE_COPY.triedIt}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <button type="button" className="pth-link" onClick={onOpenPractice}>{practice.name} ›</button>
      </div>
    </Sheet>
  );
}

import { useLayoutEffect, useRef, useState } from 'react';
import { SKILL_ICONS } from './skillIcons';
import { TREE_COPY } from '../../data/paths/framework';

/**
 * A Path's skill tree, drawn the same way for every Path: the root at the
 * bottom, three branches growing up from it, mastery at the top. Recognized
 * skills are filled with the Path's colour, open skills are outlined in it,
 * and the rest are dim, brighter when they are next. Nothing moves: no
 * animation and no sound, ever. Every skill (and its name) is a button.
 *
 * Layout is worked out at the tree's real width, so names wrap to fit on any
 * phone. Shapes say what a skill is: circles are techniques, hexagons are
 * abilities, the diamond is mastery.
 */

export const TIER_Y = [538, 422, 334, 246, 158, 66];
export const PILL_Y = 492;
export const TREE_H = 602;
const COLS = [0.17, 0.5, 0.83];
const RAD = { root: 22, technique: 17, ability: 20, mastery: 27 };
const ICON_SIZE = { root: 18, technique: 16, ability: 18, mastery: 22 };
const MAX_W = 460;

/** A skill's icon, drawn from plain shapes (see skillIcons.js). */
export function SkillIcon({ name, x = 12, y = 12, size = 24 }) {
  const shapes = SKILL_ICONS[name] || [];
  return (
    <g className="pth-icon" transform={`translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})`}>
      {shapes.map(([Tag, attrs], i) => <Tag key={i} {...attrs} />)}
    </g>
  );
}

/** The outline of a skill: a circle, a hexagon (abilities) or a diamond (mastery). */
export function SkillShape({ kind, x, y, r }) {
  if (kind === 'ability') {
    const pts = [];
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 180) * (60 * k - 90);
      pts.push(`${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`);
    }
    return <polygon points={pts.join(' ')} />;
  }
  if (kind === 'mastery') return <polygon points={`${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`} />;
  return <circle cx={x} cy={y} r={r} />;
}

/** A small badge of one skill, for its sheet. */
export function SkillBadge({ skill, status, size = 52 }) {
  const c = size / 2;
  return (
    <svg className="pth-badge" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <g className={`pth-node ${status}`}>
        <g className="pth-body"><SkillShape kind={skill.kind} x={c} y={c} r={size * 0.39} /></g>
        <SkillIcon name={skill.icon} x={c} y={c} size={size * 0.36} />
      </g>
    </svg>
  );
}

let measureCtx = null;
function textWidth(text) {
  if (typeof document === 'undefined') return text.length * 7;
  if (!measureCtx) {
    measureCtx = document.createElement('canvas').getContext('2d');
    const family = getComputedStyle(document.body).fontFamily || 'sans-serif';
    if (measureCtx) measureCtx.font = `650 13px ${family}`;
  }
  return measureCtx ? measureCtx.measureText(text).width : text.length * 7;
}

function wrap(text, max) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const t = line ? `${line} ${word}` : word;
    if (line && textWidth(t) > max) { lines.push(line); line = word; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

const pos = (skill, W) => ({
  x: Math.round(skill.branch === null ? W / 2 : COLS[skill.branch] * W),
  y: TIER_Y[skill.tier],
});

function curve(a, b) {
  if (a.x === b.x) return `M${a.x} ${a.y}L${b.x} ${b.y}`;
  const my = (a.y + b.y) / 2;
  return `M${a.x} ${a.y}C${a.x} ${my} ${b.x} ${my} ${b.x} ${b.y}`;
}

const STATUS_WORDS = { done: 'recognized', open: 'open to you', near: 'opens next', far: 'opens later' };

export default function SkillTree({ spec, statuses, onSelect }) {
  const boxRef = useRef(null);
  const [W, setW] = useState(0);

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const measure = () => setW(Math.min(MAX_W, Math.round(el.clientWidth)));
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);

  const skills = spec.skills;
  const byId = new Map(skills.map(s => [s.id, s]));
  const select = (id) => onSelect?.(id);
  const onKey = (id) => (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(id); }
  };

  let svg = null;
  if (W > 0) {
    const edges = [];
    for (const s of skills) {
      for (const r of s.requires) {
        const from = byId.get(r);
        if (!from) continue;
        const lit = statuses[r] === 'done' && statuses[s.id] === 'done';
        const ahead = statuses[r] === 'done' && statuses[s.id] === 'open';
        const d = curve(pos(from, W), pos(s, W));
        if (lit) edges.push(<path key={`h-${r}-${s.id}`} className="pth-edge halo" d={d} />);
        edges.push(<path key={`${r}-${s.id}`} className={`pth-edge${lit ? ' lit' : ahead ? ' ahead' : ''}`} d={d} data-edge={`${r}>${s.id}`} />);
      }
    }
    const labelMax = Math.min(118, W * 0.3);
    const labels = skills.map(s => {
      const { x, y } = pos(s, W);
      const r = RAD[s.kind];
      // The full name, unless it would take more than the two lines a tier has
      // room for; then the skill's shorter label. The sheet always shows the name.
      const max = s.kind === 'mastery' ? Math.min(220, W - 40) : labelMax;
      const full = wrap(s.name, max);
      const lines = s.label && full.length > 2 ? wrap(s.label, max) : full;
      const lh = 15.5;
      const first = s.kind === 'mastery' ? y - r - 14 - (lines.length - 1) * lh : y + r + 18;
      const w = Math.max(...lines.map(textWidth)) + 10;
      return (
        <g key={`l-${s.id}`} className={`pth-label ${statuses[s.id]}`} onClick={() => select(s.id)} aria-hidden="true">
          <rect className="pth-plate" x={(x - w / 2).toFixed(1)} y={first - 13} width={w.toFixed(1)} height={lines.length * lh + 4} rx="4" />
          {lines.map((l, i) => <text key={i} x={x} y={(first + i * lh).toFixed(1)} textAnchor="middle">{l}</text>)}
        </g>
      );
    });
    const nodes = skills.map(s => {
      const { x, y } = pos(s, W);
      const r = RAD[s.kind];
      const st = statuses[s.id];
      return (
        <g
          key={s.id}
          className={`pth-node ${st}`}
          role="button"
          tabIndex={0}
          aria-label={`${s.name}, ${STATUS_WORDS[st]}`}
          data-testid={`skill-${s.id}`}
          data-status={st}
          onClick={() => select(s.id)}
          onKeyDown={onKey(s.id)}
        >
          {st === 'done' && <circle cx={x} cy={y} r={r + 15} fill={`url(#pth-glow-${spec.id})`} />}
          {st === 'open' && <g className="pth-ring"><SkillShape kind={s.kind} x={x} y={y} r={r + 6} /></g>}
          {(s.kind === 'root' || s.kind === 'mastery') && <g className="pth-frame"><SkillShape kind={s.kind} x={x} y={y} r={r + (s.kind === 'mastery' ? 7 : 5)} /></g>}
          <g className="pth-body"><SkillShape kind={s.kind} x={x} y={y} r={r} /></g>
          <SkillIcon name={s.icon} x={x} y={y} size={ICON_SIZE[s.kind]} />
          <rect x={x - r - 10} y={y - r - 10} width={2 * r + 20} height={2 * r + 20} fill="transparent" />
        </g>
      );
    });
    const pills = spec.branches.map((b, i) => {
      const x = Math.round(COLS[i] * W);
      const w = Math.round(textWidth(b) + 22);
      return (
        <g key={`p-${i}`} className="pth-pill" aria-hidden="true">
          <rect x={x - w / 2} y={PILL_Y - 11} width={w} height="22" rx="11" />
          <text x={x} y={PILL_Y + 4.5} textAnchor="middle">{b}</text>
        </g>
      );
    });
    const root = skills.find(s => s.kind === 'root');
    const rp = root ? pos(root, W) : null;
    svg = (
      <svg className="pth-tree" width={W} height={TREE_H} viewBox={`0 0 ${W} ${TREE_H}`} role="group" aria-label={`${spec.shortName} skill tree`}>
        <defs>
          <radialGradient id={`pth-glow-${spec.id}`}>
            <stop offset="0" className="pth-glow-in" />
            <stop offset="1" className="pth-glow-out" />
          </radialGradient>
        </defs>
        {edges}
        {pills}
        {labels}
        {nodes}
        {root && statuses[root.id] === 'open' && (
          <text className="pth-start" x={rp.x + RAD.root + 14} y={rp.y + 4.5} aria-hidden="true">{`← ${TREE_COPY.startHere}`}</text>
        )}
      </svg>
    );
  }

  return <div className="pth-tree-box" ref={boxRef} data-testid="path-tree" data-path={spec.id}>{svg}</div>;
}

/** A small, still picture of a tree, for the library and Home. */
export function MiniTree({ spec, statuses, w = 84, h = 104 }) {
  const sy = h / TREE_H;
  const xy = (s) => ({ x: +((s.branch === null ? 0.5 : COLS[s.branch]) * w).toFixed(1), y: +(TIER_Y[s.tier] * sy).toFixed(1) });
  const byId = new Map(spec.skills.map(s => [s.id, s]));
  return (
    <svg className="pth-mini" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      {spec.skills.flatMap(s => s.requires.map(r => {
        const from = byId.get(r);
        const lit = statuses[r] === 'done' && statuses[s.id] === 'done';
        return from ? <path key={`${r}-${s.id}`} className={`pth-mini-edge${lit ? ' lit' : ''}`} d={curve(xy(from), xy(s))} /> : null;
      }))}
      {spec.skills.map(s => {
        const { x, y } = xy(s);
        const r = s.kind === 'root' || s.kind === 'mastery' ? 5.2 : 4;
        return (
          <g key={s.id} className={`pth-mini-node ${statuses[s.id]}`}>
            <SkillShape kind={s.kind === 'technique' ? 'root' : s.kind} x={x} y={y} r={r} />
          </g>
        );
      })}
    </svg>
  );
}

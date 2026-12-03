import { useId, useMemo } from 'react';

/**
 * The night every Path shares, drawn in its own look:
 *
 *   stars   a still lake under the moon (or a peak, bamboo, an open field)
 *   grove   a moonlit garden with a lantern and fireflies
 *   ink     a warm dusk over ink-wash mountains, with a reading lamp
 *
 * Original, hand-written SVG with no artwork from anywhere else and nothing
 * downloaded. One drawing serves every size: the session fills the screen
 * with it, a practice card shows its horizon, a thumbnail a corner of it.
 * Movement is slow and small (stars twinkling, water shimmering, fireflies),
 * only when `still` is off, and never for anyone who asked their device for
 * reduced motion.
 */

const W = 390;
const H = 844;
const HORIZON = 600;

// Crops of the one drawing, for each place it appears: the session fills the
// screen; a card shows the horizon; a thumbnail, its brightest corner.
const FULL = `0 0 ${W} ${H}`;
const VIEWS = {
  stars: { card: '0 452 390 150', thumb: '190 430 200 200' },
  grove: { card: '0 520 390 150', thumb: '220 530 170 170' },
  ink: { card: '0 392 390 150', thumb: '110 380 200 200' },
};
const viewOf = (look, variant) => VIEWS[look]?.[variant] || FULL;
// Where the moon hangs: high in a session, low over the horizon in a card.
const MOON = {
  stars: { session: [318, 118, 17], low: [300, 500, 15] },
  ink: { session: [312, 150, 13], low: [298, 428, 11] },
};
const moonOf = (look, variant) => (variant === 'card' || variant === 'thumb' ? MOON[look].low : MOON[look].session);

/** A small seeded random generator, so the stars never move between renders. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function starField(seed, count, top, bottom) {
  const r = seeded(seed);
  return Array.from({ length: count }, (_, i) => ({
    x: Math.round(r() * W),
    y: Math.round(top + r() * (bottom - top)),
    r: 0.5 + r() * 1.1,
    o: 0.35 + r() * 0.55,
    tw: i % 4 === 0,
    d: (r() * 5).toFixed(2),
  }));
}

function Stars({ stars }) {
  return (
    <g className="ns-starfield">
      {stars.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.r} opacity={s.o} className={s.tw ? 'ns-twinkle' : undefined} style={s.tw ? { animationDelay: `-${s.d}s` } : undefined} />
      ))}
    </g>
  );
}

// ── stars: the lake under the moon ──────────────────────────────────────────

function StarsLook({ id, scene, variant }) {
  const stars = useMemo(() => starField(11, 70, 10, HORIZON - 60), []);
  const water = scene !== 'sky';
  const [mx, my, mr] = moonOf('stars', variant);
  return (
    <>
      <defs>
        <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#05070F" />
          <stop offset="0.55" stopColor="#0B1230" />
          <stop offset="0.71" stopColor="#15264A" />
          <stop offset="0.711" stopColor="#0A1428" />
          <stop offset="1" stopColor="#050810" />
        </linearGradient>
        <radialGradient id={`${id}halo`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopOpacity="0.34" style={{ stopColor: 'var(--pth-glow, #BFF5E8)' }} />
          <stop offset="1" stopOpacity="0" style={{ stopColor: 'var(--pth-glow, #BFF5E8)' }} />
        </radialGradient>
        <radialGradient id={`${id}path`} cx="0.5" cy="0.2" r="0.7">
          <stop offset="0" stopColor="#F2FFFB" stopOpacity="0.42" />
          <stop offset="1" stopColor="#F2FFFB" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}neb`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#7C6CF2" stopOpacity="0.22" />
          <stop offset="1" stopColor="#7C6CF2" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}sky)`} />
      <ellipse cx="70" cy="210" rx="120" ry="70" fill={`url(#${id}neb)`} />
      <Stars stars={stars} />
      <circle cx={mx} cy={my} r={mr * 4.6} fill={`url(#${id}halo)`} className="ns-breathe" />
      <circle cx={mx} cy={my} r={mr} fill="#F2FFFB" opacity="0.94" />
      {scene === 'peak' && <path d="M60 600 L182 402 L214 440 L250 380 L356 600 Z" fill="#101A36" />}
      {scene === 'peak' && <path d="M250 380 L262 400 L246 396 L238 412 Z" fill="#E9F2FF" opacity="0.28" />}
      <path d="M0 600 L44 566 L84 584 L132 548 L180 588 L226 560 L272 590 L320 566 L390 590 L390 602 L0 602 Z" fill="#0F1A34" />
      <path d="M0 602 L36 590 L80 600 L120 588 L170 602 L220 592 L268 603 L316 590 L390 600 L390 606 L0 606 Z" fill="#0A1226" />
      {scene === 'bamboo' && (
        <g fill="#0B1424">
          <rect x="18" y="300" width="9" height="300" rx="3" /><rect x="40" y="250" width="8" height="350" rx="3" />
          <rect x="352" y="280" width="9" height="320" rx="3" /><rect x="372" y="330" width="7" height="270" rx="3" />
          <path d="M27 360 q 26 -10 40 4 M48 300 q -22 -12 -40 2 M361 330 q -26 -8 -40 6 M379 380 q -20 -10 -36 2" stroke="#0B1424" strokeWidth="6" fill="none" strokeLinecap="round" />
        </g>
      )}
      {scene === 'lantern' && (
        <g>
          <circle cx="78" cy="560" r="36" opacity="0.12" className="ns-flicker" style={{ fill: 'var(--pth-glow, #BFF5E8)' }} />
          <path d="M78 600 v-44" stroke="#1A2440" strokeWidth="3" />
          <rect x="70" y="548" width="16" height="20" rx="4" fill="#F7E3B0" opacity="0.85" className="ns-flicker" />
        </g>
      )}
      {water ? (
        <g className="ns-shimmer">
          <ellipse cx={mx} cy="680" rx="18" ry="62" fill={`url(#${id}path)`} />
          <path d={`M${mx - 20} 640 h40 M${mx - 14} 662 h28 M${mx - 8} 684 h16 M${mx - 4} 706 h8`} stroke="#F2FFFB" strokeOpacity="0.32" strokeLinecap="round" />
          <path d="M30 650 h80 M140 690 h70 M40 740 h110 M230 770 h90" strokeOpacity="0.14" strokeLinecap="round" style={{ stroke: 'var(--pth-accent, #6FD3BE)' }} />
        </g>
      ) : (
        <path d="M0 606 C 120 596, 260 616, 390 604 L390 844 L0 844 Z" fill="#0A1222" />
      )}
    </>
  );
}

// ── grove: a moonlit garden ─────────────────────────────────────────────────

function GroveLook({ id, variant }) {
  const stars = useMemo(() => starField(23, 46, 10, HORIZON - 120), []);
  const flies = [[120, 560, 0], [210, 520, 1.6], [312, 548, 3.1], [62, 610, 2.2], [258, 600, 4.4], [170, 640, 0.8]];
  return (
    <>
      <defs>
        <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#070B18" />
          <stop offset="0.5" stopColor="#141E3B" />
          <stop offset="0.72" stopColor="#14283A" />
          <stop offset="1" stopColor="#081115" />
        </linearGradient>
        <radialGradient id={`${id}moon`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#EEF0FF" stopOpacity="0.28" />
          <stop offset="1" stopColor="#EEF0FF" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}lamp`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFCB7A" stopOpacity="0.5" />
          <stop offset="1" stopColor="#FFCB7A" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}sky)`} />
      <Stars stars={stars} />
      <circle cx={variant === 'session' ? 322 : 92} cy={variant === 'session' ? 88 : 150} r="64" fill={`url(#${id}moon)`} className="ns-breathe" />
      <circle cx={variant === 'session' ? 322 : 92} cy={variant === 'session' ? 88 : 150} r="15" fill="#EEF0FF" opacity="0.92" />
      <path d="M0 560 C 90 530, 200 556, 300 534 C 340 526, 370 532, 390 528 L390 844 L0 844 Z" fill="#0F2026" />
      <path d="M0 610 C 110 590, 250 612, 390 594 L390 844 L0 844 Z" fill="#122429" />
      <ellipse cx="196" cy="690" rx="170" ry="44" fill="#152B2D" />
      <g stroke="#6FA892" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.75">
        <path d="M96 690 v-38 M96 668 q -12 -3 -16 -13 M96 674 q 12 -3 16 -13" />
        <path d="M196 700 v-52 M196 676 q -14 -3 -18 -15 M196 684 q 14 -3 18 -15" />
        <path d="M296 694 v-30 M296 676 q -10 -2 -13 -10" />
      </g>
      <ellipse cx="196" cy="642" rx="7" ry="11" fill="#C9D0FF" opacity="0.85" />
      <circle cx="96" cy="646" r="5" fill="#EEF0FF" opacity="0.7" />
      <path d="M332 700 v-104" stroke="#3E3A2E" strokeWidth="3" />
      <path d="M324 598 h16" stroke="#3E3A2E" strokeWidth="2.4" />
      <circle cx="332" cy="612" r="42" fill={`url(#${id}lamp)`} className="ns-flicker" />
      <rect x="325" y="603" width="14" height="19" rx="4" fill="#FFCB7A" className="ns-flicker" />
      <g fill="#FFE7B0">
        {flies.map(([x, y, d], i) => <circle key={i} cx={x} cy={y} r="1.8" className="ns-firefly" style={{ animationDelay: `-${d}s` }} />)}
      </g>
    </>
  );
}

// ── ink: dusk over ink-wash mountains ───────────────────────────────────────

function InkLook({ id, reading, variant }) {
  const stars = useMemo(() => starField(37, 26, 10, 300), []);
  const [mx, my, mr] = moonOf('ink', variant);
  return (
    <>
      <defs>
        <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0E0B08" />
          <stop offset="0.45" stopColor="#21190F" />
          <stop offset="0.7" stopColor="#3A2B19" />
          <stop offset="1" stopColor="#13100C" />
        </linearGradient>
        <radialGradient id={`${id}lamp`} cx="0.5" cy="0" r="0.9">
          <stop offset="0" stopColor="#F2C879" stopOpacity={reading ? 0.2 : 0.12} />
          <stop offset="1" stopColor="#F2C879" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}mist`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#EFE6D2" stopOpacity="0" />
          <stop offset="0.5" stopColor="#EFE6D2" stopOpacity="0.07" />
          <stop offset="1" stopColor="#EFE6D2" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}sky)`} />
      <rect width={W} height={H} fill={`url(#${id}lamp)`} />
      <g fill="#F4ECDA"><Stars stars={stars} /></g>
      {!reading && <circle cx={mx} cy={my} r={mr} fill="#F4ECDA" opacity="0.78" />}
      <path d="M0 470 L60 430 L118 452 L176 392 L236 444 L292 410 L350 438 L390 420 L390 560 L0 560 Z" fill="#2B2219" opacity="0.8" />
      <rect y="440" width={W} height="70" fill={`url(#${id}mist)`} className="ns-drift" />
      <path d="M0 540 L52 500 L110 526 L170 472 L214 512 L268 480 L330 520 L390 494 L390 620 L0 620 Z" fill="#211A13" />
      <path d="M170 472 L180 488 L166 484 L160 496 Z" fill="#EFE6D2" opacity="0.18" />
      <rect y="560" width={W} height="60" fill={`url(#${id}mist)`} />
      <path d="M0 604 C 90 584, 170 612, 260 594 C 320 582, 360 592, 390 588 L390 844 L0 844 Z" fill="#17130E" />
      <path d="M196 844 C 150 800, 130 760, 160 730 C 190 700, 236 690, 230 660 C 226 640, 196 630, 204 606" fill="none" stroke="#EFE6D2" strokeOpacity="0.22" strokeWidth="2" strokeDasharray="1 7" strokeLinecap="round" />
    </>
  );
}

export default function NightScene({ look = 'stars', scene = 'lake', variant = 'session', still = false, label = null }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const body = look === 'grove' ? <GroveLook id={id} variant={variant} />
    : look === 'ink' ? <InkLook id={id} reading={variant === 'reading'} variant={variant} />
      : <StarsLook id={id} scene={scene} variant={variant} />;
  return (
    <svg
      className={`ns ns-${look} ns-${variant}${still ? ' still' : ''}`}
      viewBox={viewOf(look, variant)}
      preserveAspectRatio="xMidYMid slice"
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : 'true'}
      focusable="false"
    >
      {body}
    </svg>
  );
}

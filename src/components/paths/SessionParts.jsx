import { useEffect, useRef, useState } from 'react';
import { breathPhase } from '../../utils/pathSession';
import { setAmbient, holdAmbient, stopAmbient } from '../../utils/ambientSound';
import { GUIDANCE, SOUNDS, SESSION_COPY } from '../../data/paths/framework';

/**
 * The pieces every Paths session shares: the visual guides (a breathing moon,
 * attention moving through a resting body, a still light), the controls, the
 * optional ambient sound, the dimmed screen for bedtime, and the wake lock.
 *
 * Every session works fully in silence. Nothing here speaks: there is no
 * narration, recorded or synthesized. Sound is a bell and, if chosen, an
 * ambient bed made on the phone.
 */

/** Keep the screen on while a session runs, where the browser allows it. */
export function useWakeLock(active) {
  useEffect(() => {
    if (!active || !navigator.wakeLock?.request) return undefined;
    let lock = null;
    let cancelled = false;
    const take = () => navigator.wakeLock.request('screen').then(l => { if (cancelled) l.release(); else lock = l; }).catch(() => {});
    take();
    const onVis = () => { if (document.visibilityState === 'visible' && !lock) take(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { cancelled = true; document.removeEventListener('visibilitychange', onVis); lock?.release?.().catch?.(() => {}); };
  }, [active]);
}

/**
 * The pacing moon: it grows on the breath in and eases on the breath out,
 * with a ring tracing the breath. The word inside is optional.
 */
export function BreathOrb({ pace, elapsedSec, label = true }) {
  const { phase, progress } = breathPhase(elapsedSec, pace);
  const scale = 0.62 + 0.38 * progress;
  const word = phase === 'in' ? 'In' : phase === 'out' ? 'Out' : 'Hold';
  return (
    <div className="pth-orb-wrap" aria-hidden={!label}>
      <div className="pth-orb-halo" style={{ transform: `scale(${(0.8 + 0.3 * progress).toFixed(3)})` }} />
      <div className="pth-orb" style={{ transform: `scale(${scale.toFixed(3)})` }} data-phase={phase} />
      {label && <div className="pth-orb-word" aria-live="off">{word}</div>}
    </div>
  );
}

/** Attention moving slowly through a resting body, feet to head, over the session. */
export function ScanGuide({ progress }) {
  const p = Math.max(0, Math.min(1, progress || 0));
  const x = 52 + p * 276;
  return (
    <div className="pth-scan" aria-hidden="true">
      <svg viewBox="0 0 380 120" className="pth-scan-svg" focusable="false">
        <defs>
          <radialGradient id="pthScanGlow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopOpacity="0.55" style={{ stopColor: 'var(--pth-glow, #FFCB7A)' }} />
            <stop offset="1" stopOpacity="0" style={{ stopColor: 'var(--pth-glow, #FFCB7A)' }} />
          </radialGradient>
          <linearGradient id="pthScanFade" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopOpacity="0.75" style={{ stopColor: 'var(--pth-accent)' }} />
            <stop offset={p.toFixed(3)} stopOpacity="0.75" style={{ stopColor: 'var(--pth-accent)' }} />
            <stop offset={Math.min(1, p + 0.04).toFixed(3)} stopOpacity="0.26" style={{ stopColor: 'var(--pth-accent)' }} />
            <stop offset="1" stopOpacity="0.26" style={{ stopColor: 'var(--pth-accent)' }} />
          </linearGradient>
        </defs>
        <path d="M12 96 h356" stroke="#FFFFFF" strokeOpacity="0.06" strokeWidth="2" />
        {/* A figure at rest, feet to the left. */}
        <path
          d="M34 80 C 34 70, 46 68, 56 71 C 96 76, 140 78, 176 76 C 206 74, 230 68, 256 68 C 278 68, 292 62, 302 58 C 316 51, 340 53, 348 64 C 354 76, 344 88, 326 88 L 50 90 C 40 90, 34 86, 34 80 Z"
          fill="none" stroke="url(#pthScanFade)" strokeWidth="2.4" strokeLinejoin="round"
        />
        <circle cx={x.toFixed(1)} cy="74" r="44" fill="url(#pthScanGlow)" />
      </svg>
    </div>
  );
}

/** A still, softly breathing light: somewhere for the eyes to rest. */
export function StillLight() {
  return <div className="pth-still" aria-hidden="true"><span /></div>;
}

// ── Icons (drawn here; none from elsewhere) ─────────────────────────────────

const Icon = {
  sound: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h1.5M6.5 6.5v7M10 4v12M13.5 7v6M17 9v2" /></svg>,
  cues: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h12M4 10h8M4 14h5" /></svg>,
  pause: <svg viewBox="0 0 22 22" aria-hidden="true"><rect x="5" y="4" width="4" height="14" rx="1.5" /><rect x="13" y="4" width="4" height="14" rx="1.5" /></svg>,
  play: <svg viewBox="0 0 22 22" aria-hidden="true"><path d="M7 4.5v13l11-6.5z" /></svg>,
  bell: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 14V9a5 5 0 0 1 10 0v5l1.5 1.5h-13z" /><path d="M8.5 17.5a1.6 1.6 0 0 0 3 0" /></svg>,
  dim: <svg viewBox="0 0 22 22" aria-hidden="true"><path d="M17 13.5A7 7 0 0 1 8.5 5a7 7 0 1 0 8.5 8.5z" /></svg>,
  end: <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></svg>,
  done: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8" /></svg>,
};

function Ctl({ icon, label, onClick, pressed, testid, big = false, primary = false, ariaLabel }) {
  return (
    <div className={`pth-ctl${big ? ' big' : ''}`}>
      <button
        type="button"
        className={`pth-ctl-btn${primary ? ' primary' : ''}${pressed ? ' on' : ''}`}
        onClick={onClick}
        aria-pressed={pressed === undefined ? undefined : !!pressed}
        aria-label={ariaLabel || label}
        data-testid={testid}
      >
        {icon}
      </button>
      <span className="pth-ctl-label" aria-hidden="true">{label}</span>
    </div>
  );
}

/** The ambient sound picker: Off, Rain, Wind, Water, Nature. */
function SoundPicker({ value, onChange, onClose }) {
  return (
    <div className="pth-sound-picker" role="radiogroup" aria-label={SESSION_COPY.sound} data-testid="sound-picker">
      {SOUNDS.map(s => (
        <button
          key={s.id}
          type="button"
          role="radio"
          aria-checked={value === s.id}
          className={`pth-chip small${value === s.id ? ' on' : ''}`}
          onClick={() => { onChange(s.id); onClose(); }}
          data-sound={s.id}
        >
          {s.name}
        </button>
      ))}
    </div>
  );
}

/**
 * The control row. Pass a handler to show a control; leave it out to hide it.
 * The End control always records what happened (or nothing, in the first
 * few seconds).
 */
export function SessionControls({
  running, finished, onPause, onResume, sound, onSound, guidance, onGuidance, bell, onBell, dimmed, onDim, onEnd, endLabel,
}) {
  const [picking, setPicking] = useState(false);
  const items = [];
  if (onSound) {
    items.push(<Ctl key="sound" icon={Icon.sound} label={sound && sound !== 'off' ? SOUNDS.find(s => s.id === sound)?.name : SESSION_COPY.sound} pressed={sound && sound !== 'off'} onClick={() => setPicking(p => !p)} testid="session-sound" ariaLabel={`${SESSION_COPY.sound}: ${SOUNDS.find(s => s.id === sound)?.name || SESSION_COPY.off}`} />);
  }
  if (onGuidance) {
    const g = GUIDANCE.find(x => x.id === guidance) || GUIDANCE[0];
    const next = GUIDANCE[(GUIDANCE.indexOf(g) + 1) % GUIDANCE.length];
    items.push(<Ctl key="cues" icon={Icon.cues} label={g.id === 'bells' ? 'Bells' : g.name} onClick={() => onGuidance(next.id)} testid="session-guidance" ariaLabel={`${SESSION_COPY.guidance}: ${g.name}. Change to ${next.name}`} />);
  }
  if (onDim) items.push(<Ctl key="dim" icon={Icon.dim} label={SESSION_COPY.dim} pressed={dimmed} onClick={onDim} testid="session-dim" />);
  if (onBell) items.push(<Ctl key="bell" icon={Icon.bell} label={SESSION_COPY.bell} pressed={bell} onClick={() => onBell(!bell)} testid="session-bell" ariaLabel={`${SESSION_COPY.bell}: ${bell ? 'on' : 'off'}`} />);
  items.push(<Ctl key="end" icon={finished ? Icon.done : Icon.end} label={endLabel || (finished ? SESSION_COPY.finish : SESSION_COPY.end)} primary={finished} onClick={onEnd} testid="session-finish" />);
  if (onPause && !finished) {
    const pause = running
      ? <Ctl key="pause" big icon={Icon.pause} label={SESSION_COPY.pause} onClick={onPause} testid="session-pause" />
      : <Ctl key="pause" big icon={Icon.play} label={SESSION_COPY.resume} onClick={onResume} testid="session-resume" />;
    items.splice(Math.floor(items.length / 2), 0, pause);
  }
  return (
    <div className="pth-controls-wrap">
      {picking && onSound && <SoundPicker value={sound} onChange={onSound} onClose={() => setPicking(false)} />}
      <div className="pth-controls">{items}</div>
    </div>
  );
}

/**
 * The person's chosen ambience, playing only while the session runs. It
 * fades in, holds while paused, and stops when the session ends.
 */
export function useAmbient(sound, running) {
  useEffect(() => {
    setAmbient(sound || 'off');
  }, [sound]);
  useEffect(() => { holdAmbient(!running); }, [running]);
  useEffect(() => () => stopAmbient(), []);
}

/**
 * Dimming: on request, and at bedtime after a quiet minute. Any tap on the
 * veil brightens the screen again.
 */
export function useDim(auto, running) {
  const [dimmed, setDimmed] = useState(false);
  const touched = useRef(Date.now());
  useEffect(() => {
    if (!auto || !running) return undefined;
    const iv = setInterval(() => {
      if (Date.now() - touched.current > 60_000) setDimmed(true);
    }, 2000);
    return () => clearInterval(iv);
  }, [auto, running]);
  const wake = () => { touched.current = Date.now(); setDimmed(false); };
  const toggle = () => { touched.current = Date.now(); setDimmed(d => !d); };
  return { dimmed, wake, toggle };
}

export function DimVeil({ text, onWake }) {
  return (
    <button type="button" className="pth-dim-veil" onClick={onWake} data-testid="dim-veil" aria-label={SESSION_COPY.dimmed}>
      <span className="pth-dim-text">{text}</span>
      <span className="pth-dim-hint">{SESSION_COPY.dimmed}</span>
    </button>
  );
}

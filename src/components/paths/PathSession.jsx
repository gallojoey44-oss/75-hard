import { useEffect, useMemo, useRef, useState } from 'react';
import TrainingScene from '../training/TrainingScene';
import {
  IDLE_TIMER, startTimer, pauseTimer, elapsedMs, remainingMs, timerFinished, formatClock,
} from '../../utils/sessionTimer';
import { buildTimeline, cueAt, breathPhase, endLine, STAYED_PAST_SECONDS } from '../../utils/pathSession';
import { GUIDANCE } from '../../data/paths/framework';

// ── A soft bell ─────────────────────────────────────────────────────────────
// Web Audio, started from a tap so iPhone allows it. Silent wherever audio is
// unavailable; nothing depends on it.
let audioCtx = null;
export function ringBell() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx = audioCtx || new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume?.();
    const t = audioCtx.currentTime;
    for (const [freq, gain] of [[528, 0.22], [1056, 0.06]]) {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3);
      o.connect(g).connect(audioCtx.destination);
      o.start(t);
      o.stop(t + 3.1);
    }
  } catch { /* no sound is fine */ }
}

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

/** The pacing orb: grows on the breath in, eases on the breath out. */
export function BreathOrb({ pace, elapsedSec, label = true }) {
  const { phase, progress } = breathPhase(elapsedSec, pace);
  const scale = 0.62 + 0.38 * progress;
  const word = phase === 'in' ? 'In' : phase === 'out' ? 'Out' : 'Hold';
  return (
    <div className="pth-orb-wrap" aria-hidden={!label}>
      <div className="pth-orb" style={{ transform: `scale(${scale.toFixed(3)})` }} data-phase={phase} />
      {label && <div className="pth-orb-word" aria-live="off">{word}</div>}
    </div>
  );
}

function Chips({ options, value, onChange, label }) {
  return (
    <div className="pth-chips" role="radiogroup" aria-label={label}>
      {options.map(o => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          className={`pth-chip${value === o.id ? ' on' : ''}`}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * One guided session, from the ready screen to its end, for any Path.
 *
 * `practice` is the guided practice; `first` is set when this is someone's
 * first experience of it, which follows its own written script. The parent
 * records nothing until `onFinish`, which reports what actually happened: the
 * seconds run, whether the chosen length was reached, and whether the person
 * stayed with it past the timer. Ending in the first few seconds is treated as
 * not having started, and records nothing.
 */
export default function PathSession({ practice: pr, first = null, autostart = false, defaults, onFinish, onCancel, onPrefs }) {
  const practice = first ? null : pr;
  // A length chosen elsewhere ("Start with two minutes", a plan) joins the list.
  const lengths = first ? [first.minutes] : [...new Set([...(practice?.minutes || [5]), Number(defaults?.minutes) || 0])]
    .filter(m => m > 0).sort((a, b) => a - b);
  const [minutes, setMinutes] = useState(() => {
    const want = Number(defaults?.minutes) || (first ? first.minutes : practice?.defaultMinutes || 5);
    return lengths.includes(want) ? want : (lengths.find(m => m >= want) || lengths[lengths.length - 1]);
  });
  const [guidance, setGuidance] = useState(defaults?.guidance || 'full');
  const [bell, setBell] = useState(defaults?.bell !== false);
  const [stage, setStage] = useState(autostart ? 'running' : 'ready');
  const [timer, setTimer] = useState(() => (autostart ? startTimer(IDLE_TIMER) : IDLE_TIMER));
  const [now, setNow] = useState(() => Date.now());
  const rangRef = useRef({ end: false, mid: false });
  const rootRef = useRef(null);

  const targetMs = minutes * 60000;
  const elapsed = elapsedMs(timer, now);
  const elapsedSec = elapsed / 1000;
  const finished = timerFinished(timer, targetMs, now);
  const deviceFree = !!(first?.deviceFree || practice?.deviceFree);
  const timeline = useMemo(
    () => buildTimeline({ firstSession: first, practice, minutes, guidance }),
    [first, practice, minutes, guidance],
  );
  const cue = finished ? null : cueAt(timeline, elapsedSec);
  // A paced practice (slow breathing) keeps its orb throughout; a first
  // session's script brings the orb in only where it says so.
  const orb = cue?.orb || (!first && guidance !== 'bells' ? practice?.orb : null) || null;
  const orbFrom = cue?.orb ? cue.at : 0;
  const scene = first?.scene || pr?.scene || 'lake';
  const name = first?.name || practice?.name;

  useWakeLock(stage === 'running' && timer.running);

  // Redraw while running; the time itself always comes from timestamps.
  useEffect(() => {
    if (!timer.running) return undefined;
    const tick = () => setNow(Date.now());
    const fast = timeline.some(c => c.orb) || !!practice?.orb;
    const iv = setInterval(tick, fast ? 100 : 500);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', tick); };
  }, [timer.running, timeline]);

  // Bells: at the end always (when on), and in the middle for Bells only.
  useEffect(() => {
    if (!bell || stage !== 'running') return;
    if (finished && !rangRef.current.end) { rangRef.current.end = true; ringBell(); }
    if (guidance === 'bells' && !first && !rangRef.current.mid && elapsed >= targetMs / 2) {
      rangRef.current.mid = true; ringBell();
    }
  }, [finished, elapsed, bell, guidance, first, stage, targetMs]);

  useEffect(() => { rootRef.current?.focus(); }, [stage]);

  function begin() {
    rangRef.current = { end: false, mid: false };
    if (bell) ringBell();
    onPrefs?.({ guidance, bell, minutes });
    setNow(Date.now());
    setTimer(startTimer(IDLE_TIMER));
    setStage('running');
  }

  function finish() {
    const sec = Math.round(elapsedMs(timer, Date.now()) / 1000);
    if (sec < 10) { onCancel?.(); return; }
    const completed = timerFinished(timer, targetMs, Date.now());
    onFinish?.({
      minutes, guidance, seconds: sec, completed,
      stayedPast: completed && sec - minutes * 60 >= STAYED_PAST_SECONDS,
    });
  }

  if (stage === 'ready') {
    return (
      <div className="pth-session ready" ref={rootRef} tabIndex={-1} data-testid="path-session" data-stage="ready">
        <div className="mtx-hero">
          <TrainingScene scene={scene} />
          <div className="mtx-hero-text">
            <h2 className="mtx-hero-name">{name}</h2>
            <div className="mtx-hero-sub">{first ? `${first.minutes} minutes` : practice?.tag}</div>
          </div>
        </div>

        {first ? (
          <p className="pth-intro" data-testid="session-intro">{first.intro}</p>
        ) : (
          <p className="pth-intro">{practice?.inApp}</p>
        )}

        {deviceFree && (
          <div className="mtx-away" data-testid="phone-away">
            <div className="mtx-away-h">Read, then put your phone away</div>
            <p className="mtx-away-p">
              {bell ? 'A bell rings when the time is up.' : 'The bell is off, so check the time when you like.'} Come back and tap Finish when you’re done.
            </p>
            {!first && (
              <ol className="mtx-steps pth-steps-compact">
                {practice.steps.map((s, i) => <li key={i}>{s}</li>)}
              </ol>
            )}
          </div>
        )}

        {!first && (
          <>
            <div className="pth-field">
              <div className="pth-field-label">Length</div>
              <Chips
                label="Length"
                value={minutes}
                onChange={setMinutes}
                options={lengths.map(m => ({ id: m, label: `${m} min` }))}
              />
            </div>
            {!deviceFree && (
              <div className="pth-field">
                <div className="pth-field-label">Guidance</div>
                <Chips
                  label="Guidance"
                  value={guidance}
                  onChange={setGuidance}
                  options={GUIDANCE.map(g => ({ id: g.id, label: g.name }))}
                />
                <div className="pth-field-hint">{GUIDANCE.find(g => g.id === guidance)?.hint}</div>
              </div>
            )}
          </>
        )}

        <label className="pth-toggle-row">
          <input type="checkbox" checked={bell} onChange={e => setBell(e.target.checked)} />
          <span>Bell to start and finish</span>
        </label>

        <button type="button" className="pth-btn primary wide" onClick={begin} data-testid="session-begin">
          Begin · {minutes} min
        </button>
        <button type="button" className="pth-btn ghost wide" onClick={onCancel}>Not now</button>
      </div>
    );
  }

  // Running, paused or past the timer.
  const remaining = remainingMs(timer, targetMs, now);
  const past = Math.max(0, elapsed - targetMs);
  return (
    <div
      className={`pth-session running${deviceFree ? ' away' : ''}`}
      ref={rootRef}
      tabIndex={-1}
      data-testid="path-session"
      data-stage={finished ? 'finished' : timer.running ? 'running' : 'paused'}
    >
      <div className="pth-stage-scene" aria-hidden="true"><TrainingScene scene={scene} /></div>

      <div className="pth-run">
        <div className="pth-run-name">{name}</div>

        {orb && timer.running && !finished && <BreathOrb pace={orb} elapsedSec={elapsedSec - orbFrom} />}

        <div className="pth-cue" aria-live="polite" data-testid="session-cue">
          {finished ? (
            <p key="end" className="pth-cue-text end">{endLine(pr)}</p>
          ) : deviceFree ? (
            <p className="pth-cue-text">{first ? first.intro : practice.inApp}</p>
          ) : cue ? (
            <>
              {cue.label && <div className="pth-cue-label">{cue.label}</div>}
              <p key={cue.index} className="pth-cue-text">{cue.text}</p>
              {cue.sub && <div className="pth-cue-sub">{cue.sub}</div>}
            </>
          ) : guidance === 'bells' ? (
            <p className="pth-cue-text quiet">{practice?.inApp}</p>
          ) : null}
        </div>

        <div className="pth-clock" role="timer" data-testid="session-clock">
          {finished ? `+${formatClock(past)}` : formatClock(remaining)}
        </div>
        <div className="pth-clock-note">
          {finished ? 'Stay as long as you like.' : timer.running ? 'left' : 'paused'}
        </div>

        <div className="pth-run-actions">
          {!finished && (
            timer.running
              ? <button type="button" className="pth-btn ghost" onClick={() => setTimer(t => pauseTimer(t))}>Pause</button>
              : <button type="button" className="pth-btn ghost" onClick={() => { setNow(Date.now()); setTimer(t => startTimer(t)); }}>Resume</button>
          )}
          <button type="button" className={`pth-btn ${finished ? 'primary' : 'ghost'}`} onClick={finish} data-testid="session-finish">
            {finished ? 'Finish' : 'End session'}
          </button>
        </div>
      </div>
    </div>
  );
}

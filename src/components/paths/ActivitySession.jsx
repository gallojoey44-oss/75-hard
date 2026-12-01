import { useEffect, useRef, useState } from 'react';
import TrainingScene from '../training/TrainingScene';
import {
  IDLE_TIMER, startTimer, elapsedMs, remainingMs, timerFinished, formatClock,
} from '../../utils/sessionTimer';
import { STAYED_PAST_SECONDS } from '../../utils/pathSession';
import { ACTIVITY_COPY, REFLECTION_COPY } from '../../data/paths/framework';
import { ringBell } from './PathSession';

/**
 * An activity, for any Path: something done away from the phone, such as a
 * walk, a nap, a wind-down or a conversation. Read the steps, then go and do
 * it. A timed activity keeps time by the clock, so a locked phone doesn't
 * matter, and "I'm back" ends it; an untimed one is simply "I did it". Someone
 * who did it without the app can say so. The parent records nothing until
 * `onFinish`, and any question chosen to carry is never kept.
 */
export default function ActivitySession({ practice, first = null, defaults, onFinish, onCancel, onPrefs }) {
  const lengths = first
    ? (first.minutes > 0 ? [first.minutes] : [])
    : [...new Set([...(practice.minutes || []), ...((practice.minutes || []).length ? [Number(defaults?.minutes) || 0] : [])])]
      .filter(m => m > 0).sort((a, b) => a - b);
  const timed = lengths.length > 0;
  const [minutes, setMinutes] = useState(() => {
    if (!timed) return 0;
    const want = Number(defaults?.minutes) || (first ? first.minutes : practice.defaultMinutes || lengths[0]);
    return lengths.includes(want) ? want : (lengths.find(m => m >= want) || lengths[lengths.length - 1]);
  });
  const [bell, setBell] = useState(defaults?.bell !== false);
  const [stage, setStage] = useState('ready');
  const [timer, setTimer] = useState(IDLE_TIMER);
  const [now, setNow] = useState(() => Date.now());
  const [chosen, setChosen] = useState(null);
  const [own, setOwn] = useState('');
  const rang = useRef(false);
  const rootRef = useRef(null);

  const targetMs = minutes * 60000;
  const finished = timed && timerFinished(timer, targetMs, now);
  const carry = own.trim() || chosen;

  useEffect(() => {
    if (!timer.running) return undefined;
    const tick = () => setNow(Date.now());
    const iv = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', tick); };
  }, [timer.running]);

  // The bell can only sound while the page is open; the clock is right either way.
  useEffect(() => {
    if (stage === 'running' && finished && bell && !rang.current) { rang.current = true; ringBell(); }
  }, [stage, finished, bell]);

  useEffect(() => { rootRef.current?.focus(); }, [stage]);

  function begin() {
    rang.current = false;
    onPrefs?.({ bell, minutes });
    setNow(Date.now());
    setTimer(startTimer(IDLE_TIMER));
    setStage('running');
  }

  function back() {
    const sec = Math.round(elapsedMs(timer, Date.now()) / 1000);
    if (sec < 10) { onCancel?.(); return; }
    const completed = timerFinished(timer, targetMs, Date.now());
    onFinish?.({ minutes, seconds: sec, completed, offApp: false, stayedPast: completed && sec - minutes * 60 >= STAYED_PAST_SECONDS });
  }

  const did = (offApp) => onFinish?.({ minutes, seconds: 0, completed: true, offApp, stayedPast: false });

  if (stage === 'ready') {
    return (
      <div className="pth-session ready" ref={rootRef} tabIndex={-1} data-testid="path-session" data-kind="activity" data-stage="ready">
        <div className="mtx-hero">
          <TrainingScene scene={practice.scene} />
          <div className="mtx-hero-text">
            <h2 className="mtx-hero-name">{first?.name || practice.name}</h2>
            <div className="mtx-hero-sub">{first ? (timed ? `${first.minutes} minutes` : practice.tag) : practice.tag}</div>
          </div>
        </div>
        <p className="pth-intro" data-testid="session-intro">{first ? first.intro : practice.inApp}</p>

        <div className="mtx-away" data-testid="activity-steps">
          <ol className="mtx-steps pth-steps-compact">
            {practice.steps.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
        </div>

        {(practice.questions || []).length > 0 && (
          <div className="pth-field" data-testid="question-choice">
            <div className="pth-field-label">{REFLECTION_COPY.choose}</div>
            <div className="pth-chips wrap" role="radiogroup" aria-label={REFLECTION_COPY.choose}>
              {practice.questions.map(q => (
                <button key={q} type="button" role="radio" aria-checked={chosen === q && !own.trim()} className={`pth-chip${chosen === q && !own.trim() ? ' on' : ''}`} onClick={() => { setChosen(q); setOwn(''); }}>
                  {q}
                </button>
              ))}
            </div>
            <label className="pth-input-label" htmlFor="pth-own-carry">{REFLECTION_COPY.own}</label>
            <input id="pth-own-carry" className="pth-input" value={own} maxLength={140} onChange={e => setOwn(e.target.value)} />
            <p className="pth-small dim">Just for you. Nothing you choose here is saved.</p>
          </div>
        )}

        {practice.care && <p className="pth-care">{practice.care}</p>}

        {timed && !first && lengths.length > 1 && (
          <div className="pth-field">
            <div className="pth-field-label">Length</div>
            <div className="pth-chips" role="radiogroup" aria-label="Length">
              {lengths.map(m => (
                <button key={m} type="button" role="radio" aria-checked={minutes === m} className={`pth-chip${minutes === m ? ' on' : ''}`} onClick={() => setMinutes(m)}>{m} min</button>
              ))}
            </div>
          </div>
        )}

        {timed ? (
          <>
            <label className="pth-toggle-row">
              <input type="checkbox" checked={bell} onChange={e => setBell(e.target.checked)} />
              <span>Bell at the end, if the app is open</span>
            </label>
            <button type="button" className="pth-btn primary wide" onClick={begin} data-testid="activity-start">
              {ACTIVITY_COPY.start} · {minutes} min
            </button>
            <button type="button" className="pth-btn ghost wide" onClick={() => did(true)} data-testid="activity-already">{ACTIVITY_COPY.already}</button>
          </>
        ) : (
          <button type="button" className="pth-btn primary wide" onClick={() => did(false)} data-testid="activity-did">{ACTIVITY_COPY.did}</button>
        )}
        <button type="button" className="pth-btn ghost wide" onClick={onCancel}>Not now</button>
      </div>
    );
  }

  const remaining = remainingMs(timer, targetMs, now);
  const past = Math.max(0, elapsedMs(timer, now) - targetMs);
  return (
    <div className="pth-session running away" ref={rootRef} tabIndex={-1} data-testid="path-session" data-kind="activity" data-stage={finished ? 'finished' : 'running'}>
      <div className="pth-stage-scene" aria-hidden="true"><TrainingScene scene={practice.scene} /></div>
      <div className="pth-run">
        <div className="pth-run-name">{first?.name || practice.name}</div>
        <div className="pth-cue" aria-live="polite" data-testid="session-cue">
          {carry ? (
            <>
              <div className="pth-cue-label">{ACTIVITY_COPY.carry}</div>
              <p className="pth-cue-text">{carry}</p>
            </>
          ) : (
            <p className="pth-cue-text">{practice.inApp}</p>
          )}
        </div>
        <div className="pth-clock" role="timer" data-testid="session-clock">
          {finished ? `+${formatClock(past)}` : formatClock(remaining)}
        </div>
        <div className="pth-clock-note">{finished ? 'Take your time coming back.' : ACTIVITY_COPY.away}</div>
        <div className="pth-run-actions">
          <button type="button" className="pth-btn primary" onClick={back} data-testid="session-finish">{ACTIVITY_COPY.back}</button>
        </div>
      </div>
    </div>
  );
}

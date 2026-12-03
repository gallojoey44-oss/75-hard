import { useEffect, useRef, useState } from 'react';
import NightScene from './NightScene';
import { SessionControls } from './SessionParts';
import {
  IDLE_TIMER, startTimer, elapsedMs, remainingMs, timerFinished, formatClock,
} from '../../utils/sessionTimer';
import { STAYED_PAST_SECONDS } from '../../utils/pathSession';
import { ringBell } from '../../utils/ambientSound';
import { ACTIVITY_COPY, REFLECTION_COPY } from '../../data/paths/framework';

/**
 * An activity, for any Path: something done away from the phone, such as a
 * walk, a nap, a wind-down or a conversation.
 *
 * A timed activity starts its clock as it opens, shows the steps to read
 * before setting the phone down, and keeps time by the clock, so a locked
 * phone doesn't matter; "I'm back" ends it. An untimed one (a conversation
 * today) is simply "I did it". Someone who did it without the app says so
 * from the practice's own page. The parent records nothing until `onFinish`,
 * and a question chosen to carry is never kept.
 */
export default function ActivitySession({ practice, first = null, technique = null, look = 'stars', defaults, onFinish, onCancel, onPrefs }) {
  const timed = first ? first.minutes > 0 : (practice.minutes || []).length > 0;
  const [minutes] = useState(() => {
    if (!timed) return 0;
    const want = Number(defaults?.minutes) || (first ? first.minutes : practice.defaultMinutes || practice.minutes[0]);
    return want > 0 ? want : 10;
  });
  const [bell, setBell] = useState(defaults?.bell !== false);
  const [timer] = useState(() => (timed ? startTimer(IDLE_TIMER) : IDLE_TIMER));
  const [now, setNow] = useState(() => Date.now());
  const [chosen, setChosen] = useState(null);
  const [own, setOwn] = useState('');
  const rang = useRef(false);
  const rootRef = useRef(null);

  const targetMs = minutes * 60000;
  const finished = timed && timerFinished(timer, targetMs, now);
  const carry = own.trim() || chosen;
  const questions = practice.questions || [];

  useEffect(() => {
    if (timed) onPrefs?.({ bell, minutes });
    rootRef.current?.focus({ preventScroll: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!timer.running) return undefined;
    const tick = () => setNow(Date.now());
    const iv = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', tick); };
  }, [timer.running]);

  // The bell can only sound while the page is open; the clock is right either way.
  useEffect(() => {
    if (finished && bell && !rang.current) { rang.current = true; ringBell(); }
  }, [finished, bell]);

  function back() {
    const sec = Math.round(elapsedMs(timer, Date.now()) / 1000);
    if (sec < 10) { onCancel?.(); return; }
    const completed = timerFinished(timer, targetMs, Date.now());
    onFinish?.({ minutes, seconds: sec, completed, offApp: false, stayedPast: completed && sec - minutes * 60 >= STAYED_PAST_SECONDS });
  }

  const did = () => onFinish?.({ minutes: 0, seconds: 0, completed: true, offApp: false, stayedPast: false });
  const name = first?.name || practice.name;

  const chooser = questions.length > 0 && (
    <div className="pth-field" data-testid="question-choice">
      <div className="pth-field-label">{REFLECTION_COPY.choose}</div>
      <div className="pth-chips wrap" role="radiogroup" aria-label={REFLECTION_COPY.choose}>
        {questions.map(q => (
          <button key={q} type="button" role="radio" aria-checked={chosen === q && !own.trim()} className={`pth-chip${chosen === q && !own.trim() ? ' on' : ''}`} onClick={() => { setChosen(q); setOwn(''); }}>
            {q}
          </button>
        ))}
      </div>
      <label className="pth-input-label" htmlFor="pth-own-carry">{REFLECTION_COPY.own}</label>
      <input id="pth-own-carry" className="pth-input" value={own} maxLength={140} onChange={e => setOwn(e.target.value)} />
      <p className="pth-small dim">Just for you. Nothing you choose here is saved.</p>
    </div>
  );

  if (!timed) {
    // A conversation, today: read it, do it, come back and say so.
    return (
      <div className={`pth-session activity today look-${look}`} ref={rootRef} tabIndex={-1} data-testid="path-session" data-kind="activity" data-stage="ready">
        <div className="pth-stage-scene soft" aria-hidden="true"><NightScene look={look} scene={practice.scene} variant="session" /></div>
        <div className="pth-read">
          <div className="pth-run-name">{name}{technique ? <span className="pth-run-tech"> · {technique.name}</span> : null}</div>
          <p className="pth-intro" data-testid="session-intro">{first ? first.intro : practice.inApp}</p>
          {technique && <p className="pth-small" data-testid="session-technique"><strong>{technique.name}:</strong> {technique.text}</p>}
          <div className="mtx-away" data-testid="activity-steps">
            <ol className="mtx-steps pth-steps-compact">{practice.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
          </div>
          {chooser}
          {practice.care && <p className="pth-care">{practice.care}</p>}
          <button type="button" className="pth-btn primary wide" onClick={did} data-testid="activity-did">{ACTIVITY_COPY.did}</button>
          <button type="button" className="pth-btn ghost wide" onClick={onCancel}>Not now</button>
        </div>
      </div>
    );
  }

  const remaining = remainingMs(timer, targetMs, now);
  const past = Math.max(0, elapsedMs(timer, now) - targetMs);
  return (
    <div className={`pth-session running away activity look-${look}`} ref={rootRef} tabIndex={-1} data-testid="path-session" data-kind="activity" data-stage={finished ? 'finished' : 'running'}>
      <div className="pth-stage-scene" aria-hidden="true"><NightScene look={look} scene={practice.scene} variant="session" /></div>
      <div className="pth-run">
        <div className="pth-run-name">{name}{technique ? <span className="pth-run-tech"> · {technique.name}</span> : null}</div>
        <div className="pth-cue" aria-live="polite" data-testid="session-cue">
          {carry ? (
            <>
              <div className="pth-cue-label">{ACTIVITY_COPY.carry}</div>
              <p className="pth-cue-text">{carry}</p>
            </>
          ) : (
            <p className="pth-cue-text">{first ? first.intro : practice.inApp}</p>
          )}
        </div>
        {!finished && (
          <div className="pth-away-card" data-testid="activity-steps">
            {technique && <p className="pth-small" data-testid="session-technique"><strong>{technique.name}:</strong> {technique.text}</p>}
            <ol className="pth-run-steps">{practice.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
            {!carry && chooser}
          </div>
        )}
        <div className="pth-clock-row">
          <span className="pth-clock" role="timer" data-testid="session-clock">{finished ? `+${formatClock(past)}` : formatClock(remaining)}</span>
        </div>
        <div className="pth-clock-note">{finished ? 'Take your time coming back.' : ACTIVITY_COPY.away}</div>
        <SessionControls
          running
          finished={finished}
          bell={bell}
          onBell={(b) => { setBell(b); onPrefs?.({ bell: b, minutes }); }}
          onEnd={back}
          endLabel={ACTIVITY_COPY.back}
        />
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import TrainingScene from '../training/TrainingScene';
import {
  IDLE_TIMER, startTimer, pauseTimer, elapsedMs, remainingMs, timerFinished, formatClock,
} from '../../utils/sessionTimer';
import { STAYED_PAST_SECONDS } from '../../utils/pathSession';
import { REFLECTION_COPY } from '../../data/paths/framework';
import { ringBell, useWakeLock } from './PathSession';

/**
 * "Epictetus, Enchiridion, 5, tr. Elizabeth Carter (1758)"; a passage retold
 * in our own words says so: "Seneca, Letters to Lucilius, 1 · retold in our words".
 */
export function passageSource(p) {
  if (!p) return '';
  const by = [p.author, p.work].filter(Boolean).join(', ');
  if (p.retold) return `${by} · ${REFLECTION_COPY.retold}`;
  return `${by}${p.translator ? `, tr. ${p.translator}` : ''}${p.year ? ` (${p.year})` : ''}`;
}

export function PassageCard({ passage }) {
  if (!passage) return null;
  return (
    <figure className={`pth-passage${passage.retold ? ' retold' : ''}`} data-testid="passage" data-passage={passage.id} data-retold={passage.retold ? 'yes' : 'no'}>
      <div className="pth-card-kicker">{passage.theme}</div>
      {passage.retold
        ? <p className="pth-passage-text">{passage.text}</p>
        : <blockquote className="pth-passage-text">{passage.text}</blockquote>}
      <figcaption className="pth-passage-source">{passageSource(passage)}</figcaption>
    </figure>
  );
}

/**
 * A reflection, for any Path: a passage or a few questions, taken at your own
 * pace. The clock only offers a soft bell at the length chosen; carrying on
 * past it is fine. Nothing typed here is kept: the after-practice screen
 * offers the one optional note. The parent records nothing until `onFinish`.
 */
export default function ReflectionSession({ practice, first = null, passage = null, defaults, onFinish, onCancel, onPrefs, onOtherPassage = null }) {
  const lengths = first
    ? [first.minutes]
    : [...new Set([...(practice.minutes || []), Number(defaults?.minutes) || 0])].filter(m => m > 0).sort((a, b) => a - b);
  const [minutes, setMinutes] = useState(() => {
    const want = Number(defaults?.minutes) || (first ? first.minutes : practice.defaultMinutes || 5);
    return lengths.includes(want) ? want : (lengths.find(m => m >= want) || lengths[lengths.length - 1] || 5);
  });
  const [bell, setBell] = useState(defaults?.bell !== false);
  const [stage, setStage] = useState('ready');
  const [timer, setTimer] = useState(IDLE_TIMER);
  const [now, setNow] = useState(() => Date.now());
  const [qi, setQi] = useState(0);
  const [chosen, setChosen] = useState(null);
  const [own, setOwn] = useState('');
  const rang = useRef(false);
  const rootRef = useRef(null);

  const targetMs = minutes * 60000;
  const elapsed = elapsedMs(timer, now);
  const finished = timerFinished(timer, targetMs, now);
  const choosing = !!practice.choosesQuestion;
  const questions = passage ? (passage.questions || []) : choosing ? [] : (practice.questions || []);
  const question = choosing ? (own.trim() || chosen) : null;

  useWakeLock(stage === 'running' && timer.running);

  useEffect(() => {
    if (!timer.running) return undefined;
    const tick = () => setNow(Date.now());
    const iv = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', tick); };
  }, [timer.running]);

  useEffect(() => {
    if (stage === 'running' && finished && bell && !rang.current) { rang.current = true; ringBell(); }
  }, [stage, finished, bell]);

  useEffect(() => { rootRef.current?.focus(); }, [stage]);

  function begin() {
    rang.current = false;
    if (bell) ringBell();
    onPrefs?.({ bell, minutes });
    setNow(Date.now());
    setTimer(startTimer(IDLE_TIMER));
    setStage('running');
  }

  function finish() {
    const sec = Math.round(elapsedMs(timer, Date.now()) / 1000);
    if (sec < 10) { onCancel?.(); return; }
    const completed = timerFinished(timer, targetMs, Date.now());
    onFinish?.({
      minutes, seconds: sec, completed, passageId: passage?.id || null,
      stayedPast: completed && sec - minutes * 60 >= STAYED_PAST_SECONDS,
    });
  }

  if (stage === 'ready') {
    return (
      <div className="pth-session ready" ref={rootRef} tabIndex={-1} data-testid="path-session" data-kind="reflection" data-stage="ready">
        <div className="mtx-hero">
          <TrainingScene scene={practice.scene} />
          <div className="mtx-hero-text">
            <h2 className="mtx-hero-name">{first?.name || practice.name}</h2>
            <div className="mtx-hero-sub">{first ? `${first.minutes} minutes` : practice.tag}</div>
          </div>
        </div>
        <p className="pth-intro" data-testid="session-intro">{first ? first.intro : practice.inApp}</p>

        {passage && (
          <div className="pth-field" data-testid="passage-preview">
            <div className="pth-field-label">Today’s passage</div>
            <p className="pth-p"><strong>{passage.theme}</strong> · {passage.author}{passage.retold ? ` · ${REFLECTION_COPY.retold}` : ''}</p>
            {!first && onOtherPassage && (
              <button type="button" className="pth-link" onClick={onOtherPassage} data-testid="passage-other">{REFLECTION_COPY.chooseAnother}</button>
            )}
          </div>
        )}

        {choosing && (
          <div className="pth-field" data-testid="question-choice">
            <div className="pth-field-label">{REFLECTION_COPY.choose}</div>
            <div className="pth-chips wrap" role="radiogroup" aria-label={REFLECTION_COPY.choose}>
              {practice.questions.map(q => (
                <button key={q} type="button" role="radio" aria-checked={chosen === q && !own.trim()} className={`pth-chip${chosen === q && !own.trim() ? ' on' : ''}`} onClick={() => { setChosen(q); setOwn(''); }}>
                  {q}
                </button>
              ))}
            </div>
            <label className="pth-input-label" htmlFor="pth-own-q">{REFLECTION_COPY.own}</label>
            <input id="pth-own-q" className="pth-input" value={own} maxLength={140} onChange={e => setOwn(e.target.value)} />
          </div>
        )}

        {!first && lengths.length > 1 && (
          <div className="pth-field">
            <div className="pth-field-label">Length</div>
            <div className="pth-chips" role="radiogroup" aria-label="Length">
              {lengths.map(m => (
                <button key={m} type="button" role="radio" aria-checked={minutes === m} className={`pth-chip${minutes === m ? ' on' : ''}`} onClick={() => setMinutes(m)}>{m} min</button>
              ))}
            </div>
            <div className="pth-field-hint">A soft bell at the end. Carry on past it whenever you like.</div>
          </div>
        )}

        <label className="pth-toggle-row">
          <input type="checkbox" checked={bell} onChange={e => setBell(e.target.checked)} />
          <span>Bell to start and finish</span>
        </label>

        <button type="button" className="pth-btn primary wide" onClick={begin} disabled={choosing && !question} data-testid="session-begin">
          Begin · {minutes} min
        </button>
        <button type="button" className="pth-btn ghost wide" onClick={onCancel}>Not now</button>
      </div>
    );
  }

  const remaining = remainingMs(timer, targetMs, now);
  const past = Math.max(0, elapsed - targetMs);
  const last = qi >= questions.length - 1;
  return (
    <div className="pth-session reflecting" ref={rootRef} tabIndex={-1} data-testid="path-session" data-kind="reflection" data-stage={finished ? 'finished' : timer.running ? 'running' : 'paused'}>
      <div className="pth-reflect-head">
        <div className="pth-run-name">{first?.name || practice.name}</div>
        <div className="pth-reflect-clock" role="timer" data-testid="session-clock">
          {finished ? `+${formatClock(past)}` : formatClock(remaining)}
        </div>
      </div>

      {passage && (
        <>
          <PassageCard passage={passage} />
          <p className="pth-small dim">{REFLECTION_COPY.passageHint}</p>
        </>
      )}

      {question && (
        <div className="pth-card primary" data-testid="chosen-question">
          <div className="pth-card-kicker">Your question</div>
          <div className="pth-question">{question}</div>
        </div>
      )}

      <ol className="mtx-steps pth-steps-compact">
        {practice.steps.map((s, i) => <li key={i}>{s}</li>)}
      </ol>

      {questions.length > 0 && (
        <div className="pth-card" data-testid="reflect-question" data-index={qi}>
          <div className="pth-card-kicker">{REFLECTION_COPY.questionOf(qi + 1, questions.length)}</div>
          <div className="pth-question">{questions[qi]}</div>
          <div className="pth-run-actions">
            {qi > 0 && <button type="button" className="pth-btn ghost" onClick={() => setQi(i => i - 1)}>{REFLECTION_COPY.previous}</button>}
            {!last && <button type="button" className="pth-btn ghost" onClick={() => setQi(i => i + 1)} data-testid="question-next">{REFLECTION_COPY.next}</button>}
          </div>
          {last && <p className="pth-small dim">{REFLECTION_COPY.allDone}</p>}
        </div>
      )}

      <div className="pth-run-actions">
        {!finished && (
          timer.running
            ? <button type="button" className="pth-btn ghost" onClick={() => setTimer(t => pauseTimer(t))}>Pause</button>
            : <button type="button" className="pth-btn ghost" onClick={() => { setNow(Date.now()); setTimer(t => startTimer(t)); }}>Resume</button>
        )}
        <button type="button" className="pth-btn primary" onClick={finish} data-testid="session-finish">Finish</button>
      </div>
      {finished && <p className="pth-small dim center">Stay as long as you like.</p>}
    </div>
  );
}

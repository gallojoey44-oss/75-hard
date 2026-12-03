import { useEffect, useRef, useState } from 'react';
import NightScene from './NightScene';
import { useWakeLock, SessionControls, useAmbient } from './SessionParts';
import {
  IDLE_TIMER, startTimer, pauseTimer, elapsedMs, remainingMs, timerFinished, formatClock,
} from '../../utils/sessionTimer';
import { STAYED_PAST_SECONDS } from '../../utils/pathSession';
import { ringBell } from '../../utils/ambientSound';
import { REFLECTION_COPY, SESSION_COPY } from '../../data/paths/framework';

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

export function PassageCard({ passage, large = false }) {
  if (!passage) return null;
  return (
    <figure className={`pth-passage${passage.retold ? ' retold' : ''}${large ? ' large' : ''}`} data-testid="passage" data-passage={passage.id} data-retold={passage.retold ? 'yes' : 'no'}>
      <div className="pth-card-kicker">{passage.theme}</div>
      {passage.retold
        ? <p className="pth-passage-text">{passage.text}</p>
        : <blockquote className="pth-passage-text">{passage.text}</blockquote>}
      <figcaption className="pth-passage-source">{passageSource(passage)}</figcaption>
    </figure>
  );
}

/**
 * Slow reading, step by step: read once, read again, keep a line, then the
 * passage's questions one at a time. Each step is a suggestion; Finish is
 * always there.
 */
const READING_STEPS = [
  { id: 'first', label: 'First reading', hint: 'Read it once, slowly.' },
  { id: 'second', label: 'Second reading', hint: 'Read it again, as if every word was chosen on purpose.' },
  { id: 'line', label: 'A line to keep', hint: 'Which line stays with you? Stay with it for a moment.' },
];

/**
 * A reflection, for any Path: a passage, or a few questions, at your own
 * pace. It begins as it opens, unless a question has to be chosen first. The
 * clock only offers a soft bell at the length chosen; carrying on past it is
 * fine. Nothing typed here is kept: the after-practice screen offers the one
 * optional note. The parent records nothing until `onFinish`.
 */
export default function ReflectionSession({
  practice, first = null, passage = null, technique = null, look = 'stars', defaults, onFinish, onCancel, onPrefs, onOtherPassage = null,
}) {
  const [minutes] = useState(() => {
    const want = Number(defaults?.minutes) || (first ? first.minutes : practice.defaultMinutes || 5);
    return want > 0 ? want : 5;
  });
  const choosing = !!practice.choosesQuestion;
  const [bell, setBell] = useState(defaults?.bell !== false);
  const [sound, setSound] = useState(defaults?.sound || 'off');
  const [stage, setStage] = useState(choosing ? 'choose' : 'running');
  const [timer, setTimer] = useState(() => (choosing ? IDLE_TIMER : startTimer(IDLE_TIMER)));
  const [now, setNow] = useState(() => Date.now());
  const [qi, setQi] = useState(0);
  const [step, setStep] = useState(0);
  const [chosen, setChosen] = useState(null);
  const [own, setOwn] = useState('');
  const rang = useRef(false);
  const rootRef = useRef(null);

  const targetMs = minutes * 60000;
  const elapsed = elapsedMs(timer, now);
  const finished = timerFinished(timer, targetMs, now);
  const questions = passage ? (passage.questions || []) : choosing ? [] : (practice.questions || []);
  const question = choosing ? (own.trim() || chosen) : null;
  const reading = !!passage;
  const inQuestions = !reading || step >= READING_STEPS.length;

  useWakeLock(stage === 'running' && timer.running);
  useAmbient(stage === 'running' ? sound : 'off', timer.running);

  useEffect(() => {
    if (stage !== 'running') return;
    if (bell) ringBell();
    onPrefs?.({ bell, minutes, sound });
    rootRef.current?.focus({ preventScroll: true });
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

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

  function begin() {
    rang.current = false;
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

  const name = first?.name || practice.name;

  if (stage === 'choose') {
    return (
      <div className={`pth-session reflecting choose look-${look}`} ref={rootRef} tabIndex={-1} data-testid="path-session" data-kind="reflection" data-stage="ready">
        <div className="pth-stage-scene soft" aria-hidden="true"><NightScene look={look} scene={practice.scene} variant="reading" /></div>
        <div className="pth-read">
          <div className="pth-run-name">{name}</div>
          <p className="pth-intro" data-testid="session-intro">{first ? first.intro : practice.inApp}</p>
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
          <button type="button" className="pth-btn primary wide" onClick={begin} disabled={!question} data-testid="session-begin">
            {SESSION_COPY.begin} · {minutes} min
          </button>
          <button type="button" className="pth-btn ghost wide" onClick={onCancel}>Not now</button>
        </div>
      </div>
    );
  }

  const remaining = remainingMs(timer, targetMs, now);
  const past = Math.max(0, elapsed - targetMs);
  const last = qi >= questions.length - 1;
  const readStep = READING_STEPS[Math.min(step, READING_STEPS.length - 1)];
  return (
    <div className={`pth-session reflecting look-${look}`} ref={rootRef} tabIndex={-1} data-testid="path-session" data-kind="reflection" data-stage={finished ? 'finished' : timer.running ? 'running' : 'paused'}>
      <div className="pth-stage-scene soft" aria-hidden="true"><NightScene look={look} scene={practice.scene} variant="reading" /></div>
      <div className="pth-read">
        <div className="pth-reflect-head">
          <div className="pth-run-name">{name}{technique ? <span className="pth-run-tech"> · {technique.name}</span> : null}</div>
          <div className="pth-reflect-clock" role="timer" data-testid="session-clock">
            {finished ? `+${formatClock(past)}` : formatClock(remaining)}
          </div>
        </div>
        {first && <p className="pth-small" data-testid="session-intro">{first.intro}</p>}

        {reading && (
          <>
            <div className="pth-read-steps" aria-label="Reading steps">
              {[...READING_STEPS, { id: 'questions', label: 'Questions' }].map((s, i) => (
                <span key={s.id} className={`pth-read-dot${i < step ? ' done' : i === step ? ' here' : ''}`} aria-hidden="true" />
              ))}
              <span className="pth-read-step" data-testid="reading-step" data-step={inQuestions ? 'questions' : readStep.id}>
                {inQuestions ? REFLECTION_COPY.questionsLabel : readStep.label}
              </span>
            </div>
            <PassageCard passage={passage} large />
            {!inQuestions && (
              <div className="pth-read-hint" data-testid="reading-hint">
                <p className="pth-p">{readStep.hint}</p>
                {technique && <p className="pth-small" data-testid="session-technique"><strong>{technique.name}:</strong> {technique.text}</p>}
                <button type="button" className="pth-btn primary" onClick={() => setStep(s => s + 1)} data-testid="reading-next">Next</button>
              </div>
            )}
            {!first && onOtherPassage && step === 0 && (
              <button type="button" className="pth-link" onClick={onOtherPassage} data-testid="passage-other">{REFLECTION_COPY.chooseAnother}</button>
            )}
          </>
        )}

        {question && (
          <div className="pth-card primary" data-testid="chosen-question">
            <div className="pth-card-kicker">Your question</div>
            <div className="pth-question">{question}</div>
          </div>
        )}

        {!reading && (
          <ol className="mtx-steps pth-steps-compact">
            {practice.steps.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
        )}

        {technique && !reading && (
          <p className="pth-small" data-testid="session-technique"><strong>{technique.name}:</strong> {technique.text}</p>
        )}

        {inQuestions && questions.length > 0 && (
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

        {finished && <p className="pth-small dim center">{SESSION_COPY.stay}</p>}

        <SessionControls
          running={timer.running}
          finished={finished}
          onPause={() => setTimer(t => pauseTimer(t))}
          onResume={() => { setNow(Date.now()); setTimer(t => startTimer(t)); }}
          sound={sound}
          onSound={(s) => { setSound(s); onPrefs?.({ bell, minutes, sound: s }); }}
          bell={bell}
          onBell={(b) => { setBell(b); onPrefs?.({ bell: b, minutes, sound }); }}
          onEnd={finish}
          endLabel={SESSION_COPY.finish}
        />
      </div>
    </div>
  );
}

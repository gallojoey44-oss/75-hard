import { useEffect, useMemo, useRef, useState } from 'react';
import NightScene from './NightScene';
import {
  useWakeLock, BreathOrb, ScanGuide, StillLight, SessionControls, useAmbient, useDim, DimVeil,
} from './SessionParts';
import {
  IDLE_TIMER, startTimer, pauseTimer, elapsedMs, remainingMs, timerFinished, formatClock,
} from '../../utils/sessionTimer';
import { buildTimeline, cueAt, orbAt, endLine, STAYED_PAST_SECONDS } from '../../utils/pathSession';
import { ringBell } from '../../utils/ambientSound';
import { getTodayStr } from '../../utils/dateUtils';
import { SESSION_COPY } from '../../data/paths/framework';

// Kept here too, for screens that import them from the session.
export { ringBell } from '../../utils/ambientSound';
export { BreathOrb, useWakeLock } from './SessionParts';

/**
 * One guided session, for any Path. It begins the moment it opens: the
 * practice card the person tapped Begin on already said what it is, how long,
 * and which technique. Everything else is a control on this screen: sound,
 * cues, the bell, a dimmed screen at bedtime, pause, and End.
 *
 * `practice` is the guided practice; `first` is set when this is someone's
 * first experience of it, which follows its own written script; `technique`
 * is a variation of the practice, with its own cue (and sometimes its own
 * paced breath). The parent records nothing until `onFinish`, which reports
 * what actually happened: the seconds run, whether the chosen length was
 * reached, and whether the person stayed with it past the timer. Ending in
 * the first few seconds is treated as not having started, and records nothing.
 */
export default function PathSession({
  practice: pr, first = null, technique = null, look = 'stars', bedtime = false, defaults, onFinish, onCancel, onPrefs,
}) {
  const practice = first ? null : pr;
  const minutes = useMemo(() => {
    const want = Number(defaults?.minutes) || (first ? first.minutes : pr?.defaultMinutes || 5);
    return want > 0 ? want : 5;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [guidance, setGuidance] = useState(defaults?.guidance || 'full');
  const [bell, setBell] = useState(defaults?.bell !== false);
  const [sound, setSound] = useState(defaults?.sound || 'off');
  const [timer, setTimer] = useState(() => startTimer(IDLE_TIMER));
  const [now, setNow] = useState(() => Date.now());
  const rangRef = useRef({ end: false, mid: false });
  const rootRef = useRef(null);
  // A session belongs to the day it began, even if it ends after midnight.
  const startedOn = useRef(getTodayStr());

  const targetMs = minutes * 60000;
  const elapsed = elapsedMs(timer, now);
  const elapsedSec = elapsed / 1000;
  const finished = timerFinished(timer, targetMs, now);
  const deviceFree = !!(first?.deviceFree || practice?.deviceFree);
  const quietEnd = bedtime || !!technique?.dims;
  const timeline = useMemo(
    () => buildTimeline({ firstSession: first, practice, minutes, guidance, technique }),
    [first, practice, minutes, guidance, technique],
  );
  const cue = finished ? null : cueAt(timeline, elapsedSec);
  const orb = finished ? null : orbAt({ cue, practice, technique, guidance, firstSession: first, elapsedSec });
  const scene = first?.scene || pr?.scene || 'lake';
  const name = first?.name || practice?.name;
  const { dimmed, wake, toggle } = useDim(quietEnd, timer.running && !finished);
  const ended = useRef(false);

  useWakeLock(timer.running && !(quietEnd && finished));
  useAmbient(sound, timer.running);

  // The opening bell, and the preferences this session was begun with.
  useEffect(() => {
    if (bell) ringBell();
    onPrefs?.({ guidance, bell, minutes, sound });
    rootRef.current?.focus({ preventScroll: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Redraw while running; the time itself always comes from timestamps.
  useEffect(() => {
    if (!timer.running) return undefined;
    const tick = () => setNow(Date.now());
    const fast = timeline.some(c => c.orb) || !!practice?.orb || !!technique?.orb;
    const iv = setInterval(tick, fast ? 100 : 500);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', tick); };
  }, [timer.running, timeline]); // eslint-disable-line react-hooks/exhaustive-deps

  // Bells: at the end (unless the session ends quietly, at bedtime), and in
  // the middle for Bells only.
  useEffect(() => {
    if (!bell) return;
    if (finished && !rangRef.current.end && !quietEnd) { rangRef.current.end = true; ringBell(); }
    if (guidance === 'bells' && !first && !rangRef.current.mid && elapsed >= targetMs / 2) {
      rangRef.current.mid = true; ringBell();
    }
  }, [finished, elapsed, bell, guidance, first, targetMs, quietEnd]);

  const savePrefs = (patch) => onPrefs?.({ guidance, bell, minutes, sound, ...patch });

  function finish() {
    if (ended.current) return;
    const sec = Math.round(elapsedMs(timer, Date.now()) / 1000);
    if (sec < 10) { onCancel?.(); return; }
    ended.current = true;
    const completed = timerFinished(timer, targetMs, Date.now());
    onFinish?.({
      minutes, guidance, seconds: sec, completed, startedOn: startedOn.current,
      stayedPast: completed && sec - minutes * 60 >= STAYED_PAST_SECONDS,
    });
  }

  // At bedtime the session simply ends at its length, with no closing cue
  // and no bell: it records itself and lets the phone sleep, so someone who
  // has drifted off isn't kept awake by a lit screen, and the session isn't
  // stretched into the night.
  useEffect(() => {
    if (!quietEnd || !finished || ended.current) return;
    const sec = Math.round(elapsedMs(timer, Date.now()) / 1000);
    ended.current = true;
    onFinish?.({ minutes, guidance, seconds: Math.min(sec, minutes * 60), completed: true, stayedPast: false, startedOn: startedOn.current });
  }, [quietEnd, finished]); // eslint-disable-line react-hooks/exhaustive-deps

  const remaining = remainingMs(timer, targetMs, now);
  const past = Math.max(0, elapsed - targetMs);
  const cueText = finished ? (quietEnd ? '' : endLine(pr)) : cue?.text || '';
  return (
    <div
      className={`pth-session running look-${look}${deviceFree ? ' away' : ''}${bedtime ? ' bedtime' : ''}`}
      ref={rootRef}
      tabIndex={-1}
      data-testid="path-session"
      data-kind="guided"
      data-stage={finished ? 'finished' : timer.running ? 'running' : 'paused'}
    >
      <div className="pth-stage-scene" aria-hidden="true"><NightScene look={look} scene={scene} variant="session" /></div>

      <div className="pth-run">
        <div className="pth-run-name">
          {name}{technique ? <span className="pth-run-tech"> · {technique.name}</span> : null}
        </div>

        <div className="pth-visual">
          {orb && timer.running
            ? <BreathOrb pace={orb.pace} elapsedSec={elapsedSec - orb.from} />
            : deviceFree
              ? null
              : practice?.visual === 'scan'
                ? <ScanGuide progress={elapsed / targetMs} />
                : <StillLight />}
        </div>

        <div className="pth-cue" aria-live="polite" data-testid="session-cue">
          {finished ? (
            cueText ? <p key="end" className="pth-cue-text end">{cueText}</p> : <p className="pth-cue-text quiet">{SESSION_COPY.stay}</p>
          ) : deviceFree ? (
            <>
              <p className="pth-cue-text">{first ? first.intro : practice.inApp}</p>
              {!first && (
                <ol className="pth-run-steps">
                  {practice.steps.map((s, i) => <li key={i}>{s}</li>)}
                </ol>
              )}
            </>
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

        <div className="pth-clock-row">
          <span className="pth-clock" role="timer" data-testid="session-clock">{finished ? `+${formatClock(past)}` : formatClock(remaining)}</span>
          <span className="pth-clock-note">{finished ? (cueText ? SESSION_COPY.stay : '') : timer.running ? SESSION_COPY.left : SESSION_COPY.paused}</span>
        </div>

        <SessionControls
          running={timer.running}
          finished={finished}
          onPause={() => setTimer(t => pauseTimer(t))}
          onResume={() => { setNow(Date.now()); setTimer(t => startTimer(t)); }}
          sound={sound}
          onSound={(s) => { setSound(s); savePrefs({ sound: s }); }}
          guidance={guidance}
          onGuidance={first || deviceFree ? null : (g) => { setGuidance(g); savePrefs({ guidance: g }); }}
          bell={bell}
          onBell={(b) => { setBell(b); savePrefs({ bell: b }); }}
          dimmed={dimmed}
          onDim={quietEnd ? toggle : null}
          onEnd={finish}
        />
      </div>

      {dimmed && <DimVeil text={cueText} onWake={wake} />}
    </div>
  );
}

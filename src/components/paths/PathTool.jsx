import { useEffect, useRef, useState } from 'react';
import { BreathOrb } from './PathSession';
import { breathPhase } from '../../utils/pathSession';
import { TOOL_CARE } from '../../data/paths/calmMind';

/**
 * One everyday tool, done in the moment.
 *
 * Tools take between ten seconds and a few minutes, and they are used in real
 * moments rather than sessions. Using one records only that it was used (the
 * parent does that on Done). Nothing tapped or chosen inside a tool is kept:
 * the feeling named, the tension noticed, the routine picked all stay here.
 */

const BREATHING = new Set(['sigh', 'pace']);

function useClock(running) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return undefined;
    const iv = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(iv);
  }, [running]);
  return now;
}

/** Settling Breath: a double breath in, then one long breath out. */
function SettlingBreath() {
  const [start, setStart] = useState(null);
  const now = useClock(start != null);
  const cycle = 2 + 1 + 6;        // in, top-up, long out
  const t = start == null ? 0 : (now - start) / 1000;
  const n = Math.floor(t / cycle);
  const x = t % cycle;
  const step = x < 2 ? 'Breathe in through your nose' : x < 3 ? 'A short top-up' : 'One long, slow breath out';
  const scale = x < 2 ? 0.62 + 0.3 * (x / 2) : x < 3 ? 0.92 + 0.08 * (x - 2) : 1 - 0.38 * ((x - 3) / 6);
  if (start == null) {
    return (
      <button type="button" className="pth-btn primary wide" onClick={() => setStart(Date.now())} data-testid="tool-start">
        Breathe with me
      </button>
    );
  }
  return (
    <div className="pth-tool-live">
      <div className="pth-orb-wrap"><div className="pth-orb" style={{ transform: `scale(${scale.toFixed(3)})` }} /></div>
      <div className="pth-cue-text">{step}</div>
      <div className="pth-clock-note">{n >= 5 ? 'Five is plenty. Stop whenever you like.' : `Breath ${Math.min(n + 1, 5)} · two to five is enough`}</div>
    </div>
  );
}

/** Slow Breathing: in for about four, out for about six, or the optional box. */
function SlowBreathing() {
  const [start, setStart] = useState(null);
  const [box, setBox] = useState(false);
  const now = useClock(start != null);
  const pace = box ? { in: 4, holdIn: 4, out: 4, holdOut: 4 } : { in: 4, out: 6 };
  const t = start == null ? 0 : (now - start) / 1000;
  const { phase } = breathPhase(t, pace);
  return (
    <>
      <label className="pth-toggle-row">
        <input type="checkbox" checked={box} onChange={e => setBox(e.target.checked)} />
        <span>Box pattern before pressure: in 4, hold 4, out 4, hold 4. The holds are optional.</span>
      </label>
      {start == null ? (
        <button type="button" className="pth-btn primary wide" onClick={() => setStart(Date.now())} data-testid="tool-start">
          Start pacing
        </button>
      ) : (
        <div className="pth-tool-live">
          <BreathOrb pace={pace} elapsedSec={t} />
          <div className="pth-clock-note">
            {phase === 'in' ? 'In for four' : phase === 'out' ? (box ? 'Out for four' : 'Out for six') : 'Hold, if it feels fine'}
            {' · '}{Math.floor(t / 60)}:{String(Math.floor(t % 60)).padStart(2, '0')}
          </div>
        </div>
      )}
    </>
  );
}

/** Pause: notice, one slow breath, then choose. Ten seconds. */
function PauseTool({ steps }) {
  const [i, setI] = useState(0);
  return (
    <div className="pth-tool-steps">
      {steps.map((s, k) => (
        <div key={k} className={`pth-step${k < i ? ' done' : k === i ? ' now' : ''}`}>{s}</div>
      ))}
      {i < steps.length && (
        <button type="button" className="pth-btn ghost wide" onClick={() => setI(v => v + 1)} data-testid="tool-next">
          {i < steps.length - 1 ? 'Next' : 'Chosen'}
        </button>
      )}
    </div>
  );
}

/** Name It: a word for what's rising. Tapping a word is for you; nothing is saved. */
function NameIt({ words }) {
  const [picked, setPicked] = useState(null);
  return (
    <>
      <div className="pth-chips wrap" role="group" aria-label="Name what you feel">
        {words.map(w => (
          <button key={w} type="button" className={`pth-chip${picked === w ? ' on' : ''}`} onClick={() => setPicked(w)}>
            {w}
          </button>
        ))}
      </div>
      <p className="pth-small">
        {picked ? `"This is ${picked}." If you like, notice where you feel it in your body.` : 'Or name it in your own words, quietly.'}
      </p>
      <p className="pth-small dim">Nothing you tap here is saved.</p>
    </>
  );
}

/** Check-in: three questions, then one adjustment. */
function CheckIn({ questions, adjustments }) {
  const [adj, setAdj] = useState(null);
  return (
    <>
      <ol className="mtx-steps">{questions.map((q, i) => <li key={i}>{q}</li>)}</ol>
      <div className="pth-field-label">Make one adjustment</div>
      <div className="pth-chips" role="radiogroup" aria-label="One adjustment">
        {adjustments.map(a => (
          <button key={a} type="button" role="radio" aria-checked={adj === a} className={`pth-chip${adj === a ? ' on' : ''}`} onClick={() => setAdj(a)}>
            {a}
          </button>
        ))}
      </div>
    </>
  );
}

/** One Thing, Fully: pick a routine and do it with your attention on your senses. */
function OneThing({ routines }) {
  const [r, setR] = useState(null);
  return (
    <>
      <div className="pth-chips wrap" role="radiogroup" aria-label="A routine">
        {routines.map(x => (
          <button key={x} type="button" role="radio" aria-checked={r === x} className={`pth-chip${r === x ? ' on' : ''}`} onClick={() => setR(x)}>
            {x}
          </button>
        ))}
      </div>
      {r && <p className="pth-small">Next time: {r}, with your attention on your senses. When you drift, return.</p>}
    </>
  );
}

export default function PathTool({ tool, onDone, onClose }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus(); }, []);
  const body = (() => {
    switch (tool.kind) {
      case 'sigh': return <SettlingBreath />;
      case 'pace': return <SlowBreathing />;
      case 'steps': return <PauseTool steps={tool.steps} />;
      case 'name': return <NameIt words={tool.words} />;
      case 'checkin': return <CheckIn questions={tool.questions} adjustments={tool.adjustments} />;
      case 'routine': return <OneThing routines={tool.routines} />;
      default: return null;
    }
  })();
  return (
    <div className="mtx-body pth-tool" ref={ref} tabIndex={-1} data-testid="path-tool" data-tool={tool.id}>
      <div className="mtx-kicker">Everyday tool · {tool.time}</div>
      <h2 className="mtx-title"><span aria-hidden="true">{tool.icon}</span> {tool.name}</h2>
      <p className="pth-when"><span className="mtx-label">When</span>{tool.when}</p>
      <p className="mtx-lead">{tool.how}</p>
      <div className="pth-tool-body">{body}</div>
      {BREATHING.has(tool.kind) && <p className="pth-care">{TOOL_CARE}</p>}
      <div className="pth-run-actions">
        <button type="button" className="pth-btn ghost" onClick={onClose}>Back</button>
        <button type="button" className="pth-btn primary" onClick={onDone} data-testid="tool-done">Done</button>
      </div>
    </div>
  );
}

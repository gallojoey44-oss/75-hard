import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getTodayStr } from '../../utils/dateUtils';
import TrainingScene from '../training/TrainingScene';
import PathSession from './PathSession';
import PathTool from './PathTool';
import { PATH_LIBRARY, PATHS_LINE } from '../../data/paths';
import {
  CALM_MIND, CALM_MIND_ID, ABILITIES, ABILITY_CHECK, STAGES, NOTES, FEELINGS, OFFERS, TOOLS,
  WELCOME_BACK, STUCK, OWN_PRACTICE, SAFETY, CRISIS_LINE, KEEP_SIMPLE, LIKED_LABEL, MAKE_IT_YOURS,
  FREQUENCIES, GUIDANCE, SESSION_END, getWay, getPractice, getFirstSession, getTool, getAbility, getNote,
  visibleWays, visiblePractices, visibleReasons, planSentence, ownPracticeLine,
  forgeDailyDisclosure,
} from '../../data/paths/calmMind';
import {
  readPaths, pathState, withPath, freshPathState, beginPath, pausePath, resumePath, clearFocus,
  sessionRecord, addSession, updateSession, addToolUse, addMoment, removeMoment, setAbility,
  markAbilityAsked, markNoteSeen, recognizedAbilities, stageOf, welcomeBackDue, lastActivity,
  preferredPractice, preferredMinutes, settledPractice, shouldAskFeeling, abilityToAsk, maySuggest,
  markSuggested, firstSessionFor, planVerb,
} from '../../utils/paths';
import { forgeDailyMissedDayXP } from '../../utils/forgeDailyRate';

/**
 * Paths — a space of its own, opened from Home or Today.
 *
 * Everything a Path does is written to `profile.paths` through updatePaths and
 * nowhere else: no habit is ticked, no day record is touched, no XP is earned
 * or lost. Nothing here counts sessions or minutes toward anything; what a
 * person chooses most is only used to lead with it next time.
 */

// ── Small pieces ────────────────────────────────────────────────────────────

function Section({ title, children, className = '' }) {
  return (
    <section className={`mtx-sec ${className}`}>
      {title && <h3 className="mtx-sec-h">{title}</h3>}
      {children}
    </section>
  );
}

function RowButton({ icon, title, sub, onClick, testid, right = '›', thumb = null }) {
  return (
    <button type="button" className="pth-row" onClick={onClick} data-testid={testid}>
      {thumb ? <span className="pth-row-thumb">{thumb}</span> : icon ? <span className="pth-row-icon" aria-hidden="true">{icon}</span> : null}
      <span className="pth-row-text">
        <span className="pth-row-title">{title}</span>
        {sub && <span className="pth-row-sub">{sub}</span>}
      </span>
      {right && <span className="pth-row-go" aria-hidden="true">{right}</span>}
    </button>
  );
}

function StageStrip({ stage }) {
  const idx = STAGES.findIndex(s => s.id === stage.id);
  return (
    <div className="pth-stages" data-testid="path-stage" data-stage={stage.id}>
      <div className="pth-stage-dots" aria-hidden="true">
        {STAGES.map((s, i) => <span key={s.id} className={`pth-stage-dot${i < idx ? ' past' : i === idx ? ' here' : ''}`} />)}
      </div>
      <div className="pth-stage-name">{stage.name}</div>
      <div className="pth-stage-line">{stage.line}</div>
    </div>
  );
}

function CrisisNote() {
  return <p className="pth-crisis" data-testid="crisis-line">{CRISIS_LINE}</p>;
}

/** "Has this changed for you?" — one ability, Yes or Not yet. */
function AbilityCheck({ ability, onAnswer }) {
  return (
    <div className="pth-card pth-ability-check" data-testid="ability-check" data-ability={ability.id}>
      <div className="pth-card-kicker">{ABILITY_CHECK.question}</div>
      <div className="pth-card-title">{ability.name}</div>
      <p className="pth-small"><strong>How you’ll know:</strong> {ability.knowWhen}</p>
      <div className="pth-run-actions">
        <button type="button" className="pth-btn ghost" onClick={() => onAnswer('not_yet')}>{ABILITY_CHECK.notYet}</button>
        <button type="button" className="pth-btn primary" onClick={() => onAnswer('yes')}>{ABILITY_CHECK.yes}</button>
      </div>
      <p className="pth-small dim">{ABILITY_CHECK.footnote}</p>
    </div>
  );
}

// ── The space ───────────────────────────────────────────────────────────────

export default function PathsSpace({ entry = null, onBack, onNavigate }) {
  const { profile, updatePaths, getChallengeMeta, isForgeDaily } = useApp();
  const today = getTodayStr();
  const faithOn = !!profile?.faithEnabled;
  const paths = readPaths(profile);
  const state = pathState(paths, CALM_MIND_ID);
  const inFocus = paths.focus === CALM_MIND_ID && !!state;

  // The Forge Daily note: Paths never earn or cost XP, but Forge Daily may be
  // running beside one, and with XP Penalties on its missed days cost XP.
  const fdRunning = !!isForgeDaily?.() && profile?.xpPenalties !== false;
  const needsDisclosure = fdRunning && !state?.disclosureSeen;

  // Where the space opens. Starting a practice from Home or Today opens the
  // session over the Path's home, so Back lands somewhere sensible.
  const initial = useMemo(() => {
    const home = { name: 'home', params: {} };
    if (inFocus && entry?.start) {
      const next = { practiceId: entry.start, minutes: entry.minutes };
      return [home, needsDisclosure ? { name: 'disclosure', params: { next } } : { name: 'session', params: next }];
    }
    if (inFocus && entry?.screen) return [home, { name: entry.screen, params: entry.params || {} }];
    if (inFocus) return [home];
    return [{ name: 'library', params: {} }, { name: 'path', params: {} }];
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [stack, setStack] = useState(initial);
  const top = stack[stack.length - 1];
  const rootRef = useRef(null);

  const push = (name, params = {}) => setStack(s => [...s, { name, params }]);
  const pop = () => setStack(s => (s.length > 1 ? s.slice(0, -1) : s));
  const replace = (name, params = {}) => setStack(s => [...s.slice(0, -1), { name, params }]);
  const resetTo = (name, params = {}) => setStack([{ name, params }]);

  /** Write this Path's state, and nothing else. */
  const update = (fn) => updatePaths(p => withPath(p, CALM_MIND_ID, s => fn(s || freshPathState(null, today))));

  useEffect(() => {
    rootRef.current?.scrollTo?.(0, 0);
  }, [top]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onBack?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);

  function goSession(params) {
    if (needsDisclosure) push('disclosure', { next: params });
    else push('session', params);
  }

  function startFirst(wayId) {
    updatePaths(p => beginPath(p, CALM_MIND_ID, wayId, today));
    const fs = firstSessionFor(wayId);
    if (fs) goSession({ first: fs.id, way: wayId });
  }

  function startEveryday() {
    updatePaths(p => beginPath(p, CALM_MIND_ID, 'everyday', today));
    resetTo('home');
    push('tools');
  }

  function startPractice(practiceId, extra = {}) {
    goSession({ practiceId, ...extra });
  }

  function finishSession(fs, pr, result, wayId) {
    const rec = sessionRecord({
      practiceId: fs ? fs.practiceId : pr.id,
      way: wayId || state?.way || fs?.way || null,
      minutes: result.minutes,
      seconds: result.seconds,
      completed: result.completed,
      first: !!fs,
      stayedPast: result.stayedPast,
      today,
    });
    const before = state || freshPathState(fs?.way || null, today);
    const ask = shouldAskFeeling(addSession(before, rec));
    update(s => addSession(s, rec));
    replace('after', { sessionId: rec.id, ask, first: !!fs, practiceId: rec.practiceId, way: rec.way });
  }

  // ── Screens ──────────────────────────────────────────────────────────────

  const screen = (() => {
    switch (top.name) {
      case 'library': return (
        <div className="mtx-body" data-testid="paths-library">
          <div className="mtx-kicker">Paths</div>
          <h2 className="mtx-title">Grow at your own pace</h2>
          <p className="mtx-lead">{PATHS_LINE} A Path is a set of practices to make your own, with no XP, no streaks and nothing to lose.</p>
          <div className="pth-list">
            {PATH_LIBRARY.map(p => (
              p.available ? (
                <RowButton
                  key={p.id}
                  icon={p.emoji}
                  title={p.name}
                  sub={p.promise}
                  testid={`library-${p.id}`}
                  onClick={() => (inFocus ? resetTo('home') : push('path'))}
                />
              ) : (
                <div key={p.id} className="pth-row muted" aria-disabled="true">
                  <span className="pth-row-icon" aria-hidden="true">{p.emoji}</span>
                  <span className="pth-row-text">
                    <span className="pth-row-title">{p.name}</span>
                    <span className="pth-row-sub">Coming later</span>
                  </span>
                </div>
              )
            ))}
          </div>
        </div>
      );

      case 'path': return (
        <PathPage
          faithOn={faithOn}
          started={!!state}
          onTry={startFirst}
          onTools={startEveryday}
          onContinue={() => { updatePaths(p => beginPath(p, CALM_MIND_ID, state?.way, today)); resetTo('home'); }}
        />
      );

      case 'disclosure': return (
        <div className="mtx-body" data-testid="fd-disclosure">
          <div className="mtx-kicker">Before you start</div>
          <h2 className="mtx-title">{CALM_MIND.shortName} and Forge Daily</h2>
          <p className="mtx-lead">{forgeDailyDisclosure(forgeDailyMissedDayXP(getChallengeMeta?.()))}</p>
          <div className="pth-run-actions">
            <button type="button" className="pth-btn ghost" onClick={() => { update(s => ({ ...s, disclosureSeen: true })); onNavigate?.('settings'); }}>
              Review
            </button>
            <button
              type="button"
              className="pth-btn primary"
              data-testid="fd-keep"
              onClick={() => { update(s => ({ ...s, disclosureSeen: true })); replace('session', top.params.next); }}
            >
              Keep it
            </button>
          </div>
        </div>
      );

      case 'session': {
        const fs = top.params.first ? getFirstSession(top.params.first) : null;
        const pr = fs ? null : getPractice(top.params.practiceId);
        if (!fs && !pr) return null;
        const spec = fs ? { firstSession: fs } : { practice: pr, autostart: !!top.params.autostart };
        const defaults = {
          minutes: top.params.minutes || (fs ? fs.minutes : preferredMinutes(state, pr.id)),
          guidance: state?.guidance || 'full',
          bell: state?.bell !== false,
        };
        return (
          <PathSession
            key={`${top.params.first || top.params.practiceId}:${stack.length}`}
            spec={spec}
            defaults={defaults}
            onCancel={pop}
            onPrefs={(p) => update(s => ({
              ...s,
              bell: p.bell,
              ...(fs ? {} : { guidance: p.guidance }),
              // "Lighter for a while" lasts until a different length is chosen.
              ...(s.minutesOverride && p.minutes !== s.minutesOverride ? { minutesOverride: null } : {}),
            }))}
            onFinish={(r) => finishSession(fs, pr, r, top.params.way)}
          />
        );
      }

      case 'after': return (
        <AfterSession
          key={top.params.sessionId}
          params={top.params}
          state={state}
          today={today}
          faithOn={faithOn}
          update={update}
          onSetup={() => replace('setup')}
          onDone={() => resetTo('home')}
          onNote={(id) => push('note', { id })}
          onWays={() => { resetTo('home'); push('ways'); }}
          onTools={() => { resetTo('home'); push('tools'); }}
          onPractice={(id) => { resetTo('home'); push('practice', { id }); }}
          onTryWay={(wayId) => { resetTo('home'); startFirst(wayId); }}
        />
      );

      case 'setup': return (
        <MakeItYours
          state={state}
          faithOn={faithOn}
          onSave={(patch) => { update(s => ({ ...s, ...patch, setupDone: true })); resetTo('home'); }}
          onSkip={() => { update(s => ({ ...s, setupDone: true })); resetTo('home'); }}
        />
      );

      case 'home': return (
        <PathHome
          state={state}
          today={today}
          faithOn={faithOn}
          update={update}
          onStart={startPractice}
          go={push}
          onResume={() => updatePaths(p => resumePath(p, CALM_MIND_ID))}
        />
      );

      case 'practices': return (
        <div className="mtx-body" data-testid="paths-practices">
          <div className="mtx-kicker">{CALM_MIND.shortName}</div>
          <h2 className="mtx-title">{top.params.way ? `${getWay(top.params.way)?.name} practices` : 'Practices'}</h2>
          <p className="mtx-lead">Every practice can build every ability. Stay with one for as long as you like it.</p>
          <div className="pth-list">
            {visiblePractices(faithOn).filter(p => !top.params.way || p.ways.includes(top.params.way)).map(p => (
              <RowButton
                key={p.id}
                thumb={<TrainingScene scene={p.scene} still />}
                title={p.name}
                sub={p.tag}
                testid={`practice-${p.id}`}
                onClick={() => push('practice', { id: p.id })}
              />
            ))}
          </div>
        </div>
      );

      case 'practice': {
        const p = getPractice(top.params.id);
        if (!p) return null;
        return <PracticeDetail practice={p} state={state} onStart={() => startPractice(p.id)} onNote={(id) => push('note', { id })} />;
      }

      case 'ways': return (
        <div className="mtx-body" data-testid="paths-ways">
          <div className="mtx-kicker">{CALM_MIND.shortName}</div>
          <h2 className="mtx-title">Ways to practice</h2>
          <p className="mtx-lead">Switch any time and lose nothing. No way ranks above another.</p>
          <div className="pth-list">
            {visibleWays(faithOn).map(w => (
              <RowButton
                key={w.id}
                icon={w.icon}
                title={w.name}
                sub={`For people who ${w.suits}${state?.way === w.id ? ' · your way now' : ''}`}
                testid={`way-${w.id}`}
                onClick={() => {
                  update(s => ({ ...s, way: w.id }));
                  if (w.id === 'everyday') { replace('tools'); return; }
                  replace('practices', { way: w.id });
                }}
              />
            ))}
          </div>
        </div>
      );

      case 'tools': return (
        <div className="mtx-body" data-testid="paths-tools">
          <div className="mtx-kicker">{CALM_MIND.shortName}</div>
          <h2 className="mtx-title">Everyday tools</h2>
          <p className="mtx-lead">For real moments, not sessions: ten seconds to five minutes. You can use only these and still follow the whole Path.</p>
          <div className="pth-list">
            {TOOLS.map(t => (
              <RowButton key={t.id} icon={t.icon} title={t.name} sub={`${t.when} · ${t.time}`} testid={`tool-${t.id}`} onClick={() => push('tool', { id: t.id })} />
            ))}
          </div>
        </div>
      );

      case 'tool': {
        const t = getTool(top.params.id);
        if (!t) return null;
        return (
          <PathTool
            key={t.id}
            tool={t}
            onClose={pop}
            onDone={() => { update(s => addToolUse(s, t.id, today)); replace('toolDone', { id: t.id }); }}
          />
        );
      }

      case 'toolDone': return (
        <ToolDone
          tool={getTool(top.params.id)}
          state={state}
          today={today}
          update={update}
          onNote={(id) => push('note', { id })}
          onDone={pop}
        />
      );

      case 'abilities': return (
        <div className="mtx-body" data-testid="paths-abilities">
          <div className="mtx-kicker">{CALM_MIND.shortName}</div>
          <h2 className="mtx-title">Abilities</h2>
          <p className="mtx-lead">What actually changes in ordinary moments. You recognize each one for yourself, in any order. Any way of practicing builds every one.</p>
          {STAGES.map(st => (
            <Section key={st.id} title={st.name}>
              <div className="pth-list">
                {ABILITIES.filter(a => a.stage === st.id).map(a => {
                  const status = state?.abilities?.[a.id]?.status;
                  return (
                    <RowButton
                      key={a.id}
                      icon={status === 'yes' ? '✓' : '○'}
                      title={a.name}
                      sub={status === 'yes' ? 'You can do this now' : a.daily}
                      testid={`ability-${a.id}`}
                      onClick={() => push('ability', { id: a.id })}
                    />
                  );
                })}
              </div>
            </Section>
          ))}
        </div>
      );

      case 'ability': {
        const a = getAbility(top.params.id);
        if (!a) return null;
        const status = state?.abilities?.[a.id]?.status || null;
        return (
          <div className="mtx-body" data-testid="paths-ability" data-ability={a.id}>
            <div className="mtx-kicker">Ability · {STAGES.find(s => s.id === a.stage)?.name}</div>
            <h2 className="mtx-title">{a.name}</h2>
            <Section title="In daily life"><p className="pth-p">{a.daily}</p></Section>
            <Section title="You’ll know when"><p className="pth-p">{a.knowWhen}</p></Section>
            <Section title="Try this"><p className="pth-p">{a.tryThis}</p></Section>
            {status === 'yes' ? (
              <div className="pth-card">
                <div className="pth-card-title">✓ You can do this now.</div>
                <button type="button" className="pth-link" onClick={() => update(s => setAbility(s, a.id, null, today))}>Change my answer</button>
              </div>
            ) : (
              <AbilityCheck ability={a} onAnswer={(st) => update(s => setAbility(s, a.id, st, today))} />
            )}
          </div>
        );
      }

      case 'notes': return (
        <div className="mtx-body" data-testid="paths-notes">
          <div className="mtx-kicker">{CALM_MIND.shortName}</div>
          <h2 className="mtx-title">Understanding</h2>
          <p className="mtx-lead">Short reads on why these practices can help, and how strong the evidence is.</p>
          <div className="pth-list">
            {NOTES.map(n => (
              <RowButton key={n.id} title={n.title} sub={state?.notesSeen?.[n.id] ? 'Read' : 'Two-minute read'} testid={`note-${n.id}`} onClick={() => push('note', { id: n.id })} />
            ))}
          </div>
        </div>
      );

      case 'note': return <NoteView note={getNote(top.params.id)} onSeen={(id) => update(s => markNoteSeen(s, id, today))} />;

      case 'stuck': return (
        <Stuck
          onShorter={() => { update(s => ({ ...s, minutesOverride: 2 })); resetTo('home'); }}
          onWays={() => replace('ways')}
          onPractice={() => replace('practice', { id: preferredPractice(state, faithOn).id })}
          onMoments={() => replace('moments')}
          onPause={() => { updatePaths(p => pausePath(p, CALM_MIND_ID, today)); resetTo('home'); }}
          onLibrary={() => resetTo('library')}
          onGentle={() => { resetTo('home'); startPractice(preferredPractice(state, faithOn).id, { minutes: 2 }); }}
        />
      );

      case 'moments': return (
        <div className="mtx-body" data-testid="paths-moments">
          <div className="mtx-kicker">{CALM_MIND.shortName}</div>
          <h2 className="mtx-title">Your moments</h2>
          <p className="mtx-lead">{SAFETY.privacy}</p>
          {(state?.moments || []).length === 0 ? (
            <p className="pth-p dim">Nothing saved. After a tool, you can save a moment in your own words.</p>
          ) : (
            <ul className="pth-moments">
              {[...state.moments].reverse().map(m => (
                <li key={m.id} className="pth-moment">
                  <span className="pth-moment-date">{m.date}</span>
                  <span className="pth-moment-text">{m.text}</span>
                  <button type="button" className="pth-link" onClick={() => update(s => removeMoment(s, m.id))} aria-label="Delete this moment">Delete</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      );

      case 'settings': return (
        <PathSettings
          state={state}
          update={update}
          onPause={() => { updatePaths(p => pausePath(p, CALM_MIND_ID, today)); resetTo('home'); }}
          onResume={() => updatePaths(p => resumePath(p, CALM_MIND_ID))}
          onOwn={() => push('own')}
          onLeave={() => { updatePaths(p => clearFocus(p)); onBack?.(); }}
        />
      );

      case 'own': return (
        <div className="mtx-body" data-testid="paths-own">
          <div className="mtx-kicker">Your own practice</div>
          <h2 className="mtx-title">{CALM_MIND.shortName}</h2>
          <p className="mtx-lead">{OWN_PRACTICE.body}</p>
          {state?.ownPractice ? (
            <button type="button" className="pth-btn ghost wide" onClick={() => { update(s => ({ ...s, ownPractice: false })); resetTo('home'); }}>
              Bring back the guidance
            </button>
          ) : (
            <button type="button" className="pth-btn primary wide" data-testid="own-confirm" onClick={() => { update(s => ({ ...s, ownPractice: true })); resetTo('home'); }}>
              Switch to my own practice
            </button>
          )}
        </div>
      );

      case 'safety': return (
        <div className="mtx-body" data-testid="paths-safety">
          <div className="mtx-kicker">{CALM_MIND.shortName}</div>
          <h2 className="mtx-title">Safety</h2>
          <p className="mtx-lead">{SAFETY.practice}</p>
          <Section title="Practice alongside support"><p className="pth-p">{SAFETY.support}</p></Section>
          <Section title="When to stop"><p className="pth-p">{SAFETY.stop}</p></Section>
          <Section title="Breathing and movement">
            <ul className="mtx-prompts">{SAFETY.breathing.map((b, i) => <li key={i}>{b}</li>)}</ul>
          </Section>
          <CrisisNote />
          <p className="pth-small dim">{SAFETY.privacy}</p>
        </div>
      );

      default: return null;
    }
  })();

  const title = top.name === 'library' ? 'Paths' : CALM_MIND.shortName;
  return (
    <div
      ref={rootRef}
      className={`mtx pth${top.name === 'session' ? ' in-session' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Paths"
      data-testid="paths-space"
      data-screen={top.name}
    >
      <header className="mtx-head">
        {/* No Back during a session or just after it: the session's own
            controls end it properly, so a stray tap never drops one. */}
        {stack.length > 1 && top.name !== 'after' && top.name !== 'session' ? (
          <button type="button" className="mtx-back" onClick={pop}><span aria-hidden="true">‹</span> Back</button>
        ) : <span className="mtx-head-title">{title}</span>}
        <button type="button" className="mtx-close" onClick={onBack} aria-label="Close Paths">✕</button>
      </header>
      {screen}
    </div>
  );
}

// ── The Path page ───────────────────────────────────────────────────────────

function PathPage({ faithOn, started, onTry, onTools, onContinue }) {
  const [forYou, setForYou] = useState(false);
  const tries = visibleWays(faithOn).filter(w => w.first);
  return (
    <div className="mtx-body" data-testid="path-page">
      <div className="mtx-hero">
        <TrainingScene scene="lake" />
        <div className="mtx-hero-text">
          <h2 className="mtx-hero-name">{CALM_MIND.name}</h2>
        </div>
      </div>
      <p className="pth-promise">{CALM_MIND.promise}</p>
      <Section title="Skills this Path helps you practice">
        <p className="pth-p">{CALM_MIND.skills.join(' · ')}</p>
      </Section>
      <Section title="How it works"><p className="pth-p">{CALM_MIND.howItWorks}</p></Section>
      <p className="pth-honest">{CALM_MIND.honest}</p>

      {started && (
        <button type="button" className="pth-btn primary wide" onClick={onContinue} data-testid="path-continue">
          Continue {CALM_MIND.shortName}
        </button>
      )}

      <Section title="How would you like to start?">
        <div className="pth-tries">
          {tries.map(w => (
            <button key={w.id} type="button" className={`pth-btn ${started ? 'ghost' : 'primary'} wide`} onClick={() => onTry(w.id)} data-testid={`try-${w.id}`}>
              {w.tryLabel}
            </button>
          ))}
          <button type="button" className="pth-link center" onClick={onTools} data-testid="try-everyday">Just the everyday tools</button>
        </div>
      </Section>

      <button type="button" className="pth-disclose" aria-expanded={forYou} onClick={() => setForYou(v => !v)}>
        Is this for you? <span aria-hidden="true">{forYou ? '▴' : '▾'}</span>
      </button>
      {forYou && <p className="pth-p" data-testid="for-you">{CALM_MIND.forYou}</p>}
    </div>
  );
}

// ── After a session ─────────────────────────────────────────────────────────

function offerActions(feelingId, { first, way }) {
  switch (feelingId) {
    case 'restless': return way === 'moving'
      ? [{ id: 'walking', label: 'Walking with Attention', practice: 'walking' }]
      : [{ id: 'try_moving', label: 'Try moving · 6 min', way: 'moving' }];
    case 'uncomfortable': return first
      ? [{ id: 'try_outside', label: 'Try outside · 10 min', way: 'outside' }, { id: 'tools', label: 'Just the everyday tools' }]
      : [{ id: 'listening', label: 'Listening', practice: 'listening' }, { id: 'ways', label: 'Another way to practice' }];
    case 'same': return [{ id: 'ways', label: 'Try another way to practice' }];
    case 'bored': return [{ id: 'variation', label: 'See variations' }, { id: 'ways', label: 'Another way to practice' }];
    default: return [];
  }
}

function AfterSession({ params, state, today, faithOn, update, onSetup, onDone, onNote, onWays, onTools, onPractice, onTryWay }) {
  const session = state?.sessions?.find(s => s.id === params.sessionId) || null;
  const [feeling, setFeeling] = useState(null);
  const [asked, setAsked] = useState(!params.ask);
  const [abilityDone, setAbilityDone] = useState(false);
  const [suggested] = useState(() => params.first || maySuggest(state, today));
  const practice = getPractice(params.practiceId);
  const liked = !!session?.liked;

  // Mark the question as asked as soon as it is shown, so it is never asked
  // twice in a row whether it is answered or skipped.
  useEffect(() => {
    if (params.ask) update(s => updateSession(s, params.sessionId, { asked: true }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function answer(f) {
    setFeeling(f);
    setAsked(true);
    update(s => {
      let next = updateSession(s, params.sessionId, { feeling: f.id });
      if (f.offer && suggested && !params.first) next = markSuggested(next, today);
      return next;
    });
  }

  const trigger = liked ? 'session:liked' : feeling?.id === 'calmer' ? 'session:calmer' : null;
  const abilityId = asked && !abilityDone && trigger ? abilityToAsk(state, trigger, today) : null;
  const ability = abilityId ? getAbility(abilityId) : null;
  const firstNote = params.first && practice?.notes?.[0] && !state?.notesSeen?.[practice.notes[0]] ? getNote(practice.notes[0]) : null;
  const offer = feeling?.offer && suggested && !state?.keepSimple ? feeling.offer : null;
  const actions = offer ? offerActions(feeling.id, { first: params.first, way: params.way }) : [];

  function act(a) {
    if (a.way) return onTryWay(a.way);
    if (a.practice) return onPractice(a.practice);
    if (a.id === 'tools') return onTools();
    if (a.id === 'variation') return onPractice(params.practiceId);
    return onWays();
  }

  return (
    <div className="mtx-body" data-testid="session-after">
      <div className="mtx-kicker">{practice?.name}</div>
      <p className="pth-after-line">{SESSION_END}</p>

      <button
        type="button"
        className={`pth-like${liked ? ' on' : ''}`}
        aria-pressed={liked}
        data-testid="session-liked"
        onClick={() => update(s => updateSession(s, params.sessionId, { liked: !liked }))}
      >
        <span aria-hidden="true">{liked ? '♥' : '♡'}</span> {LIKED_LABEL}
      </button>

      {params.ask && !feeling && (
        <div className="pth-card" data-testid="feeling-question">
          <div className="pth-card-title">How was that?</div>
          <div className="pth-chips wrap">
            {FEELINGS.map(f => (
              <button key={f.id} type="button" className="pth-chip" onClick={() => answer(f)} data-feeling={f.id}>{f.label}</button>
            ))}
          </div>
          <button type="button" className="pth-link" onClick={() => { setAsked(true); setFeeling({ id: null, skipped: true }); }} data-testid="feeling-skip">Skip</button>
        </div>
      )}

      {feeling && !feeling.skipped && (
        <div className="pth-card" data-testid="feeling-reply" data-feeling={feeling.id}>
          <p className="pth-p">{feeling.reply}</p>
          {offer && <p className="pth-small">{OFFERS[offer]}</p>}
          {actions.length > 0 && (
            <div className="pth-chips wrap">
              {actions.map(a => <button key={a.id} type="button" className="pth-chip" onClick={() => act(a)}>{a.label}</button>)}
            </div>
          )}
          {feeling.note && (
            <button type="button" className="pth-link" onClick={() => onNote(feeling.note)}>{getNote(feeling.note)?.title}</button>
          )}
        </div>
      )}

      {ability && (
        <AbilityCheck
          ability={ability}
          onAnswer={(st) => { update(s => markAbilityAsked(setAbility(s, ability.id, st, today), ability.id, today)); setAbilityDone(true); }}
        />
      )}

      {firstNote && (
        <button type="button" className="pth-note-card" onClick={() => onNote(firstNote.id)} data-testid="first-note">
          <span className="pth-card-kicker">A two-minute read</span>
          <span className="pth-card-title">{firstNote.title}</span>
        </button>
      )}

      <div className="pth-after-actions">
        {params.first && !state?.setupDone ? (
          <>
            <button type="button" className="pth-btn primary wide" onClick={onSetup} data-testid="after-setup">Make it yours</button>
            <button type="button" className="pth-btn ghost wide" onClick={onDone} data-testid="after-done">Not now</button>
          </>
        ) : (
          <button type="button" className="pth-btn primary wide" onClick={onDone} data-testid="after-done">Done</button>
        )}
      </div>
    </div>
  );
}

// ── Make it yours ───────────────────────────────────────────────────────────

function MakeItYours({ state, faithOn, onSave, onSkip }) {
  const [reasons, setReasons] = useState(state?.reasons || []);
  const [frequency, setFrequency] = useState(state?.frequency || null);
  const [anchor, setAnchor] = useState(state?.plan?.anchor || MAKE_IT_YOURS.anchors[0]);
  const [place, setPlace] = useState(state?.plan?.place || MAKE_IT_YOURS.places[0]);
  const [minutes, setMinutes] = useState(state?.plan?.minutes || 5);
  const verb = planVerb(state?.way);
  const toggle = (id) => setReasons(r => (r.includes(id) ? r.filter(x => x !== id) : [...r, id]));
  const sentence = planSentence({ anchor, place, verb, minutes });
  return (
    <div className="mtx-body" data-testid="make-it-yours">
      <div className="mtx-kicker">Make it yours</div>
      <h2 className="mtx-title">{CALM_MIND.shortName}, your way</h2>

      <Section title={MAKE_IT_YOURS.reasonsQ}>
        <div className="pth-chips wrap">
          {visibleReasons(faithOn).map(r => (
            <button key={r.id} type="button" aria-pressed={reasons.includes(r.id)} className={`pth-chip${reasons.includes(r.id) ? ' on' : ''}`} onClick={() => toggle(r.id)} data-reason={r.id}>
              {r.label}
            </button>
          ))}
        </div>
      </Section>

      <Section title={MAKE_IT_YOURS.frequencyQ}>
        <div className="pth-chips">
          {FREQUENCIES.map(f => (
            <button key={f.id} type="button" aria-pressed={frequency === f.id} className={`pth-chip${frequency === f.id ? ' on' : ''}`} onClick={() => setFrequency(f.id)} data-frequency={f.id}>
              {f.label}
            </button>
          ))}
        </div>
        <p className="pth-small dim">{MAKE_IT_YOURS.frequencyHint}</p>
      </Section>

      <Section title={MAKE_IT_YOURS.planQ}>
        <label className="pth-input-label" htmlFor="pth-anchor">After my</label>
        <input id="pth-anchor" className="pth-input" value={anchor} maxLength={60} onChange={e => setAnchor(e.target.value)} />
        <div className="pth-chips wrap small">
          {MAKE_IT_YOURS.anchors.map(a => <button key={a} type="button" className="pth-chip" onClick={() => setAnchor(a)}>{a}</button>)}
        </div>
        <label className="pth-input-label" htmlFor="pth-place">at</label>
        <input id="pth-place" className="pth-input" value={place} maxLength={60} onChange={e => setPlace(e.target.value)} />
        <div className="pth-chips wrap small">
          {MAKE_IT_YOURS.places.map(a => <button key={a} type="button" className="pth-chip" onClick={() => setPlace(a)}>{a}</button>)}
        </div>
        <div className="pth-input-label">I’ll {verb} for</div>
        <div className="pth-chips">
          {MAKE_IT_YOURS.minutes.map(m => (
            <button key={m} type="button" aria-pressed={minutes === m} className={`pth-chip${minutes === m ? ' on' : ''}`} onClick={() => setMinutes(m)}>{m} min</button>
          ))}
        </div>
        <p className="pth-plan" data-testid="plan-sentence">{sentence}</p>
      </Section>

      <p className="pth-small dim">{MAKE_IT_YOURS.reminder} {MAKE_IT_YOURS.reminderHint}</p>

      <div className="pth-after-actions">
        <button type="button" className="pth-btn primary wide" data-testid="setup-save" onClick={() => onSave({ reasons, frequency, plan: { anchor: anchor.trim(), place: place.trim(), verb, minutes } })}>
          Save
        </button>
        <button type="button" className="pth-btn ghost wide" onClick={onSkip}>Skip for now</button>
      </div>
    </div>
  );
}

// ── The Path's home ─────────────────────────────────────────────────────────

function PathHome({ state, today, faithOn, update, onStart, go, onResume }) {
  if (!state) return null;
  const stage = stageOf(state);
  const practice = preferredPractice(state, faithOn);
  const minutes = preferredMinutes(state, practice.id);
  const settled = settledPractice(state);
  const welcome = welcomeBackDue(state, today);
  const recognized = recognizedAbilities(state).map(getAbility);
  const plan = planSentence(state.plan);
  const everydayOnly = state.way === 'everyday' && state.sessions.length === 0;
  const unseenNote = practice.notes.map(getNote).find(n => n && !state.notesSeen[n.id]);
  const practisedToday = state.sessions.some(s => s.date === today) || state.tools.some(t => t.date === today);

  return (
    <div className="mtx-body" data-testid="path-home">
      <div className="pth-home-head">
        <span className="pth-home-emoji" aria-hidden="true">{CALM_MIND.emoji}</span>
        <div>
          <div className="mtx-kicker">Your Path</div>
          <h2 className="mtx-title">{CALM_MIND.name}</h2>
        </div>
      </div>
      <StageStrip stage={stage} />

      {state.paused && (
        <div className="pth-card" data-testid="path-paused">
          <div className="pth-card-title">{CALM_MIND.shortName} is paused.</div>
          <p className="pth-small">Everything is right where you left it.</p>
          <button type="button" className="pth-btn primary" onClick={onResume} data-testid="path-resume">Resume</button>
        </div>
      )}

      {!state.paused && welcome && (
        <div className="pth-card welcome" data-testid="welcome-back">
          <div className="pth-card-title">{WELCOME_BACK.title}</div>
          <p className="pth-p">{WELCOME_BACK.body}</p>
          <button type="button" className="pth-btn primary wide" onClick={() => { update(s => ({ ...s, welcomeBackSeenFor: lastActivity(s) })); onStart(practice.id, { minutes: 2, autostart: false }); }} data-testid="welcome-two">
            {WELCOME_BACK.main}
          </button>
          <div className="pth-chips wrap">
            {WELCOME_BACK.options.map(o => (
              <button
                key={o.id}
                type="button"
                className="pth-chip"
                data-option={o.id}
                onClick={() => {
                  update(s => {
                    const seen = { ...s, welcomeBackSeenFor: lastActivity(s) };
                    if (o.id === 'lighter') return { ...seen, minutesOverride: 2 };
                    if (o.id === 'pause') return { ...seen, paused: true, pausedOn: today };
                    return seen;
                  });
                  if (o.id === 'time') go('setup');
                  if (o.id === 'another_way') go('ways');
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
          <p className="pth-small">{WELCOME_BACK.onYourOwn} <button type="button" className="pth-link inline" onClick={() => go('own')}>Your own practice</button></p>
          <button type="button" className="pth-link" onClick={() => update(s => ({ ...s, welcomeBackSeenFor: lastActivity(s) }))}>Dismiss</button>
        </div>
      )}

      {state.ownPractice && (
        <div className="pth-card" data-testid="own-practice-note">
          <p className="pth-p">{OWN_PRACTICE.body}</p>
        </div>
      )}

      {!state.paused && (
        everydayOnly ? (
          <div className="pth-card primary" data-testid="your-practice">
            <div className="pth-card-kicker">Your practice</div>
            <div className="pth-card-title">Everyday moments</div>
            <p className="pth-small">Tools for real moments. Pick one whenever you need it.</p>
            <button type="button" className="pth-btn primary wide" onClick={() => go('tools')}>Open the tools</button>
            <button type="button" className="pth-link" onClick={() => go('ways')}>Or try a short session</button>
          </div>
        ) : (
          <div className="pth-card primary" data-testid="your-practice" data-practice={practice.id}>
            <div className="pth-card-row">
              <span className="pth-row-thumb"><TrainingScene scene={practice.scene} still /></span>
              <div>
                <div className="pth-card-kicker">Your practice</div>
                <div className="pth-card-title">{practice.name}</div>
                {settled && <div className="pth-small" data-testid="settled-line">{ownPracticeLine(settled.name)}</div>}
              </div>
            </div>
            {plan && <p className="pth-plan">{plan}</p>}
            {practisedToday && <p className="pth-small dim" data-testid="practised-today">You practiced today. Again whenever you like.</p>}
            <button type="button" className="pth-btn primary wide" onClick={() => onStart(practice.id, { minutes })} data-testid="home-start">
              Start · {minutes} min
            </button>
            <button type="button" className="pth-link" onClick={() => go('practices')}>Choose another practice</button>
          </div>
        )
      )}

      {!state.paused && state.firstSessionDone && !state.setupDone && (
        <button type="button" className="pth-note-card" onClick={() => go('setup')} data-testid="make-it-yours-card">
          <span className="pth-card-kicker">Make it yours</span>
          <span className="pth-card-title">Your reasons, how often, and a simple plan</span>
        </button>
      )}

      <Section title="Everyday tools">
        <div className="pth-tool-chips">
          {TOOLS.map(t => (
            <button key={t.id} type="button" className="pth-tool-chip" onClick={() => go('tool', { id: t.id })} data-testid={`home-tool-${t.id}`}>
              <span aria-hidden="true">{t.icon}</span> {t.name}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Abilities">
        {recognized.length ? (
          <p className="pth-p" data-testid="recognized">{recognized.map(a => a.name).join(' · ')}</p>
        ) : (
          <p className="pth-p dim">Abilities are things you notice in yourself, in ordinary moments. Look through them whenever you like.</p>
        )}
        <button type="button" className="pth-link" onClick={() => go('abilities')} data-testid="open-abilities">All abilities</button>
      </Section>

      {unseenNote && !state.paused && (
        <button type="button" className="pth-note-card" onClick={() => go('note', { id: unseenNote.id })} data-testid="home-note">
          <span className="pth-card-kicker">A two-minute read</span>
          <span className="pth-card-title">{unseenNote.title}</span>
        </button>
      )}

      <div className="pth-list compact">
        <RowButton icon="🧭" title="Ways to practice" sub="Sitting, moving, outside, everyday moments" onClick={() => go('ways')} testid="open-ways" />
        <RowButton icon="📖" title="Understanding" sub="Why these practices can help" onClick={() => go('notes')} testid="open-notes" />
        {state.moments.length > 0 && <RowButton icon="✍️" title="Your moments" onClick={() => go('moments')} testid="open-moments" />}
        <RowButton icon="🤔" title="This isn't working" onClick={() => go('stuck')} testid="open-stuck" />
        <RowButton icon="⚙️" title="Path settings" onClick={() => go('settings')} testid="open-settings" />
      </div>

      <p className="pth-foot">
        {SAFETY.practice} <button type="button" className="pth-link inline" onClick={() => go('safety')} data-testid="open-safety">Safety</button>
      </p>
    </div>
  );
}

// ── Practice detail ─────────────────────────────────────────────────────────

function PracticeDetail({ practice, state, onStart, onNote }) {
  const [more, setMore] = useState(!state?.keepSimple);
  return (
    <div className="mtx-body" data-testid="practice-detail" data-practice={practice.id}>
      <div className="mtx-hero">
        <TrainingScene scene={practice.scene} />
        <div className="mtx-hero-text">
          <h2 className="mtx-hero-name">{practice.name}</h2>
          <div className="mtx-hero-sub">{practice.tag}</div>
        </div>
      </div>
      <p className="pth-promise">{practice.inApp}</p>
      <p className="pth-small"><span className="mtx-label">Good for</span>{practice.goodFor}</p>
      <button type="button" className="pth-btn primary wide" onClick={onStart} data-testid="practice-start">Start</button>

      <Section title="How to do it">
        <ol className="mtx-steps">{practice.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      </Section>

      {!more ? (
        <button type="button" className="pth-link" onClick={() => setMore(true)}>Variations and refinements</button>
      ) : (
        <>
          <Section title="Variations">
            <ul className="mtx-prompts">{practice.variations.map(v => <li key={v.name}><strong>{v.name}:</strong> {v.text}</li>)}</ul>
          </Section>
          <Section title="For someone who stays with it">
            <ul className="mtx-prompts">{practice.deeper.map((d, i) => <li key={i}>{d}</li>)}</ul>
          </Section>
        </>
      )}

      {practice.ifNot && <Section title="If it isn't working"><p className="pth-p">{practice.ifNot}</p></Section>}
      {practice.care && <Section title="Care"><p className="pth-p">{practice.care}</p></Section>}
      {practice.notes.length > 0 && (
        <Section title="Why it can help">
          {practice.notes.map(id => (
            <button key={id} type="button" className="pth-link block" onClick={() => onNote(id)}>{getNote(id)?.title}</button>
          ))}
        </Section>
      )}
    </div>
  );
}

// ── After a tool ────────────────────────────────────────────────────────────

function ToolDone({ tool, state, today, update, onNote, onDone }) {
  const [text, setText] = useState('');
  const [saved, setSaved] = useState(false);
  const [abilityDone, setAbilityDone] = useState(false);
  const abilityId = !abilityDone ? abilityToAsk(state, saved ? 'moment' : `tool:${tool?.id}`, today) : null;
  const ability = abilityId ? getAbility(abilityId) : null;
  if (!tool) return null;
  return (
    <div className="mtx-body" data-testid="tool-done-screen">
      <div className="mtx-kicker">{tool.name}</div>
      <h2 className="mtx-title">Done.</h2>
      <Section title="Save a moment? (optional)">
        {saved ? (
          <p className="pth-p" data-testid="moment-saved">Saved, on this phone only.</p>
        ) : (
          <>
            <textarea
              className="pth-input area"
              rows={3}
              maxLength={280}
              value={text}
              placeholder="What happened, in your own words"
              onChange={e => setText(e.target.value)}
              data-testid="moment-text"
            />
            <button
              type="button"
              className="pth-btn ghost"
              disabled={!text.trim()}
              onClick={() => { update(s => addMoment(s, text, tool.id, today)); setSaved(true); }}
              data-testid="moment-save"
            >
              Save moment
            </button>
            <p className="pth-small dim">{SAFETY.privacy}</p>
          </>
        )}
      </Section>
      {ability && (
        <AbilityCheck
          ability={ability}
          onAnswer={(st) => { update(s => markAbilityAsked(setAbility(s, ability.id, st, today), ability.id, today)); setAbilityDone(true); }}
        />
      )}
      {tool.note && !state?.notesSeen?.[tool.note] && (
        <button type="button" className="pth-note-card" onClick={() => onNote(tool.note)}>
          <span className="pth-card-kicker">A two-minute read</span>
          <span className="pth-card-title">{getNote(tool.note)?.title}</span>
        </button>
      )}
      <button type="button" className="pth-btn primary wide" onClick={onDone} data-testid="tool-finished">Done</button>
    </div>
  );
}

// ── A note ──────────────────────────────────────────────────────────────────

function NoteView({ note, onSeen }) {
  useEffect(() => { if (note) onSeen(note.id); }, [note?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!note) return null;
  return (
    <div className="mtx-body" data-testid="paths-note" data-note={note.id}>
      <div className="mtx-kicker">Understanding</div>
      <h2 className="mtx-title">{note.title}</h2>
      <p className="pth-p">{note.body}</p>
    </div>
  );
}

// ── This isn't working ──────────────────────────────────────────────────────

function Stuck({ onShorter, onWays, onPractice, onMoments, onPause, onLibrary, onGentle }) {
  const [picked, setPicked] = useState(null);
  return (
    <div className="mtx-body" data-testid="paths-stuck">
      <div className="mtx-kicker">{CALM_MIND.shortName}</div>
      <h2 className="mtx-title">{STUCK.question}</h2>
      <div className="pth-list">
        {STUCK.answers.map(a => (
          <button key={a.id} type="button" className={`pth-row${picked?.id === a.id ? ' on' : ''}`} onClick={() => setPicked(a)} data-answer={a.id}>
            <span className="pth-row-text"><span className="pth-row-title">{a.label}</span></span>
          </button>
        ))}
      </div>
      {picked && (
        <div className="pth-card" data-testid="stuck-reply" data-answer={picked.id}>
          <p className="pth-p">{picked.reply}</p>
          {picked.crisis && <CrisisNote />}
          <div className="pth-chips wrap">
            {picked.id === 'bored' && <><button type="button" className="pth-chip" onClick={onPractice}>Variations</button><button type="button" className="pth-chip" onClick={onWays}>Another way</button></>}
            {picked.id === 'time' && <button type="button" className="pth-chip" onClick={onShorter} data-testid="stuck-shorter">Make 2 minutes my default</button>}
            {picked.id === 'nothing' && <><button type="button" className="pth-chip" onClick={onMoments}>Your moments</button><button type="button" className="pth-chip" onClick={onWays}>Another way</button></>}
            {picked.id === 'heavy' && <><button type="button" className="pth-chip" onClick={onGentle}>Two gentle minutes</button><button type="button" className="pth-chip" onClick={onPause} data-testid="stuck-pause">Pause this Path</button></>}
            {picked.id === 'else' && <button type="button" className="pth-chip" onClick={onLibrary}>Explore Paths</button>}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Path settings ───────────────────────────────────────────────────────────

function PathSettings({ state, update, onPause, onResume, onOwn, onLeave }) {
  if (!state) return null;
  return (
    <div className="mtx-body" data-testid="paths-settings">
      <div className="mtx-kicker">{CALM_MIND.shortName}</div>
      <h2 className="mtx-title">Path settings</h2>

      <Section title="Guidance">
        <div className="pth-chips">
          {GUIDANCE.map(g => (
            <button key={g.id} type="button" aria-pressed={state.guidance === g.id} className={`pth-chip${state.guidance === g.id ? ' on' : ''}`} onClick={() => update(s => ({ ...s, guidance: g.id }))}>{g.name}</button>
          ))}
        </div>
        <p className="pth-small dim">{GUIDANCE.find(g => g.id === state.guidance)?.hint}</p>
      </Section>

      <label className="pth-toggle-row">
        <input type="checkbox" checked={!!state.keepSimple} onChange={e => update(s => ({ ...s, keepSimple: e.target.checked }))} data-testid="keep-simple" />
        <span><strong>{KEEP_SIMPLE.label}.</strong> {KEEP_SIMPLE.hint}</span>
      </label>
      <label className="pth-toggle-row">
        <input type="checkbox" checked={state.bell !== false} onChange={e => update(s => ({ ...s, bell: e.target.checked }))} />
        <span>Bell to start and finish sessions</span>
      </label>

      <div className="pth-list compact">
        <RowButton icon="🌱" title="Your own practice" sub={state.ownPractice ? 'On' : 'When Forge’s guidance feels optional'} onClick={onOwn} testid="settings-own" />
        {state.paused
          ? <RowButton icon="▶" title="Resume this Path" onClick={onResume} testid="settings-resume" />
          : <RowButton icon="⏸" title="Pause this Path" sub="Everything stays exactly as it is" onClick={onPause} testid="settings-pause" />}
        <RowButton icon="↩" title={`Step away from ${CALM_MIND.shortName}`} sub="It leaves Home and Today. Everything is kept." onClick={onLeave} testid="settings-leave" />
      </div>
      <p className="pth-small dim">{SAFETY.privacy}</p>
    </div>
  );
}

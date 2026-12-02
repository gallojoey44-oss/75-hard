import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getTodayStr } from '../../utils/dateUtils';
import TrainingScene from '../training/TrainingScene';
import PathSession from './PathSession';
import ReflectionSession from './ReflectionSession';
import ActivitySession from './ActivitySession';
import PathTool from './PathTool';
import { AVAILABLE_PATHS, LIBRARY_AREAS, getPathSpec } from '../../data/paths';
import {
  STAGES, STAGE_NOTE, STAGE_COPY, AREAS, LIBRARY, GUIDANCE, FEELING_QUESTION, LIKED_LABEL, ABILITY_CHECK, KEEP_SIMPLE,
  DEFAULT_RHYTHM, DAYS, TIMES, RHYTHM_COPY, MAKE_IT_YOURS, planSentence, WELCOME_BACK, STUCK,
  ownPracticeBody, MILESTONE_PROMPTS, LOOK_BACK_PROMPTS, CRISIS_LINE, PRIVACY, NOTE_COPY, REFLECTION_COPY,
  forgeDailyDisclosure, EVERYDAY_OFFER, focusSwitchCopy, PATH_STATUS, notFocusLine, JOURNEY, milestoneLabel, ON_YOUR_OWN,
} from '../../data/paths/framework';
import {
  readPaths, pathState, withPath, freshPathState, beginPath, setFocus, pausePath, resumePath, clearFocus,
  sessionRecord, addSession, updateSession, addToolUse, addMoment, removeMoment, addReflection, removeReflection,
  setAbility, markAbilityAsked, markNoteSeen, recognizedAbilities, stageOf, stageOffer, moveStage, declineStageOffer,
  welcomeBackDue, lastActivity,
  preferredPractice, preferredMinutes, shouldAskFeeling, abilityToAsk, maySuggest, markSuggested,
  firstSessionFor, planVerb, visibleWays, visiblePractices, visibleReasons, visiblePassages, nextPassage,
  getWay, getPractice, getFirstSession, getTool, getAbility, getNote, getPassage, isRhythmDay, practisedOn,
  milestones, startedPathIds,
} from '../../utils/paths';
import { pathThemeStyle } from '../../utils/pathTheme';
import { endLine } from '../../utils/pathSession';
import { forgeDailyMissedDayXP, forgeDailyHabitMissXP } from '../../utils/forgeDailyRate';
import { everydayOpen } from '../../utils/baselineChoice';

/**
 * Paths of Growth — a space of its own, opened from Home or Today.
 *
 * Every screen here works for every Path: it reads the Path's content from its
 * definition and its progress from `profile.paths`, and writes through
 * updatePaths and nowhere else. No habit is ticked, no day record is touched,
 * and no XP is earned or lost. The library opens with nothing chosen.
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

/** Where the person is. With `onOpen`, a tap opens the stage screen, where they choose. */
function StageStrip({ stage, onOpen = null }) {
  const idx = STAGES.findIndex(s => s.id === stage.id);
  const body = (
    <>
      <div className="pth-stage-dots" aria-hidden="true">
        {STAGES.map((s, i) => <span key={s.id} className={`pth-stage-dot${i < idx ? ' past' : i === idx ? ' here' : ''}`} />)}
      </div>
      <div className="pth-stage-name">{stage.name}</div>
      <div className="pth-stage-line">{stage.line}</div>
      {onOpen && <div className="pth-stage-change">{STAGE_COPY.open} ›</div>}
    </>
  );
  return onOpen ? (
    <button type="button" className="pth-stages as-button" data-testid="path-stage" data-stage={stage.id} onClick={onOpen} aria-label={`${STAGE_COPY.title}: ${stage.name}. ${STAGE_COPY.open}`}>
      {body}
    </button>
  ) : (
    <div className="pth-stages" data-testid="path-stage" data-stage={stage.id}>{body}</div>
  );
}

/**
 * A move the person's own answers point to. Forge offers it; only the person
 * makes it. "Not now" keeps them exactly where they are.
 */
function StageOffer({ offer, ownPractice, onMove, onNotNow }) {
  return (
    <div className="pth-card" data-testid="stage-offer" data-stage={offer.id}>
      <div className="pth-card-kicker">{STAGE_COPY.title}</div>
      <div className="pth-card-title">{STAGE_COPY.offerTitle(offer)}</div>
      <p className="pth-small">{offer.line}</p>
      <p className="pth-small dim">{ownPractice && offer.id === STAGES.at(-1).id ? STAGE_COPY.offerOwn : STAGE_COPY.offerWhy}</p>
      <div className="pth-run-actions">
        <button type="button" className="pth-btn ghost" onClick={onNotNow} data-testid="stage-not-now">{STAGE_COPY.notNow}</button>
        <button type="button" className="pth-btn primary" onClick={onMove} data-testid="stage-move">{STAGE_COPY.move(offer)}</button>
      </div>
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
        <button type="button" className="pth-btn ghost" onClick={() => onAnswer('not_yet')} data-testid="ability-not-yet">{ABILITY_CHECK.notYet}</button>
        <button type="button" className="pth-btn primary" onClick={() => onAnswer('yes')} data-testid="ability-yes">{ABILITY_CHECK.yes}</button>
      </div>
      <p className="pth-small dim">{ABILITY_CHECK.footnote}</p>
    </div>
  );
}

const areaName = (id) => AREAS.find(a => a.id === id)?.name || '';
const shortDate = (iso) => {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};
/** A practice is untimed when it is an activity with no set lengths, such as a conversation. */
const isUntimed = (p) => !!p && p.kind === 'activity' && !(p.minutes || []).length;

// ── The space ───────────────────────────────────────────────────────────────

/**
 * `onChooseEveryday`: the host's switch to Everyday, offered by the Forge
 * Daily note. Paths themselves never run an app transition.
 */
export default function PathsSpace({ entry = null, onBack, onNavigate, onChooseEveryday = null }) {
  const { profile, updatePaths, getChallengeMeta, isForgeDaily } = useApp();
  const today = getTodayStr();
  const faithOn = !!profile?.faithEnabled;
  const paths = readPaths(profile);
  const focusSpec = paths.focus ? getPathSpec(paths.focus) : null;
  const focusId = focusSpec && focusSpec.available !== false && pathState(paths, focusSpec.id) ? focusSpec.id : null;

  // The Forge Daily note, once per Forge Daily period: Paths never earn or
  // cost XP, but Forge Daily may be running beside one, and with XP Penalties
  // on its missed days cost XP. The note offers Everyday, where nothing is
  // gained or lost, so a Path is never practiced under deductions nobody
  // chose. Keyed by the period's start, so landing in Forge Daily again later
  // (after a challenge, say) brings the note back once.
  const fdRunning = !!isForgeDaily?.() && profile?.xpPenalties !== false;
  const disclosureSeen = !!profile?.challengeStart && paths.disclosureSeenFor === profile.challengeStart;
  const needsDisclosure = fdRunning && !disclosureSeen;
  const markDisclosed = () => updatePaths(p => ({ ...p, disclosureSeenFor: profile?.challengeStart || null }));

  const LIB = { name: 'library', params: {} };
  const homeOf = (id) => ({ name: 'home', params: { pathId: id } });

  // Where the space opens: the library, or the focus Path's home over it.
  const initial = useMemo(() => {
    if (!focusId || entry?.library) return [LIB];
    const home = homeOf(focusId);
    if (entry?.start) {
      const next = { name: 'session', params: { pathId: focusId, practiceId: entry.start, minutes: entry.minutes } };
      return [LIB, home, needsDisclosure ? { name: 'disclosure', params: { pathId: focusId, next } } : next];
    }
    if (entry?.screen) return [LIB, home, { name: entry.screen, params: { pathId: focusId, ...(entry.params || {}) } }];
    return [LIB, home];
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [stack, setStack] = useState(initial);
  const top = stack[stack.length - 1];
  const rootRef = useRef(null);

  const push = (name, params = {}) => setStack(s => [...s, { name, params }]);
  const pop = () => setStack(s => (s.length > 1 ? s.slice(0, -1) : s));
  const replace = (name, params = {}) => setStack(s => [...s.slice(0, -1), { name, params }]);

  const spec = top.params.pathId ? getPathSpec(top.params.pathId) : null;
  const state = spec ? pathState(paths, spec.id) : null;
  const isFocus = !!spec && focusId === spec.id;

  /** Write one Path's state, and nothing else. */
  const updateFor = (id) => (fn) => updatePaths(p => withPath(p, id, s => fn(s || freshPathState(null, today))));
  const update = spec ? updateFor(spec.id) : () => {};
  /** A screen of this Path, opened over its home (so Back lands somewhere sensible). */
  const fromHome = (name, params = {}) => setStack([LIB, homeOf(spec.id), { name, params: { pathId: spec.id, ...params } }]);
  const go = (name, params = {}) => push(name, { pathId: spec?.id, ...params });

  useEffect(() => { rootRef.current?.scrollTo?.(0, 0); }, [top]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onBack?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);

  function goSession(params) {
    const next = { name: 'session', params };
    if (needsDisclosure) push('disclosure', { pathId: params.pathId, next });
    else push('session', params);
  }

  /** Start a Path with one of its first experiences (or straight to its tools). */
  function startFirst(id, wayId, focus) {
    updatePaths(p => beginPath(p, id, wayId, today, { focus }));
    const s = getPathSpec(id);
    const fs = firstSessionFor(s, wayId);
    const base = [LIB, homeOf(id)];
    if (!fs) { setStack([...base, { name: 'tools', params: { pathId: id } }]); return; }
    const next = { name: 'session', params: { pathId: id, first: fs.id, way: wayId } };
    setStack([...base, needsDisclosure ? { name: 'disclosure', params: { pathId: id, next } } : next]);
  }

  /** From a Path's page. Another Path in focus? Ask, and carry on either way. */
  function requestStart(id, wayId) {
    if (focusId && focusId !== id) push('switch', { pathId: id, wayId, mode: 'start' });
    else startFirst(id, wayId, true);
  }

  function finishSession(id, practice, fs, result, wayId) {
    const st = pathState(paths, id) || freshPathState(fs?.way || null, today);
    const rec = sessionRecord({
      practiceId: practice.id,
      kind: practice.kind,
      way: wayId || st.way || fs?.way || null,
      minutes: result.minutes,
      seconds: result.seconds,
      completed: result.completed,
      first: !!fs,
      offApp: !!result.offApp,
      stayedPast: !!result.stayedPast,
      passageId: result.passageId || null,
      today,
    });
    const ask = !result.offApp && shouldAskFeeling(addSession(st, rec));
    updatePaths(p => withPath(p, id, s => addSession(s || st, rec)));
    replace('after', { pathId: id, sessionId: rec.id, ask, first: !!fs, practiceId: practice.id, way: rec.way, offApp: !!result.offApp });
  }

  // ── Screens ──────────────────────────────────────────────────────────────

  const screen = (() => {
    if (top.name !== 'library' && !spec) return null;
    switch (top.name) {
      case 'library': return (
        <Library
          paths={paths}
          focusId={focusId}
          onOpen={(id) => (pathState(paths, id) ? push('home', { pathId: id }) : push('path', { pathId: id }))}
        />
      );

      case 'path': return (
        <PathPage
          spec={spec}
          state={state}
          isFocus={isFocus}
          faithOn={faithOn}
          onTry={(wayId) => requestStart(spec.id, wayId)}
          onOpenHome={() => setStack([LIB, homeOf(spec.id)])}
        />
      );

      case 'switch': {
        const current = getPathSpec(focusId);
        if (!current) return null;
        const copy = focusSwitchCopy(spec, current);
        const starting = top.params.mode === 'start';
        return (
          <div className="mtx-body" data-testid="focus-switch">
            <div className="mtx-kicker">{LIBRARY.title}</div>
            <h2 className="mtx-title">{copy.title}</h2>
            <p className="mtx-lead">{copy.body}</p>
            <div className="pth-after-actions">
              <button
                type="button"
                className="pth-btn primary wide"
                data-testid="switch-confirm"
                onClick={() => (starting ? startFirst(spec.id, top.params.wayId, true) : (updatePaths(p => setFocus(p, spec.id)), pop()))}
              >
                {copy.confirm}
              </button>
              <button
                type="button"
                className="pth-btn ghost wide"
                data-testid="switch-keep"
                onClick={() => (starting ? startFirst(spec.id, top.params.wayId, false) : pop())}
              >
                {starting ? copy.keep : copy.cancel}
              </button>
            </div>
          </div>
        );
      }

      case 'disclosure': {
        const next = () => replace(top.params.next.name, top.params.next.params);
        const open = onChooseEveryday ? everydayOpen(profile) : { ok: false, reason: 'unavailable' };
        return (
          <div className="mtx-body" data-testid="fd-disclosure">
            <div className="mtx-kicker">Before you start</div>
            <h2 className="mtx-title">{spec.shortName} and Forge Daily</h2>
            <p className="mtx-lead">{forgeDailyDisclosure(forgeDailyMissedDayXP(getChallengeMeta?.()))}</p>
            {open.ok ? (
              <>
                <p className="pth-p" data-testid="everyday-offer">{EVERYDAY_OFFER.body}</p>
                <div className="pth-choice" data-testid="keep-means">
                  <span className="pth-choice-title">{EVERYDAY_OFFER.keep}</span>
                  <ul>{EVERYDAY_OFFER.keepPoints(forgeDailyMissedDayXP(getChallengeMeta?.()), forgeDailyHabitMissXP(getChallengeMeta?.())).map(t => <li key={t}>{t}</li>)}</ul>
                </div>
                <div className="pth-choice highlighted" data-testid="switch-means">
                  <span className="pth-choice-title">{EVERYDAY_OFFER.switch}</span>
                  <ul>{EVERYDAY_OFFER.switchPoints.map(t => <li key={t}>{t}</li>)}</ul>
                </div>
                <div className="pth-run-actions">
                  <button type="button" className="pth-btn ghost" data-testid="fd-keep" onClick={() => { markDisclosed(); next(); }}>
                    {EVERYDAY_OFFER.keep}
                  </button>
                  <button
                    type="button"
                    className="pth-btn primary"
                    data-testid="fd-switch-everyday"
                    onClick={() => { if (onChooseEveryday?.()) { markDisclosed(); next(); } }}
                  >
                    {EVERYDAY_OFFER.switch}
                  </button>
                </div>
              </>
            ) : (
              <>
                {open.reason === 'support' && <p className="pth-p" data-testid="everyday-after-support">{EVERYDAY_OFFER.support(profile?.supportChallenge?.name)}</p>}
                <div className="pth-run-actions">
                  <button type="button" className="pth-btn primary" data-testid="fd-keep" onClick={() => { markDisclosed(); next(); }}>
                    {EVERYDAY_OFFER.ok}
                  </button>
                </div>
              </>
            )}
          </div>
        );
      }

      case 'session': {
        const fs = top.params.first ? getFirstSession(spec, top.params.first) : null;
        const practice = getPractice(spec, fs ? fs.practiceId : top.params.practiceId);
        if (!practice) return null;
        const defaults = {
          minutes: top.params.minutes || (fs ? fs.minutes : preferredMinutes(spec, state, practice.id)),
          guidance: state?.guidance || 'full',
          bell: state?.bell !== false,
        };
        const key = `${spec.id}:${top.params.first || top.params.practiceId}:${top.params.passageId || ''}:${stack.length}`;
        const onPrefs = (p) => update(s => ({
          ...s,
          bell: p.bell,
          ...(fs || !p.guidance ? {} : { guidance: p.guidance }),
          // "Lighter for a while" lasts until a different length is chosen.
          ...(s.minutesOverride && p.minutes !== s.minutesOverride ? { minutesOverride: null } : {}),
        }));
        const onFinish = (r) => finishSession(spec.id, practice, fs, r, top.params.way);
        if (practice.kind === 'reflection') {
          const passage = practice.usesPassage
            ? (getPassage(spec, top.params.passageId || fs?.passageId) || nextPassage(spec, state, faithOn, practice.usesPassage === 'faith'))
            : null;
          return (
            <ReflectionSession
              key={key}
              practice={practice}
              first={fs}
              passage={passage}
              defaults={defaults}
              onCancel={pop}
              onPrefs={onPrefs}
              onFinish={onFinish}
              onOtherPassage={() => replace('passages', { pathId: spec.id, practiceId: practice.id, minutes: top.params.minutes })}
            />
          );
        }
        if (practice.kind === 'activity') {
          return <ActivitySession key={key} practice={practice} first={fs} defaults={defaults} onCancel={pop} onPrefs={onPrefs} onFinish={onFinish} />;
        }
        return (
          <PathSession
            key={key}
            practice={practice}
            first={fs}
            autostart={!!top.params.autostart}
            defaults={defaults}
            onCancel={pop}
            onPrefs={onPrefs}
            onFinish={onFinish}
          />
        );
      }

      case 'passages': {
        const practice = getPractice(spec, top.params.practiceId);
        if (!practice) return null;
        const list = visiblePassages(spec, faithOn, practice.usesPassage === 'faith');
        return (
          <div className="mtx-body" data-testid="paths-passages">
            <div className="mtx-kicker">{practice.name}</div>
            <h2 className="mtx-title">Choose a passage</h2>
            <div className="pth-list">
              {list.map(p => (
                <RowButton
                  key={p.id}
                  title={p.theme}
                  sub={`${p.author}${p.retold ? ` · ${REFLECTION_COPY.retold}` : ''}${state?.passagesRead?.[p.id] ? ' · read before' : ''}`}
                  testid={`passage-${p.id}`}
                  onClick={() => replace('session', { pathId: spec.id, practiceId: practice.id, passageId: p.id, minutes: top.params.minutes })}
                />
              ))}
            </div>
          </div>
        );
      }

      case 'after': return (
        <AfterPractice
          key={top.params.sessionId}
          spec={spec}
          params={top.params}
          state={state}
          today={today}
          update={update}
          onSetup={() => replace('setup', { pathId: spec.id })}
          onDone={() => setStack([LIB, homeOf(spec.id)])}
          goFromHome={fromHome}
          onTryWay={(wayId) => { updatePaths(p => withPath(p, spec.id, s => ({ ...s, way: wayId }))); const fs = firstSessionFor(spec, wayId); setStack([LIB, homeOf(spec.id)]); if (fs) goSession({ pathId: spec.id, first: fs.id, way: wayId }); }}
        />
      );

      case 'setup': return (
        <MakeItYours
          spec={spec}
          state={state}
          faithOn={faithOn}
          onSave={(patch) => { update(s => ({ ...s, ...patch, setupDone: true })); setStack([LIB, homeOf(spec.id)]); }}
          onSkip={() => { update(s => ({ ...s, setupDone: true })); setStack([LIB, homeOf(spec.id)]); }}
        />
      );

      case 'home':
        if (!state) return <PathPage spec={spec} state={null} isFocus={false} faithOn={faithOn} onTry={(wayId) => requestStart(spec.id, wayId)} onOpenHome={() => {}} />;
        return (
          <PathHome
            spec={spec}
            state={state}
            isFocus={isFocus}
            hasFocus={!!focusId}
            today={today}
            faithOn={faithOn}
            update={update}
            onStart={(practiceId, extra = {}) => goSession({ pathId: spec.id, practiceId, ...extra })}
            go={go}
            onResume={() => updatePaths(p => resumePath(p, spec.id))}
            onFocus={() => (focusId && focusId !== spec.id ? go('switch', { mode: 'focus' }) : updatePaths(p => setFocus(p, spec.id)))}
          />
        );

      case 'practices': return (
        <div className="mtx-body" data-testid="paths-practices">
          <div className="mtx-kicker">{spec.shortName}</div>
          <h2 className="mtx-title">{top.params.way ? `${getWay(spec, top.params.way)?.name} practices` : 'Practices'}</h2>
          <p className="mtx-lead">Every practice can build every ability. Stay with one for as long as you like it.</p>
          <div className="pth-list">
            {visiblePractices(spec, faithOn).filter(p => !top.params.way || p.ways.includes(top.params.way)).map(p => (
              <RowButton
                key={p.id}
                thumb={<TrainingScene scene={p.scene} still />}
                title={p.name}
                sub={p.tag}
                testid={`practice-${p.id}`}
                onClick={() => go('practice', { id: p.id })}
              />
            ))}
          </div>
        </div>
      );

      case 'practice': {
        const p = getPractice(spec, top.params.id);
        if (!p) return null;
        return (
          <PracticeDetail
            spec={spec}
            practice={p}
            state={state}
            onStart={() => goSession({ pathId: spec.id, practiceId: p.id })}
            onPassages={() => go('passages', { practiceId: p.id })}
            onNote={(id) => go('note', { id })}
          />
        );
      }

      case 'ways': return (
        <div className="mtx-body" data-testid="paths-ways">
          <div className="mtx-kicker">{spec.shortName}</div>
          <h2 className="mtx-title">Ways to practice</h2>
          <p className="mtx-lead">Switch any time and lose nothing. No way ranks above another.</p>
          <div className="pth-list">
            {visibleWays(spec, faithOn).map(w => (
              <RowButton
                key={w.id}
                icon={w.icon}
                title={w.name}
                sub={`For people who ${w.suits}${state?.way === w.id ? ' · your way now' : ''}`}
                testid={`way-${w.id}`}
                onClick={() => {
                  update(s => ({ ...s, way: w.id }));
                  if (!(w.practices || []).length) { replace('tools', { pathId: spec.id }); return; }
                  replace('practices', { pathId: spec.id, way: w.id });
                }}
              />
            ))}
          </div>
        </div>
      );

      case 'tools': return (
        <div className="mtx-body" data-testid="paths-tools">
          <div className="mtx-kicker">{spec.shortName}</div>
          <h2 className="mtx-title">Everyday tools</h2>
          <p className="mtx-lead">For real moments, not sessions. You can use only these and still follow the whole Path.</p>
          <div className="pth-list">
            {spec.tools.map(t => (
              <RowButton key={t.id} icon={t.icon} title={t.name} sub={`${t.when} · ${t.time}`} testid={`tool-${t.id}`} onClick={() => go('tool', { id: t.id })} />
            ))}
          </div>
        </div>
      );

      case 'tool': {
        const t = getTool(spec, top.params.id);
        if (!t) return null;
        return (
          <PathTool
            key={t.id}
            tool={t}
            care={spec.toolCare}
            onClose={pop}
            onDone={() => { update(s => addToolUse(s, t.id, today)); replace('toolDone', { pathId: spec.id, id: t.id }); }}
          />
        );
      }

      case 'toolDone': return (
        <ToolDone spec={spec} tool={getTool(spec, top.params.id)} state={state} today={today} update={update} onNote={(id) => go('note', { id })} onDone={pop} />
      );

      case 'stage': {
        const here = stageOf(spec, state);
        return (
          <div className="mtx-body" data-testid="paths-stage-choice" data-stage={here.id}>
            <div className="mtx-kicker">{spec.shortName}</div>
            <h2 className="mtx-title">{STAGE_COPY.title}</h2>
            <p className="mtx-lead">{STAGE_COPY.lead}</p>
            <div className="pth-list">
              {STAGES.map(st => (
                <div key={st.id} className={`pth-card${st.id === here.id ? ' primary' : ''}`} data-testid={`stage-${st.id}`} data-here={st.id === here.id ? 'yes' : 'no'}>
                  <div className="pth-card-title">{st.name}</div>
                  <p className="pth-small">{st.line}</p>
                  {st.id === here.id ? (
                    <p className="pth-small dim">{STAGE_COPY.here}</p>
                  ) : (
                    <button type="button" className="pth-btn ghost" onClick={() => { update(s => moveStage(spec, s, st.id, today)); pop(); }} data-testid={`stage-move-${st.id}`}>
                      {STAGE_COPY.move(st)}
                    </button>
                  )}
                </div>
              ))}
            </div>
            <p className="pth-small dim">{STAGE_NOTE}</p>
          </div>
        );
      }

      case 'abilities': return (
        <div className="mtx-body" data-testid="paths-abilities">
          <div className="mtx-kicker">{spec.shortName}</div>
          <h2 className="mtx-title">Abilities</h2>
          <p className="mtx-lead">What actually changes in ordinary moments. You recognize each one for yourself, in any order. Any way of practicing builds every one.</p>
          {STAGES.map(st => (
            <Section key={st.id} title={st.name}>
              <div className="pth-list">
                {spec.abilities.filter(a => a.stage === st.id).map(a => {
                  const status = state?.abilities?.[a.id]?.status;
                  return (
                    <RowButton
                      key={a.id}
                      icon={status === 'yes' ? '✓' : '○'}
                      title={a.name}
                      sub={status === 'yes' ? 'You can do this now' : a.daily}
                      testid={`ability-${a.id}`}
                      onClick={() => go('ability', { id: a.id })}
                    />
                  );
                })}
              </div>
            </Section>
          ))}
        </div>
      );

      case 'ability': {
        const a = getAbility(spec, top.params.id);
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
                <button type="button" className="pth-link" onClick={() => update(s => setAbility(spec, s, a.id, null, today))}>Change my answer</button>
              </div>
            ) : (
              <AbilityCheck ability={a} onAnswer={(st) => update(s => setAbility(spec, s, a.id, st, today))} />
            )}
          </div>
        );
      }

      case 'notes': return (
        <div className="mtx-body" data-testid="paths-notes">
          <div className="mtx-kicker">{spec.shortName}</div>
          <h2 className="mtx-title">Understanding</h2>
          <p className="mtx-lead">Short reads on why these practices can help, and how strong the evidence is.</p>
          <div className="pth-list">
            {spec.notes.map(n => (
              <RowButton key={n.id} title={n.title} sub={state?.notesSeen?.[n.id] ? 'Read' : 'Two-minute read'} testid={`note-${n.id}`} onClick={() => go('note', { id: n.id })} />
            ))}
          </div>
        </div>
      );

      case 'note': return <NoteView note={getNote(spec, top.params.id)} onSeen={(id) => update(s => markNoteSeen(s, id, today))} />;

      case 'stuck': {
        const practice = preferredPractice(spec, state, faithOn);
        return (
          <Stuck
            spec={spec}
            onShorter={() => { update(s => ({ ...s, minutesOverride: 2 })); setStack([LIB, homeOf(spec.id)]); }}
            onWays={() => replace('ways', { pathId: spec.id })}
            onPractice={() => replace('practice', { pathId: spec.id, id: practice.id })}
            onJourney={() => replace('journey', { pathId: spec.id })}
            onPause={() => { updatePaths(p => pausePath(p, spec.id, today)); setStack([LIB, homeOf(spec.id)]); }}
            onLibrary={() => setStack([LIB])}
            onGentle={() => { setStack([LIB, homeOf(spec.id)]); goSession({ pathId: spec.id, practiceId: practice.id, minutes: isUntimed(practice) ? undefined : 2 }); }}
          />
        );
      }

      case 'moments':
      case 'journey': return <Journey spec={spec} state={state} today={today} update={update} go={go} />;

      case 'reflect': return (
        <Reflect params={top.params} onSave={(text) => { update(s => addReflection(s, { key: top.params.key, prompt: top.params.prompt, text, today })); pop(); }} />
      );

      case 'onYourOwn': return (
        <div className="mtx-body" data-testid="paths-on-your-own">
          <div className="mtx-kicker">{spec.shortName}</div>
          <h2 className="mtx-title">{ON_YOUR_OWN.title}</h2>
          <p className="mtx-lead">{ON_YOUR_OWN.lead}</p>
          <Section title={ON_YOUR_OWN.pick}>
            <div className="pth-list">
              {visiblePractices(spec, faithOn).map(p => (
                <RowButton
                  key={p.id}
                  thumb={<TrainingScene scene={p.scene} still />}
                  title={p.name}
                  testid={`own-${p.id}`}
                  onClick={() => finishSession(spec.id, p, null, { minutes: 0, seconds: 0, completed: true, offApp: true }, state?.way)}
                />
              ))}
            </div>
          </Section>
        </div>
      );

      case 'settings': return (
        <PathSettings
          spec={spec}
          state={state}
          isFocus={isFocus}
          update={update}
          onPause={() => { updatePaths(p => pausePath(p, spec.id, today)); setStack([LIB, homeOf(spec.id)]); }}
          onResume={() => updatePaths(p => resumePath(p, spec.id))}
          onOwn={() => go('own')}
          onFocus={() => (focusId && focusId !== spec.id ? go('switch', { mode: 'focus' }) : updatePaths(p => setFocus(p, spec.id)))}
          onLeave={() => { updatePaths(p => clearFocus(p)); setStack([LIB]); }}
        />
      );

      case 'own': return (
        <div className="mtx-body" data-testid="paths-own">
          <div className="mtx-kicker">Your own practice</div>
          <h2 className="mtx-title">{spec.shortName}</h2>
          <p className="mtx-lead">{ownPracticeBody(spec)}</p>
          {state?.ownPractice ? (
            <button type="button" className="pth-btn ghost wide" onClick={() => { update(s => ({ ...s, ownPractice: false })); setStack([LIB, homeOf(spec.id)]); }}>
              Bring back the guidance
            </button>
          ) : (
            <button type="button" className="pth-btn primary wide" data-testid="own-confirm" onClick={() => { update(s => ({ ...s, ownPractice: true, ownPracticeOn: s.ownPracticeOn || today })); setStack([LIB, homeOf(spec.id)]); }}>
              Switch to my own practice
            </button>
          )}
        </div>
      );

      case 'safety': return (
        <div className="mtx-body" data-testid="paths-safety">
          <div className="mtx-kicker">{spec.shortName}</div>
          <h2 className="mtx-title">Safety</h2>
          <p className="mtx-lead">{spec.safety.practice}</p>
          <Section title="Practice alongside support"><p className="pth-p">{spec.safety.support}</p></Section>
          <Section title="When to stop"><p className="pth-p">{spec.safety.stop}</p></Section>
          {(spec.safety.specific || []).length > 0 && (
            <Section title={spec.safety.specificTitle || 'Care'}>
              <ul className="mtx-prompts">{spec.safety.specific.map((b, i) => <li key={i}>{b}</li>)}</ul>
            </Section>
          )}
          <CrisisNote />
          <p className="pth-small dim">{PRIVACY}</p>
        </div>
      );

      default: return null;
    }
  })();

  const title = top.name === 'library' ? LIBRARY.title : spec?.shortName || LIBRARY.title;
  return (
    <div
      ref={rootRef}
      className={`mtx pth${top.name === 'session' ? ' in-session' : ''}`}
      style={pathThemeStyle(spec)}
      role="dialog"
      aria-modal="true"
      aria-label={LIBRARY.title}
      data-testid="paths-space"
      data-screen={top.name}
      data-path={spec?.id || ''}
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

// ── The library ─────────────────────────────────────────────────────────────

function Library({ paths, focusId, onOpen }) {
  const [area, setArea] = useState('all');
  const list = AVAILABLE_PATHS.filter(p => area === 'all' || p.area === area);
  const chips = [{ id: 'all', name: LIBRARY.all }, ...LIBRARY_AREAS];
  return (
    <div className="mtx-body" data-testid="paths-library">
      <div className="mtx-kicker">{LIBRARY.title}</div>
      <h2 className="mtx-title">{LIBRARY.growQuestion}</h2>
      <p className="mtx-lead">{LIBRARY.lead}</p>
      {LIBRARY_AREAS.length > 1 && (
        <div className="pth-chips wrap" role="radiogroup" aria-label="Areas of life" data-testid="library-areas">
          {chips.map(a => (
            <button key={a.id} type="button" role="radio" aria-checked={area === a.id} className={`pth-chip${area === a.id ? ' on' : ''}`} onClick={() => setArea(a.id)} data-area={a.id}>
              {a.name}
            </button>
          ))}
        </div>
      )}
      <div className="pth-lib">
        {list.map(p => {
          const st = pathState(paths, p.id);
          const status = !st ? null : focusId === p.id ? 'focus' : st.paused ? 'paused' : 'kept';
          return (
            <button key={p.id} type="button" className="pth-lib-card" style={pathThemeStyle(p)} onClick={() => onOpen(p.id)} data-testid={`library-${p.id}`} data-status={status || 'new'}>
              <span className="pth-lib-scene" aria-hidden="true"><TrainingScene scene={p.scene} still /></span>
              <span className="pth-lib-text">
                <span className="pth-lib-area">{areaName(p.area)}</span>
                <span className="pth-lib-name"><span aria-hidden="true">{p.emoji}</span> {p.name}</span>
                <span className="pth-lib-promise">{p.promise}</span>
                <span className="pth-lib-meta">{status ? PATH_STATUS[status] : p.time}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── A Path's page ───────────────────────────────────────────────────────────

function PathPage({ spec, state, isFocus, faithOn, onTry, onOpenHome }) {
  const [forYou, setForYou] = useState(false);
  const ways = visibleWays(spec, faithOn);
  const tries = ways.filter(w => w.first);
  const everyday = ways.find(w => !w.first && !(w.practices || []).length);
  return (
    <div className="mtx-body" data-testid="path-page" data-path={spec.id}>
      <div className="mtx-hero">
        <TrainingScene scene={spec.scene} />
        <div className="mtx-hero-text">
          <div className="mtx-hero-sub">{areaName(spec.area)}</div>
          <h2 className="mtx-hero-name">{spec.name}</h2>
        </div>
      </div>
      <p className="pth-promise">{spec.promise}</p>
      <Section title="Skills this Path helps you practice">
        <ul className="pth-skills">{spec.skills.map(s => <li key={s}>{s}</li>)}</ul>
      </Section>
      <Section title="How it works"><p className="pth-p">{spec.howItWorks}</p></Section>
      <p className="pth-honest">{spec.honest}</p>

      {state ? (
        <div className="pth-card" data-testid="path-started">
          <div className="pth-card-kicker">{isFocus ? PATH_STATUS.focus : state.paused ? PATH_STATUS.paused : PATH_STATUS.kept}</div>
          <button type="button" className="pth-btn primary wide" onClick={onOpenHome} data-testid="path-continue">Open {spec.shortName}</button>
        </div>
      ) : (
        <Section title="How would you like to start?">
          <div className="pth-tries">
            {tries.map(w => (
              <button key={w.id} type="button" className="pth-btn primary wide" onClick={() => onTry(w.id)} data-testid={`try-${w.id}`}>
                {w.tryLabel}
              </button>
            ))}
            {everyday && (
              <button type="button" className="pth-link center" onClick={() => onTry(everyday.id)} data-testid="try-everyday">{everyday.tryLabel}</button>
            )}
          </div>
        </Section>
      )}

      <button type="button" className="pth-disclose" aria-expanded={forYou} onClick={() => setForYou(v => !v)} data-testid="for-you-toggle">
        Is this for you? <span aria-hidden="true">{forYou ? '▴' : '▾'}</span>
      </button>
      {forYou && <p className="pth-p" data-testid="for-you">{spec.forYou}</p>}
    </div>
  );
}

// ── After a practice ────────────────────────────────────────────────────────

function AfterPractice({ spec, params, state, today, update, onSetup, onDone, goFromHome, onTryWay }) {
  const session = state?.sessions?.find(s => s.id === params.sessionId) || null;
  const practice = getPractice(spec, params.practiceId);
  const [feeling, setFeeling] = useState(null);
  const [asked, setAsked] = useState(!params.ask);
  const [abilityDone, setAbilityDone] = useState(false);
  const [suggested] = useState(() => params.first || maySuggest(state, today));
  const [note, setNote] = useState('');
  const [noteSaved, setNoteSaved] = useState(false);
  const liked = !!session?.liked;

  // Mark the question as asked as soon as it is shown, so it is never asked
  // twice in a row whether it is answered or skipped.
  useEffect(() => {
    if (params.ask) update(s => updateSession(s, params.sessionId, { asked: true }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const canOffer = suggested && !state?.keepSimple && !state?.ownPractice;
  const actionsFor = (f) => {
    const list = (params.first && f.firstActions) ? f.firstActions : (f.actions || []);
    return list.filter(a => (!a.unlessWay || a.unlessWay !== params.way) && (!a.onlyWay || a.onlyWay === params.way));
  };

  function answer(f) {
    setFeeling(f);
    setAsked(true);
    update(s => {
      let next = updateSession(s, params.sessionId, { feeling: f.id });
      if (canOffer && !params.first && actionsFor(f).length) next = markSuggested(next, today);
      return next;
    });
  }

  function act(a) {
    const [kind, ref] = String(a.to).split(':');
    if (a.to === 'ways') return goFromHome('ways');
    if (a.to === 'tools') return goFromHome('tools');
    if (a.to === 'variations') return goFromHome('practice', { id: params.practiceId });
    if (kind === 'tool') return goFromHome('tool', { id: ref });
    if (kind === 'practice') return goFromHome('practice', { id: ref });
    if (kind === 'way') return onTryWay(ref);
    return null;
  }

  const trigger = params.offApp ? 'session:offApp' : liked ? 'session:liked' : feeling?.id ? `feeling:${feeling.id}` : null;
  const abilityId = asked && !abilityDone && trigger ? abilityToAsk(spec, state, trigger, today) : null;
  const ability = abilityId ? getAbility(spec, abilityId) : null;
  // Leaving without answering is fine, and counts as asked: the question waits
  // its usual week instead of returning after every practice.
  const leaveUnanswered = () => { if (ability) update(s => markAbilityAsked(s, ability.id, today)); };
  const firstNote = params.first && practice?.notes?.[0] && !state?.notesSeen?.[practice.notes[0]] ? getNote(spec, practice.notes[0]) : null;
  const actions = feeling && !feeling.skipped && canOffer ? actionsFor(feeling) : [];

  return (
    <div className="mtx-body" data-testid="session-after" data-path={spec.id}>
      <div className="mtx-kicker">{practice?.name}</div>
      <p className="pth-after-line">{params.offApp ? 'Noted. Practicing on your own is the whole idea.' : endLine(practice)}</p>

      <button
        type="button"
        className={`pth-like${liked ? ' on' : ''}`}
        aria-pressed={liked}
        data-testid="session-liked"
        onClick={() => update(s => updateSession(s, params.sessionId, { liked: !liked }))}
      >
        <span aria-hidden="true">{liked ? '♥' : '♡'}</span> {LIKED_LABEL}
      </button>

      {practice?.afterPrompt && (
        <div className="pth-card" data-testid="after-note">
          <div className="pth-card-title">{practice.afterPrompt}</div>
          {noteSaved ? (
            <p className="pth-p" data-testid="after-note-saved">Saved, on this phone only. It’s in your journey.</p>
          ) : (
            <>
              <textarea className="pth-input area" rows={3} maxLength={1200} value={note} onChange={e => setNote(e.target.value)} data-testid="after-note-text" aria-label={practice.afterPrompt} />
              <button
                type="button"
                className="pth-btn ghost"
                disabled={!note.trim()}
                onClick={() => { update(s => addReflection(s, { key: `session:${params.sessionId}`, prompt: practice.afterPrompt, text: note, today })); setNoteSaved(true); }}
                data-testid="after-note-save"
              >
                Save note
              </button>
              <p className="pth-small dim">Optional. {PRIVACY}</p>
            </>
          )}
        </div>
      )}

      {params.ask && !feeling && (
        <div className="pth-card" data-testid="feeling-question">
          <div className="pth-card-title">{FEELING_QUESTION}</div>
          <div className="pth-chips wrap">
            {spec.feelings.map(f => (
              <button key={f.id} type="button" className="pth-chip" onClick={() => answer(f)} data-feeling={f.id}>{f.label}</button>
            ))}
          </div>
          <button type="button" className="pth-link" onClick={() => { setAsked(true); setFeeling({ id: null, skipped: true }); }} data-testid="feeling-skip">Skip</button>
        </div>
      )}

      {feeling && !feeling.skipped && (
        <div className="pth-card" data-testid="feeling-reply" data-feeling={feeling.id}>
          <p className="pth-p">{feeling.reply}</p>
          {canOffer && feeling.offerText && <p className="pth-small">{feeling.offerText}</p>}
          {actions.length > 0 && (
            <div className="pth-chips wrap">
              {actions.map(a => <button key={a.to} type="button" className="pth-chip" onClick={() => act(a)} data-to={a.to}>{a.label}</button>)}
            </div>
          )}
          {feeling.note && getNote(spec, feeling.note) && (
            <button type="button" className="pth-link" onClick={() => goFromHome('note', { id: feeling.note })}>{getNote(spec, feeling.note).title}</button>
          )}
        </div>
      )}

      {ability && (
        <AbilityCheck
          ability={ability}
          onAnswer={(st) => { update(s => markAbilityAsked(setAbility(spec, s, ability.id, st, today), ability.id, today)); setAbilityDone(true); }}
        />
      )}

      {firstNote && (
        <button type="button" className="pth-note-card" onClick={() => goFromHome('note', { id: firstNote.id })} data-testid="first-note">
          <span className="pth-card-kicker">A two-minute read</span>
          <span className="pth-card-title">{firstNote.title}</span>
        </button>
      )}

      <div className="pth-after-actions">
        {params.first && !state?.setupDone ? (
          <>
            <button type="button" className="pth-btn primary wide" onClick={() => { leaveUnanswered(); onSetup(); }} data-testid="after-setup">{MAKE_IT_YOURS.title}</button>
            <button type="button" className="pth-btn ghost wide" onClick={() => { leaveUnanswered(); onDone(); }} data-testid="after-done">Not now</button>
          </>
        ) : (
          <button type="button" className="pth-btn primary wide" onClick={() => { leaveUnanswered(); onDone(); }} data-testid="after-done">Done</button>
        )}
      </div>
    </div>
  );
}

// ── Make it yours ───────────────────────────────────────────────────────────

function MakeItYours({ spec, state, faithOn, onSave, onSkip }) {
  const rhythmSpec = spec.rhythm || DEFAULT_RHYTHM;
  const way = getWay(spec, state?.way);
  const untimed = !!way?.untimed;
  const anchors = spec.plan?.anchors || [];
  const places = spec.plan?.places || [];
  const minuteOptions = spec.plan?.minutes || [5, 10];
  const [reasons, setReasons] = useState(state?.reasons || []);
  const [freq, setFreq] = useState(state?.rhythm?.freq || null);
  const [days, setDays] = useState(state?.rhythm?.days || []);
  const [time, setTime] = useState(state?.rhythm?.time || null);
  const [anchor, setAnchor] = useState(state?.plan?.anchor ?? (anchors[0] || ''));
  const [place, setPlace] = useState(state?.plan?.place ?? (places[0] || ''));
  const [minutes, setMinutes] = useState(state?.plan?.minutes || minuteOptions[1] || minuteOptions[0]);
  const verb = planVerb(spec, state?.way);
  const toggle = (list, set, id) => set(list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
  const sentence = planSentence({ anchor, place, verb, minutes, untimed });
  return (
    <div className="mtx-body" data-testid="make-it-yours">
      <div className="mtx-kicker">{MAKE_IT_YOURS.title}</div>
      <h2 className="mtx-title">{spec.shortName}, your way</h2>

      <Section title={MAKE_IT_YOURS.reasonsQ(spec)}>
        <div className="pth-chips wrap">
          {visibleReasons(spec, faithOn).map(r => (
            <button key={r.id} type="button" aria-pressed={reasons.includes(r.id)} className={`pth-chip${reasons.includes(r.id) ? ' on' : ''}`} onClick={() => toggle(reasons, setReasons, r.id)} data-reason={r.id}>
              {r.label}
            </button>
          ))}
        </div>
      </Section>

      <Section title={rhythmSpec.question}>
        <div className="pth-chips wrap">
          {rhythmSpec.options.map(f => (
            <button key={f.id} type="button" aria-pressed={freq === f.id} className={`pth-chip${freq === f.id ? ' on' : ''}`} onClick={() => setFreq(f.id)} data-rhythm={f.id}>
              {f.label}
            </button>
          ))}
        </div>
        <p className="pth-small dim">{rhythmSpec.hint}</p>
        <div className="pth-field-label">{RHYTHM_COPY.daysQuestion}</div>
        <div className="pth-chips wrap" data-testid="rhythm-days">
          {DAYS.map(d => (
            <button key={d.id} type="button" aria-pressed={days.includes(d.id)} className={`pth-chip small${days.includes(d.id) ? ' on' : ''}`} onClick={() => toggle(days, setDays, d.id)} data-day={d.id}>
              {d.label}
            </button>
          ))}
        </div>
        <div className="pth-field-label">{RHYTHM_COPY.timeQuestion}</div>
        <div className="pth-chips wrap">
          {TIMES.map(t => (
            <button key={t.id} type="button" aria-pressed={time === t.id} className={`pth-chip${time === t.id ? ' on' : ''}`} onClick={() => setTime(time === t.id ? null : t.id)} data-time={t.id}>
              {t.label}
            </button>
          ))}
        </div>
      </Section>

      <Section title={MAKE_IT_YOURS.planQ}>
        <label className="pth-input-label" htmlFor="pth-anchor">After</label>
        <input id="pth-anchor" className="pth-input" value={anchor} maxLength={60} onChange={e => setAnchor(e.target.value)} />
        <div className="pth-chips wrap small">
          {anchors.map(a => <button key={a} type="button" className="pth-chip" onClick={() => setAnchor(a)}>{a}</button>)}
        </div>
        <label className="pth-input-label" htmlFor="pth-place">Where</label>
        <input id="pth-place" className="pth-input" value={place} maxLength={60} onChange={e => setPlace(e.target.value)} />
        <div className="pth-chips wrap small">
          {places.map(a => <button key={a} type="button" className="pth-chip" onClick={() => setPlace(a)}>{a}</button>)}
        </div>
        {!untimed && (
          <>
            <div className="pth-input-label">I’ll {verb} for</div>
            <div className="pth-chips wrap">
              {minuteOptions.map(m => (
                <button key={m} type="button" aria-pressed={minutes === m} className={`pth-chip${minutes === m ? ' on' : ''}`} onClick={() => setMinutes(m)}>{m} min</button>
              ))}
            </div>
          </>
        )}
        <p className="pth-plan" data-testid="plan-sentence">{sentence}</p>
      </Section>

      <p className="pth-small dim">{MAKE_IT_YOURS.reminder} {MAKE_IT_YOURS.reminderHint}</p>

      <div className="pth-after-actions">
        <button
          type="button"
          className="pth-btn primary wide"
          data-testid="setup-save"
          onClick={() => onSave({
            reasons,
            rhythm: { freq, days: [...days].sort((a, b) => a - b), time },
            plan: { anchor: anchor.trim(), place: place.trim(), verb, minutes: untimed ? null : minutes, untimed },
          })}
        >
          Save
        </button>
        <button type="button" className="pth-btn ghost wide" onClick={onSkip}>Skip for now</button>
      </div>
    </div>
  );
}

// ── A Path's home ───────────────────────────────────────────────────────────

function PathHome({ spec, state, isFocus, hasFocus, today, faithOn, update, onStart, go, onResume, onFocus }) {
  const stage = stageOf(spec, state);
  const offer = state.paused ? null : stageOffer(spec, state);
  const practice = preferredPractice(spec, state, faithOn);
  const untimed = isUntimed(practice);
  const minutes = practice && !untimed ? preferredMinutes(spec, state, practice.id) : 0;
  const welcome = welcomeBackDue(state, today);
  const recognized = recognizedAbilities(spec, state).map(id => getAbility(spec, id));
  const plan = planSentence(state.plan);
  const everydayOnly = (state.way && !(getWay(spec, state.way)?.practices || []).length && state.sessions.length === 0) || !practice;
  const unseenNote = (practice?.notes || []).map(id => getNote(spec, id)).find(n => n && !state.notesSeen[n.id]);
  const today_ = practisedOn(state, today);
  const wb = { ...WELCOME_BACK, ...(spec.welcomeBack || {}) };
  const seen = (s) => ({ ...s, welcomeBackSeenFor: lastActivity(s) });

  function welcomeMain() {
    update(seen);
    const [k, ref] = String(wb.mainTo || '').split(':');
    if (k === 'tool') return go('tool', { id: ref });
    if (k === 'practice') return onStart(ref, wb.mainMinutes ? { minutes: wb.mainMinutes } : {});
    return onStart(practice.id, untimed ? {} : { minutes: Number(ref) || 2 });
  }

  return (
    <div className="mtx-body" data-testid="path-home" data-path={spec.id}>
      <div className="pth-home-head">
        <span className="pth-home-emoji" aria-hidden="true">{spec.emoji}</span>
        <div>
          <div className="mtx-kicker">{isFocus ? 'Your Path' : areaName(spec.area)}</div>
          <h2 className="mtx-title">{spec.name}</h2>
        </div>
      </div>
      <StageStrip stage={stage} onOpen={() => go('stage')} />

      {offer && (
        <StageOffer
          offer={offer}
          ownPractice={!!state.ownPractice}
          onMove={() => update(s => moveStage(spec, s, offer.id, today))}
          onNotNow={() => update(s => declineStageOffer(s, offer.id, today))}
        />
      )}

      {!isFocus && (
        <div className="pth-card" data-testid="not-focus">
          <p className="pth-small">{notFocusLine(spec)}</p>
          <button type="button" className="pth-btn ghost" onClick={onFocus} data-testid="make-focus">Make it my focus</button>
          {!hasFocus && <p className="pth-small dim">Your focus is the Path Home and Today show.</p>}
        </div>
      )}

      {state.paused && (
        <div className="pth-card" data-testid="path-paused">
          <div className="pth-card-title">{spec.shortName} is paused.</div>
          <p className="pth-small">Everything is right where you left it.</p>
          <button type="button" className="pth-btn primary" onClick={onResume} data-testid="path-resume">Resume</button>
        </div>
      )}

      {!state.paused && welcome && (
        <div className="pth-card welcome" data-testid="welcome-back">
          <div className="pth-card-title">{wb.title}</div>
          <p className="pth-p">{wb.body}</p>
          <button type="button" className="pth-btn primary wide" onClick={welcomeMain} data-testid="welcome-main">{wb.main}</button>
          <div className="pth-chips wrap">
            {wb.options.map(o => (
              <button
                key={o.id}
                type="button"
                className="pth-chip"
                data-option={o.id}
                onClick={() => {
                  update(s => {
                    if (o.id === 'lighter') return { ...seen(s), minutesOverride: 2 };
                    if (o.id === 'pause') return { ...seen(s), paused: true, pausedOn: today };
                    return seen(s);
                  });
                  if (o.id === 'time') go('setup');
                  if (o.id === 'another_way') go('ways');
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
          <p className="pth-small">{wb.onYourOwn} <button type="button" className="pth-link inline" onClick={() => go('own')}>Your own practice</button></p>
          <button type="button" className="pth-link" onClick={() => update(seen)}>Dismiss</button>
        </div>
      )}

      {state.ownPractice && (
        <div className="pth-card" data-testid="own-practice-note">
          <p className="pth-p">{ownPracticeBody(spec)}</p>
        </div>
      )}

      {!state.paused && (
        everydayOnly ? (
          <div className="pth-card primary" data-testid="your-practice" data-practice="everyday">
            <div className="pth-card-kicker">Your practice</div>
            <div className="pth-card-title">Everyday moments</div>
            <p className="pth-small">Tools for real moments. Pick one whenever you need it.</p>
            <button type="button" className="pth-btn primary wide" onClick={() => go('tools')} data-testid="home-tools">Open the tools</button>
            <button type="button" className="pth-link" onClick={() => go('ways')}>Or try a practice</button>
          </div>
        ) : (
          <div className="pth-card primary" data-testid="your-practice" data-practice={practice.id}>
            <div className="pth-card-row">
              <span className="pth-row-thumb"><TrainingScene scene={practice.scene} still /></span>
              <div>
                <div className="pth-card-kicker">Your practice</div>
                <div className="pth-card-title">{practice.name}</div>
              </div>
            </div>
            {plan && <p className="pth-plan" data-testid="home-plan">{plan}</p>}
            <p className="pth-small dim" data-testid="rhythm-line">
              {today_ ? RHYTHM_COPY.practisedToday : isRhythmDay(state.rhythm, today) ? RHYTHM_COPY.rhythmDay : RHYTHM_COPY.anyDay}
            </p>
            <button type="button" className="pth-btn primary wide" onClick={() => onStart(practice.id, untimed ? {} : { minutes })} data-testid="home-start">
              {untimed ? 'Open' : `Start · ${minutes} min`}
            </button>
            <button type="button" className="pth-link" onClick={() => go('practices')} data-testid="home-other">Choose another practice</button>
          </div>
        )
      )}

      {!state.paused && state.firstSessionDone && !state.setupDone && (
        <button type="button" className="pth-note-card" onClick={() => go('setup')} data-testid="make-it-yours-card">
          <span className="pth-card-kicker">{MAKE_IT_YOURS.title}</span>
          <span className="pth-card-title">Your reasons, a rhythm, and a simple plan</span>
        </button>
      )}

      <Section title="Everyday tools">
        <div className="pth-tool-chips">
          {spec.tools.map(t => (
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
        <RowButton icon="🧭" title="Ways to practice" sub={visibleWays(spec, faithOn).map(w => w.name).join(', ')} onClick={() => go('ways')} testid="open-ways" />
        <RowButton icon="🗺️" title={JOURNEY.title} sub="Milestones, notes and moments" onClick={() => go('journey')} testid="open-journey" />
        <RowButton icon="📖" title="Understanding" sub="Why these practices can help" onClick={() => go('notes')} testid="open-notes" />
        <RowButton icon="🌱" title={ON_YOUR_OWN.row} onClick={() => go('onYourOwn')} testid="open-on-your-own" />
        <RowButton icon="🤔" title="This isn't working" onClick={() => go('stuck')} testid="open-stuck" />
        <RowButton icon="ℹ️" title="About this Path" onClick={() => go('path')} testid="open-about" />
        <RowButton icon="⚙️" title="Path settings" onClick={() => go('settings')} testid="open-settings" />
      </div>

      <p className="pth-foot">
        {spec.safety.practice} <button type="button" className="pth-link inline" onClick={() => go('safety')} data-testid="open-safety">Safety</button>
      </p>
    </div>
  );
}

// ── Practice detail ─────────────────────────────────────────────────────────

function PracticeDetail({ spec, practice, state, onStart, onPassages, onNote }) {
  const [more, setMore] = useState(!state?.keepSimple);
  const untimed = isUntimed(practice);
  return (
    <div className="mtx-body" data-testid="practice-detail" data-practice={practice.id} data-kind={practice.kind}>
      <div className="mtx-hero">
        <TrainingScene scene={practice.scene} />
        <div className="mtx-hero-text">
          <h2 className="mtx-hero-name">{practice.name}</h2>
          <div className="mtx-hero-sub">{practice.tag}</div>
        </div>
      </div>
      <p className="pth-promise">{practice.inApp}</p>
      <p className="pth-small"><span className="mtx-label">Good for</span>{practice.goodFor}</p>
      <button type="button" className="pth-btn primary wide" onClick={onStart} data-testid="practice-start">{untimed ? 'Open' : 'Start'}</button>
      {practice.usesPassage && (
        <button type="button" className="pth-link" onClick={onPassages} data-testid="practice-passages">Choose a passage</button>
      )}

      <Section title="How to do it">
        <ol className="mtx-steps">{practice.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      </Section>

      {(practice.questions || []).length > 0 && (
        <Section title={practice.choosesQuestion || practice.kind === 'activity' ? 'Questions to choose from' : 'Questions'}>
          <ul className="mtx-prompts">{practice.questions.map(q => <li key={q}>{q}</li>)}</ul>
        </Section>
      )}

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
      {(practice.notes || []).length > 0 && (
        <Section title="Why it can help">
          {practice.notes.map(id => (
            <button key={id} type="button" className="pth-link block" onClick={() => onNote(id)}>{getNote(spec, id)?.title}</button>
          ))}
        </Section>
      )}
    </div>
  );
}

// ── After a tool ────────────────────────────────────────────────────────────

function ToolDone({ spec, tool, state, today, update, onNote, onDone }) {
  const [text, setText] = useState('');
  const [saved, setSaved] = useState(false);
  const [abilityDone, setAbilityDone] = useState(false);
  const abilityId = tool && !abilityDone ? abilityToAsk(spec, state, saved ? 'moment' : `tool:${tool.id}`, today) : null;
  const ability = abilityId ? getAbility(spec, abilityId) : null;
  // Leaving without answering is fine, and counts as asked: the question waits
  // its usual week instead of returning after every practice.
  const leaveUnanswered = () => { if (ability) update(s => markAbilityAsked(s, ability.id, today)); };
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
            <p className="pth-small dim">{PRIVACY}</p>
          </>
        )}
      </Section>
      {ability && (
        <AbilityCheck
          ability={ability}
          onAnswer={(st) => { update(s => markAbilityAsked(setAbility(spec, s, ability.id, st, today), ability.id, today)); setAbilityDone(true); }}
        />
      )}
      {tool.note && !state?.notesSeen?.[tool.note] && getNote(spec, tool.note) && (
        <button type="button" className="pth-note-card" onClick={() => onNote(tool.note)}>
          <span className="pth-card-kicker">A two-minute read</span>
          <span className="pth-card-title">{getNote(spec, tool.note).title}</span>
        </button>
      )}
      <button type="button" className="pth-btn primary wide" onClick={() => { leaveUnanswered(); onDone(); }} data-testid="tool-finished">Done</button>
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
      <div className="pth-evidence" data-testid="note-evidence">
        <div className="pth-card-kicker">{note.research === false ? NOTE_COPY.noClaim : NOTE_COPY.evidence}</div>
        <p className="pth-small">{note.evidence.charAt(0).toUpperCase() + note.evidence.slice(1)}</p>
      </div>
      {(note.sources || []).length > 0 && (
        <details className="pth-sources" data-testid="note-sources">
          <summary>{NOTE_COPY.sources} ({note.sources.length})</summary>
          <ol>{note.sources.map(src => <li key={src}>{src}</li>)}</ol>
        </details>
      )}
    </div>
  );
}

// ── Journey: milestones, reflections, moments ───────────────────────────────

function Journey({ spec, state, today, update, go }) {
  const list = milestones(spec, state);
  const own = (key) => state.reflections.filter(r => r.key === `milestone:${key}`);
  // Nothing written is ever hidden: a reflection whose milestone no longer
  // appears stays with the notes.
  const listed = new Set(list.map(m => `milestone:${m.key}`));
  const notes = state.reflections.filter(r => !listed.has(String(r.key))).slice().reverse();
  const lookPrompt = LOOK_BACK_PROMPTS[Number(String(today).slice(8, 10) || 0) % LOOK_BACK_PROMPTS.length];
  const refName = (m) => {
    if (m.kind === 'first') return m.refType === 'tool' ? getTool(spec, m.ref)?.name : getPractice(spec, m.ref)?.name;
    if (m.kind === 'ability') return getAbility(spec, m.ref)?.name;
    return null;
  };
  return (
    <div className="mtx-body" data-testid="paths-journey">
      <div className="mtx-kicker">{spec.shortName}</div>
      <h2 className="mtx-title">{JOURNEY.title}</h2>
      <p className="mtx-lead">{JOURNEY.lead}</p>
      <StageStrip stage={stageOf(spec, state)} onOpen={() => go('stage')} />

      <Section title={JOURNEY.milestones}>
        <ul className="pth-milestones">
          {list.map(m => {
            const mine = own(m.key);
            return (
              <li key={m.key} className="pth-ms" data-milestone={m.kind}>
                <span className="pth-ms-date">{shortDate(m.date)}</span>
                <span className="pth-ms-label">{milestoneLabel(m, { spec, refName: refName(m), stageName: STAGES.find(s => s.id === m.ref)?.name })}</span>
                {mine.map(r => <span key={r.id} className="pth-ms-reflection">{r.text}</span>)}
                {!mine.length && (
                  <button type="button" className="pth-link" onClick={() => go('reflect', { key: `milestone:${m.key}`, prompt: MILESTONE_PROMPTS[m.kind] })} data-testid={`reflect-${m.kind}`}>
                    {JOURNEY.addReflection}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </Section>

      <div className="pth-card" data-testid="look-back">
        <div className="pth-card-kicker">{JOURNEY.lookBack}</div>
        <div className="pth-card-title">{lookPrompt}</div>
        <button type="button" className="pth-btn ghost" onClick={() => go('reflect', { key: 'lookback', prompt: lookPrompt })} data-testid="look-back-write">{JOURNEY.write}</button>
      </div>

      <Section title={JOURNEY.notes}>
        {notes.length ? (
          <ul className="pth-moments">
            {notes.map(r => (
              <li key={r.id} className="pth-moment" data-testid="journey-note">
                <span className="pth-moment-date">{shortDate(r.date)}{r.prompt ? ` · ${r.prompt}` : ''}</span>
                <span className="pth-moment-text">{r.text}</span>
                <button type="button" className="pth-link" onClick={() => update(s => removeReflection(s, r.id))} aria-label="Delete this note">Delete</button>
              </li>
            ))}
          </ul>
        ) : <p className="pth-p dim">{JOURNEY.emptyNotes}</p>}
      </Section>

      {state.moments.length > 0 && (
        <Section title={JOURNEY.moments}>
          <ul className="pth-moments">
            {[...state.moments].reverse().map(m => (
              <li key={m.id} className="pth-moment" data-testid="journey-moment">
                <span className="pth-moment-date">{shortDate(m.date)}</span>
                <span className="pth-moment-text">{m.text}</span>
                <button type="button" className="pth-link" onClick={() => update(s => removeMoment(s, m.id))} aria-label="Delete this moment">Delete</button>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <p className="pth-small dim">{PRIVACY}</p>
    </div>
  );
}

function Reflect({ params, onSave }) {
  const [text, setText] = useState('');
  return (
    <div className="mtx-body" data-testid="paths-reflect">
      <div className="mtx-kicker">A reflection</div>
      <h2 className="mtx-title">{params.prompt}</h2>
      <textarea className="pth-input area" rows={6} maxLength={1200} value={text} onChange={e => setText(e.target.value)} aria-label={params.prompt} data-testid="reflect-text" />
      <button type="button" className="pth-btn primary wide" disabled={!text.trim()} onClick={() => onSave(text)} data-testid="reflect-save">Save</button>
      <p className="pth-small dim">{PRIVACY}</p>
    </div>
  );
}

// ── This isn't working ──────────────────────────────────────────────────────

function Stuck({ spec, onShorter, onWays, onPractice, onJourney, onPause, onLibrary, onGentle }) {
  const [picked, setPicked] = useState(null);
  const replyOf = (a) => spec.stuck?.[a.id] || (typeof a.reply === 'function' ? a.reply(spec) : a.reply);
  return (
    <div className="mtx-body" data-testid="paths-stuck">
      <div className="mtx-kicker">{spec.shortName}</div>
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
          <p className="pth-p">{replyOf(picked)}</p>
          {picked.crisis && <CrisisNote />}
          <div className="pth-chips wrap">
            {picked.id === 'bored' && <><button type="button" className="pth-chip" onClick={onPractice}>Variations</button><button type="button" className="pth-chip" onClick={onWays}>Another way</button></>}
            {picked.id === 'time' && <button type="button" className="pth-chip" onClick={onShorter} data-testid="stuck-shorter">Make 2 minutes my default</button>}
            {picked.id === 'nothing' && <><button type="button" className="pth-chip" onClick={onJourney}>Your journey</button><button type="button" className="pth-chip" onClick={onWays}>Another way</button></>}
            {picked.id === 'heavy' && <><button type="button" className="pth-chip" onClick={onGentle}>Something gentle</button><button type="button" className="pth-chip" onClick={onPause} data-testid="stuck-pause">Pause this Path</button></>}
            {picked.id === 'else' && <button type="button" className="pth-chip" onClick={onLibrary} data-testid="stuck-library">Explore Paths</button>}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Path settings ───────────────────────────────────────────────────────────

function PathSettings({ spec, state, isFocus, update, onPause, onResume, onOwn, onFocus, onLeave }) {
  if (!state) return null;
  const guided = spec.practices.some(p => p.kind === 'guided');
  return (
    <div className="mtx-body" data-testid="paths-settings">
      <div className="mtx-kicker">{spec.shortName}</div>
      <h2 className="mtx-title">Path settings</h2>

      {guided && (
        <Section title="Guidance">
          <div className="pth-chips">
            {GUIDANCE.map(g => (
              <button key={g.id} type="button" aria-pressed={state.guidance === g.id} className={`pth-chip${state.guidance === g.id ? ' on' : ''}`} onClick={() => update(s => ({ ...s, guidance: g.id }))}>{g.name}</button>
            ))}
          </div>
          <p className="pth-small dim">{GUIDANCE.find(g => g.id === state.guidance)?.hint}</p>
        </Section>
      )}

      <label className="pth-toggle-row">
        <input type="checkbox" checked={!!state.keepSimple} onChange={e => update(s => ({ ...s, keepSimple: e.target.checked }))} data-testid="keep-simple" />
        <span><strong>{KEEP_SIMPLE.label}.</strong> {KEEP_SIMPLE.hint}</span>
      </label>
      <label className="pth-toggle-row">
        <input type="checkbox" checked={state.bell !== false} onChange={e => update(s => ({ ...s, bell: e.target.checked }))} />
        <span>Bell to start and finish</span>
      </label>

      <div className="pth-list compact">
        <RowButton icon="🌱" title="Your own practice" sub={state.ownPractice ? 'On' : 'When Forge’s guidance feels optional'} onClick={onOwn} testid="settings-own" />
        {state.paused
          ? <RowButton icon="▶" title="Resume this Path" onClick={onResume} testid="settings-resume" />
          : <RowButton icon="⏸" title="Pause this Path" sub="Everything stays exactly as it is" onClick={onPause} testid="settings-pause" />}
        {isFocus
          ? <RowButton icon="↩" title={`Step away from ${spec.shortName}`} sub="It leaves Home and Today. Everything is kept." onClick={onLeave} testid="settings-leave" />
          : <RowButton icon="◎" title={`Make ${spec.shortName} my focus`} sub="The Path Home and Today show" onClick={onFocus} testid="settings-focus" />}
      </div>
      <p className="pth-small dim">{PRIVACY}</p>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getTodayStr } from '../../utils/dateUtils';
import NightScene from './NightScene';
import PathSession from './PathSession';
import ReflectionSession from './ReflectionSession';
import ActivitySession from './ActivitySession';
import PathTool from './PathTool';
import PathMain, { Library, StageStrip, PathMenu } from './PathMain';
import { AbilitySheet, ExperienceSheet, treeModel } from './SkillTree';
import { RecognitionMoment, CompletionArt } from './PathMoments';
import { getPathSpec } from '../../data/paths';
import {
  STAGES, STAGE_NOTE, STAGE_COPY, AREAS, LIBRARY, GUIDANCE, FEELING_QUESTION, LIKED_LABEL, ABILITY_CHECK, KEEP_SIMPLE,
  DEFAULT_RHYTHM, DAYS, TIMES, MAKE_IT_YOURS, planSentence, STUCK,
  ownPracticeBody, MILESTONE_PROMPTS, LOOK_BACK_PROMPTS, CRISIS_LINE, PRIVACY, NOTE_COPY, REFLECTION_COPY,
  forgeDailyDisclosure, EVERYDAY_OFFER, focusSwitchCopy, PATH_STATUS, JOURNEY, milestoneLabel, ON_YOUR_OWN,
  lookOf, COMPLETION_COPY, BEDTIME_COPY, EXPLORE_COPY, PRACTICE_COPY, SOUNDS, SESSION_COPY, ACTIVITY_COPY,
} from '../../data/paths/framework';
import {
  readPaths, pathState, withPath, freshPathState, beginPath, setFocus, pausePath, resumePath, clearFocus,
  sessionRecord, addSession, updateSession, addToolUse, addMoment, removeMoment, addReflection, removeReflection,
  setAbility, markAbilityAsked, markNoteSeen, stageOf, stageOffer, moveStage,
  preferredPractice, preferredMinutes, shouldAskFeeling, abilityToAsk, maySuggest, markSuggested,
  firstSessionFor, planVerb, visibleWays, visiblePractices, visibleReasons, visiblePassages, nextPassage,
  getWay, getPractice, getFirstSession, getTool, getAbility, getNote, getPassage, milestones,
  getVariation, variationKey, buildsOf, triedTechniques, towardAbility, setToward, markExperience,
  isBedtime, setPendingReflection, clearPendingReflection, pendingReflectionDue, defaultWay,
} from '../../utils/paths';
import { pathThemeStyle } from '../../utils/pathTheme';
import { endLine } from '../../utils/pathSession';
import { unlockAudio } from '../../utils/ambientSound';
import { forgeDailyMissedDayXP, forgeDailyHabitMissXP } from '../../utils/forgeDailyRate';
import { everydayOpen } from '../../utils/baselineChoice';

/**
 * Paths of Growth — a space of its own, opened from Home or Today.
 *
 * Every screen here works for every Path: it reads the Path's content from its
 * definition and its progress from `profile.paths`, and writes through
 * updatePaths and nowhere else. No habit is ticked, no day record is touched,
 * and no XP is earned or lost. The library opens with nothing chosen.
 *
 * Inside a Path there are three places (Practice, Skill tree, Explore) and a
 * menu for the rest; a practice is two taps from Home: open, Begin.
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
  const homeOf = (id, tab = 'practice') => ({ name: 'home', params: { pathId: id, tab } });

  // Where the space opens: the library, or the focus Path's home over it.
  const initial = useMemo(() => {
    if (!focusId || entry?.library) return [LIB];
    const home = homeOf(focusId);
    if (entry?.start || entry?.first) {
      const next = entry.first
        ? { name: 'session', params: { pathId: focusId, first: entry.first, way: entry.way || null } }
        : { name: 'session', params: { pathId: focusId, practiceId: entry.start, minutes: entry.minutes, variationId: entry.variationId || null } };
      return [LIB, home, needsDisclosure ? { name: 'disclosure', params: { pathId: focusId, next } } : next];
    }
    if (entry?.screen) return [LIB, home, { name: entry.screen, params: { pathId: focusId, ...(entry.params || {}) } }];
    return [LIB, home];
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [stack, setStack] = useState(initial);
  const [sheet, setSheet] = useState(null);       // { kind: 'ability' | 'exp', id }
  const [moment, setMoment] = useState(null);     // { pathId, abilityId }
  const [menu, setMenu] = useState(false);
  const top = stack[stack.length - 1];
  const rootRef = useRef(null);

  const push = (name, params = {}) => setStack(s => [...s, { name, params }]);
  const pop = () => setStack(s => (s.length > 1 ? s.slice(0, -1) : s));
  const replace = (name, params = {}) => setStack(s => [...s.slice(0, -1), { name, params }]);

  const spec = top.params.pathId ? getPathSpec(top.params.pathId) : null;
  const state = spec ? pathState(paths, spec.id) : null;
  const isFocus = !!spec && focusId === spec.id;
  const look = lookOf(spec).id;

  /** Write one Path's state, and nothing else. */
  const updateFor = (id) => (fn) => updatePaths(p => withPath(p, id, s => fn(s || freshPathState(null, today))));
  const update = spec ? updateFor(spec.id) : () => {};
  /** A screen of this Path, opened over its home (so Back lands somewhere sensible). */
  const fromHome = (name, params = {}) => setStack([LIB, homeOf(spec.id), { name, params: { pathId: spec.id, ...params } }]);
  const go = (name, params = {}) => push(name, { pathId: spec?.id, ...params });

  useEffect(() => { rootRef.current?.scrollTo?.(0, 0); }, [top]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (moment) { setMoment(null); return; }
      if (sheet) { setSheet(null); return; }
      if (menu) { setMenu(false); return; }
      onBack?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack, moment, sheet, menu]);

  /** Open a session, after the Forge Daily note if it's due. Called from a tap, so sound may start. */
  function goSession(params) {
    unlockAudio();
    const next = { name: 'session', params };
    if (needsDisclosure) push('disclosure', { pathId: params.pathId, next });
    else push('session', params);
  }

  /** Start a Path with one of its first experiences (or straight to its tools). */
  function startFirst(id, wayId, focus) {
    unlockAudio();
    updatePaths(p => beginPath(p, id, wayId, today, { focus }));
    const s = getPathSpec(id);
    const fs = firstSessionFor(s, wayId);
    const base = [LIB, homeOf(id)];
    if (!fs) { setStack([...base, { name: 'tools', params: { pathId: id } }]); return; }
    const next = { name: 'session', params: { pathId: id, first: fs.id, way: wayId } };
    setStack([...base, needsDisclosure ? { name: 'disclosure', params: { pathId: id, next } } : next]);
  }

  /** Begin a Path for the first time. Another Path in focus? Ask, and carry on either way. */
  function requestStart(id, wayId) {
    unlockAudio();
    if (focusId && focusId !== id) push('switch', { pathId: id, wayId, mode: 'start' });
    else startFirst(id, wayId, true);
  }

  /** The library's Begin: a new Path's first practice, or a started Path's own. */
  function libraryBegin(id) {
    const s = getPathSpec(id);
    const st = pathState(paths, id);
    if (!st) {
      const way = defaultWay(s, faithOn);
      if (way) requestStart(id, way.id);
      else push('home', { pathId: id, tab: 'practice' });
      return;
    }
    if (st.paused) { push('home', { pathId: id, tab: 'practice' }); return; }
    const fs = !st.firstSessionDone ? firstSessionFor(s, st.way) : null;
    setStack([LIB, homeOf(id)]);
    if (fs) { goSession({ pathId: id, first: fs.id, way: st.way }); return; }
    const practice = preferredPractice(s, st, faithOn);
    const toolsOnly = st.way && !(getWay(s, st.way)?.practices || []).length && st.sessions.length === 0;
    if (!practice || toolsOnly) { push('tools', { pathId: id }); return; }
    goSession({ pathId: id, practiceId: practice.id, minutes: isUntimed(practice) ? undefined : preferredMinutes(s, st, practice.id) });
  }

  function finishSession(id, practice, fs, result, wayId, variationId = null) {
    const s = getPathSpec(id);
    const st = pathState(paths, id) || freshPathState(fs?.way || null, today);
    const way = wayId || st.way || fs?.way || null;
    // The day the session began: a bedtime practice ending after midnight
    // still belongs to the night it started.
    const day = /^\d{4}-\d{2}-\d{2}$/.test(result.startedOn || '') && result.startedOn <= today ? result.startedOn : today;
    const rec = sessionRecord({
      practiceId: practice.id,
      kind: practice.kind,
      way,
      minutes: result.minutes,
      seconds: result.seconds,
      completed: result.completed,
      first: !!fs,
      offApp: !!result.offApp,
      stayedPast: !!result.stayedPast,
      passageId: result.passageId || null,
      variationId: fs ? null : variationId,
      today: day,
    });
    const ask = !result.offApp && shouldAskFeeling(addSession(st, rec));
    // At bedtime the questions wait for the morning, and the screen stays dim.
    const night = !result.offApp && isBedtime(s, practice.id, way);
    const newTechnique = !!rec.variationId && !triedTechniques(st).has(`${practice.id}:${rec.variationId}`);
    updatePaths(p => withPath(p, id, x => {
      const n = addSession(x || st, rec);
      return night ? setPendingReflection(n, rec.id, day, ask) : n;
    }));
    replace('after', {
      pathId: id, sessionId: rec.id, ask: night ? false : ask, first: !!fs, practiceId: practice.id, way: rec.way,
      offApp: !!result.offApp, night, variationId: rec.variationId, newTechnique,
    });
  }

  /** The person says an ability is theirs: record it, and mark the moment. */
  function recognize(abilityId, { asked = false } = {}) {
    if (!spec) return;
    update(s => {
      const next = setAbility(spec, s, abilityId, 'yes', today);
      return asked ? markAbilityAsked(next, abilityId, today) : next;
    });
    setSheet(null);
    setMoment({ pathId: spec.id, abilityId });
  }

  // ── Screens ──────────────────────────────────────────────────────────────

  const sessionPrefs = (fs) => (p) => update(s => ({
    ...s,
    ...(p.bell === undefined ? {} : { bell: p.bell }),
    ...(p.sound === undefined ? {} : { sound: p.sound }),
    ...(fs || !p.guidance ? {} : { guidance: p.guidance }),
    // "Lighter for a while" lasts until a different length is chosen.
    ...(s.minutesOverride && p.minutes && p.minutes !== s.minutesOverride ? { minutesOverride: null } : {}),
  }));

  const pendingFor = (st) => (st ? pendingReflectionDue(st, today) : null);

  const screen = (() => {
    if (top.name !== 'library' && !spec) return null;
    switch (top.name) {
      case 'library': return (
        <Library
          paths={paths}
          focusId={focusId}
          faithOn={faithOn}
          onOpen={(id) => push('home', { pathId: id, tab: 'practice' })}
          onBegin={libraryBegin}
        />
      );

      case 'path': return (
        <PathAbout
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
        const next = () => { unlockAudio(); replace(top.params.next.name, top.params.next.params); };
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
        const technique = fs ? null : getVariation(practice, top.params.variationId);
        const wayId = top.params.way || state?.way || fs?.way || null;
        const bedtime = isBedtime(spec, practice.id, wayId);
        const defaults = {
          minutes: top.params.minutes || (fs ? fs.minutes : preferredMinutes(spec, state, practice.id)),
          guidance: state?.guidance || 'full',
          bell: state?.bell !== false,
          sound: state?.sound || 'off',
        };
        const key = `${spec.id}:${top.params.first || top.params.practiceId}:${top.params.passageId || ''}:${stack.length}`;
        const onPrefs = sessionPrefs(fs);
        const onFinish = (r) => finishSession(spec.id, practice, fs, r, top.params.way, technique ? variationKey(technique) : null);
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
              technique={technique}
              look={look}
              defaults={defaults}
              onCancel={pop}
              onPrefs={onPrefs}
              onFinish={onFinish}
              onOtherPassage={() => replace('passages', { pathId: spec.id, practiceId: practice.id, minutes: top.params.minutes, variationId: top.params.variationId })}
            />
          );
        }
        if (practice.kind === 'activity') {
          return <ActivitySession key={key} practice={practice} first={fs} technique={technique} look={look} defaults={defaults} onCancel={pop} onPrefs={onPrefs} onFinish={onFinish} />;
        }
        return (
          <PathSession
            key={key}
            practice={practice}
            first={fs}
            technique={technique}
            look={look}
            bedtime={bedtime}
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
                  onClick={() => { unlockAudio(); replace('session', { pathId: spec.id, practiceId: practice.id, passageId: p.id, minutes: top.params.minutes, variationId: top.params.variationId }); }}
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
          faithOn={faithOn}
          update={update}
          onSetup={() => replace('setup', { pathId: spec.id })}
          onDone={() => setStack([LIB, homeOf(spec.id)])}
          goFromHome={fromHome}
          onTryWay={(wayId) => { updatePaths(p => withPath(p, spec.id, s => ({ ...s, way: wayId }))); const fs = firstSessionFor(spec, wayId); setStack([LIB, homeOf(spec.id)]); if (fs) goSession({ pathId: spec.id, first: fs.id, way: wayId }); }}
          onRecognized={(abilityId) => setMoment({ pathId: spec.id, abilityId })}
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

      case 'home': {
        const pending = pendingFor(state);
        const morning = pending ? (
          <AfterPractice
            key={`morning:${pending.id}`}
            morning
            spec={spec}
            params={{ sessionId: pending.id, ask: !!state.pendingReflection?.ask, practiceId: pending.practiceId, way: pending.way, variationId: pending.variationId }}
            state={state}
            today={today}
            faithOn={faithOn}
            update={update}
            onSetup={() => {}}
            onDone={() => update(s => clearPendingReflection(s))}
            goFromHome={fromHome}
            onTryWay={() => {}}
            onRecognized={(abilityId) => setMoment({ pathId: spec.id, abilityId })}
          />
        ) : null;
        return (
          <PathMain
            spec={spec}
            state={state}
            tab={top.params.tab || 'practice'}
            isFocus={isFocus}
            hasFocus={!!focusId}
            today={today}
            faithOn={faithOn}
            update={update}
            morning={morning}
            onTab={(tab) => replace('home', { pathId: spec.id, tab })}
            onBegin={(practiceId, extra = {}) => goSession({ pathId: spec.id, practiceId, ...extra })}
            onFirst={(fs, wayId) => goSession({ pathId: spec.id, first: fs.id, way: wayId || fs.way })}
            onTry={(wayId) => requestStart(spec.id, wayId)}
            go={go}
            onResume={() => updatePaths(p => resumePath(p, spec.id))}
            onFocus={() => (focusId && focusId !== spec.id ? go('switch', { mode: 'focus' }) : updatePaths(p => setFocus(p, spec.id)))}
            onRecognize={(id) => recognize(id)}
            onNode={(id) => setSheet({ kind: 'ability', id })}
            onExperience={(id) => setSheet({ kind: 'exp', id })}
            onMenu={() => setMenu(true)}
          />
        );
      }

      case 'practices': return (
        <div className="mtx-body" data-testid="paths-practices">
          <div className="mtx-kicker">{spec.shortName}</div>
          <h2 className="mtx-title">{top.params.way ? `${getWay(spec, top.params.way)?.name} practices` : 'Practices'}</h2>
          <p className="mtx-lead">{EXPLORE_COPY.practicesLead}</p>
          <div className="pth-list">
            {visiblePractices(spec, faithOn).filter(p => !top.params.way || p.ways.includes(top.params.way)).map(p => (
              <RowButton
                key={p.id}
                thumb={<NightScene look={look} scene={p.scene} variant="thumb" still />}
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
            onBegin={(extra) => (state
              ? goSession({ pathId: spec.id, practiceId: p.id, ...extra })
              : requestStart(spec.id, p.ways[0]))}
            onDid={() => finishSession(spec.id, p, null, { minutes: 0, seconds: 0, completed: true, offApp: true }, state?.way)}
            onPassages={() => go('passages', { practiceId: p.id })}
            onNote={(id) => go('note', { id })}
            onAbility={(id) => setSheet({ kind: 'ability', id })}
            onExperience={(key, on) => update(s => markExperience(s, key, today, on))}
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
        <ToolDone
          spec={spec}
          tool={getTool(spec, top.params.id)}
          state={state}
          today={today}
          update={update}
          onNote={(id) => go('note', { id })}
          onDone={pop}
          onRecognized={(abilityId) => setMoment({ pathId: spec.id, abilityId })}
        />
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
              <AbilityCheck ability={a} onAnswer={(st) => (st === 'yes' ? recognize(a.id) : update(s => setAbility(spec, s, a.id, st, today)))} />
            )}
          </div>
        );
      }

      case 'notes': return (
        <div className="mtx-body" data-testid="paths-notes">
          <div className="mtx-kicker">{spec.shortName}</div>
          <h2 className="mtx-title">Understanding</h2>
          <p className="mtx-lead">{EXPLORE_COPY.understandingLead}</p>
          <div className="pth-list">
            {spec.notes.map(n => (
              <RowButton key={n.id} title={n.title} sub={state?.notesSeen?.[n.id] ? 'Read' : 'Two-minute read'} testid={`note-${n.id}`} onClick={() => go('note', { id: n.id })} />
            ))}
          </div>
        </div>
      );

      case 'note': return <NoteView note={getNote(spec, top.params.id)} onSeen={(id) => (state ? update(s => markNoteSeen(s, id, today)) : null)} />;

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
                  thumb={<NightScene look={look} scene={p.scene} variant="thumb" still />}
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

  // Back says where it goes: to the library, or to this Path.
  const below = stack.length > 1 ? stack[stack.length - 2] : null;
  const backLabel = !below ? 'Back' : below.name === 'library' ? 'Paths' : below.name === 'home' && spec ? spec.shortName : 'Back';
  const inSession = top.name === 'session';
  const title = top.name === 'library' ? LIBRARY.title : spec?.shortName || LIBRARY.title;

  // Overlays: a tapped ability or refinement, the menu, and the moment an ability becomes the person's.
  const sheetAbility = sheet?.kind === 'ability' && spec ? getAbility(spec, sheet.id) : null;
  const sheetPractice = sheet?.kind === 'exp' && spec ? getPractice(spec, sheet.id) : null;
  const momentSpec = moment ? getPathSpec(moment.pathId) : null;
  const momentState = momentSpec ? pathState(paths, momentSpec.id) : null;
  const momentAbility = momentSpec ? getAbility(momentSpec, moment.abilityId) : null;

  return (
    <div
      ref={rootRef}
      className={`mtx pth look-${look}${inSession ? ' in-session' : ''}${top.name === 'library' ? ' at-library' : ''}`}
      style={pathThemeStyle(spec)}
      role="dialog"
      aria-modal="true"
      aria-label={LIBRARY.title}
      data-testid="paths-space"
      data-screen={top.name}
      data-path={spec?.id || ''}
    >
      <div className="pth-sky" aria-hidden="true" />
      <header className="mtx-head">
        {/* No Back during a session or just after it: the session's own
            controls end it properly, so a stray tap never drops one. */}
        {stack.length > 1 && top.name !== 'after' && !inSession ? (
          <button type="button" className="mtx-back" onClick={pop}><span aria-hidden="true">‹</span> {backLabel}</button>
        ) : <span className="mtx-head-title">{inSession || top.name === 'library' ? '' : title}</span>}
        <button type="button" className="mtx-close" onClick={onBack} aria-label="Close Paths">✕</button>
      </header>
      {screen}

      {menu && spec && state && (
        <PathMenu
          spec={spec}
          state={state}
          isFocus={isFocus}
          onClose={() => setMenu(false)}
          go={go}
          onPause={() => updatePaths(p => pausePath(p, spec.id, today))}
          onResume={() => updatePaths(p => resumePath(p, spec.id))}
          onFocus={() => (focusId && focusId !== spec.id ? go('switch', { mode: 'focus' }) : updatePaths(p => setFocus(p, spec.id)))}
          onLeave={() => { updatePaths(p => clearFocus(p)); setStack([LIB]); }}
        />
      )}
      {sheetAbility && (
        <AbilitySheet
          spec={spec}
          state={state}
          ability={sheetAbility}
          model={treeModel(spec, state, faithOn)}
          faithOn={faithOn}
          shortDate={shortDate}
          onClose={() => setSheet(null)}
          onRecognize={() => recognize(sheetAbility.id)}
          onNotYet={() => { update(s => setAbility(spec, s, sheetAbility.id, 'not_yet', today)); setSheet(null); }}
          onClear={() => update(s => setAbility(spec, s, sheetAbility.id, null, today))}
          onToward={() => { update(s => setToward(spec, s, sheetAbility.id, today)); setSheet(null); }}
          onTool={(id) => { setSheet(null); go('tool', { id }); }}
          onPractice={(practiceId, variationId) => { setSheet(null); goSession({ pathId: spec.id, practiceId, variationId }); }}
        />
      )}
      {sheetPractice && (
        <ExperienceSheet
          spec={spec}
          state={state}
          practice={sheetPractice}
          onClose={() => setSheet(null)}
          onToggle={(key, on) => update(s => markExperience(s, key, today, on))}
          onOpenPractice={() => { setSheet(null); go('practice', { id: sheetPractice.id }); }}
        />
      )}
      {momentAbility && (
        <RecognitionMoment
          spec={momentSpec}
          ability={momentAbility}
          next={towardAbility(momentSpec, momentState, faithOn)?.ability || null}
          offer={momentState ? stageOffer(momentSpec, momentState) : null}
          onContinue={() => setMoment(null)}
        />
      )}
    </div>
  );
}

// ── About a Path ────────────────────────────────────────────────────────────

function PathAbout({ spec, state, isFocus, faithOn, onTry, onOpenHome }) {
  const [forYou, setForYou] = useState(false);
  const ways = visibleWays(spec, faithOn);
  const tries = ways.filter(w => w.first);
  const everyday = ways.find(w => !w.first && !(w.practices || []).length);
  return (
    <div className="mtx-body" data-testid="path-page" data-path={spec.id}>
      <div className="mtx-hero">
        <NightScene look={lookOf(spec).id} scene={spec.scene} variant="card" />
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

/**
 * After a practice: a few quiet words about it, what it builds, and at most
 * one question. At bedtime nothing is asked: the same screen comes back the
 * next morning (`morning`), on the Path's Practice tab.
 */
function AfterPractice({ spec, params, state, today, faithOn, update, onSetup, onDone, goFromHome, onTryWay, onRecognized, morning = false }) {
  const session = state?.sessions?.find(s => s.id === params.sessionId) || null;
  const practice = getPractice(spec, params.practiceId);
  const technique = getVariation(practice, params.variationId);
  const [feeling, setFeeling] = useState(null);
  const [asked, setAsked] = useState(!params.ask);
  const [abilityDone, setAbilityDone] = useState(false);
  const [suggested] = useState(() => params.first || maySuggest(state, today));
  const [note, setNote] = useState('');
  const [noteSaved, setNoteSaved] = useState(false);
  const [noteOpen, setNoteOpen] = useState(!!params.first || morning);
  const liked = !!session?.liked;
  const night = !!params.night && !morning;

  // Mark the question as asked as soon as it is shown, so it is never asked
  // twice in a row whether it is answered or skipped.
  useEffect(() => {
    if (params.ask) update(s => updateSession(s, params.sessionId, { asked: true }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const canOffer = suggested && !state?.keepSimple && !state?.ownPractice && !morning;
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
  const abilityId = !night && asked && !abilityDone && trigger ? abilityToAsk(spec, state, trigger, today) : null;
  const ability = abilityId ? getAbility(spec, abilityId) : null;
  // Leaving without answering is fine, and counts as asked: the question waits
  // its usual week instead of returning after every practice.
  const leaveUnanswered = () => { if (ability) update(s => markAbilityAsked(s, ability.id, today)); };
  const firstNote = params.first && !night && practice?.notes?.[0] && !state?.notesSeen?.[practice.notes[0]] ? getNote(spec, practice.notes[0]) : null;
  const actions = feeling && !feeling.skipped && canOffer ? actionsFor(feeling) : [];

  // A few words, never a score: how long, and what it builds.
  const mins = session ? Math.round((session.seconds || 0) / 60) : 0;
  const title = morning ? BEDTIME_COPY.morningTitle(practice?.name || '')
    : night ? BEDTIME_COPY.night
      : params.offApp ? null
        : mins >= 1 ? COMPLETION_COPY.title(mins, spec.completionWord) : session && session.seconds === 0 ? COMPLETION_COPY.untimed : COMPLETION_COPY.short;
  const builds = practice ? buildsOf(spec, practice.id, params.variationId || null).map(id => getAbility(spec, id)) : [];
  const toward = towardAbility(spec, state, faithOn)?.ability || null;
  const featured = builds.find(a => a.id === toward?.id) || builds.find(a => state?.abilities?.[a.id]?.status !== 'yes') || builds[0] || null;
  const featuredLit = !!featured && state?.abilities?.[featured.id]?.status === 'yes';
  const practiceName = technique ? `${practice.name} with ${technique.name}` : practice?.name;
  const look = lookOf(spec);

  return (
    <div
      className={morning ? 'pth-card morning' : `mtx-body pth-after${night ? ' night' : ''}`}
      data-testid={morning ? 'morning-reflection' : 'session-after'}
      data-path={spec.id}
      data-night={night ? 'yes' : 'no'}
    >
      {morning ? <div className="pth-card-kicker">{BEDTIME_COPY.morningKicker}</div> : <CompletionArt spec={spec} lit={featuredLit} night={night} />}
      {title && (morning ? <div className="pth-card-title" data-testid="after-title">{title}</div> : <h2 className="pth-after-title" data-testid="after-title">{title}</h2>)}
      {morning ? (
        <p className="pth-small">{BEDTIME_COPY.morningLine(mins || session?.minutes)}</p>
      ) : night ? (
        <p className="pth-after-line">{BEDTIME_COPY.nightLine}</p>
      ) : (
        <>
          <p className="pth-after-line">{params.offApp ? COMPLETION_COPY.offApp : endLine(practice)}</p>
          {featured && (
            <p className="pth-after-builds" data-testid="after-builds">
              {params.newTechnique && technique
                ? COMPLETION_COPY.newTechnique(technique.name, look.techniqueVerb, featured.name)
                : COMPLETION_COPY.builds(practiceName, featured.name)}
            </p>
          )}
        </>
      )}

      {!night && (
        <button
          type="button"
          className={`pth-like${liked ? ' on' : ''}`}
          aria-pressed={liked}
          data-testid="session-liked"
          onClick={() => update(s => updateSession(s, params.sessionId, { liked: !liked }))}
        >
          <span aria-hidden="true">{liked ? '♥' : '♡'}</span> {LIKED_LABEL}
        </button>
      )}

      {params.ask && !feeling && !night && (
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
          onAnswer={(st) => {
            update(s => markAbilityAsked(setAbility(spec, s, ability.id, st, today), ability.id, today));
            setAbilityDone(true);
            if (st === 'yes') onRecognized?.(ability.id);
          }}
        />
      )}

      {practice?.afterPrompt && !night && (
        noteOpen ? (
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
        ) : (
          <button type="button" className="pth-link" onClick={() => setNoteOpen(true)} data-testid="after-note-open">{COMPLETION_COPY.note}</button>
        )
      )}

      {firstNote && (
        <button type="button" className="pth-note-card" onClick={() => goFromHome('note', { id: firstNote.id })} data-testid="first-note">
          <span className="pth-card-kicker">A two-minute read</span>
          <span className="pth-card-title">{firstNote.title}</span>
        </button>
      )}

      <div className="pth-after-actions">
        {morning ? (
          <button type="button" className="pth-btn ghost" onClick={() => { leaveUnanswered(); onDone(); }} data-testid="morning-done">{BEDTIME_COPY.done}</button>
        ) : params.first && !state?.setupDone && !night ? (
          <>
            <button type="button" className="pth-btn primary wide" onClick={() => { leaveUnanswered(); onSetup(); }} data-testid="after-setup">{MAKE_IT_YOURS.title}</button>
            <button type="button" className="pth-btn ghost wide" onClick={() => { leaveUnanswered(); onDone(); }} data-testid="after-done">Not now</button>
          </>
        ) : (
          <button type="button" className={`pth-btn ${night ? 'ghost' : 'primary'} wide`} onClick={() => { leaveUnanswered(); onDone(); }} data-testid="after-done">Done</button>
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
        <div className="pth-field-label">Any particular days? (optional)</div>
        <div className="pth-chips wrap" data-testid="rhythm-days">
          {DAYS.map(d => (
            <button key={d.id} type="button" aria-pressed={days.includes(d.id)} className={`pth-chip small${days.includes(d.id) ? ' on' : ''}`} onClick={() => toggle(days, setDays, d.id)} data-day={d.id}>
              {d.label}
            </button>
          ))}
        </div>
        <div className="pth-field-label">What time of day suits you? (optional)</div>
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

// ── Practice detail ─────────────────────────────────────────────────────────

/**
 * Everything about one practice: what it is, Begin with a length and a
 * technique, the steps, its techniques and what each builds, and the
 * refinements for later.
 */
function PracticeDetail({ spec, practice, state, onBegin, onDid, onPassages, onNote, onAbility, onExperience }) {
  const [more, setMore] = useState(!state?.keepSimple);
  const untimed = isUntimed(practice);
  const lengths = practice.minutes || [];
  const [minutes, setMinutes] = useState(() => (untimed ? 0 : preferredMinutes(spec, state, practice.id)));
  const [tech, setTech] = useState('');
  const tried = triedTechniques(state);
  const allLengths = [...new Set([...lengths, minutes])].filter(m => m > 0).sort((a, b) => a - b);
  const technique = getVariation(practice, tech);
  return (
    <div className="mtx-body" data-testid="practice-detail" data-practice={practice.id} data-kind={practice.kind}>
      <div className="mtx-hero">
        <NightScene look={lookOf(spec).id} scene={practice.scene} variant="card" />
        <div className="mtx-hero-text">
          <h2 className="mtx-hero-name">{practice.name}</h2>
          <div className="mtx-hero-sub">{practice.tag}</div>
        </div>
      </div>
      <p className="pth-promise">{practice.inApp}</p>
      <p className="pth-small"><span className="mtx-label">Good for</span>{practice.goodFor}</p>
      {(practice.builds || []).length > 0 && (
        <div className="pth-chips wrap" aria-label={EXPLORE_COPY.builds}>
          {practice.builds.map(id => getAbility(spec, id)).filter(Boolean).map(a => (
            <button key={a.id} type="button" className="pth-chip small" onClick={() => onAbility(a.id)} data-ability={a.id}>
              ✦ {a.name}{state?.abilities?.[a.id]?.status === 'yes' ? ' ✓' : ''}
            </button>
          ))}
        </div>
      )}

      <div className="pth-begin-box">
        {!untimed && allLengths.length > 1 && (
          <div className="pth-chips wrap" role="radiogroup" aria-label="Length">
            {allLengths.map(m => (
              <button key={m} type="button" role="radio" aria-checked={minutes === m} className={`pth-chip small${minutes === m ? ' on' : ''}`} onClick={() => setMinutes(m)}>{m} min</button>
            ))}
          </div>
        )}
        {technique && <p className="pth-small" data-testid="detail-technique"><strong>{technique.name}:</strong> {technique.text}</p>}
        <button type="button" className="pth-begin" onClick={() => onBegin({ minutes: untimed ? undefined : minutes, variationId: tech || null })} data-testid="practice-start">
          <svg className="pth-play" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z" /></svg> {untimed ? 'Open' : `${PRACTICE_COPY.begin} · ${minutes} min`}
        </button>
        {state && practice.kind === 'activity' && (
          <button type="button" className="pth-link center" onClick={onDid} data-testid="activity-already">{ACTIVITY_COPY.already}</button>
        )}
        {practice.usesPassage && (
          <button type="button" className="pth-link center" onClick={onPassages} data-testid="practice-passages">Choose a passage</button>
        )}
      </div>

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
            <p className="pth-small dim">{EXPLORE_COPY.techniquesLead}</p>
            <ul className="pth-techs">
              {practice.variations.map(v => {
                const k = variationKey(v);
                const builds = (v.builds || []).map(id => getAbility(spec, id)?.name).filter(Boolean);
                return (
                  <li key={k} className={`pth-tech${tech === k ? ' on' : ''}`} data-technique={k}>
                    <div className="pth-tech-top">
                      <strong>{v.name}</strong>
                      {tried.has(`${practice.id}:${k}`) && <span className="pth-tech-tried">✓ {EXPLORE_COPY.tried}</span>}
                    </div>
                    <p className="pth-small">{v.text.charAt(0).toUpperCase() + v.text.slice(1)}</p>
                    {builds.length > 0 && <p className="pth-small dim">{EXPLORE_COPY.builds} {builds.join(' · ')}</p>}
                    <button type="button" className="pth-mini" aria-pressed={tech === k} onClick={() => setTech(tech === k ? '' : k)} data-testid={`technique-${k}`}>
                      {tech === k ? '✓ Chosen' : EXPLORE_COPY.beginWith}
                    </button>
                  </li>
                );
              })}
            </ul>
          </Section>
          <Section title="For someone who stays with it">
            <ul className="pth-exp-list">
              {practice.deeper.map((d, i) => {
                const key = `${practice.id}:${i}`;
                const on = !!state?.experiences?.[key];
                return (
                  <li key={key}>
                    <span className="pth-exp-text">{d}</span>
                    {state && (
                      <button type="button" className={`pth-chip small${on ? ' on' : ''}`} aria-pressed={on} onClick={() => onExperience(key, !on)} data-testid={`experience-${practice.id}-${i}`}>
                        {on ? `✓ ${EXPLORE_COPY.tried}` : EXPLORE_COPY.triedIt}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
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

function ToolDone({ spec, tool, state, today, update, onNote, onDone, onRecognized }) {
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
          onAnswer={(st) => {
            update(s => markAbilityAsked(setAbility(spec, s, ability.id, st, today), ability.id, today));
            setAbilityDone(true);
            if (st === 'yes') onRecognized?.(ability.id);
          }}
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

      <Section title={SESSION_COPY.sound}>
        <div className="pth-chips wrap" role="radiogroup" aria-label={SESSION_COPY.sound} data-testid="settings-sound">
          {SOUNDS.map(s => (
            <button key={s.id} type="button" role="radio" aria-checked={(state.sound || 'off') === s.id} className={`pth-chip${(state.sound || 'off') === s.id ? ' on' : ''}`} onClick={() => update(x => ({ ...x, sound: s.id }))} data-sound={s.id}>
              {s.name}
            </button>
          ))}
        </div>
        <p className="pth-small dim">Made on your phone as you practice. Every session works in silence; sound is only ever your choice.</p>
      </Section>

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

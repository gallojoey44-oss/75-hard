import { useState } from 'react';
import NightScene from './NightScene';
import SkillTree, { TreeLegend, treeModel } from './SkillTree';
import { AVAILABLE_PATHS, LIBRARY_AREAS } from '../../data/paths';
import {
  STAGES, STAGE_COPY, AREAS, PATH_TABS, PRACTICE_COPY, TOWARD_COPY, EXPLORE_COPY, MENU_COPY, RHYTHM_COPY,
  WELCOME_BACK, MAKE_IT_YOURS, planSentence, notFocusLine, ownPracticeBody, lookOf, LIBRARY, LIBRARY_COPY, PATH_STATUS,
} from '../../data/paths/framework';
import {
  pathState, stageOf, stageOffer, moveStage, declineStageOffer, welcomeBackDue, lastActivity, preferredPractice, preferredMinutes,
  towardAbility, suggestedTechnique, getVariation, variationKey, buildsOf, getAbility, getWay, getFirstSession,
  firstSessionFor, visibleWays, visiblePractices, isRhythmDay, practisedOn, isBedtime, defaultWay, abilityBuilders,
  triedTechniques, pendingReflectionDue,
} from '../../utils/paths';
import { pathThemeStyle } from '../../utils/pathTheme';

/**
 * Inside one Path: three places, and a menu for the rest.
 *
 *   Practice    one recommended practice and one Begin; what it builds; the
 *               ability being worked toward; tools for real moments
 *   Skill tree  every ability, where the person is with each, techniques,
 *               and refinements for later, drawn in the Path's look
 *   Explore     every practice and technique, tools, Understanding, the
 *               journey, and what this Path is
 *
 * Settings, history, the stage and pausing live in the menu (⋯). A Path not
 * yet started opens here too, with its first practice ready to begin.
 */

const areaName = (id) => AREAS.find(a => a.id === id)?.name || '';
const isUntimed = (p) => !!p && p.kind === 'activity' && !(p.minutes || []).length;

function Tabs({ tab, onTab, spec }) {
  return (
    <div className="pth-tabs" role="tablist" aria-label={spec.shortName}>
      {PATH_TABS.map(t => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={tab === t.id}
          className={`pth-tab${tab === t.id ? ' on' : ''}`}
          onClick={() => onTab(t.id)}
          data-testid={`path-tab-${t.id}`}
        >
          {t.name}
        </button>
      ))}
    </div>
  );
}

function Row({ icon, title, sub, onClick, testid, thumb = null }) {
  return (
    <button type="button" className="pth-row" onClick={onClick} data-testid={testid}>
      {thumb ? <span className="pth-row-thumb">{thumb}</span> : icon ? <span className="pth-row-icon" aria-hidden="true">{icon}</span> : null}
      <span className="pth-row-text">
        <span className="pth-row-title">{title}</span>
        {sub && <span className="pth-row-sub">{sub}</span>}
      </span>
      <span className="pth-row-go" aria-hidden="true">›</span>
    </button>
  );
}

const Play = () => <svg className="pth-play" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z" /></svg>;

/** Where the person is. A tap opens the stage screen, where they choose. */
export function StageStrip({ stage, onOpen = null, compact = false }) {
  const idx = STAGES.findIndex(s => s.id === stage.id);
  const body = (
    <>
      <div className="pth-stage-dots" aria-hidden="true">
        {STAGES.map((s, i) => <span key={s.id} className={`pth-stage-dot${i < idx ? ' past' : i === idx ? ' here' : ''}`} />)}
      </div>
      <div className="pth-stage-name">{stage.name}</div>
      {!compact && <div className="pth-stage-line">{stage.line}</div>}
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

/** A move the person's own answers point to. Forge offers it; only the person makes it. */
export function StageOffer({ offer, ownPractice, onMove, onNotNow }) {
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

// ── Practice ────────────────────────────────────────────────────────────────

/** The one practice to begin, with its length and technique a tap away. */
function PracticeCard({ spec, state, faithOn, toward, onBegin, onOther }) {
  const practice = preferredPractice(spec, state, faithOn);
  const untimed = isUntimed(practice);
  const suggested = suggestedTechnique(spec, state, practice, toward?.ability?.id);
  const [minutes, setMinutes] = useState(() => (practice && !untimed ? preferredMinutes(spec, state, practice.id) : 0));
  const [tech, setTech] = useState(() => (suggested ? variationKey(suggested) : ''));
  const [open, setOpen] = useState(null);
  if (!practice) return null;
  const technique = getVariation(practice, tech);
  const builds = buildsOf(spec, practice.id, tech || null);
  const towardId = toward?.ability?.id;
  const shown = builds.includes(towardId) ? getAbility(spec, towardId) : getAbility(spec, builds[0]);
  const night = isBedtime(spec, practice.id, state.way);
  const lengths = [...new Set([...(practice.minutes || []), minutes])].filter(m => m > 0).sort((a, b) => a - b);
  const tried = triedTechniques(state);
  const fresh = technique && !tried.has(`${practice.id}:${tech}`);
  return (
    <div className={`pth-today-card${night ? ' night' : ''}`} data-testid="your-practice" data-practice={practice.id} data-technique={tech || ''}>
      <div className="pth-today-scene"><NightScene look={lookOf(spec).id} scene={practice.scene} variant="card" still /></div>
      <div className="pth-today-body">
        <div className="pth-today-top">
          <span className="pth-card-kicker">{night ? PRACTICE_COPY.tonightKicker : PRACTICE_COPY.todayKicker}</span>
          {shown && <span className="pth-builds" data-testid="practice-builds"><span aria-hidden="true">✦</span> {PRACTICE_COPY.builds} {shown.name}</span>}
        </div>
        <div className="pth-today-name">{practice.name}</div>
        <div className="pth-today-meta">
          {[technique ? `With ${technique.name}` : null, untimed ? null : `${minutes} min`, practice.tag.split(' · ')[0]].filter(Boolean).join(' · ')}
        </div>
        <p className="pth-today-what">{technique ? `${technique.text.charAt(0).toUpperCase()}${technique.text.slice(1)}` : practice.inApp}</p>
        {fresh && <p className="pth-today-new" data-testid="technique-new">New technique for you</p>}
        <button
          type="button"
          className="pth-begin"
          onClick={() => onBegin(practice.id, { minutes: untimed ? undefined : minutes, variationId: tech || null })}
          data-testid="home-start"
        >
          <Play /> {untimed ? 'Open' : `${PRACTICE_COPY.begin}`}
        </button>
        <div className="pth-today-more">
          {!untimed && lengths.length > 1 && (
            <button type="button" className="pth-mini" aria-expanded={open === 'length'} onClick={() => setOpen(o => (o === 'length' ? null : 'length'))} data-testid="home-length">
              {PRACTICE_COPY.shorter} · {minutes} min
            </button>
          )}
          {(practice.variations || []).length > 0 && !state.keepSimple && (
            <button type="button" className="pth-mini" aria-expanded={open === 'tech'} onClick={() => setOpen(o => (o === 'tech' ? null : 'tech'))} data-testid="home-technique">
              {technique ? technique.name : PRACTICE_COPY.technique}
            </button>
          )}
          <button type="button" className="pth-mini" onClick={onOther} data-testid="home-other">{PRACTICE_COPY.other}</button>
        </div>
        {open === 'length' && (
          <div className="pth-chips wrap" role="radiogroup" aria-label="Length" data-testid="length-options">
            {lengths.map(m => (
              <button key={m} type="button" role="radio" aria-checked={minutes === m} className={`pth-chip small${minutes === m ? ' on' : ''}`} onClick={() => { setMinutes(m); setOpen(null); }} data-minutes={m}>{m} min</button>
            ))}
          </div>
        )}
        {open === 'tech' && (
          <div className="pth-chips wrap" role="radiogroup" aria-label={PRACTICE_COPY.technique} data-testid="technique-options">
            <button type="button" role="radio" aria-checked={!tech} className={`pth-chip small${!tech ? ' on' : ''}`} onClick={() => { setTech(''); setOpen(null); }} data-technique="">{PRACTICE_COPY.plain}</button>
            {practice.variations.map(v => {
              const k = variationKey(v);
              return (
                <button key={k} type="button" role="radio" aria-checked={tech === k} className={`pth-chip small${tech === k ? ' on' : ''}`} onClick={() => { setTech(k); setOpen(null); }} data-technique={k}>
                  {v.name}{tried.has(`${practice.id}:${k}`) ? ' ✓' : ''}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/** The ability being worked toward: what it looks like, something to try, and the person's own say. */
function TowardCard({ spec, state, toward, faithOn, onTool, onBegin, onNoticed, onChange }) {
  const copy = lookOf(spec);
  if (!toward) {
    return <div className="pth-card toward done" data-testid="toward-card" data-done="yes"><p className="pth-p">{TOWARD_COPY.allRecognized}</p></div>;
  }
  const a = toward.ability;
  const b = abilityBuilders(spec, a.id, faithOn);
  const tool = b.tools[0] || null;
  const tech = !tool ? b.practices.find(x => x.variation) || b.practices[0] || null : null;
  return (
    <div className="pth-card toward" data-testid="toward-card" data-ability={a.id} data-chosen={toward.chosen ? 'yes' : 'no'}>
      <div className="pth-toward-head">
        <span className={`pth-toward-mark ${copy.id}`} aria-hidden="true" />
        <div className="pth-toward-text">
          <span className="pth-card-kicker">{copy.toward}</span>
          <span className="pth-card-title">{a.name}</span>
        </div>
        <button type="button" className="pth-mini" onClick={onChange} data-testid="toward-change">{TOWARD_COPY.change}</button>
      </div>
      <p className="pth-small"><strong>{TOWARD_COPY.tryThis}:</strong> {a.tryThis}</p>
      <div className="pth-run-actions start">
        {tool && <button type="button" className="pth-btn ghost" onClick={() => onTool(tool.id)} data-testid="toward-practice">{TOWARD_COPY.practiceIt(tool.name, tool.time)}</button>}
        {tech && (
          <button type="button" className="pth-btn ghost" onClick={() => onBegin(tech.practice.id, { variationId: tech.variation ? variationKey(tech.variation) : null })} data-testid="toward-practice">
            {tech.variation ? `${tech.practice.name} · ${tech.variation.name}` : tech.practice.name}
          </button>
        )}
        <button type="button" className="pth-btn ghost" onClick={() => onNoticed(a.id)} data-testid="toward-noticed">{TOWARD_COPY.noticed}</button>
      </div>
      <p className="pth-small dim">{toward.chosen ? TOWARD_COPY.chosen : TOWARD_COPY.suggested}</p>
    </div>
  );
}

function WelcomeBack({ spec, state, today, update, go, onStart }) {
  const wb = { ...WELCOME_BACK, ...(spec.welcomeBack || {}) };
  const seen = (s) => ({ ...s, welcomeBackSeenFor: lastActivity(s) });
  const practice = preferredPractice(spec, state);
  function main() {
    update(seen);
    const [k, ref] = String(wb.mainTo || '').split(':');
    if (k === 'tool') return go('tool', { id: ref });
    if (k === 'practice') return onStart(ref, wb.mainMinutes ? { minutes: wb.mainMinutes } : {});
    return onStart(practice.id, isUntimed(practice) ? {} : { minutes: Number(ref) || 2 });
  }
  return (
    <div className="pth-card welcome" data-testid="welcome-back">
      <div className="pth-card-title">{wb.title}</div>
      <p className="pth-p">{wb.body}</p>
      <button type="button" className="pth-btn primary wide" onClick={main} data-testid="welcome-main">{wb.main}</button>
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
  );
}

function PracticeTab({ spec, state, isFocus, hasFocus, today, faithOn, update, onBegin, onFirst, go, onTab, onResume, onFocus, onRecognize, morning }) {
  const toward = towardAbility(spec, state, faithOn);
  const welcome = welcomeBackDue(state, today);
  const plan = planSentence(state.plan);
  const way = getWay(spec, state.way);
  const everydayOnly = (state.way && !(way?.practices || []).length && state.sessions.length === 0) || !preferredPractice(spec, state, faithOn);
  const firstPending = !state.firstSessionDone && !everydayOnly ? firstSessionFor(spec, state.way) : null;
  return (
    <div className="pth-tab-body" data-testid="tab-practice">
      {morning}

      {!isFocus && (
        <div className="pth-card slim" data-testid="not-focus">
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

      {!state.paused && welcome && <WelcomeBack spec={spec} state={state} today={today} update={update} go={go} onStart={onBegin} />}

      {state.ownPractice && (
        <div className="pth-card slim" data-testid="own-practice-note"><p className="pth-p">{ownPracticeBody(spec)}</p></div>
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
        ) : firstPending ? (
          <FirstCard spec={spec} fs={firstPending} way={way} onBegin={() => onFirst(firstPending, way?.id)} testid="your-practice" beginTestid="home-start" />
        ) : (
          <PracticeCard key={`${state.sessions.length}:${state.toward?.id || ''}`} spec={spec} state={state} faithOn={faithOn} toward={toward} onBegin={onBegin} onOther={() => onTab('explore')} />
        )
      )}

      {!state.paused && !everydayOnly && (
        <div className="pth-plan-line">
          {plan && <p className="pth-plan" data-testid="home-plan">{plan}</p>}
          <p className="pth-small dim" data-testid="rhythm-line">
            {practisedOn(state, today) ? RHYTHM_COPY.practisedToday : isRhythmDay(state.rhythm, today) ? RHYTHM_COPY.rhythmDay : RHYTHM_COPY.anyDay}
          </p>
        </div>
      )}

      {!state.paused && (
        <TowardCard
          spec={spec}
          state={state}
          toward={toward}
          faithOn={faithOn}
          onTool={(id) => go('tool', { id })}
          onBegin={onBegin}
          onNoticed={onRecognize}
          onChange={() => onTab('tree')}
        />
      )}

      <section className="mtx-sec">
        <h3 className="mtx-sec-h">{PRACTICE_COPY.inTheMoment}</h3>
        <div className="pth-tool-chips">
          {spec.tools.map(t => (
            <button key={t.id} type="button" className="pth-tool-chip" onClick={() => go('tool', { id: t.id })} data-testid={`home-tool-${t.id}`}>
              <span aria-hidden="true">{t.icon}</span> {t.name}
            </button>
          ))}
        </div>
      </section>

      {!state.paused && state.firstSessionDone && !state.setupDone && (
        <button type="button" className="pth-note-card" onClick={() => go('setup')} data-testid="make-it-yours-card">
          <span className="pth-card-kicker">{MAKE_IT_YOURS.title}</span>
          <span className="pth-card-title">Your reasons, a rhythm, and a simple plan</span>
        </button>
      )}

      <p className="pth-foot">
        {spec.safety.practice} <button type="button" className="pth-link inline" onClick={() => go('safety')} data-testid="open-safety">Safety</button>
      </p>
    </div>
  );
}

/** A first experience, ready to begin: its own name, length and words. */
export function FirstCard({ spec, fs, way, onBegin, testid, beginTestid }) {
  return (
    <div className="pth-today-card first" data-testid={testid} data-first={fs.id}>
      <div className="pth-today-scene"><NightScene look={lookOf(spec).id} scene={fs.scene || spec.scene} variant="card" still /></div>
      <div className="pth-today-body">
        <span className="pth-card-kicker">{PRACTICE_COPY.firstKicker}</span>
        <div className="pth-today-name">{fs.name}</div>
        <div className="pth-today-meta">{[fs.minutes ? `${fs.minutes} min` : null, way?.name].filter(Boolean).join(' · ')}</div>
        <p className="pth-today-what" data-testid="first-intro">{fs.intro}</p>
        <button type="button" className="pth-begin" onClick={onBegin} data-testid={beginTestid}>
          <Play /> {PRACTICE_COPY.begin}
        </button>
      </div>
    </div>
  );
}

/** A Path not yet started: its first practice, other ways in, and what it is. */
function NewPathTab({ spec, faithOn, onTry }) {
  const [forYou, setForYou] = useState(false);
  const way = defaultWay(spec, faithOn);
  const fs = way ? getFirstSession(spec, way.first) : null;
  const ways = visibleWays(spec, faithOn);
  const others = ways.filter(w => w.first && w.id !== way?.id);
  const everyday = ways.find(w => !w.first && !(w.practices || []).length);
  return (
    <div className="pth-tab-body" data-testid="tab-practice">
      {fs && <FirstCard spec={spec} fs={fs} way={way} onBegin={() => onTry(way.id)} testid="path-first" beginTestid={`try-${way.id}`} />}
      {(others.length > 0 || everyday) && (
        <section className="mtx-sec">
          <h3 className="mtx-sec-h">{PRACTICE_COPY.otherWays}</h3>
          <div className="pth-chips wrap">
            {others.map(w => (
              <button key={w.id} type="button" className="pth-chip" onClick={() => onTry(w.id)} data-testid={`try-${w.id}`}>{w.tryLabel}</button>
            ))}
          </div>
          {everyday && <button type="button" className="pth-link" onClick={() => onTry(everyday.id)} data-testid="try-everyday">{everyday.tryLabel}</button>}
        </section>
      )}
      <div className="pth-about" data-testid="path-page" data-path={spec.id}>
        <p className="pth-promise">{spec.promise}</p>
        <section className="mtx-sec">
          <h3 className="mtx-sec-h">Skills this Path helps you practice</h3>
          <ul className="pth-skills">{spec.skills.map(s => <li key={s}>{s}</li>)}</ul>
        </section>
        <section className="mtx-sec"><h3 className="mtx-sec-h">How it works</h3><p className="pth-p">{spec.howItWorks}</p></section>
        <p className="pth-honest">{spec.honest}</p>
        <button type="button" className="pth-disclose" aria-expanded={forYou} onClick={() => setForYou(v => !v)} data-testid="for-you-toggle">
          Is this for you? <span aria-hidden="true">{forYou ? '▴' : '▾'}</span>
        </button>
        {forYou && <p className="pth-p" data-testid="for-you">{spec.forYou}</p>}
      </div>
    </div>
  );
}

// ── Skill tree ──────────────────────────────────────────────────────────────

function TreeTab({ spec, state, today, faithOn, update, go, onNode, onExperience }) {
  const stage = stageOf(spec, state);
  const offer = state && !state.paused ? stageOffer(spec, state) : null;
  const model = treeModel(spec, state, faithOn);
  const recognized = model.abilities.filter(x => x.status === 'recognized').length;
  const copy = lookOf(spec);
  return (
    <div className="pth-tab-body tree" data-testid="tab-tree">
      <div className="pth-tree-head">
        {state ? <StageStrip stage={stage} onOpen={() => go('stage')} compact /> : <div className="pth-tree-title">{copy.tree}</div>}
        <p className="pth-small dim" data-testid="tree-count">
          {state ? `${recognized} of ${model.abilities.length} abilities recognized` : 'Every ability here grows from practice you enjoy. Tap any of them to see what it looks like.'}
        </p>
      </div>
      {offer && (
        <StageOffer
          offer={offer}
          ownPractice={!!state.ownPractice}
          onMove={() => update(s => moveStage(spec, s, offer.id, today))}
          onNotNow={() => update(s => declineStageOffer(s, offer.id, today))}
        />
      )}
      <SkillTree spec={spec} state={state} faithOn={faithOn} onNode={onNode} onExperience={onExperience} />
      <TreeLegend spec={spec} />
      {state && (
        <div className="pth-tree-links">
          <button type="button" className="pth-link" onClick={() => go('abilities')} data-testid="open-abilities">View as a list</button>
          <button type="button" className="pth-link" onClick={() => go('journey')} data-testid="open-journey">{EXPLORE_COPY.journey}</button>
        </div>
      )}
    </div>
  );
}

// ── Explore ─────────────────────────────────────────────────────────────────

function ExploreTab({ spec, state, faithOn, go }) {
  const tried = triedTechniques(state);
  const look = lookOf(spec).id;
  return (
    <div className="pth-tab-body" data-testid="tab-explore">
      <section className="mtx-sec">
        <h3 className="mtx-sec-h">{EXPLORE_COPY.practices}</h3>
        <p className="pth-small dim">{EXPLORE_COPY.practicesLead}</p>
        <div className="pth-list">
          {visiblePractices(spec, faithOn).map(p => {
            const n = (p.variations || []).length;
            const t = (p.variations || []).filter(v => tried.has(`${p.id}:${variationKey(v)}`)).length;
            const builds = (p.builds || []).map(id => getAbility(spec, id)?.name).filter(Boolean);
            return (
              <Row
                key={p.id}
                thumb={<NightScene look={look} scene={p.scene} variant="thumb" still />}
                title={p.name}
                sub={[builds.length ? `${EXPLORE_COPY.builds} ${builds.join(' · ')}` : p.tag, n ? `${t ? `${t} of ${n}` : n} techniques${t ? ' tried' : ''}` : null].filter(Boolean).join(' — ')}
                testid={`practice-${p.id}`}
                onClick={() => go('practice', { id: p.id })}
              />
            );
          })}
        </div>
      </section>

      <section className="mtx-sec">
        <h3 className="mtx-sec-h">{EXPLORE_COPY.tools}</h3>
        <div className="pth-list">
          {spec.tools.map(t => (
            <Row key={t.id} icon={t.icon} title={t.name} sub={`${t.when} · ${t.time}`} testid={`tool-${t.id}`} onClick={() => go('tool', { id: t.id })} />
          ))}
        </div>
      </section>

      <div className="pth-list compact">
        <Row icon="📖" title={EXPLORE_COPY.understanding} sub={EXPLORE_COPY.understandingLead} onClick={() => go('notes')} testid="open-notes" />
        {state && <Row icon="🗺️" title={EXPLORE_COPY.journey} sub={EXPLORE_COPY.journeyLead} onClick={() => go('journey')} testid="explore-journey" />}
        {state && <Row icon="🧭" title={EXPLORE_COPY.ways} sub={visibleWays(spec, faithOn).map(w => w.name).join(', ')} onClick={() => go('ways')} testid="open-ways" />}
        {state && <Row icon="🌱" title={EXPLORE_COPY.own} onClick={() => go('onYourOwn')} testid="open-on-your-own" />}
        <Row icon="ℹ️" title={EXPLORE_COPY.about} onClick={() => go('path')} testid="open-about" />
        <Row icon="🛟" title={EXPLORE_COPY.safety} onClick={() => go('safety')} testid="explore-safety" />
      </div>
    </div>
  );
}

// ── The menu ────────────────────────────────────────────────────────────────

export function PathMenu({ spec, state, isFocus, onClose, go, onPause, onResume, onFocus, onLeave }) {
  const item = (icon, title, testid, fn, sub = null) => (
    <Row key={testid} icon={icon} title={title} sub={sub} testid={testid} onClick={() => { onClose(); fn(); }} />
  );
  return (
    <div className="pth-sheet-wrap" onClick={onClose} role="presentation">
      <div className="pth-sheet" role="dialog" aria-modal="true" aria-label={MENU_COPY.title} onClick={(e) => e.stopPropagation()} data-testid="path-menu-sheet">
        <div className="pth-sheet-grip" aria-hidden="true" />
        <button type="button" className="pth-sheet-close" onClick={onClose} aria-label={MENU_COPY.close}>✕</button>
        <div className="pth-sheet-body">
          <div className="pth-card-kicker">{spec.shortName}</div>
          <div className="pth-list compact">
            {item('⚙️', MENU_COPY.settings, 'open-settings', () => go('settings'))}
            {item('✍️', MENU_COPY.setup, 'open-setup', () => go('setup'), 'Your reasons, a rhythm, and a simple plan')}
            {item('◐', MENU_COPY.stage, 'open-stage', () => go('stage'), stageOf(spec, state).name)}
            {item('🗺️', MENU_COPY.journey, 'menu-journey', () => go('journey'), 'Milestones, notes and moments')}
            {item('🤔', MENU_COPY.stuck, 'open-stuck', () => go('stuck'))}
            {state.paused
              ? item('▶', MENU_COPY.resume, 'menu-resume', onResume)
              : item('⏸', MENU_COPY.pause, 'menu-pause', onPause, 'Everything stays exactly as it is')}
            {isFocus
              ? item('↩', MENU_COPY.leave(spec), 'menu-leave', onLeave, 'It leaves Home and Today. Everything is kept.')
              : item('◎', MENU_COPY.focus(spec), 'menu-focus', onFocus)}
            {item('ℹ️', MENU_COPY.about, 'menu-about', () => go('path'))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── The Path ────────────────────────────────────────────────────────────────

export default function PathMain({
  spec, state, tab = 'practice', isFocus, hasFocus, today, faithOn, update, onTab, onBegin, onFirst, onTry, go,
  onResume, onFocus, onRecognize, onNode, onExperience, onMenu, morning = null,
}) {
  const stage = state ? stageOf(spec, state) : null;
  const pending = state ? pendingReflectionDue(state, today) : null;
  return (
    <div className="mtx-body pth-main" data-testid="path-home" data-path={spec.id} data-tab={tab} data-new={state ? 'no' : 'yes'}>
      <div className="pth-main-head">
        <div className="pth-main-title">
          <div className="mtx-kicker">{areaName(spec.area)}{stage ? ` · ${stage.name}` : ''}</div>
          <h2 className="pth-main-name">{spec.name}</h2>
        </div>
        {state && (
          <button type="button" className="pth-menu-btn" onClick={onMenu} aria-label={`${MENU_COPY.title}: settings, journey, stage and more`} data-testid="path-menu">
            <span aria-hidden="true">⋯</span>
          </button>
        )}
      </div>
      <Tabs tab={tab} onTab={onTab} spec={spec} />

      {tab === 'practice' && (state
        ? <PracticeTab spec={spec} state={state} isFocus={isFocus} hasFocus={hasFocus} today={today} faithOn={faithOn} update={update} onBegin={onBegin} onFirst={onFirst} go={go} onTab={onTab} onResume={onResume} onFocus={onFocus} onRecognize={onRecognize} morning={pending ? morning : null} />
        : <NewPathTab spec={spec} faithOn={faithOn} onTry={onTry} />)}
      {tab === 'tree' && <TreeTab spec={spec} state={state} today={today} faithOn={faithOn} update={update} go={go} onNode={onNode} onExperience={onExperience} />}
      {tab === 'explore' && <ExploreTab spec={spec} state={state} faithOn={faithOn} go={go} />}
    </div>
  );
}

/** The library: every Path, by area, each with its first practice ready to begin. */
export function Library({ paths, focusId, faithOn, onOpen, onBegin }) {
  const [area, setArea] = useState('all');
  const areas = LIBRARY_AREAS;
  const list = AVAILABLE_PATHS.filter(p => area === 'all' || p.area === area);
  const chips = [{ id: 'all', name: LIBRARY.all }, ...areas];
  const statusText = PATH_STATUS;
  return (
    <div className="mtx-body pth-library" data-testid="paths-library">
      <div className="pth-lib-head">
        <div className="mtx-kicker">{LIBRARY.title}</div>
        <h2 className="pth-lib-title">{LIBRARY.growQuestion}</h2>
        <p className="mtx-lead">{LIBRARY_COPY.lead}</p>
      </div>
      {areas.length > 1 && (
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
          const way = defaultWay(p, faithOn);
          const fs = way ? getFirstSession(p, way.first) : null;
          const practice = st ? preferredPractice(p, st, faithOn) : null;
          const meta = st
            ? (st.paused ? statusText.paused : practice && !isUntimed(practice) ? LIBRARY_COPY.first(practice.name, preferredMinutes(p, st, practice.id)) : statusText[status])
            : fs ? LIBRARY_COPY.first(fs.name, fs.minutes) : p.time;
          return (
            <article key={p.id} className="pth-lib-card" style={pathThemeStyle(p)} data-testid={`library-${p.id}`} data-status={status || 'new'}>
              <button type="button" className="pth-lib-open" onClick={() => onOpen(p.id)} aria-label={`${p.name}. ${status ? statusText[status] : p.promise}`}>
                <span className="pth-lib-tree" aria-hidden="true"><SkillTree spec={p} state={st} faithOn={faithOn} mini /></span>
                <span className="pth-lib-text">
                  <span className="pth-lib-area">{areaName(p.area)}{status ? ` · ${statusText[status]}` : ''}</span>
                  <span className="pth-lib-name">{p.name}</span>
                  <span className="pth-lib-promise">{p.promise}</span>
                </span>
              </button>
              <div className="pth-lib-foot">
                <span className="pth-lib-meta">{meta}</span>
                <button
                  type="button"
                  className={`pth-lib-begin${status === 'focus' || (!status && !focusId) ? ' strong' : ''}`}
                  onClick={() => onBegin(p.id)}
                  data-testid={`library-begin-${p.id}`}
                  aria-label={`${st && !st.paused ? LIBRARY_COPY.continue : LIBRARY_COPY.begin}: ${p.name}`}
                >
                  {st && !st.paused ? LIBRARY_COPY.continue : LIBRARY_COPY.begin}
                </button>
              </div>
            </article>
          );
        })}
      </div>
      <p className="pth-lib-foot-note">{LIBRARY_COPY.foot}</p>
    </div>
  );
}


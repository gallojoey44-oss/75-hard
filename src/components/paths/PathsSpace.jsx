import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getTodayStr } from '../../utils/dateUtils';
import { AVAILABLE_PATHS, getPathSpec } from '../../data/paths';
import {
  AREAS, LIBRARY, TREE_COPY, SKILL_KINDS, SKILL_COPY, GUIDE_SECTIONS, GUIDE_COPY, PASSAGE_COPY, NOTES_COPY,
  CRISIS_LINE, PRIVACY, DISCLOSURE_COPY, forgeDailyDisclosure, EVERYDAY_OFFER,
} from '../../data/paths/framework';
import {
  readPaths, pathState, skillStatuses, treeProgress, recognizeSkill, unrecognizeSkill, newlyOpen,
  getSkill, leadsTo, pathNotes, deleteNote, passageFor, passageSource, recognitions, recognizedAbove, canUndo,
} from '../../utils/paths';
import { pathThemeStyle } from '../../utils/pathTheme';
import { forgeDailyMissedDayXP, forgeDailyHabitMissXP } from '../../utils/forgeDailyRate';
import { everydayOpen } from '../../utils/baselineChoice';
import SkillTree, { MiniTree, SkillBadge, SkillIcon } from './SkillTree';

/**
 * Paths of Growth — a space of its own, opened from Home.
 *
 * Two screens and a sheet. The library lists every Path; a Path is its skill
 * tree; tapping a skill opens its sheet, which says what the skill means, how
 * to develop it, how to enjoy practicing it and how to recognize real
 * progress. Everything is readable at any time. The person marks a skill when
 * it is true in their own life; nothing else is tracked, timed or counted.
 *
 * Every screen works for every Path: content comes from the Path's
 * definition, progress from `profile.paths`, and writes go through
 * updatePaths and nowhere else. No habit is ticked, no day record is touched,
 * and no XP is earned or lost. No audio, no animation.
 */

const areaName = (id) => AREAS.find(a => a.id === id)?.name || '';
const shortDate = (iso) => {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};
const whenLabel = (iso, today) => (iso === today ? 'today' : shortDate(iso) ? `on ${shortDate(iso)}` : 'earlier');
const isLocked = (st) => st === 'near' || st === 'far';

/**
 * `entry`: where to open — `{ pathId }` for one Path, `{ library: true }` for
 * the list; by default, the Path Home shows. `onChooseEveryday`: the host's
 * switch to Everyday, offered by the Forge Daily note. Paths themselves never
 * run an app transition.
 */
export default function PathsSpace({ entry = null, onBack, onChooseEveryday = null }) {
  const { profile, updatePaths, getChallengeMeta, isForgeDaily } = useApp();
  const today = getTodayStr();
  const faithOn = !!profile?.faithEnabled;
  const paths = readPaths(profile);
  const focusSpec = paths.focus ? getPathSpec(paths.focus) : null;
  const focusId = focusSpec && focusSpec.available !== false && pathState(paths, focusSpec.id) ? focusSpec.id : null;

  // The Forge Daily note, once per Forge Daily period: Paths never earn or
  // cost XP, but Forge Daily may be running beside one, and with XP Penalties
  // on its missed days cost XP. The note offers Everyday, where nothing is
  // gained or lost, before someone begins a Path, so a Path is never practiced
  // under deductions nobody chose. Keyed by the period's start, so landing in
  // Forge Daily again later brings the note back once.
  const fdRunning = !!isForgeDaily?.() && profile?.xpPenalties !== false;
  const disclosureSeen = !!profile?.challengeStart && paths.disclosureSeenFor === profile.challengeStart;
  const needsDisclosure = fdRunning && !disclosureSeen;
  const markDisclosed = () => updatePaths(p => ({ ...p, disclosureSeenFor: profile?.challengeStart || null }));

  const initialPath = (() => {
    if (entry?.library) return null;
    if (entry?.pathId && getPathSpec(entry.pathId)?.available !== false) return entry.pathId;
    return focusId;
  })();
  const [pathId, setPathId] = useState(initialPath);
  const [sheet, setSheet] = useState(() => (initialPath && needsDisclosure ? { kind: 'disclosure' } : null));
  const rootRef = useRef(null);
  const spec = pathId ? getPathSpec(pathId) : null;
  const state = spec ? pathState(paths, spec.id) : null;
  const statuses = spec ? skillStatuses(spec, state) : {};

  const openPath = (id) => { setPathId(id); setSheet(needsDisclosure ? { kind: 'disclosure' } : null); };
  const toLibrary = () => { setPathId(null); setSheet(null); };
  const closeSheet = () => setSheet(null);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (sheet) setSheet(null); else onBack?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheet, onBack]);

  // Opening a Path shows where someone is: the lowest skill open to them,
  // clear of the footer. No smooth scrolling: the screen simply starts there.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    if (!pathId) { root.scrollTop = 0; return undefined; }
    const frame = requestAnimationFrame(() => {
      const open = [...root.querySelectorAll('.pth-node[data-status="open"]')];
      root.scrollTop = 0;
      if (!open.length) return;
      const lowest = Math.max(...open.map(n => n.getBoundingClientRect().bottom));
      const foot = root.querySelector('.pth-foot')?.offsetHeight || 0;
      const over = lowest + 56 - (root.getBoundingClientRect().bottom - foot);
      if (over > 0) root.scrollTop = over;
    });
    return () => cancelAnimationFrame(frame);
  }, [pathId]);

  function recognize(skillId) {
    const before = skillStatuses(spec, state);
    const next = recognizeSkill(paths, spec, skillId, today);
    if (next === paths) return;
    const after = skillStatuses(spec, pathState(next, spec.id));
    updatePaths(p => recognizeSkill(p, spec, skillId, today));
    setSheet({ kind: 'skill', id: skillId, opened: newlyOpen(spec, before, after) });
  }

  function undo(skillId) {
    updatePaths(p => unrecognizeSkill(p, spec, skillId));
    setSheet({ kind: 'skill', id: skillId });
  }

  const notes = spec ? pathNotes(state) : [];
  const progress = spec ? treeProgress(spec, state) : null;
  const mastery = spec?.skills.find(s => s.kind === 'mastery');

  return (
    <div
      ref={rootRef}
      className="mtx pth"
      style={pathThemeStyle(spec)}
      role="dialog"
      aria-modal="true"
      aria-label={LIBRARY.title}
      data-testid="paths-space"
      data-screen={spec ? 'path' : 'library'}
      data-path={spec?.id || ''}
    >
      <header className="mtx-head">
        {spec ? (
          <button type="button" className="mtx-back" onClick={toLibrary} data-testid="paths-back"><span aria-hidden="true">‹</span> Paths</button>
        ) : <span className="mtx-head-title">{LIBRARY.title}</span>}
        <button type="button" className="mtx-close" onClick={onBack} aria-label="Close Paths">✕</button>
      </header>

      {!spec && <Library paths={paths} focusId={focusId} onOpen={openPath} />}

      {spec && (
        <div className="pth-path" data-testid="path-screen">
          <div className="pth-path-head">
            <div className="pth-path-top">
              <h2 className="pth-path-name">{spec.shortName}</h2>
              <span className="pth-count" data-testid="path-count">{TREE_COPY.count(progress.done, progress.total)}</span>
            </div>
            <p className="pth-purpose">{spec.promise}</p>
          </div>
          <SkillTree spec={spec} statuses={statuses} onSelect={(id) => setSheet({ kind: 'skill', id })} />
          <div className="pth-foot">
            <span className="pth-foot-note" data-testid="path-foot-note">
              {progress.done === 0 ? TREE_COPY.firstHint
                : statuses[mastery?.id] === 'done' ? TREE_COPY.mastered
                : <><b>{TREE_COPY.openCount(progress.open)}</b>{TREE_COPY.openTail}</>}
            </span>
            <button type="button" className="pth-guide-btn" onClick={() => setSheet({ kind: 'guide' })} data-testid="guide-open">
              <svg viewBox="0 0 24 24" aria-hidden="true"><SkillIcon name="book-open" /></svg>
              {notes.length ? TREE_COPY.guideAndNotes : TREE_COPY.guide}
            </button>
          </div>
        </div>
      )}

      {spec && sheet && (
        <div className="pth-sheet-wrap">
          <div className="pth-backdrop" onClick={closeSheet} aria-hidden="true" />
          {sheet.kind === 'skill' && getSkill(spec, sheet.id) && (
            <SkillSheet
              key={sheet.id}
              spec={spec}
              skill={getSkill(spec, sheet.id)}
              statuses={statuses}
              state={state}
              opened={sheet.opened || []}
              faithOn={faithOn}
              today={today}
              onMark={recognize}
              onUndo={undo}
              onGo={(id) => setSheet({ kind: 'skill', id })}
              onClose={closeSheet}
            />
          )}
          {sheet.kind === 'guide' && (
            <GuideSheet
              spec={spec}
              notes={notes}
              onDelete={(note) => updatePaths(p => deleteNote(p, spec.id, note))}
              onClose={closeSheet}
            />
          )}
          {sheet.kind === 'disclosure' && (
            <DisclosureSheet
              spec={spec}
              profile={profile}
              meta={getChallengeMeta?.()}
              canSwitch={!!onChooseEveryday}
              onKeep={() => { markDisclosed(); closeSheet(); }}
              onSwitch={() => { if (onChooseEveryday?.()) { markDisclosed(); closeSheet(); } }}
              onClose={closeSheet}
            />
          )}
        </div>
      )}
    </div>
  );
}

// ── The library ─────────────────────────────────────────────────────────────

function Library({ paths, focusId, onOpen }) {
  return (
    <div className="mtx-body pth-lib" data-testid="paths-library">
      <h2 className="pth-lib-q">{LIBRARY.growQuestion}</h2>
      <p className="mtx-lead">{LIBRARY.lead}</p>
      <div className="pth-lib-list">
        {AVAILABLE_PATHS.map(p => {
          const st = pathState(paths, p.id);
          const statuses = skillStatuses(p, st);
          const pr = treeProgress(p, st);
          return (
            <button
              key={p.id}
              type="button"
              className="pth-lib-card"
              style={pathThemeStyle(p)}
              onClick={() => onOpen(p.id)}
              data-testid={`library-${p.id}`}
              data-status={focusId === p.id ? 'focus' : st ? 'kept' : 'new'}
            >
              <span className="pth-lib-text">
                <span className="pth-lib-area">{areaName(p.area)}{focusId === p.id ? <span className="pth-lib-yours"> · {LIBRARY.yourPath}</span> : null}</span>
                <span className="pth-lib-name"><span aria-hidden="true">{p.emoji}</span> {p.shortName}</span>
                <span className="pth-lib-promise">{p.promise}</span>
                <span className="pth-lib-meta">{pr.done ? LIBRARY.progress(pr.done, pr.total, pr.open) : LIBRARY.begin}</span>
              </span>
              <MiniTree spec={p} statuses={statuses} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── A skill ─────────────────────────────────────────────────────────────────

function Sheet({ label, testid, children, onClose }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="pth-sheet" role="dialog" aria-modal="true" aria-label={label} data-testid={testid} ref={ref} tabIndex={-1}>
      <div className="pth-grab" aria-hidden="true" />
      {children}
      {onClose && <button type="button" className="pth-x" onClick={onClose} aria-label="Close">✕</button>}
    </div>
  );
}

function SkillSheet({ spec, skill, statuses, opened, faithOn, today, state, onMark, onUndo, onGo, onClose }) {
  const st = statuses[skill.id];
  const implied = recognitions(spec, state).implied.has(skill.id);
  const leads = leadsTo(spec, skill.id);
  const where = skill.branch === null ? '' : ` in ${spec.branches[skill.branch]}`;
  const names = (ids) => {
    const list = ids.map(id => getSkill(spec, id)?.name).filter(Boolean);
    return list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list[0] || '';
  };
  const chip = (id) => {
    const s = getSkill(spec, id);
    const cs = statuses[id];
    return (
      <button key={id} type="button" className={`pth-chip ${cs}`} onClick={() => onGo(id)} data-skill={id}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><SkillIcon name={cs === 'done' ? 'check' : isLocked(cs) ? 'lock' : s.icon} /></svg>
        {s.label || s.name}
      </button>
    );
  };
  return (
    <Sheet label={skill.name} testid="skill-sheet" onClose={onClose}>
      <div className="pth-sk-head" data-skill={skill.id} data-status={st}>
        <SkillBadge skill={skill} status={st} />
        <div>
          <div className="pth-sk-kind">{SKILL_KINDS[skill.kind]}{where}</div>
          <h3 className="pth-sk-name">{skill.name}</h3>
        </div>
      </div>

      <section className="pth-sk-part">
        <h4>{SKILL_COPY.meaning}</h4>
        <p>{skill.meaning}</p>
        {skill.note && <p className="pth-sk-note" data-testid="mastery-note">{skill.note}</p>}
      </section>

      {isLocked(st) && (
        <section className="pth-sk-part pth-sk-opens" data-testid="skill-opens-when">
          <h4>{SKILL_COPY.opensWhen}</h4>
          <div className="pth-reqs">
            {skill.requires.map(id => {
              const s = getSkill(spec, id);
              // Yours: a check. Open to you now: its own icon. Not yet: a lock.
              const state = statuses[id] === 'done' ? 'done' : statuses[id] === 'open' ? 'open' : 'locked';
              const icon = state === 'done' ? 'check' : state === 'open' ? s.icon : 'lock';
              return (
                <button key={id} type="button" className={`pth-req${state === 'done' ? ' ok' : state === 'open' ? ' open' : ''}`} onClick={() => onGo(id)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true" data-icon={icon}><SkillIcon name={icon} /></svg>
                  <span>{s.name}</span>
                  <span className="pth-req-st">{SKILL_COPY.state[state]}</span>
                </button>
              );
            })}
          </div>
          <p className="pth-fine">{SKILL_COPY.opensNote}</p>
        </section>
      )}

      <section className="pth-sk-part">
        <h4>{SKILL_COPY.develop}</h4>
        <p>{skill.develop}</p>
        {faithOn && skill.faithDevelop && <p className="pth-sk-faith" data-testid="faith-develop"><strong>{SKILL_COPY.withFaith}.</strong> {skill.faithDevelop}</p>}
      </section>

      {skill.passages && <PassageBlock spec={spec} faithOn={faithOn} today={today} />}

      <section className="pth-sk-part pth-sk-enjoy" data-testid="skill-enjoy">
        <h4>{SKILL_COPY.enjoy}</h4>
        <p>{skill.enjoy}</p>
      </section>

      <section className="pth-sk-part">
        <h4>{SKILL_COPY.progress}</h4>
        <p>{skill.progress}</p>
      </section>

      {st === 'done' && (implied ? (
        <div className="pth-done" data-testid="skill-implied">
          <svg viewBox="0 0 24 24" aria-hidden="true"><SkillIcon name="check" /></svg>
          <span>{SKILL_COPY.implied(names(recognizedAbove(spec, state, skill.id)))}</span>
        </div>
      ) : (
        <>
          <div className="pth-done" data-testid="skill-recognized">
            <svg viewBox="0 0 24 24" aria-hidden="true"><SkillIcon name="check" /></svg>
            <span>{SKILL_COPY.recognized(whenLabel(state?.abilities?.[skill.id]?.on, today))}</span>
            {canUndo(spec, state, skill.id) && (
              <button type="button" className="pth-undo" onClick={() => onUndo(skill.id)} data-testid="skill-undo">{SKILL_COPY.undo}</button>
            )}
          </div>
          {!canUndo(spec, state, skill.id) && <p className="pth-fine" data-testid="skill-stays">{SKILL_COPY.stays}</p>}
        </>
      ))}
      {st === 'done' && opened.length > 0 && (
        <section className="pth-sk-part" data-testid="skill-now-open">
          <h4>{SKILL_COPY.nowOpen}</h4>
          <div className="pth-chips">{opened.map(chip)}</div>
        </section>
      )}

      {leads.length > 0 && !(st === 'done' && opened.length > 0) && (
        <section className="pth-sk-part" data-testid="skill-leads">
          <h4>{SKILL_COPY.leadsTo}</h4>
          <div className="pth-chips">{leads.map(s => chip(s.id))}</div>
        </section>
      )}

      {st === 'open' && (
        <div className="pth-act">
          <button type="button" className="pth-btn primary wide" onClick={() => onMark(skill.id)} data-testid="skill-recognize">{SKILL_COPY.mark}</button>
          <p className="pth-fine center">{SKILL_COPY.markNote}</p>
        </div>
      )}
    </Sheet>
  );
}

/** One passage at a time, the same all day; "Another passage" steps on. Nothing is recorded. */
function PassageBlock({ spec, faithOn, today }) {
  const [offset, setOffset] = useState(0);
  const p = passageFor(spec, faithOn, today, offset);
  if (!p) return null;
  return (
    <figure className="pth-passage" data-testid="passage" data-passage={p.id} data-retold={p.retold ? 'yes' : 'no'}>
      <div className="pth-passage-kicker">{PASSAGE_COPY.title}: {p.theme}</div>
      {p.retold ? <p className="pth-passage-text">{p.text}</p> : <blockquote className="pth-passage-text">{p.text}</blockquote>}
      <figcaption className="pth-passage-source">{passageSource(p, PASSAGE_COPY.retold)}</figcaption>
      <p className="pth-passage-q"><strong>{PASSAGE_COPY.carry}:</strong> {p.questions[0]}</p>
      <button type="button" className="pth-link" onClick={() => setOffset(o => o + 1)} data-testid="passage-next">{PASSAGE_COPY.another}</button>
    </figure>
  );
}

// ── The guide ───────────────────────────────────────────────────────────────

function GuideSheet({ spec, notes, onDelete, onClose }) {
  const [confirming, setConfirming] = useState(null);
  return (
    <Sheet label={GUIDE_COPY.title(spec.shortName)} testid="guide-sheet" onClose={onClose}>
      <div className="pth-sk-head plain">
        <div>
          <div className="pth-sk-kind">{GUIDE_COPY.kicker}</div>
          <h3 className="pth-sk-name">{GUIDE_COPY.title(spec.shortName)}</h3>
        </div>
      </div>
      <p className="pth-honest">{spec.honest}</p>
      <div className="pth-guide">
        {GUIDE_SECTIONS.map((sec, i) => {
          const g = spec.guide.find(x => x.id === sec.id);
          return (
            <details key={sec.id} open={i === 0} data-section={sec.id}>
              <summary>{sec.title}</summary>
              <ul>{(g?.points || []).map((t, j) => <li key={j}>{t}</li>)}</ul>
            </details>
          );
        })}
        <details data-section="safety">
          <summary>{GUIDE_COPY.safety}</summary>
          <p>{spec.safety.practice}</p>
          <p>{spec.safety.support}</p>
          <p>{spec.safety.stop}</p>
          {(spec.safety.specific || []).length > 0 && <ul>{spec.safety.specific.map((t, j) => <li key={j}>{t}</li>)}</ul>}
        </details>
        <details data-section="sources">
          <summary>{GUIDE_COPY.sources}</summary>
          <p className="pth-fine">{GUIDE_COPY.sourcesLead}</p>
          <ol className="pth-sources">{spec.sources.map((t, j) => <li key={j}>{t}</li>)}</ol>
        </details>
        {notes.length > 0 && (
          <details data-section="notes" data-testid="notes-section">
            <summary>{NOTES_COPY.title} ({notes.length})</summary>
            <p className="pth-fine">{NOTES_COPY.lead} {PRIVACY}</p>
            <ul className="pth-notes">
              {notes.map(n => (
                <li key={`${n.kind}-${n.id}`} className="pth-note" data-testid="path-note" data-note={n.id}>
                  <div className="pth-note-date">{shortDate(n.date)}</div>
                  {n.prompt && <div className="pth-note-prompt">{n.prompt}</div>}
                  <p className="pth-note-text">{n.text}</p>
                  {confirming === n.id ? (
                    <div className="pth-note-confirm" role="group" aria-label={NOTES_COPY.confirm}>
                      <p>{NOTES_COPY.confirm}</p>
                      <div className="pth-note-actions">
                        <button type="button" className="pth-btn ghost" onClick={() => setConfirming(null)} data-testid="note-delete-cancel">{NOTES_COPY.keep}</button>
                        <button type="button" className="pth-btn danger" onClick={() => { setConfirming(null); onDelete(n); }} data-testid="note-delete-confirm">{NOTES_COPY.confirmYes}</button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" className="pth-link quiet" onClick={() => setConfirming(n.id)} data-testid="note-delete">{NOTES_COPY.delete}</button>
                  )}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      <p className="pth-crisis">{CRISIS_LINE}</p>
    </Sheet>
  );
}

// ── Forge Daily ─────────────────────────────────────────────────────────────

function DisclosureSheet({ spec, profile, meta, canSwitch, onKeep, onSwitch, onClose }) {
  const open = canSwitch ? everydayOpen(profile) : { ok: false, reason: 'unavailable' };
  const rate = forgeDailyMissedDayXP(meta);
  return (
    <Sheet label={DISCLOSURE_COPY.title(spec.shortName)} testid="fd-disclosure" onClose={onClose}>
      <div className="pth-sk-head plain">
        <div>
          <div className="pth-sk-kind">{DISCLOSURE_COPY.kicker}</div>
          <h3 className="pth-sk-name">{DISCLOSURE_COPY.title(spec.shortName)}</h3>
        </div>
      </div>
      <p className="pth-sk-lead">{forgeDailyDisclosure(rate)}</p>
      {open.ok ? (
        <>
          <p className="pth-p" data-testid="everyday-offer">{EVERYDAY_OFFER.body}</p>
          <div className="pth-choice" data-testid="keep-means">
            <span className="pth-choice-title">{EVERYDAY_OFFER.keep}</span>
            <ul>{EVERYDAY_OFFER.keepPoints(rate, forgeDailyHabitMissXP(meta)).map(t => <li key={t}>{t}</li>)}</ul>
          </div>
          <div className="pth-choice highlighted" data-testid="switch-means">
            <span className="pth-choice-title">{EVERYDAY_OFFER.switch}</span>
            <ul>{EVERYDAY_OFFER.switchPoints.map(t => <li key={t}>{t}</li>)}</ul>
          </div>
          <div className="pth-actions">
            <button type="button" className="pth-btn ghost" data-testid="fd-keep" onClick={onKeep}>{EVERYDAY_OFFER.keep}</button>
            <button type="button" className="pth-btn primary" data-testid="fd-switch-everyday" onClick={onSwitch}>{EVERYDAY_OFFER.switch}</button>
          </div>
        </>
      ) : (
        <>
          {open.reason === 'support' && <p className="pth-p" data-testid="everyday-after-support">{EVERYDAY_OFFER.support(profile?.supportChallenge?.name)}</p>}
          <div className="pth-actions">
            <button type="button" className="pth-btn primary" data-testid="fd-keep" onClick={onKeep}>{EVERYDAY_OFFER.ok}</button>
          </div>
        </>
      )}
    </Sheet>
  );
}

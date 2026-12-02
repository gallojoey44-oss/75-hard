import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { getTodayStr, formatDateShort } from '../utils/dateUtils';
import { everydayOpen, forgeDailyReturn } from '../utils/baselineChoice';
import { forgeDailyMissedDayXP, forgeDailyHabitMissXP } from '../utils/forgeDailyRate';
import { BASELINE_COPY } from '../data/baselineCopy';

/**
 * The other baseline, one tap away, with a short confirmation that says what
 * changes. From Forge Daily it offers Everyday; from Everyday it offers Forge
 * Daily, once a week. When the switch isn't open yet it says why instead of
 * showing a button that does nothing.
 *
 * Renders nothing during a challenge: Challenges are chosen in the library.
 */
export default function BaselineSwitch({ variant = 'link', onSwitched = null }) {
  const { profile, isForgeDaily, isEveryday, startEveryday, returnToForgeDaily } = useApp();
  const [confirm, setConfirm] = useState(false);
  const everyday = !!isEveryday?.();
  const forgeDaily = !!isForgeDaily?.();
  if (!everyday && !forgeDaily) return null;

  const today = getTodayStr();
  const btnClass = variant === 'button' ? 'btn btn-secondary btn-full' : 'ncb-switch';

  if (forgeDaily) {
    const open = everydayOpen(profile);
    if (!open.ok) {
      return open.reason === 'support'
        ? <div className="ncb-switch-note" data-testid="everyday-after-support">{BASELINE_COPY.supportFirst(profile?.supportChallenge?.name)}</div>
        : null;
    }
  } else {
    const back = forgeDailyReturn(profile, today);
    if (!back.ok) {
      return <div className="ncb-switch-note" data-testid="forge-daily-opens">{BASELINE_COPY.returnOpens(formatDateShort(back.opensOn))}</div>;
    }
  }

  const toEveryday = forgeDaily;
  const label = toEveryday ? BASELINE_COPY.switchToEveryday : BASELINE_COPY.switchToForgeDaily;
  // Coming back on a day Forge Daily already paid: say those habits stay paid once.
  const earnedToday = (profile?.xpEarnedElsewhere?.[today] || []).length > 0;

  function go() {
    const done = toEveryday ? startEveryday() : returnToForgeDaily();
    setConfirm(false);
    if (done) onSwitched?.();
  }

  return (
    <>
      <button type="button" className={btnClass} onClick={() => setConfirm(true)} data-testid={toEveryday ? 'switch-to-everyday' : 'switch-to-forge-daily'}>
        {label}
      </button>
      {confirm && (
        <div className="modal-overlay" onClick={() => setConfirm(false)}>
          <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="baseline-switch-title" onClick={e => e.stopPropagation()} data-testid="baseline-switch-confirm">
            <h3 id="baseline-switch-title">{toEveryday ? BASELINE_COPY.toEverydayTitle : BASELINE_COPY.toForgeDailyTitle}</h3>
            <p>{toEveryday ? BASELINE_COPY.toEverydayBody : BASELINE_COPY.toForgeDailyBody(forgeDailyMissedDayXP(null), forgeDailyHabitMissXP(null))}</p>
            {!toEveryday && earnedToday && <p data-testid="already-earned-today">{BASELINE_COPY.alreadyEarnedToday}</p>}
            <p style={{ fontSize: 12, color: 'var(--text3)' }}>{BASELINE_COPY.onceAWeek}</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setConfirm(false)}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={go} data-testid="baseline-switch-go">{label}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

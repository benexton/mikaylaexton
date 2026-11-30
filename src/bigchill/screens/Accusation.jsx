import { useState } from 'react';
import BackButton from '../components/BackButton.jsx';
import { WRONG_ACCUSATION_PENALTY_SECONDS } from '../game.config.js';

const FLASH_MS = 1800;
const PENALTY_MINUTES = WRONG_ACCUSATION_PENALTY_SECONDS / 60;

// The deduction finale, only reachable once the team is back at the pools.
// Every wrong guess adds a fixed time penalty (counted in BigChillApp via
// onWrong, so it survives a reload and can't be undone with the back
// button). The culprit id is checked server side via onGuess (see
// bigchillSupabase.js's submitAccusation) - it's never compared in this
// component, so it's never in the client bundle either.
//
// No summary of evidence lives on this screen any more - the case file
// (numbers + the group's own notes from every interview) is the single
// source of truth, opened from here the same way it's opened mid-stop.
export default function Accusation({ suspects, wrongCount, onGuess, onWrong, onCorrect, onOpenCaseFile, onBack }) {
  const [wrongName, setWrongName] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState(null); // null | 'wrong'

  async function accuse(suspect) {
    if (busy) return;
    setBusy(true);
    setError('');
    setWrongName(null);
    try {
      const correct = await onGuess(suspect.id);
      if (correct) {
        onCorrect();
      } else {
        onWrong();
        setWrongName(suspect.name);
        setFlash('wrong');
        setTimeout(() => setFlash(null), FLASH_MS);
      }
    } catch (err) {
      // A guess that never reached the server (no signal, or the server is
      // down) surfaces as the browser's raw network error - "Load failed"
      // on iOS Safari, "Failed to fetch" in Chrome - which means nothing to
      // a player. Say what actually happened instead, and that it cost
      // nothing: onWrong only runs on a real answer from the server.
      const network =
        err instanceof TypeError || /load failed|failed to fetch|network|fetch/i.test(err?.message || '');
      setError(
        network
          ? 'Couldn’t reach the case server to check that guess - check your signal and try again. No time penalty was added.'
          : err.message || 'Could not check that guess. Try again.'
      );
    }
    setBusy(false);
  }

  return (
    <div className="bc-screen bc-stop bc-accusation">
      {flash && <div className={`bc-answer-flash bc-answer-flash-${flash}`} />}
      <BackButton onClick={onBack} />
      <div className="bc-stop-header">
        <p className="bc-kicker">The accusation</p>
        <h2 className="bc-startgate-title">Who stole the heat?</h2>
        {onOpenCaseFile && (
          <button className="bc-btn bc-btn-ghost bc-btn-small" onClick={onOpenCaseFile}>
            Case file
          </button>
        )}
      </div>

      <p className="bc-startgate-sub">
        Check every number and note you gathered before you make the call.
      </p>

      <div className="bc-card bc-penalty-card">
        <p>
          <strong>Careful:</strong> every wrong accusation adds {PENALTY_MINUTES} minutes to your time.
        </p>
        {wrongCount > 0 && (
          <p className="bc-penalty-total">
            Penalty so far: +{wrongCount * PENALTY_MINUTES} minutes
          </p>
        )}
      </div>

      {error && (
        <div className="bc-card bc-wrong-card">
          <p>{error}</p>
        </div>
      )}

      {wrongName && (
        <div className="bc-card bc-wrong-card">
          <p>
            {wrongName} isn&rsquo;t the one. That&rsquo;s +{PENALTY_MINUTES} minutes on your time - look at the
            evidence again.
          </p>
        </div>
      )}

      <div className="bc-accusation-grid">
        {suspects.map((s) => (
          <button key={s.id} className="bc-btn bc-btn-primary" disabled={busy} onClick={() => accuse(s)}>
            Accuse {s.name}
          </button>
        ))}
      </div>
    </div>
  );
}

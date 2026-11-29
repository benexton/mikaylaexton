import BackButton from '../components/BackButton.jsx';
import { WRONG_ACCUSATION_PENALTY_SECONDS } from '../game.config.js';

function formatElapsed(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

// Printable finale screen. The family prints it themselves (browser print),
// no server-generated PDF needed per the build spec.
//
// elapsedSeconds already includes any wrong-accusation penalty - it's the
// team's official time - so the penalty line here is just the breakdown.
export default function Certificate({ juniorNames, team, elapsedSeconds, wrongAccusations, onRestart, onBack }) {
  const hasJuniors = juniorNames && juniorNames.length > 0;
  const names = hasJuniors ? juniorNames.join(' & ') : team || 'The Detective Team';
  const penaltyMinutes = (wrongAccusations * WRONG_ACCUSATION_PENALTY_SECONDS) / 60;

  return (
    <div className="bc-screen bc-certificate-screen">
      <BackButton onClick={onBack} />
      <div className="bc-certificate">
        <p className="bc-kicker">The Big Chill</p>
        <h1>Case Closed</h1>
        {hasJuniors && team && <p className="bc-certificate-team">{team}</p>}
        <p className="bc-certificate-name">{names}</p>
        <p>
          {hasJuniors
            ? `${juniorNames.length > 1 ? 'are' : 'is'} hereby recognised as the Junior Detective${
                juniorNames.length > 1 ? 's' : ''
              } who cracked the case and brought the heat back to Hanmer Springs.`
            : 'is hereby recognised for cracking the case and bringing the heat back to Hanmer Springs.'}
        </p>
        {elapsedSeconds != null && (
          <p className="bc-certificate-time">
            Time taken: {formatElapsed(elapsedSeconds)}
            {wrongAccusations > 0 && (
              <span className="bc-certificate-penalty">
                {' '}
                (includes +{penaltyMinutes} min for {wrongAccusations} wrong accusation
                {wrongAccusations > 1 ? 's' : ''})
              </span>
            )}
          </p>
        )}
      </div>
      <div className="bc-junior-actions bc-no-print">
        <button className="bc-btn bc-btn-primary" onClick={() => window.print()}>
          Print certificate
        </button>
        <button className="bc-btn bc-btn-ghost" onClick={onRestart}>
          Play again
        </button>
      </div>
    </div>
  );
}

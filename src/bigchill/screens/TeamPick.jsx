import { useState } from 'react';
import { TEAMS } from '../game.config.js';

// Picked once, before the clock starts. The team number decides the order
// the suspects are visited in (see TEAMS in game.config.js) - buttons rather
// than a typed number so there's nothing to mistype. The name is optional
// and only shows up on the screens and the certificate.
export default function TeamPick({ initialTeamId, initialTeamName, onContinue }) {
  const [teamId, setTeamId] = useState(initialTeamId);
  const [teamName, setTeamName] = useState(initialTeamName || '');

  function handleSubmit(e) {
    e.preventDefault();
    if (!teamId) return;
    onContinue(teamId, teamName.trim());
  }

  return (
    <div className="bc-screen bc-startgate">
      <span className="bc-startgate-icon" role="img" aria-label="Detective team">
        &#128373;
      </span>
      <p className="bc-kicker">Before you set off</p>
      <h1 className="bc-startgate-title">Which team are you?</h1>
      <p className="bc-startgate-sub">
        Each team visits the suspects in a different order, so make sure every team picks a different number.
      </p>

      <form className="bc-team-form" onSubmit={handleSubmit}>
        <div className="bc-team-grid" role="radiogroup" aria-label="Team number">
          {TEAMS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={teamId === t.id}
              className={`bc-team-btn${teamId === t.id ? ' is-selected' : ''}`}
              onClick={() => setTeamId(t.id)}
            >
              <span className="bc-team-btn-label">Team</span>
              <span className="bc-team-btn-number">{t.id}</span>
            </button>
          ))}
        </div>

        <label className="bc-briefing-names-label" htmlFor="bc-team-name">
          Team name (optional)
        </label>
        <div className="bc-add-name-form">
          <input
            id="bc-team-name"
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            placeholder="e.g. The Steam Squad"
            maxLength={40}
            autoComplete="off"
          />
        </div>

        <button className="bc-btn bc-btn-primary" type="submit" disabled={!teamId}>
          {teamId ? `We're Team ${teamId}` : 'Pick a team number'}
        </button>
      </form>
    </div>
  );
}

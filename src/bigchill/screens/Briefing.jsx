import { useState } from 'react';
import VideoCharacter from '../components/VideoCharacter.jsx';
import BackButton from '../components/BackButton.jsx';
import { NARRATOR_CLIPS, WRONG_ACCUSATION_PENALTY_SECONDS } from '../game.config.js';

const PENALTY_MINUTES = WRONG_ACCUSATION_PENALTY_SECONDS / 60;

// chiefIntro -> premise ("how this works") -> kids' challenges (Junior
// Detective names, zero or more, added one at a time) -> thiefTaunt -> hand
// off to stop 1.
//
// The kids' challenges are on by default and stay on with no names entered
// (names only go on the badge and certificate). Turning them off is a
// deliberate small button, never the screen's main one - it used to be the
// big "No junior detectives" button, which read as "skip" and quietly hid
// every kids' puzzle for the whole game.
export default function Briefing({ onComplete, onBack }) {
  const [stage, setStage] = useState('intro'); // intro | premise | names | taunt
  const [names, setNames] = useState([]);
  const [draft, setDraft] = useState('');
  const [kidsOn, setKidsOn] = useState(true);

  function finishNames(on) {
    setKidsOn(on);
    setStage('taunt');
  }

  function addName(e) {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    setNames((n) => [...n, trimmed]);
    setDraft('');
  }

  function removeName(index) {
    setNames((n) => n.filter((_, i) => i !== index));
  }

  const backHandler =
    stage === 'intro'
      ? onBack
      : stage === 'premise'
      ? () => setStage('intro')
      : stage === 'names'
      ? () => setStage('premise')
      : () => setStage('names');

  return (
    <div className="bc-screen bc-briefing">
      <BackButton onClick={backHandler} />

      {stage === 'intro' && <VideoCharacter clip={NARRATOR_CLIPS.chiefIntro} onDone={() => setStage('premise')} />}

      {stage === 'premise' && (
        <div className="bc-briefing-premise">
          <div className="bc-stop-header">
            <p className="bc-kicker">The journey</p>
            <h2 className="bc-stop-title">How this works</h2>
          </div>
          <div className="bc-card">
            <ul className="bc-hint-list">
              <li>Suspects are scattered all around Methven. Your team has its own route, so follow your map to each stop - the other teams are heading somewhere else.</li>
              <li>Solve the puzzle at each stop first - that earns you the right to sit down and interrogate them.</li>
              <li>Every puzzle also uncovers a number - keep them all safe in your case file, you will need every one to turn the heat back on.</li>
              <li>Once you have spoken to everyone, head back to the pools. That is the only place you can make your final accusation.</li>
              <li>Choose carefully: every wrong accusation adds {PENALTY_MINUTES} minutes to your time.</li>
            </ul>
          </div>
          <button className="bc-btn bc-btn-primary" onClick={() => setStage('names')}>
            Got it - let&rsquo;s go
          </button>
        </div>
      )}

      {stage === 'names' && (
        <div className="bc-briefing-names">
          <div className="bc-stop-header">
            <p className="bc-kicker">Kids&rsquo; challenges</p>
            <h2 className="bc-stop-title">Junior Detectives</h2>
          </div>
          <p className="bc-briefing-names-label">
            Every stop has a quick challenge for the kids. Add their names and Chief Wembley will put them on
            their badges and the certificate.
          </p>

          {names.length > 0 && (
            <ul className="bc-junior-name-list">
              {names.map((name, i) => (
                <li key={i}>
                  {name}
                  <button
                    type="button"
                    className="bc-junior-name-remove"
                    onClick={() => removeName(i)}
                    aria-label={`Remove ${name}`}
                  >
                    &times;
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form className="bc-add-name-form" onSubmit={addName}>
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Junior Detective's name"
              autoFocus
            />
            <button className="bc-btn bc-btn-primary" type="submit" disabled={!draft.trim()}>
              Add
            </button>
          </form>

          <button className="bc-btn bc-btn-primary" onClick={() => finishNames(true)}>
            {names.length > 0 ? 'Continue' : 'Continue without names'}
          </button>

          {names.length === 0 && (
            <button className="bc-btn bc-btn-ghost bc-btn-small" onClick={() => finishNames(false)}>
              No kids playing? Turn off the kids&rsquo; challenges
            </button>
          )}
        </div>
      )}

      {stage === 'taunt' && (
        <VideoCharacter clip={NARRATOR_CLIPS.thiefTaunt} onDone={() => onComplete(names, kidsOn)} />
      )}
    </div>
  );
}

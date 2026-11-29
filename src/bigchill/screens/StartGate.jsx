import BackButton from '../components/BackButton.jsx';

// Tap-to-begin screen. Exists mainly to satisfy iOS's user-gesture
// requirement for audio/video autoplay before anything tries to play a clip.
// The play timer starts on this tap, so the back button (to change team)
// sits before the clock rather than after it.
export default function StartGate({ team, onBegin, onBack }) {
  return (
    <div className="bc-screen bc-startgate">
      <BackButton onClick={onBack} />
      <span className="bc-startgate-icon" role="img" aria-label="Snowflake">
        ❄️
      </span>
      <p className="bc-kicker">{team || 'Hanmer Springs'}</p>
      <h1 className="bc-startgate-title">The Big Chill</h1>
      <p className="bc-startgate-sub">
        The hot pools have run stone cold overnight. Tap in to join the case - your time starts now.
      </p>
      <button className="bc-btn bc-btn-primary" onClick={onBegin}>
        Tap to begin
      </button>
    </div>
  );
}

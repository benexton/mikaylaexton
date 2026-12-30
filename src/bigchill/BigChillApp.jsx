import { useEffect, useRef, useState } from 'react';
import PasswordGate from './screens/PasswordGate.jsx';
import LocationNotice from './screens/LocationNotice.jsx';
import TeamPick from './screens/TeamPick.jsx';
import StartGate from './screens/StartGate.jsx';
import PrepScreen from './screens/PrepScreen.jsx';
import Briefing from './screens/Briefing.jsx';
import NextStop from './screens/NextStop.jsx';
import StopScreen from './screens/StopScreen.jsx';
import CaseFile from './screens/CaseFile.jsx';
import Accusation from './screens/Accusation.jsx';
import Finale from './screens/Finale.jsx';
import Certificate from './screens/Certificate.jsx';
import VideoCharacter from './components/VideoCharacter.jsx';
import BackButton from './components/BackButton.jsx';
import {
  GAME_CONFIG,
  NARRATOR_CLIPS,
  ACCUSATION_POINT,
  WRONG_ACCUSATION_PENALTY_SECONDS,
  routeForTeam,
  teamLabel,
} from './game.config.js';
import { submitAccusation, recordElapsedTime } from './lib/bigchillSupabase.js';
import { loadProgress, saveProgress } from './lib/progressStorage.js';

const STOPS = GAME_CONFIG.stops;
const SUSPECTS = GAME_CONFIG.suspects;
// The chief's midway clip plays after the team's third stop on its own
// route - by count, not by which stop it was, since routes differ per team.
const MIDWAY_AFTER_COUNT = Math.ceil(STOPS.length / 2);

// The one-time play code gate (PasswordGate + bigchill-redeem-password) is
// switched off for now - groups go straight to the location notice. Flip
// this back to true to bring the gate back; nothing else needs to change.
const REQUIRE_CODE = false;

// Phases that come before a team is picked - anything later needs one.
const PRE_TEAM_PHASES = ['password', 'locationNotice', 'teamPick'];

function loadInitialProgress() {
  const saved = loadProgress();
  // With the gate on, only trust a saved phase past it if a code was
  // actually redeemed - a half-written blob with no code should never skip
  // it. With the gate off, a device still parked on the old gate screen
  // just moves on to the location notice.
  if (REQUIRE_CODE && !saved.code) return { ...saved, phase: 'password' };
  if (!REQUIRE_CODE && saved.phase === 'password') saved.phase = 'locationNotice';
  // A game saved before teams existed (or a half-written blob) is mid-route
  // on the old fixed order - start it over from the team pick rather than
  // guess which route it was on.
  if (!saved.teamId && !PRE_TEAM_PHASES.includes(saved.phase)) {
    return {
      ...saved,
      phase: 'teamPick',
      stopIndex: 0,
      completedStopIds: [],
      stopNotes: {},
      history: [],
      startTime: null,
      elapsedSeconds: null,
      wrongAccusations: 0,
    };
  }
  return saved;
}

function suspectFor(stop) {
  return stop.suspectId ? SUSPECTS.find((s) => s.id === stop.suspectId) : null;
}

// Full story mode, all state local (milestones 1-4 - see
// docs/04-build-spec.md). Up to three teams play at once, each on its own
// route (TEAMS in game.config.js), all finishing with the accusation back at
// the pools; every wrong accusation adds a time penalty. The accusation is
// checked server side (see lib/bigchillSupabase.js).
export default function BigChillApp() {
  // Read once, synchronously, before anything else needs it - every
  // useState below just picks its own field back out of the same object.
  const [saved] = useState(loadInitialProgress);

  const [redeemedCode, setRedeemedCode] = useState(saved.code);
  const [phase, setPhase] = useState(saved.phase);
  const [teamId, setTeamId] = useState(saved.teamId);
  const [teamName, setTeamName] = useState(saved.teamName);
  const [wrongAccusations, setWrongAccusations] = useState(saved.wrongAccusations);
  const [juniorNames, setJuniorNames] = useState(saved.juniorNames);
  const [kidsChallenges, setKidsChallenges] = useState(saved.kidsChallenges);
  const [stopIndex, setStopIndex] = useState(saved.stopIndex);
  const [completedStopIds, setCompletedStopIds] = useState(saved.completedStopIds);
  const [caseFileOpen, setCaseFileOpen] = useState(false);
  const [caseFileHighlightId, setCaseFileHighlightId] = useState(null);
  const [stopNotes, setStopNotes] = useState(saved.stopNotes);
  const [history, setHistory] = useState(saved.history);
  const [elapsedSeconds, setElapsedSeconds] = useState(saved.elapsedSeconds);
  const startTimeRef = useRef(saved.startTime);

  // Fires on every state change relevant to "where the group is" - cheap
  // (one small JSON blob), and means a reload can never be more than one
  // render behind. caseFileOpen/caseFileHighlightId are deliberately left
  // out - that overlay just closes on reload, nothing is lost by re-opening
  // it (the notes it edits are in stopNotes, which is persisted).
  useEffect(() => {
    saveProgress({
      code: redeemedCode,
      phase,
      teamId,
      teamName,
      wrongAccusations,
      kidsChallenges,
      juniorNames,
      stopIndex,
      completedStopIds,
      stopNotes,
      history,
      startTime: startTimeRef.current,
      elapsedSeconds,
    });
  }, [
    redeemedCode,
    phase,
    teamId,
    teamName,
    wrongAccusations,
    kidsChallenges,
    juniorNames,
    stopIndex,
    completedStopIds,
    stopNotes,
    history,
    elapsedSeconds,
  ]);

  function handlePasswordSuccess(code) {
    setRedeemedCode(code);
    setPhase('locationNotice');
  }

  // Timing runs start-to-finish across a whole playthrough: from the tap
  // that leaves the start gate to the moment chiefFinale finishes and the
  // barty_caught clip starts (see Finale's onBarsDown) - not from the
  // password itself, so a group that pauses on the start-gate screen isn't
  // penalised.
  //
  // The official time includes every wrong accusation's penalty - the
  // certificate shows the breakdown.
  function handleBarsDown() {
    if (!startTimeRef.current) return;
    const secs =
      Math.round((Date.now() - startTimeRef.current) / 1000) +
      wrongAccusations * WRONG_ACCUSATION_PENALTY_SECONDS;
    setElapsedSeconds(secs);
    // No code means nothing server-side to record against (gate switched
    // off) - the certificate still shows the time from local state.
    if (redeemedCode) recordElapsedTime(redeemedCode, secs);
  }

  function updateStopNote(stopId, text) {
    setStopNotes((notes) => ({ ...notes, [stopId]: text }));
  }

  // The moment a group finishes an interview is the best time to get them
  // writing notes down, so instead of advancing straight to the next stop
  // this marks the stop complete right away (so its number/notes field
  // shows up in the case file immediately) and opens the case file on that
  // stop's notes field - the phase transition itself is deferred until
  // they close it (see closeCaseFile).
  function finishStopInterview() {
    setCompletedStopIds((ids) => (ids.includes(currentStop.id) ? ids : [...ids, currentStop.id]));
    setCaseFileHighlightId(currentStop.id);
    setCaseFileOpen(true);
  }

  function closeCaseFile() {
    setCaseFileOpen(false);
    if (caseFileHighlightId) {
      setCaseFileHighlightId(null);
      advanceAfterStop();
    }
  }

  const route = routeForTeam(teamId);
  const team = teamLabel(teamId, teamName);
  const currentStop = route[stopIndex];
  const completedStops = STOPS.filter((s) => completedStopIds.includes(s.id));
  const progress = completedStops.length / STOPS.length;
  const kickerPrefix = team ? `${team} · ` : '';

  // Every forward transition snapshots the state it's leaving behind, so
  // goBack can restore it exactly - covers a whole family accidentally
  // tapping ahead, not just the youngest player.
  function goTo(nextPhase, patch = {}) {
    setHistory((h) => [...h, { phase, juniorNames, kidsChallenges, stopIndex, completedStopIds }]);
    if ('juniorNames' in patch) setJuniorNames(patch.juniorNames);
    if ('kidsChallenges' in patch) setKidsChallenges(patch.kidsChallenges);
    if ('stopIndex' in patch) setStopIndex(patch.stopIndex);
    if ('completedStopIds' in patch) setCompletedStopIds(patch.completedStopIds);
    setPhase(nextPhase);
  }

  function goBack() {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setPhase(prev.phase);
    setJuniorNames(prev.juniorNames);
    // Snapshots saved before this setting existed have no value - on.
    setKidsChallenges(prev.kidsChallenges ?? true);
    setStopIndex(prev.stopIndex);
    setCompletedStopIds(prev.completedStopIds);
  }

  // completedStopIds already has this stop by the time this runs -
  // finishStopInterview adds it before the case file even opens - so this
  // is purely a phase transition, no state patch to compute.
  function advanceAfterStop() {
    if (stopIndex + 1 === MIDWAY_AFTER_COUNT && NARRATOR_CLIPS.chiefMidway) {
      goTo('midway');
    } else {
      goToNext();
    }
  }

  function goToNext() {
    if (stopIndex + 1 < route.length) {
      goTo('nextStop', { stopIndex: stopIndex + 1 });
    } else {
      goTo('returnToPools');
    }
  }

  // Used by the certificate's replay button and the case file's "Start
  // over" (after its are-you-sure step). Keeps the team number and name as
  // the pre-selection on the team pick, since a replay on the same device is
  // usually the same team - they can still change it there.
  function restart() {
    setHistory([]);
    setPhase('teamPick');
    setWrongAccusations(0);
    setJuniorNames([]);
    setKidsChallenges(true);
    setStopIndex(0);
    setCompletedStopIds([]);
    setCaseFileOpen(false);
    setCaseFileHighlightId(null);
    setStopNotes({});
    setElapsedSeconds(null);
    startTimeRef.current = null;
  }

  return (
    <div className="bc-app">
      {phase === 'password' && <PasswordGate onSuccess={handlePasswordSuccess} />}

      {phase === 'locationNotice' && <LocationNotice onContinue={() => setPhase('teamPick')} />}

      {phase === 'teamPick' && (
        <TeamPick
          initialTeamId={teamId}
          initialTeamName={teamName}
          onContinue={(id, name) => {
            setTeamId(id);
            setTeamName(name);
            setPhase('start');
          }}
        />
      )}

      {phase === 'start' && (
        <StartGate
          team={team}
          onBack={() => setPhase('teamPick')}
          onBegin={() => {
            startTimeRef.current = Date.now();
            goTo('prep');
          }}
        />
      )}

      {phase === 'prep' && <PrepScreen onDone={() => goTo('briefing')} onBack={goBack} />}

      {phase === 'briefing' && (
        <Briefing
          onComplete={(names, kidsOn) => goTo('nextStop', { juniorNames: names, kidsChallenges: kidsOn })}
          onBack={goBack}
        />
      )}

      {phase === 'nextStop' && (
        <NextStop
          stop={currentStop}
          kicker={`${kickerPrefix}Next stop ${stopIndex + 1} of ${route.length}`}
          progress={progress}
          onArrive={() => goTo('stop')}
          onOpenCaseFile={() => setCaseFileOpen(true)}
          onBack={goBack}
        />
      )}

      {phase === 'stop' && (
        <StopScreen
          stop={currentStop}
          kicker={`${kickerPrefix}Stop ${stopIndex + 1} of ${route.length}`}
          suspect={suspectFor(currentStop)}
          juniorNames={juniorNames}
          kidsChallenges={kidsChallenges}
          progress={progress}
          onComplete={finishStopInterview}
          onOpenCaseFile={() => setCaseFileOpen(true)}
          onBack={goBack}
        />
      )}

      {phase === 'midway' && (
        <div className="bc-screen bc-stop">
          <BackButton onClick={goBack} />
          <VideoCharacter
            key={NARRATOR_CLIPS.chiefMidway.file}
            clip={NARRATOR_CLIPS.chiefMidway}
            onDone={() => goToNext()}
          />
        </div>
      )}

      {phase === 'returnToPools' && (
        <NextStop
          stop={ACCUSATION_POINT}
          kicker={`${kickerPrefix}Every suspect questioned`}
          note="Head back to the pools. That is the only place you can make your final accusation."
          arriveLabel="We’re at the pools"
          progress={progress}
          onArrive={() => goTo('accusation')}
          onOpenCaseFile={() => setCaseFileOpen(true)}
          onBack={goBack}
        />
      )}

      {phase === 'accusation' && (
        <Accusation
          suspects={SUSPECTS}
          wrongCount={wrongAccusations}
          onWrong={() => setWrongAccusations((n) => n + 1)}
          onGuess={submitAccusation}
          onCorrect={() => goTo('finale')}
          onOpenCaseFile={() => setCaseFileOpen(true)}
          onBack={goBack}
        />
      )}

      {phase === 'finale' && (
        <Finale
          onDone={() => goTo('certificate')}
          onOpenCaseFile={() => setCaseFileOpen(true)}
          onBarsDown={handleBarsDown}
          onBack={goBack}
        />
      )}

      {phase === 'certificate' && (
        <Certificate
          juniorNames={juniorNames}
          team={team}
          elapsedSeconds={elapsedSeconds}
          wrongAccusations={wrongAccusations}
          onRestart={restart}
          onBack={goBack}
        />
      )}

      {caseFileOpen && (
        <CaseFile
          stops={STOPS}
          suspects={SUSPECTS}
          completedStopIds={completedStopIds}
          notes={stopNotes}
          onNoteChange={updateStopNote}
          onClose={closeCaseFile}
          onStartOver={restart}
          highlightStopId={caseFileHighlightId}
        />
      )}
    </div>
  );
}

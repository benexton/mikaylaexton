import { useEffect, useRef, useState } from 'react';

// Overlay, reachable between stops and during the accusation. Each stop
// gets its own card: once solved, it shows the number the group dialled in
// (they'll need every one to open the heat lock at the end), plus a free
// text field where the team writes down their own take on what came up
// while questioning that suspect - the game doesn't hand them a canned
// clue here, the deduction is theirs to record. Stops not yet reached just
// show a placeholder, so the case file doubles as a progress tracker.
//
// highlightStopId marks the stop the group just finished interviewing -
// BigChillApp opens the case file automatically the moment they hit
// Continue on the "Interview complete" card, and this scrolls straight to
// that stop's notes field so writing them down is the next natural action
// rather than a separate trip back in later.
//
// The bottom of the case file also holds "Start over", which wipes this
// device's game (stops, notes, wrong guesses, the clock) and goes back to
// the team pick - mainly so a device used for a test run can be reset
// before race day. It sits at the very end of the list, behind a second
// "are you sure" step, so a stray tap can't throw a game away.
export default function CaseFile({
  stops,
  suspects,
  completedStopIds,
  notes,
  onNoteChange,
  onClose,
  onStartOver,
  highlightStopId,
}) {
  const highlightRef = useRef(null);
  const [confirmingStartOver, setConfirmingStartOver] = useState(false);

  useEffect(() => {
    if (highlightStopId && highlightRef.current) {
      highlightRef.current.scrollIntoView({ block: 'start', behavior: 'smooth' });
      highlightRef.current.focus();
    }
  }, [highlightStopId]);

  return (
    <div className="bc-overlay" role="dialog" aria-label="Case file">
      <div className="bc-overlay-panel">
        <div className="bc-overlay-header">
          <h2>Case file</h2>
          <button className="bc-btn bc-btn-ghost bc-btn-small" onClick={onClose}>
            Close
          </button>
        </div>

        {highlightStopId && (
          <p className="bc-casefile-prompt">
            Nice work! Jot down what you learned before you head to the next stop.
          </p>
        )}

        <div className="bc-suspect-list">
          {stops.map((stop) => {
            const done = completedStopIds.includes(stop.id);
            const suspect = suspects.find((s) => s.id === stop.suspectId);
            return (
              <div className="bc-card bc-suspect-card" key={stop.id}>
                <h3>{stop.title}</h3>
                {suspect && <p className="bc-stop-location">{suspect.name}</p>}
                {done ? (
                  <>
                    <p className="bc-casefile-number">{stop.puzzle.data.answer}</p>
                    <label className="bc-casefile-notes-label" htmlFor={`bc-notes-${stop.id}`}>
                      What did you learn from questioning them?
                    </label>
                    <textarea
                      id={`bc-notes-${stop.id}`}
                      ref={stop.id === highlightStopId ? highlightRef : undefined}
                      className="bc-casefile-notes"
                      rows={2}
                      value={notes[stop.id] || ''}
                      onChange={(e) => onNoteChange(stop.id, e.target.value)}
                      placeholder="Write down what you found out..."
                    />
                  </>
                ) : (
                  <p className="bc-stop-location">Not yet solved.</p>
                )}
              </div>
            );
          })}
        </div>

        {/* Continue does the same as Close up top - after an interview it
            moves the group on to the next stop - so nobody has to scroll
            back up after writing notes. */}
        <div className="bc-startover">
          {onStartOver && confirmingStartOver ? (
            <div className="bc-startover-confirm" role="alertdialog" aria-label="Confirm start over">
              <p className="bc-startover-title">Start the whole game over?</p>
              <p>
                This wipes everything on this device: your team&rsquo;s progress, case file notes, wrong guesses
                and the clock. It can&rsquo;t be undone.
              </p>
              <div className="bc-startover-actions">
                <button className="bc-btn bc-btn-ghost" onClick={() => setConfirmingStartOver(false)}>
                  Keep playing
                </button>
                <button className="bc-btn bc-btn-danger" onClick={onStartOver}>
                  Yes, start over
                </button>
              </div>
            </div>
          ) : (
            <div className="bc-casefile-footer-actions">
              {onStartOver && (
                <button
                  className="bc-btn bc-btn-ghost bc-btn-small bc-startover-btn"
                  onClick={() => setConfirmingStartOver(true)}
                >
                  Start over
                </button>
              )}
              <button className="bc-btn bc-btn-primary bc-casefile-continue" onClick={onClose}>
                Continue
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

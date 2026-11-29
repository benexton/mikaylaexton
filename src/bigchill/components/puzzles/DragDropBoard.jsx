import { useRef, useState } from 'react';

// Generic true drag-and-drop engine shared by every junior puzzle that's
// "drag a token onto the one slot it belongs to" (ShapeDragPuzzle,
// JuniorMatchPuzzle, JewelBoxPuzzle, BirdMatchPuzzle) - matching id between
// a token and a slot is the only rule. Built on the Pointer Events API
// rather than HTML5 drag-and-drop, which is unreliable on iOS/iPadOS touch;
// pointer capture keeps move/up events routed to the token that's being
// dragged no matter where the finger ends up.
//
// The dragged token itself follows the finger by how far the finger has
// moved since it went down (a translate on the token, not a separate
// position: fixed copy placed at screen coordinates). Screen coordinates
// and fixed positioning can disagree - most often on an iPad that's been
// left zoomed in after typing in a text box - which left the gem trailing
// off somewhere else on screen. A distance moved is the same in every
// coordinate system, so the token always stays under the finger.
export default function DragDropBoard({ tokens, slots, onSolved, slotClassName = '' }) {
  const [placed, setPlaced] = useState({}); // slotId -> tokenId
  const [dragging, setDragging] = useState(null); // { tokenId, pointerId, dx, dy }
  const dragStart = useRef({ x: 0, y: 0 });
  const solvedFired = useRef(false);

  const placedTokenIds = Object.values(placed);
  const trayTokens = tokens.filter((t) => !placedTokenIds.includes(t.id));

  function handlePointerDown(e, token) {
    e.preventDefault();
    dragStart.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging({ tokenId: token.id, pointerId: e.pointerId, dx: 0, dy: 0 });
  }

  function handlePointerMove(e) {
    if (!dragging || e.pointerId !== dragging.pointerId) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    setDragging((d) => d && { ...d, dx, dy });
  }

  // The dragged token is sitting under the finger at this point, so ask for
  // everything under the release point and take the first slot among them.
  function slotIdAt(x, y) {
    for (const el of document.elementsFromPoint(x, y)) {
      const slotEl = el.closest?.('[data-slot-id]');
      if (slotEl) return slotEl.dataset.slotId;
    }
    return null;
  }

  function handlePointerUp(e) {
    if (!dragging || e.pointerId !== dragging.pointerId) return;
    const slotId = slotIdAt(e.clientX, e.clientY);
    if (slotId && slotId === dragging.tokenId && !placed[slotId]) {
      // Compute the next map here rather than inside a setState updater -
      // updater functions can run during React's render phase, and calling
      // the parent's onSolved (another component's setState) from in there
      // trips "Cannot update a component while rendering a different
      // component". Reading `placed` from the event-handler closure is
      // safe since this only ever runs from a real pointerup event.
      const next = { ...placed, [slotId]: dragging.tokenId };
      setPlaced(next);
      if (Object.keys(next).length === slots.length && !solvedFired.current) {
        solvedFired.current = true;
        onSolved?.();
      }
    }
    setDragging(null);
  }

  function handlePointerCancel(e) {
    if (dragging && e.pointerId === dragging.pointerId) setDragging(null);
  }

  return (
    <div className="bc-drag-board">
      <div className="bc-drag-slots">
        {slots.map((slot) => {
          const tokenId = placed[slot.id];
          const token = tokenId && tokens.find((t) => t.id === tokenId);
          return (
            <div
              key={slot.id}
              data-slot-id={slot.id}
              className={`bc-drag-slot ${slotClassName} ${token ? 'bc-drag-slot-filled' : ''}`}
            >
              {slot.render}
              {token && <span className="bc-drag-slot-token">{token.render}</span>}
            </div>
          );
        })}
      </div>

      <div className="bc-drag-tray">
        {trayTokens.map((token) => {
          const isDragging = dragging?.tokenId === token.id;
          return (
            <button
              key={token.id}
              type="button"
              className={`bc-drag-token${isDragging ? ' bc-drag-token-dragging' : ''}`}
              style={isDragging ? { transform: `translate(${dragging.dx}px, ${dragging.dy}px)` } : undefined}
              onPointerDown={(e) => handlePointerDown(e, token)}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerCancel}
            >
              {token.render}
            </button>
          );
        })}
      </div>
    </div>
  );
}

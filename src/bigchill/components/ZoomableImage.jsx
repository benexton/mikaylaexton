import { useCallback, useEffect, useRef, useState } from 'react';

const MIN_SCALE = 1;
const MAX_SCALE = 5;
const DOUBLE_TAP_SCALE = 2.5;
const BUTTON_STEP = 1.6;
const DOUBLE_TAP_MS = 300;
const TAP_SLOP_PX = 10;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// A puzzle picture that opens full screen when tapped, where it can be
// pinched, dragged, double-tapped or +/- buttoned in and out. The page
// itself can't be pinch-zoomed (see index.html and bigchill.css), so this is
// the one place to get a close look at a dense picture like the bottle
// scene - and zooming only the picture means nothing else on the page
// (drag puzzles, the map, fixed buttons) gets thrown off by a zoomed page.
export default function ZoomableImage({ src, alt, className = 'bc-puzzle-image' }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className="bc-zoom-thumb" onClick={() => setOpen(true)}>
        <img src={src} alt={alt} className={className} draggable={false} />
        <span className="bc-zoom-thumb-hint" aria-hidden="true">
          &#128269; Tap to zoom
        </span>
      </button>
      {open && <ZoomViewer src={src} alt={alt} onClose={() => setOpen(false)} />}
    </>
  );
}

function ZoomViewer({ src, alt, onClose }) {
  const stageRef = useRef(null);
  const imgRef = useRef(null);
  // { scale, x, y } - x/y is the picture's offset from the centre of the
  // stage, in screen pixels; scale is around the picture's own centre.
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const viewRef = useRef(view);
  const pointers = useRef(new Map()); // pointerId -> { x, y }
  const gesture = useRef(null);
  const lastTap = useRef({ time: 0, x: 0, y: 0 });

  const commit = useCallback((next) => {
    const stage = stageRef.current;
    const img = imgRef.current;
    let { scale, x, y } = next;
    scale = clamp(scale, MIN_SCALE, MAX_SCALE);
    if (stage && img) {
      // Never let the picture be dragged further than its own edge - when
      // it's smaller than the screen in a direction it just stays centred.
      const maxX = Math.max(0, (img.offsetWidth * scale - stage.clientWidth) / 2);
      const maxY = Math.max(0, (img.offsetHeight * scale - stage.clientHeight) / 2);
      x = clamp(x, -maxX, maxX);
      y = clamp(y, -maxY, maxY);
    }
    const v = { scale, x, y };
    viewRef.current = v;
    setView(v);
  }, []);

  // Point (relative to the stage centre) that's under a screen position.
  function stagePoint(clientX, clientY) {
    const r = stageRef.current.getBoundingClientRect();
    return { x: clientX - r.left - r.width / 2, y: clientY - r.top - r.height / 2 };
  }

  // Zoom to newScale keeping the bit of picture under `p` (stage-centre
  // coordinates) exactly where it is on screen.
  const zoomAbout = useCallback(
    (newScale, p) => {
      const v = viewRef.current;
      const s = clamp(newScale, MIN_SCALE, MAX_SCALE);
      const lx = (p.x - v.x) / v.scale;
      const ly = (p.y - v.y) / v.scale;
      commit({ scale: s, x: p.x - lx * s, y: p.y - ly * s });
    },
    [commit]
  );

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    function onResize() {
      commit(viewRef.current);
    }
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [onClose, commit]);

  // Wheel zoom for laptops. Attached by hand because React's onWheel is
  // passive, and the page must not scroll underneath.
  useEffect(() => {
    const stage = stageRef.current;
    function onWheel(e) {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.002);
      zoomAbout(viewRef.current.scale * factor, stagePoint(e.clientX, e.clientY));
    }
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, [zoomAbout]);

  function startGesture() {
    const pts = [...pointers.current.values()];
    const v = viewRef.current;
    if (pts.length >= 2) {
      const [a, b] = pts;
      const mid = stagePoint((a.x + b.x) / 2, (a.y + b.y) / 2);
      gesture.current = {
        type: 'pinch',
        dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        scale: v.scale,
        // Picture point under the pinch midpoint, kept under the fingers.
        lx: (mid.x - v.x) / v.scale,
        ly: (mid.y - v.y) / v.scale,
      };
    } else if (pts.length === 1) {
      gesture.current = { type: 'pan', startX: pts[0].x, startY: pts[0].y, x: v.x, y: v.y, moved: false };
    } else {
      gesture.current = null;
    }
  }

  function handlePointerDown(e) {
    if (e.target.closest('button')) return;
    e.preventDefault();
    try {
      stageRef.current.setPointerCapture(e.pointerId);
    } catch {
      // Pointer already gone (lifted mid-event) - nothing to capture.
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    startGesture();
  }

  function handlePointerMove(e) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    const pts = [...pointers.current.values()];
    if (g.type === 'pinch' && pts.length >= 2) {
      const [a, b] = pts;
      const mid = stagePoint((a.x + b.x) / 2, (a.y + b.y) / 2);
      const s = clamp((g.scale * Math.hypot(a.x - b.x, a.y - b.y)) / g.dist, MIN_SCALE, MAX_SCALE);
      commit({ scale: s, x: mid.x - g.lx * s, y: mid.y - g.ly * s });
    } else if (g.type === 'pan') {
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      if (Math.hypot(dx, dy) > TAP_SLOP_PX) g.moved = true;
      commit({ scale: viewRef.current.scale, x: g.x + dx, y: g.y + dy });
    }
  }

  function handlePointerUp(e) {
    if (!pointers.current.has(e.pointerId)) return;
    const g = gesture.current;
    pointers.current.delete(e.pointerId);
    // A clean single tap (no drag, no pinch) - two in quick succession
    // toggles between fitted and zoomed in on that spot.
    if (e.type === 'pointerup' && g?.type === 'pan' && !g.moved && pointers.current.size === 0) {
      const now = Date.now();
      const last = lastTap.current;
      if (now - last.time < DOUBLE_TAP_MS && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 30) {
        lastTap.current = { time: 0, x: 0, y: 0 };
        if (viewRef.current.scale > 1.05) commit({ scale: 1, x: 0, y: 0 });
        else zoomAbout(DOUBLE_TAP_SCALE, stagePoint(e.clientX, e.clientY));
      } else {
        lastTap.current = { time: now, x: e.clientX, y: e.clientY };
      }
    }
    // Lifting one finger of a pinch carries on as a drag with the other.
    startGesture();
  }

  const zoomed = view.scale > 1.01;

  return (
    <div className="bc-zoom-viewer" role="dialog" aria-label={`${alt} - zoomed`}>
      <div
        ref={stageRef}
        className={`bc-zoom-stage${zoomed ? ' is-zoomed' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          className="bc-zoom-img"
          draggable={false}
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
        />
      </div>

      <button className="bc-scene-close bc-zoom-close" onClick={onClose} aria-label="Close zoomed picture">
        &times;
      </button>

      <div className="bc-zoom-controls">
        <button
          className="bc-zoom-ctrl"
          onClick={() => zoomAbout(view.scale / BUTTON_STEP, { x: 0, y: 0 })}
          disabled={!zoomed}
          aria-label="Zoom out"
        >
          &minus;
        </button>
        <span className="bc-zoom-help">Pinch, drag or double-tap</span>
        <button
          className="bc-zoom-ctrl"
          onClick={() => zoomAbout(view.scale * BUTTON_STEP, { x: 0, y: 0 })}
          disabled={view.scale >= MAX_SCALE - 0.01}
          aria-label="Zoom in"
        >
          +
        </button>
      </div>
    </div>
  );
}

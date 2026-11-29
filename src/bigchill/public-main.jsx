import React from 'react';
import ReactDOM from 'react-dom/client';
import BigChillApp from './BigChillApp.jsx';
import { registerServiceWorker } from './pwa.js';
import './bigchill.css';

registerServiceWorker();

// iOS Safari ignores user-scalable=no in the viewport tag, so block its
// pinch gestures directly (the touch-action rule in bigchill.css covers the
// rest). Leaflet's own map pinch-zoom runs on touch events, not these, so
// the map still zooms. Puzzle pictures zoom in ZoomableImage's viewer.
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BigChillApp />
  </React.StrictMode>
);

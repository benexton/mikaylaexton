import DigitInput from './DigitInput.jsx';
import ZoomableImage from '../ZoomableImage.jsx';

// A picture puzzle (rebus, hidden-object count, etc) backed by a plain
// image asset under public/the-big-chill/puzzles/ - source PDFs get
// rendered to a cropped PNG at build time, see docs/. Just displays the
// image (tap it to open it full screen and zoom in); the typed guess is
// owned by StopScreen and checked centrally.
export default function ImagePuzzle({ data, guess, onGuessChange }) {
  return (
    <div className="bc-puzzle">
      <ZoomableImage src={data.image} alt={data.alt || 'Puzzle image'} />
      <DigitInput value={guess} onChange={onGuessChange} />
    </div>
  );
}

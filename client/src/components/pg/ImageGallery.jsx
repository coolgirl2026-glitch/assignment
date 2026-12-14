import { useState } from 'react';
import { ChevronLeft, ChevronRight, Images } from 'lucide-react';
import ImageWithFallback from '../common/ImageWithFallback';

/**
 * Main image + thumbnails. Arrow buttons and thumbnails switch the photo;
 * the left/right keyboard arrows work when the gallery has focus.
 */
export default function ImageGallery({ images = [], name }) {
  const [index, setIndex] = useState(0);
  const photos = images.length ? images : [null]; // null → placeholder
  const count = photos.length;
  const go = (delta) => setIndex((i) => (i + delta + count) % count);

  return (
    <div className="space-y-3">
      <div
        className="relative overflow-hidden rounded-2xl bg-surface-2"
        tabIndex={count > 1 ? 0 : undefined}
        role={count > 1 ? 'region' : undefined}
        aria-roledescription={count > 1 ? 'carousel' : undefined}
        aria-label={`Photos of ${name}`}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') go(-1);
          if (e.key === 'ArrowRight') go(1);
        }}
      >
        <ImageWithFallback src={photos[index]} alt={`${name}: photo ${index + 1} of ${count}`} className="aspect-[16/10] w-full" />
        {count > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Previous photo"
              className="absolute left-3 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-ink shadow-card hover:bg-white">
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Next photo"
              className="absolute right-3 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-ink shadow-card hover:bg-white">
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-ink/75 px-2.5 py-1 text-xs font-medium text-white" aria-live="polite">
              <Images className="size-3.5" aria-hidden="true" /> {index + 1} / {count}
            </span>
          </>
        )}
      </div>

      {count > 1 && (
        <ul className="grid grid-cols-4 gap-3 sm:grid-cols-5" aria-label="Choose a photo">
          {photos.map((src, i) => (
            <li key={`${src}-${i}`}>
              <button type="button" onClick={() => setIndex(i)} aria-label={`Show photo ${i + 1}`} aria-current={i === index}
                className={`block w-full overflow-hidden rounded-xl ring-2 ring-offset-2 transition ${i === index ? 'ring-brand' : 'ring-transparent opacity-70 hover:opacity-100'}`}>
                <ImageWithFallback src={src} alt="" className="aspect-[4/3] w-full" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

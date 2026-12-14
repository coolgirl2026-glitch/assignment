import { useState } from 'react';

const PLACEHOLDER = '/placeholder-room.svg';

/**
 * Listing images are plain URLs that may break (removed, offline, blocked).
 * If loading fails we swap in a neutral placeholder instead of a broken icon.
 */
export default function ImageWithFallback({ src, alt, className = '', ...props }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showPlaceholder = !src || failedSrc === src;
  return (
    <img
      src={showPlaceholder ? PLACEHOLDER : src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailedSrc(src)}
      className={`bg-surface-2 object-cover ${className}`}
      {...props}
    />
  );
}

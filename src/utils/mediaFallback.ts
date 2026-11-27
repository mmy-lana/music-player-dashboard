// Broken-URL fallbacks for the hotlinked mock-catalog media (BATCH-05).
// Cover images degrade to a local inline-SVG placeholder; audio stream
// failures are handled in useAudioPlayer (player returns to paused state).

const FALLBACK_COVER_SVG = [
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'>",
  "<rect width='24' height='24' fill='#282828'/>",
  "<path fill='#727272' d='M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z'/>",
  '</svg>',
].join('');

export const FALLBACK_COVER_URL = `data:image/svg+xml,${encodeURIComponent(FALLBACK_COVER_SVG)}`;

export function applyImageFallback(event: Event): void {
  const img = event.target as HTMLImageElement | null;
  // Guard against a fallback loop if the placeholder itself fails to load.
  if (img && img.src !== FALLBACK_COVER_URL) {
    img.src = FALLBACK_COVER_URL;
  }
}

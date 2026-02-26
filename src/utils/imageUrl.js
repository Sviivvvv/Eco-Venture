const API = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';

// safer base64 for unicode
function b64(u) {
  return btoa(unescape(encodeURIComponent(u)));
}

/** Fallback when you only have a raw DB path like */
export function imageUrlFromPath(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  return `${API}/images/by-path?u=${encodeURIComponent(b64(path))}`;
}

/** Prefer these when you have ids (no filename in URL → ad-blocker proof) */
export const coverUrl = (tourId) => `${API}/images/cover/${tourId}`;
export const albumUrl = (imageId) => `${API}/images/album/${imageId}`;

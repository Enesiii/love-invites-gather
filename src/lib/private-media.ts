// Private photos are never handed out as storage links. Pages point at an app
// route that re-checks access on every request, so a photo stops loading the
// moment its invitation is closed, archived or its order removed.
export type CoverKind = "p" | "m" | "o"; // public number | manage token | payment-page token

function stamp(path: string) {
  let h = 5381;
  for (let i = 0; i < path.length; i++) h = ((h * 33) ^ path.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

// `v` only changes the URL when the photo is replaced; it grants nothing.
export function coverProxyUrl(kind: CoverKind, ref: string, coverPath: string) {
  return `/api/public/cover/${kind}/${encodeURIComponent(ref.toLowerCase())}?v=${stamp(coverPath)}`;
}

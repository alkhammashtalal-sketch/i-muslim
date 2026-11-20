// Security headers for responses the Worker builds (/api/*). Static files get the same headers from
// web/public/_headers (Workers Static Assets serves them without the Worker); a test keeps the two equal. Everything is served from this origin:
// no external scripts, styles, fonts or connections; audio only from the recitation host (played, or downloaded).
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  // Human recitation (command 17): the chosen reciter's audio host only, played on the user's press. The second host is
  // where Quran Foundation's chapter audio_url points (add-on 0072-add71; src/qf-extras.ts audioOrigins), asked only
  // while QF_EXTRAS is on; it is here already because the app's CSP travels inside the iOS and Android builds.
  // blob: the downloaded sura in the browser, played from its Cache Storage copy (reply 0056 أ).
  "media-src 'self' blob: https://cdn.mp3quran.net https://download.quranicaudio.com",
  // And downloaded on the user's press, to play with no connection (reply 0056 أ; web/src/quran/downloads.ts). The third:
  // Quran Foundation's documented font CDN, for the mushaf prints downloaded at the person's request and the online
  // preview (Talal, 5 Nov 2026; web/src/quran/mushaf/cdn.ts). Fetched as bytes and loaded as FontFace from them, so
  // font-src stays 'self'.
  // The fourth: Open-Meteo, the sky's weather and temperature from the place's rounded position (sky-options-0072).
  // The fifth: Open-Meteo's Air Quality API (CAMS dust near the surface) for the sky's dust look (add-on 0072-add229 §1.1;
  // web/src/v2/home/sky/dust.ts).
  "connect-src 'self' https://cdn.mp3quran.net https://download.quranicaudio.com https://verses.quran.foundation https://api.open-meteo.com https://air-quality-api.open-meteo.com",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ')

export const HEADERS: Record<string, string> = {
  'content-security-policy': CSP,
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=(), microphone=(self), geolocation=(self), payment=(), usb=(), browsing-topics=()',
  'x-frame-options': 'DENY',
  'strict-transport-security': 'max-age=31536000',
}

export function withSecurityHeaders(res: Response): Response {
  const out = new Response(res.body, res)
  for (const [k, v] of Object.entries(HEADERS)) out.headers.set(k, v)
  return out
}

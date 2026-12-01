// Privacy-friendly view counting with GoatCounter (no cookies, no personal data kept).
// The catalog says where to count: { "stats": { "goatcounter": "https://<code>.goatcounter.com", "since": "YYYY-MM-DD" } }.
// Without it nothing is sent. Each work is counted as the path /obra/<id>.
//
// A view counts once per page load, after the viewer actually watched VIEW_SECONDS
// (or a quarter of a short film), so opening and swiping past doesn't inflate the number.

const VIEW_SECONDS = 30;
const VIEW_SHARE = 0.25;
const COUNTER_TIMEOUT_MS = 5000;

const pathFor = (work) => `/obra/${work.id}`;

// Local tests (site on localhost) don't count unless ?contar=1; the Capacitor app also runs on https://localhost.
function enabled(stats, isNativeApp) {
  if (!stats?.goatcounter) return false;
  const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
  return isNativeApp || !isLocal || new URLSearchParams(location.search).has("contar");
}

// Watches a <video> and sends one hit to GoatCounter once enough of it was watched.
export function trackViews(video, work, stats, isNativeApp) {
  if (!enabled(stats, isNativeApp)) return;
  let watched = 0;
  let last = null;
  const onTime = () => {
    const now = video.currentTime;
    // Only small forward steps on screen count as watching; seeks, jumps and videos left
    // playing in a hidden tab or a removed feed are ignored.
    const onScreen = document.visibilityState === "visible" && video.isConnected && video.offsetHeight > 0;
    if (onScreen && last != null && now > last && now - last < 2) watched += now - last;
    last = now;
    const needed = Math.min(VIEW_SECONDS, (video.duration || Infinity) * VIEW_SHARE);
    if (watched < needed) return;
    video.removeEventListener("timeupdate", onTime);
    sendHit(stats.goatcounter, work);
  };
  video.addEventListener("timeupdate", onTime);
  video.addEventListener("seeking", () => (last = null));
}

function sendHit(base, work) {
  const params = new URLSearchParams({
    p: pathFor(work),
    t: work.title,
    s: [screen.width, screen.height, devicePixelRatio || 1].join(","),
    rnd: Math.random().toString(36).slice(2),
  });
  // An image request needs no CORS and works the same in the website and in the app.
  new Image().src = `${base.replace(/\/$/, "")}/count?${params}`;
}

// Returns the number of views of a work, or null when unavailable. GoatCounter answers 404
// for a path with no views yet, which means 0. Needs "Allow adding visitor counts" in its settings.
export async function fetchViews(work, stats) {
  if (!stats?.goatcounter) return null;
  const url = `${stats.goatcounter.replace(/\/$/, "")}/counter/${encodeURIComponent(pathFor(work))}.json`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), COUNTER_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: "no-cache" });
    if (res.status === 404) return 0;
    if (!res.ok) return null;
    const { count } = await res.json();
    return Number(String(count).replace(/\D/g, "")) || 0;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Counting starts when GoatCounter was set up, so a work published earlier shows that date.
export function countedSince(work, stats) {
  const dates = [work.published, stats?.since].filter(Boolean).sort();
  return dates.at(-1) ?? null;
}

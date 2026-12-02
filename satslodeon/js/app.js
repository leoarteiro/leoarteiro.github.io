import { T } from "./texts.js";
import { CONFIG } from "./config.js";
import { resolveSources } from "./blossom.js";
import { p2pSupported, playTorrent } from "./p2p.js";
import { playHls } from "./hls-player.js";
import { requestInvoice, hasWebLN, payWithWebLN } from "./lightning.js";
import { trackViews, fetchViews, countedSince } from "./stats.js";

const app = document.getElementById("app");
const dialog = document.getElementById("donate");
let catalog;

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c != null));
  return node;
};

function toast(text) {
  const t = document.getElementById("toast");
  t.textContent = text;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2200);
}

// Loads the first working source into <img>/<video>, moving on to the next one on error.
function attachSources(media, blob, onSource) {
  resolveSources(blob, catalog.blossomServers).then((sources) => {
    let i = 0;
    const tryNext = () => {
      if (i >= sources.length) return media.dispatchEvent(new Event("allfailed"));
      const url = sources[i++];
      media.src = url;
      onSource?.(new URL(url).host);
    };
    media.addEventListener("error", tryNext);
    tryNext();
  });
}

// ---------- Home ----------

// Only the website offers the Android app (the catalog says which version and where it is).
function getAppBox() {
  const android = catalog.android;
  if (isNativeApp || !android) return null;
  return el("div", { className: "get-app" },
    el("b", {}, T.getAppTitle),
    el("a", { className: "btn", href: android.zapstore, target: "_blank", rel: "noopener" }, T.getAppZapstore),
    el("small", {}, T.getAppZapstoreDetail),
    el("a", { className: "footer-link", href: android.apk, download: `satslodeon-${android.version}.apk` }, T.getAppApk(android.version)));
}

function renderHome() {
  document.title = T.appName;
  const cards = catalog.works.map((work) => {
    const img = el("img", { alt: work.title, loading: "lazy" });
    attachSources(img, work.poster);
    return el("button", { className: "card", onclick: () => (location.hash = `#/assistir/${encodeURIComponent(work.id)}`) },
      el("div", { className: "poster" }, img, el("span", { className: "play", ariaHidden: "true" }, "▶")),
      el("div", { className: "info" }, el("b", {}, work.title), el("small", {}, work.description)));
  });

  const { raisedSats = 0, targetSats = 1, label = "" } = catalog.goal ?? {};
  const pct = Math.min(100, (raisedSats / targetSats) * 100);
  const bar = el("div", { className: "bar", role: "progressbar", ariaValueNow: String(raisedSats), ariaValueMax: String(targetSats) });
  bar.append(el("i", { style: `width:${pct}%` }));

  app.replaceChildren(el("div", { className: "home" },
    el("header", { className: "header" },
      el("h1", {}, CONFIG.logo[0], CONFIG.logo[1] ? el("span", {}, CONFIG.logo[1]) : null), el("p", {}, T.tagline)),
    CONFIG.notice ? el("div", { className: "notice" }, CONFIG.notice.title, el("small", {}, CONFIG.notice.detail)) : null,
    el("h2", { className: "section-title" }, T.productions),
    el("div", { className: "works" }, ...cards),
    getAppBox(),
    isNativeApp ? null : el("a", { className: "footer-link", href: "instalar.html" }, T.installDesktopLink),
    CONFIG.catalogNpub ? el("a", { className: "footer-link", href: "opiniao.html" }, T.feedbackLink) : null,
    CONFIG.publishWorkPage ? el("a", { className: "footer-link", href: CONFIG.publishWorkPage }, T.publishWorkLink) : null,
    el("a", { className: "footer-link", href: "regras.html" }, T.rulesLink),
    el("a", { className: "footer-link", href: "crie-o-seu.html" }, T.createOwnLink),
    // Without a Lightning Address there is nowhere to send support, so the goal bar is hidden.
    !catalog.lightningAddress || !catalog.goal ? null : el("div", { className: "goal" }, el("div", { className: "goal-inner" },
      el("p", {}, label), bar,
      el("div", { className: "row" },
        el("small", {}, T.raised(raisedSats, targetSats)),
        el("button", { className: "btn", onclick: openDonate }, T.support))))));
}

// ---------- Feed ----------

function renderFeed(startIndex) {
  const slides = catalog.works.map((work) => {
    const video = el("video", { controls: true, playsInline: true, preload: "none" });
    const src = el("div", { className: "src" });
    const views = el("div", { className: "views" });
    const slide = el("section", { className: "slide" }, video,
      el("div", { className: "overlay" },
        el("h2", {}, work.title), el("p", {}, work.description), views,
        catalog.lightningAddress ? el("button", { className: "btn", onclick: openDonate }, T.support) : null, src));
    trackViews(video, work, catalog.stats, isNativeApp);
    // Shown once the slide is first loaded; hidden when the counter can't be reached.
    slide.showViews = async () => {
      const count = await fetchViews(work, catalog.stats);
      if (count != null) views.textContent = T.views(count, countedSince(work, catalog.stats));
    };
    video.addEventListener("allfailed", () => slide.append(el("div", { className: "err" }, T.errorVideo)));
    // Long films: HLS (pieces by hash on Blossom). Short films: torrent (P2P). Otherwise a plain file.
    const mode = work.video.hls ? "hls" : work.video.torrent && p2pSupported() ? "p2p" : "direct";
    const loadDirect = () => {
      attachSources(video, work.video, (host) => (src.textContent = T.source(host)));
      video.preload = "metadata";
    };
    slide.load = () => {
      if (slide.loaded) return;
      slide.loaded = true;
      slide.showViews();
      if (mode === "direct") loadDirect(); // HLS and P2P start only when visible (see slide.show)
    };
    // HLS or P2P first; if it can't start in time, fall back to the direct Blossom/fallback URLs.
    slide.show = async () => {
      if (mode === "direct" || slide.fellBack) return playWithSoundFallback(slide);
      const resumeAt = slide.resumeAt;
      try {
        if (mode === "hls") {
          slide.session = await playHls(video, work.video.hls, catalog.blossomServers, {
            startAt: resumeAt,
            onStats: ({ height, host, p2pShare }) => (src.textContent = T.sourceHls(height, host, p2pShare)),
          });
        } else {
          const mirrors = await resolveSources({ ...work.video, fallback: [] }, catalog.blossomServers);
          slide.session = await playTorrent(video, work.video, mirrors,
            ({ peers, peerShare, downloadedMB }) => {
              src.textContent = T.sourceP2P(peers, peerShare);
              src.dataset.mb = downloadedMB.toFixed(1); // for tests: total downloaded so far
            });
          if (resumeAt) video.currentTime = resumeAt; // streamTo restarts the file; continue where we left
        }
      } catch (e) {
        console.warn(`${mode.toUpperCase()} unavailable, using direct sources:`, e);
        slide.fellBack = true;
        loadDirect();
      }
      playWithSoundFallback(slide);
    };
    slide.hide = () => {
      video.pause();
      if (slide.session) slide.resumeAt = video.currentTime;
      slide.session?.stop();
      slide.session = null;
    };
    slide.video = video;
    return slide;
  });

  const feed = el("div", { className: "feed" }, ...slides);
  const back = el("button", { className: "back", onclick: () => (location.hash = "#/") }, "← " + T.back);
  app.replaceChildren(feed, back);

  // While a video plays, the overlay (title, support button) and the back button fade out after
  // a few seconds without movement; moving the mouse, touching or pausing brings them back.
  let idleTimer;
  const wake = () => {
    feed.classList.remove("idle");
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (slides.some((s) => !s.video.paused)) feed.classList.add("idle");
    }, 3000);
  };
  for (const type of ["pointermove", "pointerdown", "keydown", "scroll"]) feed.addEventListener(type, wake, { passive: true });
  for (const s of slides) for (const type of ["play", "pause"]) s.video.addEventListener(type, wake);

  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) { target.hide(); continue; }
      target.load();
      const i = slides.indexOf(target);
      const work = catalog.works[i];
      history.replaceState(null, "", `#/assistir/${encodeURIComponent(work.id)}`);
      document.title = `${work.title} · ${T.appName}`;
      slides[i + 1]?.load(); // prefetch next work's metadata
      target.show();
    }
  }, { root: feed, threshold: 0.6 });
  // Jump to the chosen work only after layout, then start observing; otherwise the first
  // slide is seen as visible and starts playing (happened in the Android WebView).
  requestAnimationFrame(() => {
    feed.scrollTop = slides[startIndex]?.offsetTop ?? 0;
    slides.forEach((s) => observer.observe(s));
  });
  document.title = `${catalog.works[startIndex]?.title ?? ""} · ${T.appName}`;
}

// Browsers block autoplay with sound outside a user gesture; fall back to muted.
async function playWithSoundFallback(slide) {
  const video = slide.video;
  try {
    await video.play();
  } catch {
    video.muted = true;
    try { await video.play(); } catch { return; }
    if (slide.querySelector(".unmute")) return;
    const unmute = el("button", { className: "unmute", onclick: () => { video.muted = false; unmute.remove(); } }, T.tapForSound);
    slide.append(unmute);
  }
}

// ---------- Donate ----------

const PRESETS = [100, 1000, 5000, 21000];

function openDonate() {
  let sats = 1000;
  const chips = PRESETS.map((v) => el("button", {
    type: "button", ariaPressed: String(v === sats),
    onclick: () => { sats = v; custom.value = ""; chips.forEach((c) => (c.ariaPressed = String(c === chipFor(v)))); },
  }, v.toLocaleString("pt-BR")));
  const chipFor = (v) => chips[PRESETS.indexOf(v)];
  const custom = el("input", { type: "number", min: "1", step: "1", inputMode: "numeric", placeholder: "ex.: 2100",
    oninput: () => { sats = parseInt(custom.value, 10) || 0; chips.forEach((c) => (c.ariaPressed = "false")); } });
  const name = el("input", { maxLength: 40, autocomplete: "nickname" });
  const message = el("input", { maxLength: 100 });
  const error = el("div", { className: "error", role: "alert" });
  const generate = el("button", { className: "btn", type: "button" }, T.generate);

  generate.onclick = async () => {
    error.textContent = "";
    generate.disabled = true;
    generate.textContent = T.generating;
    const comment = [name.value.trim(), message.value.trim()].filter(Boolean).join(": ");
    try {
      showInvoice(await requestInvoice(catalog.lightningAddress, sats, comment));
    } catch (e) {
      console.error(e);
      error.textContent = e instanceof RangeError ? e.message : T.errorInvoice;
      generate.disabled = false;
      generate.textContent = T.generate;
    }
  };

  dialog.replaceChildren(
    el("h2", {}, T.donateTitle), el("p", {}, T.donateIntro),
    el("div", { className: "chips" }, ...chips),
    el("label", {}, T.amount), custom,
    el("label", {}, T.name), name,
    el("label", {}, T.message), message,
    error,
    el("div", { className: "actions" },
      el("button", { className: "btn ghost", type: "button", onclick: () => dialog.close() }, T.close), generate));
  dialog.showModal();
}

function showInvoice(invoice) {
  const link = "lightning:" + invoice;
  const qr = el("a", { className: "qr", href: link, ariaLabel: T.openWallet });
  new QRCode(qr, { text: link.toUpperCase(), width: 520, height: 520, correctLevel: QRCode.CorrectLevel.L });
  const status = el("div", { role: "status" });

  const actions = [
    hasWebLN() && el("button", { className: "btn", type: "button", onclick: async () => {
      try { await payWithWebLN(invoice); status.className = "success"; status.textContent = T.paid; }
      catch (e) { status.className = "error"; status.textContent = e.message; }
    } }, T.payWebLN),
    el("a", { className: "btn ghost", href: link }, T.openWallet),
    el("button", { className: "btn ghost", type: "button", onclick: async () => {
      await navigator.clipboard.writeText(invoice); toast(T.copied);
    } }, T.copy),
    el("button", { className: "btn ghost", type: "button", onclick: openDonate }, T.newAmount),
    el("button", { className: "btn ghost", type: "button", onclick: () => dialog.close() }, T.close),
  ].filter(Boolean);

  dialog.replaceChildren(el("h2", {}, T.donateTitle), el("p", {}, T.scanOrTap), qr, status,
    el("div", { className: "actions" }, ...actions));
}

// ---------- Router ----------

// Links use the work's id (#/assistir/descarga), so they survive changes in the catalog order;
// old links by position (#/assistir/4) still open.
function route() {
  const match = location.hash.match(/^#\/assistir\/([^/?#]+)/);
  if (!match) return renderHome();
  const key = decodeURIComponent(match[1]);
  const index = catalog.works.findIndex((w) => w.id === key);
  if (index >= 0) renderFeed(index);
  else if (/^\d+$/.test(key) && catalog.works[Number(key)]) renderFeed(Number(key));
  else renderHome();
}

// The app ships a copy of the catalog, but prefers the published one so that new works
// and Blossom hashes reach phones without a new APK. The signed copy on Nostr comes first;
// GitHub Pages is the backup.
const NOSTR_TIMEOUT_MS = 4000;
const REMOTE_CATALOG_URL = CONFIG.remoteCatalogUrl;
const REMOTE_TIMEOUT_MS = 5000;

async function fetchCatalog(url, timeoutMs) {
  const ctrl = new AbortController();
  const timer = timeoutMs && setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { cache: "no-cache", signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data.works)) throw new Error("invalid catalog");
    return data;
  } finally {
    clearTimeout(timer);
  }
}

// Relative fallback URLs (e.g. "posters/x.webp") must point to where the catalog came from.
function absolutizeFallbacks(data, baseUrl) {
  for (const work of data.works) {
    for (const blob of [work.video, work.video?.hls, work.poster]) {
      if (blob?.fallback) blob.fallback = blob.fallback.map((u) => new URL(u, baseUrl).href);
      if (blob?.torrent) blob.torrent = new URL(blob.torrent, baseUrl).href;
    }
  }
  return data;
}

async function loadCatalog(isNativeApp) {
  // During development a test catalog can be chosen with ?catalogo=dev/<file>.json (localhost only;
  // the Capacitor app also runs on https://localhost).
  const testCatalog = new URLSearchParams(location.search).get("catalogo");
  const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
  if (isLocal && testCatalog) {
    const url = new URL(testCatalog, location.href).href;
    return absolutizeFallbacks(await fetchCatalog(url), url);
  }
  const localUrl = new URL("catalog.json", location.href).href;
  try {
    // Loaded on demand so that a problem with the Nostr code never stops the app from opening.
    const { fetchNostrCatalog } = await import("./nostr-catalog.js");
    const { catalog: data, event, relays } = await fetchNostrCatalog(NOSTR_TIMEOUT_MS);
    console.info(`Catalog from Nostr (${new Date(event.created_at * 1000).toISOString()}, ${relays.join(", ")})`);
    // Relative fallbacks ("posters/x.webp") point to the copies shipped with the app/site.
    return absolutizeFallbacks(data, localUrl);
  } catch (e) {
    console.warn("Nostr catalog unavailable:", e);
  }
  if (isNativeApp && REMOTE_CATALOG_URL) {
    try {
      return absolutizeFallbacks(await fetchCatalog(REMOTE_CATALOG_URL, REMOTE_TIMEOUT_MS), REMOTE_CATALOG_URL);
    } catch (e) {
      console.warn("Remote catalog unavailable, using the bundled one:", e);
    }
  }
  return absolutizeFallbacks(await fetchCatalog(localUrl), localUrl);
}

const isNativeApp = window.Capacitor?.isNativePlatform?.() ?? false;

async function start() {
  catalog = await loadCatalog(isNativeApp);
  window.addEventListener("hashchange", route);
  route();
  // Inside the Capacitor app the files are already local; the service worker is only for the website.
  if ("serviceWorker" in navigator && !isNativeApp) navigator.serviceWorker.register("sw.js").catch(() => {});
}

start();

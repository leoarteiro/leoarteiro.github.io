// Static pages are written with the name "Satslodeon"; copies with another name (config.js)
// get it swapped here, so only config.js needs editing. [data-site-url] shows this site's address.
import { CONFIG } from "./config.js";

const ORIGINAL = "Satslodeon";
const siteUrl = new URL("./", location.href).href;

if (CONFIG.appName !== ORIGINAL) {
  document.title = document.title.replaceAll(ORIGINAL, CONFIG.appName);
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node; (node = walker.nextNode());) {
    if (node.nodeValue.includes(ORIGINAL)) node.nodeValue = node.nodeValue.replaceAll(ORIGINAL, CONFIG.appName);
  }
}
for (const el of document.querySelectorAll("[data-site-url]")) {
  el.textContent = siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
  if (el.tagName === "A") el.href = siteUrl;
}
for (const el of document.querySelectorAll("[data-site-href]")) el.textContent = siteUrl;
for (const el of document.querySelectorAll("[data-source-url]")) {
  if (CONFIG.sourceUrl) el.href = CONFIG.sourceUrl;
  else el.closest("[data-source-block]")?.remove();
}

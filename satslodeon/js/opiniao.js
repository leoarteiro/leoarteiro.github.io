// Testers' feedback form: the answers go as a NIP-17 private message to the project key,
// signed by a throwaway key made here, so no account is needed and only the project can read it.
import { generateSecretKey, wrapEvent } from "../vendor/nostr-dm.min.mjs";
import { INBOX_RELAYS, catalogPubkey } from "./nostr-catalog.js";
import { sendToRelay } from "./nostr-relay.js";
import { CONFIG } from "./config.js";

const $ = (id) => document.getElementById(id);
const picked = (name) => document.querySelector(`input[name="${name}"]:checked`)?.value || "—";
const text = (id) => $(id).value.trim() || "—";

function techInfo() {
  const native = window.Capacitor?.isNativePlatform?.() ?? false;
  const conn = navigator.connection?.effectiveType;
  return [
    `Onde: ${native ? "app Android" : `site (${location.host})`}`,
    `Navegador: ${navigator.userAgent}`,
    `Tela: ${screen.width}×${screen.height}`,
    conn ? `Conexão: ${conn}` : null,
  ].filter(Boolean).join("\n");
}

function message() {
  return [
    `Opinião sobre o ${CONFIG.appName} (beta)`,
    "",
    `Como usou: ${picked("how")}`,
    `Os vídeos tocaram: ${picked("play")}`,
    `Facilidade (1 a 5): ${picked("easy")}`,
    `Apoio com sats: ${picked("sats")}`,
    "",
    `Gostou: ${text("liked")}`,
    "",
    `Problemas: ${text("problems")}`,
    "",
    `Sugestões: ${text("ideas")}`,
    "",
    `Contato: ${text("contact")}`,
    ...($("tech").checked ? ["", "--- Informações técnicas ---", techInfo()] : []),
  ].join("\n");
}

$("form").onsubmit = async (e) => {
  e.preventDefault();
  const empty = ["how", "play", "easy", "sats"].every((n) => picked(n) === "—")
    && ["liked", "problems", "ideas"].every((id) => text(id) === "—");
  if (empty) {
    $("status").textContent = "Responda pelo menos uma pergunta.";
    $("status").className = "bad";
    return;
  }
  $("send").disabled = true;
  $("status").className = "";
  $("status").textContent = "Enviando…";
  const event = wrapEvent(generateSecretKey(), { publicKey: catalogPubkey() }, message(), `Opinião sobre o ${CONFIG.appName}`);
  const results = await Promise.all(INBOX_RELAYS.map((url) => sendToRelay(url, event)));
  if (results.some((r) => r.ok)) {
    $("form").reset();
    $("status").textContent = "Obrigado! Sua opinião foi enviada.";
    $("status").className = "ok";
  } else {
    $("status").textContent = "Não foi possível enviar agora. Confira a internet e tente de novo.";
    $("status").className = "bad";
  }
  $("send").disabled = false;
};

// User-facing strings (pt-BR). Keep UI text here, never inline in the code.
export const T = {
  appName: "Satslodeon",
  tagline: "Cinema e animação independentes, mantidos por quem assiste",
  testNotice: "🛠️ Versão web em fase de testes",
  testNoticeDetail: "Os vídeos vêm do Blossom (rede Nostr) quando disponíveis; senão, da hospedagem antiga.",
  productions: "Produções",
  watch: "Assistir",
  back: "Voltar",
  support: "⚡ Apoiar com sats",
  raised: (raised, target) => `${raised.toLocaleString("pt-BR")} de ${target.toLocaleString("pt-BR")} sats`,
  donateTitle: "Apoiar com sats",
  donateIntro: "Sua doação vai direto para a carteira Lightning do projeto. Em teste: o próximo filme a ser produzido ainda será definido; até lá, os apoios mantêm o Satslodeon no ar (servidores e desenvolvimento).",
  amount: "Valor (sats)",
  name: "Seu nome (opcional)",
  message: "Mensagem (opcional)",
  generate: "Gerar invoice",
  generating: "Gerando…",
  scanOrTap: "Escaneie com sua carteira Lightning ou toque para abrir",
  openWallet: "Abrir na carteira",
  payWebLN: "Pagar com a extensão (WebLN)",
  copy: "📋 Copiar invoice",
  copied: "Invoice copiada!",
  newAmount: "Outro valor",
  close: "Fechar",
  paid: "⚡ Pagamento enviado. Obrigado pelo apoio!",
  errorInvoice: "Não foi possível gerar a invoice. Verifique sua conexão.",
  errorVideo: "Não foi possível carregar este vídeo.",
  tapForSound: "🔇 Toque para ativar o som",
  source: (host) => `fonte: ${host}`,
  sourceHls: (height, host, p2pShare) =>
    `fonte: HLS ${height ? height + "p" : ""} · ${host}${p2pShare ? ` · ${p2pShare}% de outros espectadores` : ""}`,
  sourceP2P: (peers, share) => `fonte: P2P · ${peers} conexões · ${share}% de outros espectadores`,
  views: (count, since) => {
    const n = `${count.toLocaleString("pt-BR")} ${count === 1 ? "visualização" : "visualizações"}`;
    if (!since) return `👁 ${n}`;
    const [y, m, d] = since.split("-");
    return `👁 ${n} desde ${d}/${m}/${y}`;
  },
  publishWorkLink: "Quero publicar minha obra",
  rulesLink: "Regras e privacidade",
  feedbackLink: "💬 Dar opinião sobre o beta",
  getAppTitle: "📱 App para Android",
  getAppZapstore: "Instalar pelo Zapstore",
  getAppZapstoreDetail: "recebe as atualizações sozinho",
  getAppApk: (version) => `Baixar o APK (${version})`,
  installDesktopLink: "💻 Instalar no computador ou Raspberry Pi",
};

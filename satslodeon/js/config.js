// Settings that change from one Satslodeon to another. To run your own copy, edit this file
// (plus catalog.json, profile.json, manifest.webmanifest, regras.html and icon.svg).
// User-facing strings here are pt-BR, like the rest of the UI.
export const CONFIG = {
  // Name shown in the app, the pages and the Nostr events it signs.
  appName: "Satslodeon",
  // Title on the home page: [first part, part in the accent color]. Use ["Name"] for a single color.
  logo: ["Sats", "lodeon"],
  tagline: "Cinema e animação independentes, mantidos por quem assiste",
  // Notice at the top of the home page (null hides it).
  notice: {
    title: "🛠️ Versão web em fase de testes",
    detail: "Os vídeos vêm do Blossom (rede Nostr) quando disponíveis; senão, da hospedagem antiga.",
  },
  // Text at the top of the support dialog.
  donateIntro: "Sua doação vai direto para a carteira Lightning do projeto. Em teste: o próximo filme a ser produzido ainda será definido; até lá, os apoios mantêm o Satslodeon no ar (servidores e desenvolvimento).",

  // Nostr key (npub) that signs the published catalog. Only catalogs signed by it are accepted.
  // Empty: the site uses just its own catalog.json (and the feedback form is hidden).
  // Changing it requires a new APK.
  catalogNpub: "npub1k8jvsg4aqujwkfeahwex4zvvjlafwy2xq2rlrd5688qpegvprd0qdxum79",
  // Copy of the catalog on the web, used only by the Android app when Nostr fails ("" = none).
  remoteCatalogUrl: "https://leoarteiro.github.io/satslodeon/catalog.json",

  // Page explaining how creators submit a work ("" hides the link).
  publishWorkPage: "publicar-obra.html",
  // Where this copy's source code is (AGPL-3.0: modified versions must offer their source).
  sourceUrl: "https://github.com/leoarteiro/satslodeon-modelo",
};

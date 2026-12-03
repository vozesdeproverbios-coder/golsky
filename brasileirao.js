// Série A 2026. https://www.espn.com.br/futebol/classificacao/_/liga/bra.1
export const clubs = [
  ["Athletico-PR", "athletico pr", "athletico paranaense"],
  ["Atlético-MG", "atletico mg", "atletico mineiro"],
  ["Bahia"], ["Botafogo"], ["Chapecoense"], ["Corinthians"], ["Coritiba"], ["Cruzeiro"],
  ["Flamengo"], ["Fluminense"], ["Grêmio"], ["Internacional", "inter de porto alegre"],
  ["Mirassol"], ["Palmeiras"], ["Red Bull Bragantino", "bragantino"], ["Remo"], ["Santos"],
  ["São Paulo"], ["Vasco", "vasco da gama"], ["Vitória", "vitoria da bahia"],
];

export function normalize(text) {
  return String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "")
    .toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}

const aliases = clubs.map(([name, ...variants]) => [name, [name, ...variants].map(normalize)]);

export function findClubs(title, source) {
  const text = " " + normalize(title).replace(/(\d)x(?=\d)/g, "$1 x ") + " ";
  return aliases.filter(([name, names]) => name === source || names.some(alias => {
    // “Vitória” is also a common word in titles about other clubs.
    if (alias === "bahia" || alias === "vitoria") {
      return new RegExp(
        "(?: x | vs | contra (?:o )?|\\d+ )" + alias + "\\b|\\b" + alias + " (?:x |vs |\\d)"
      ).test(text);
    }
    return text.includes(" " + alias + " ");
  })).map(([name]) => name);
}

// Identificadores resolvidos pela YouTube Data API em 02/12/2026.
export const clubChannelIds = {
  "Athletico-PR": "UCUN1ASH969TSwnuUUU56TmA",
  "Atlético-MG": "UC0BhAOfmm1tJaJkPyTM9D_g",
  "Bahia": "UCcqRCjHozEb9CQHwf_cffdQ",
  "Botafogo": "UCFxjZDrLCOCHkUCu632AmMQ",
  "Chapecoense": "UC5of5voGUqec9K9JqL9al4Q",
  "Corinthians": "UCqRraVICLr0asn90cAvkIZQ",
  "Coritiba": "UCyTuDeIFPGGkWiwpnS9SVBg",
  "Cruzeiro": "UCqifkpdmE1z3VhfQoJzwpJQ",
  "Flamengo": "UCOa-WaNwQaoyFHLCDk7qKIw",
  "Fluminense": "UCAAPXtnzlg9krw6MtNbfR-g",
  "Grêmio": "UCHKbUAiKHsWCCZrkDY_PZ8Q",
  "Internacional": "UC7hAvFDWwVajRqrI86KCoxA",
  "Mirassol": "UCiz7EFM1alBWxE2hM8k4f4Q",
  "Palmeiras": "UCBKc-rPDivvwFiWdG-81wxw",
  "Red Bull Bragantino": "UC0x9Ypk2Z1lUdR4a88jMC2Q",
  "Remo": "UCsLGx5V5iv-JHbG10oDZOcw",
  "Santos": "UC0uRT_armQXqds_rjTjqJ0g",
  "São Paulo": "UCX3zTAsEoZ61rQMYb_08Tow",
  "Vasco": "UCZD5qcen7lbLPFTjfvdLFcw",
  "Vitória": "UCT2ACrmb364amkLW8L8IhBA"
};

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
  const text = " " + normalize(title) + " ";
  return aliases.filter(([name, names]) => name === source || names.some(alias => {
    // “Vitória” is also a common word in titles about other clubs.
    if (name === "Vitória" && alias === "vitoria") return /(?: x | vs | contra | gols? d[oa] |\d+ )vitoria\b|\bvitoria (?:x |vs |\d)/.test(text);
    return text.includes(" " + alias + " ");
  })).map(([name]) => name);
}

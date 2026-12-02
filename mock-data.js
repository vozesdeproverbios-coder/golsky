import { clubs, findClubs } from "./brasileirao.js";
import { TV_NAME } from "./tv.js";

const mirassol = { id: 7947, name: "Mirassol" };
const palmeiras = { id: 121, name: "Palmeiras" };
const santos = { id: 133, name: "Santos" };
const bahia = { id: 118, name: "Bahia" };
const league = { id: 71, name: "Brasileirão Série A", country: "Brazil" };
const matches = [
  [140001, mirassol, palmeiras, "2H", 67, 2, 1, "16:00"],
  [140002, santos, bahia, "NS", null, null, null, "19:00"],
  [140003, bahia, mirassol, "FT", 90, 1, 2, "13:00"],
];

function fixture([id, home, away, short, elapsed, homeGoals, awayGoals, hour], date) {
  const kickoff = new Date(date + "T" + hour + ":00-03:00");
  return {
    fixture: { id, date: kickoff.toISOString(), timestamp: kickoff.getTime() / 1000, status: { short, elapsed } },
    league, teams: { home, away }, goals: { home: homeGoals, away: awayGoals },
  };
}

export function mockFixtures(date, today) {
  const entries = matches.map(match => {
    if (date === today) return match;
    const [id, home, away, , , homeGoals, awayGoals, kickoff] = match;
    return date > today
      ? [id, home, away, "NS", null, null, null, kickoff]
      : [id, home, away, "FT", 90, homeGoals ?? 0, awayGoals ?? 0, kickoff];
  });
  return envelope(entries.map(match => fixture(match, date)));
}

const event = (elapsed, team, name, type, detail) => ({
  time: { elapsed, extra: null }, team, player: { name }, assist: { name: null }, type, detail,
});

export function mockEvents(id) {
  const events = {
    140001: [
      event(16, mirassol, "Jogador simulado A", "Goal", "Normal Goal"),
      event(28, palmeiras, "Jogador simulado B", "Goal", "Normal Goal"),
      event(62, mirassol, "Jogador simulado C", "Goal", "Normal Goal"),
    ],
    140003: [
      event(10, bahia, "Jogador simulado D", "Goal", "Normal Goal"),
      event(55, mirassol, "Jogador simulado A", "Goal", "Normal Goal"),
      event(80, mirassol, "Jogador simulado C", "Goal", "Normal Goal"),
    ],
  };
  return envelope(events[id] ?? []);
}

function envelope(response) {
  return { response, errors: [], results: response.length, golsky: {
    simulado: true, desatualizado: false, atualizadoEm: new Date().toISOString(),
  } };
}

export function mockVideos(diagnostic) {
  if (diagnostic) return {
    sistema: TV_NAME, simulado: true, cota: { unidadesEstimadasHoje: 0 },
    canais: [
      { nome: "Mirassol", identificador: "@CanalMirassolFC", estado: "simulado", videosDisponiveis: 2 },
      { nome: "Brasileirão", identificador: null, estado: "simulado", videosDisponiveis: 1 },
    ],
  };

  const videos = [
    ["simulado001", "Mirassol 2 x 1 Palmeiras | Melhores momentos do Brasileirão", "Mirassol"],
    ["simulado002", "Gol do Mirassol contra o Bahia | Brasileirão", "Mirassol"],
    ["simulado003", "Santos x Bahia | Melhores momentos do Brasileirão", "Brasileirão"],
  ].map(([id, titulo, canal], index) => ({
    id, titulo, canal, publicadoEm: new Date(Date.now() - index * 3600000).toISOString(),
    campeonato: "a", clubes: findClubs(titulo, canal), simulado: true,
  }));
  return { sistema: TV_NAME, fonte: "Simulação", clubesBrasileirao: clubs.map(([name]) => name), simulado: true, canaisConsultados: 0, total: videos.length, videos };
}

export function mockCrest() {
  return new Response(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="#287b52" stroke="#fff" stroke-width="3" d="M6 8h52v24Q58 49 32 60 6 49 6 32Z"/><text x="32" y="37" text-anchor="middle" font-size="12" font-family="sans-serif" fill="white">SIM</text></svg>',
    { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "no-store" } },
  );
}

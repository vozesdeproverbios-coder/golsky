import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { canSpendPrimary, planScores, providerRetry } from "../score-policy.js";
import { clubChannelIds, clubs, findClubs } from "../brasileirao.js";
import { rankVideos } from "../tv.js";

const now = Date.parse("2026-12-02T18:00:00Z");
const minute = 60000;
const fixture = (short, league = 71, offset = 0) => ({
  fixture: { status: { short }, date: new Date(now + offset * minute).toISOString() },
  league: { id: league },
});

test("prioriza Série A em jogo, depois outros jogos, horários próximos e agenda", () => {
  assert.equal(planScores([fixture("2H")], now, 25).seconds, 180);
  assert.equal(planScores([fixture("1H", 39)], now, 25).seconds, 720);
  assert.equal(planScores([fixture("1H", 39), fixture("NS", 71, 2)], now, 25).seconds, 120);
  assert.equal(planScores([fixture("NS", 71, 12)], now, 25).seconds, 720);
  assert.equal(planScores([fixture("NS", 71, 1)], now, 25).seconds, 60);
  assert.equal(planScores([fixture("NS", 71, -5)], now, 25).seconds, 60);
  assert.equal(planScores([fixture("NS", 71, -16)], now, 25).seconds, 3600);
  assert.equal(planScores([], now, 25).seconds, 3600);
  assert.equal(planScores([fixture("2H")], now, 65).mode, "reserva");
});

test("limita rajadas, preserva horas seguintes e admite um placar na hora reservada", () => {
  const old = now - 60 * minute;
  assert.equal(canSpendPrimary(now, 85, 20, now), false);
  assert.equal(canSpendPrimary(now, 85, 20, old), true);
  assert.equal(canSpendPrimary(now, 89, 20, now), false);
  assert.equal(canSpendPrimary(now, 90, 20, old), false);
  assert.equal(canSpendPrimary(now, 84, 20, now), true);
});

test("mapeia a Série A de 2026 e preserva a diversidade do catálogo", () => {
  assert.equal(new Set(clubs.map(c => c[0])).size, 20);
  assert.equal(new Set(Object.values(clubChannelIds)).size, 20);
  assert.deepEqual(clubs.map(([name]) => name).sort(), Object.keys(clubChannelIds).sort());
  assert.deepEqual(findClubs("Matheus Bahia marcou o gol da vitória do Inter sobre o Bragantino"), ["Red Bull Bragantino"]);
  assert.deepEqual(findClubs("Gol do Mirassol contra o Bahia"), ["Bahia", "Mirassol"]);
  assert.deepEqual(findClubs("Athletico Paranaense 2 x 1 Vasco da Gama"), ["Athletico-PR", "Vasco"]);
  assert.deepEqual(findClubs("Palmeiras garante a vitória"), ["Palmeiras"]);
  assert.deepEqual(findClubs("Gol de pênalti", "Mirassol"), ["Mirassol"]);
  const catalog = Array.from({ length: 110 }, (_, index) => ({
    id: String(index), titulo: "Gol do Mirassol", clubes: ["Mirassol"],
    campeonato: "a", publicadoEm: new Date(now).toISOString(),
  }));
  catalog.push({
    id: "remo", titulo: "Gol do Remo", clubes: ["Remo"],
    campeonato: "a", publicadoEm: new Date(now - minute).toISOString(),
  });
  const ranked = rankVideos(catalog);
  assert.equal(ranked.length, 100);
  assert.ok(ranked.some(video => video.id === "remo"));
});

test("bloqueio de provedor e saldo esgotado limitam novas consultas", () => {
  assert.equal(providerRetry(403, null, null, now), now + 60 * minute);
  assert.equal(providerRetry(429, "1200", 1, now), now + 20 * minute);
  assert.equal(providerRetry(429, "7200", 0, now), now + 6 * 60 * minute);
});


test("partida com horário passado não exibe agendamento normal nem inventa resultado", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const source = html.slice(html.indexOf("function matchStatus(g)"), html.indexOf("function matchDate(g)"));
  const context = vm.createContext({ Date: class extends Date { static now() { return now; } }, liveCodes: ["1H", "HT", "2H", "ET", "LIVE"] });
  vm.runInContext(source, context);
  for (const offset of [-15, -120, -300]) {
    assert.equal(context.matchStatus(fixture("NS", 71, offset))[0], "⚠ HORÁRIO PASSADO • STATUS A CONFIRMAR");
  }
  assert.equal(context.matchStatus(fixture("NS", 71, 60))[0], "🕒 AGENDADO");
  assert.equal(context.matchStatus(fixture("FT", 71, -300))[0], "✓ ENCERRADO");
});

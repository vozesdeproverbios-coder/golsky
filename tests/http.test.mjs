import assert from "node:assert/strict";
import { test } from "node:test";

const origin = process.env.GOLSKY_TEST_URL;

test("Worker local em modo simulado, sem dependências externas", { skip: !origin }, async () => {
  async function get(path, status = 200) {
    const response = await fetch(new URL(path, origin));
    assert.equal(response.status, status, path);
    return response;
  }

  const html = await (await get("/")).text();
  assert.match(html, /GOLSKY TV 14\.0/);
  assert.doesNotMatch(html, /scorebat\.com|scorebat-loader/);
  assert.match(html, /Testar GOL FLASH|GOL FLASH/);
  const state = await (await get("/api/status")).json();
  assert.equal(state.simulado, true);
  assert.equal(state.apiConfigurada, false);
  assert.equal(state.controleCentral, true);
  const control = await (await get("/api/controle")).json();
  assert.equal(control.status, "online");

  const games = await (await get("/api/jogos")).json();
  assert.equal(games.golsky.simulado, true);
  const live = games.response.find(game => game.fixture.status.short === "2H");
  assert.equal(live.teams.home.name, "Mirassol");
  assert.equal(live.goals.home, 2);
  assert.equal(games.response.find(game => game.fixture.status.short === "NS").goals.home, null);
  const events = await (await get("/api/eventos?id=" + live.fixture.id)).json();
  assert.equal(events.response.filter(item => item.type === "Goal").length, 3);
  const date = new Date(new Date(live.fixture.date).getTime() + 86400000).toISOString().slice(0, 10);
  const future = await (await get("/api/jogos?data=" + date)).json();
  assert.ok(future.response.every(game => game.fixture.status.short === "NS"));
  await get("/api/jogos?data=2026-02-30", 400);
  await get("/api/eventos?id=abc", 400);
  assert.match((await get("/escudos/" + live.teams.home.id + ".png")).headers.get("content-type"), /svg/);

  const feed = await (await get("/api/videos")).json();
  assert.equal(feed.simulado, true);
  assert.equal(feed.fonte, "Simulação");
  assert.ok(feed.videos[0].titulo.includes("Mirassol"));
  assert.equal(feed.videos.length, new Set(feed.videos.map(video => video.id)).size);
  assert.ok(feed.videos.every(video => video.simulado && !video.player));
  const report = await (await get("/api/videos/diagnostico")).json();
  assert.equal(report.cota.unidadesEstimadasHoje, 0);
  assert.equal(report.canais[0].identificador, "@CanalMirassolFC");
  for (const file of ["worker.js", "worker-local.js", "wrangler.local.jsonc", "mock-data.js", "tv.js", "tests/tv.test.mjs"]) await get("/" + file, 404);
});

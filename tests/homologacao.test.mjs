import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import staging, { GolskyTestControl } from "../worker-teste.js";

const password = "ab".repeat(32);
const basic = value => "Basic " + btoa("golsky-teste:" + value);
const origin = "https://golsky-teste.example";

test("homologação autentica antes de servir HTML e APIs", async () => {
  let assets = 0;
  const env = {
    GOLSKY_TEST_PASSWORD: password,
    GOLSKY_TEST_REAL_DATA: "1",
    ASSETS: { fetch(request) {
      assert.equal(request.headers.has("Authorization"), false);
      assets++;
      return new Response("GOLSKY");
    } },
  };

  const http = await staging.fetch(new Request("http://golsky-teste.example/", {
    headers: { Authorization: basic(password) },
  }), env);
  assert.equal(http.status, 400);
  assert.equal((await staging.fetch(new Request(origin), {})).status, 503);

  for (const path of ["/", "/index.html", "/live-match.js", "/api/status", "/api/controle", "/api/jogos", "/api/videos", "/escudos/1.png"]) {
    const response = await staging.fetch(new Request(origin + path), env);
    assert.equal(response.status, 401, path);
    assert.match(response.headers.get("WWW-Authenticate"), /^Basic/);
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  }
  const wrong = await staging.fetch(new Request(origin, { headers: { Authorization: basic("bad") } }), env);
  assert.equal(wrong.status, 401);
  assert.equal(assets, 0);

  const result = await staging.fetch(new Request(origin, {
    headers: { Authorization: basic(password) },
  }), env);
  assert.equal(result.status, 200);
  assert.equal(await result.text(), "GOLSKY");
  assert.equal(result.headers.get("Cache-Control"), "private, no-store");
  assert.equal(assets, 1);
});

test("homologação começa com catálogo simulado, mesmo se houver chave de API", async () => {
  const response = await staging.fetch(new Request(origin + "/api/videos", {
    headers: { Authorization: basic(password) },
  }), { GOLSKY_TEST_PASSWORD: password, YOUTUBE_API_KEY: "fake" });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).simulado, true);
});

test("a cota separada limita chamadas simultâneas e sobrevive a reinicialização", async () => {
  const db = new DatabaseSync(":memory:");
  try {
    const ctx = { storage: { sql: { exec(query, ...args) {
      const statement = db.prepare(query);
      if (statement.columns().length) return { toArray: () => statement.all(...args) };
      statement.run(...args);
    } } } };
    let spent = 0;
    const upstream = async (_, options) => {
      assert.equal(options.redirect, "error");
      spent++;
      return new Response(null, { status: 204 });
    };
    const controller = new GolskyTestControl(ctx, {}, upstream);
    const football = "https://v3.football.api-sports.io/fixtures";
    const google = "https://www.googleapis.com/youtube/v3/channels";
    const footballResponses = await Promise.all(Array.from({ length: 16 }, () => controller.request(football)));
    assert.equal(footballResponses.filter(r => r.status === 204).length, 5);
    assert.equal(footballResponses.filter(r => r.status === 429).length, 11);
    const restarted = new GolskyTestControl(ctx, {}, upstream);
    assert.equal((await restarted.request(football)).status, 429);
    assert.equal((await restarted.request(google + "?key=reject")).status, 403);
    assert.equal((await restarted.request("https://example.test/fixtures")).status, 403);
    const googleResponses = await Promise.all(Array.from({ length: 85 }, () => restarted.request(google)));
    assert.equal(googleResponses.filter(r => r.status === 204).length, 80);
    assert.equal(googleResponses.filter(r => r.status === 429).length, 5);
    assert.equal(spent, 85);
  } finally {
    db.close();
  }
});

test("homologação informa e aplica a cota escolhida dentro do limite gratuito", async t => {
  const headers = { Authorization: basic(password) };
  const env = {
    GOLSKY_TEST_PASSWORD: password,
    GOLSKY_TEST_REAL_DATA: "1",
    GOLSKY_TEST_FOOTBALL_DAILY_LIMIT: "65",
  };
  const status = async overrides => (await staging.fetch(new Request(origin + "/api/status", { headers }),
    { ...env, ...overrides })).json();
  assert.deepEqual((await status({})).cotaHomologacao, { futebol: 65, youtube: 80 });
  assert.equal((await status({})).ambiente, "golsky-teste");
  assert.equal((await status({ GOLSKY_TEST_FOOTBALL_DAILY_LIMIT: "100" })).cotaHomologacao.futebol, 5);
  assert.equal((await status({ GOLSKY_TEST_FOOTBALL_DAILY_LIMIT: "3.5" })).cotaHomologacao.futebol, 5);
  assert.deepEqual((await status({ GOLSKY_TEST_REAL_DATA: "0" })).cotaHomologacao, { futebol: 0, youtube: 0 });

  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  let now = Date.parse("2026-12-03T23:58:00Z");
  t.mock.method(Date, "now", () => now);
  const ctx = { storage: { sql: { exec(query, ...args) {
    const statement = db.prepare(query);
    if (statement.columns().length) return { toArray: () => statement.all(...args) };
    statement.run(...args);
  } } } };
  let spent = 0;
  const upstream = () => {
    spent++;
    return new Response(null, { status: 204 });
  };
  const football = "https://v3.football.api-sports.io/fixtures";
  const initial = new GolskyTestControl(ctx, { ...env, GOLSKY_TEST_FOOTBALL_DAILY_LIMIT: "0" }, upstream);
  assert.equal((await initial.request(football)).status, 429);
  assert.equal(spent, 0);
  const controller = new GolskyTestControl(ctx, env, upstream);
  const results = await Promise.all(Array.from({ length: 66 }, () => controller.request(football)));
  assert.equal(results.filter(result => result.status === 204).length, 65);
  assert.equal(results[65].status, 429);
  assert.equal(results[65].headers.get("Retry-After"), "120");
  now += 120000;
  assert.equal((await controller.request(football)).status, 204);
  assert.equal(spent, 66);
});


test("diagnóstico separa a cota de teste do contador geral e não consulta o provedor após esgotar", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const ctx = { storage: { sql: { exec(query, ...args) {
    const statement = db.prepare(query);
    if (statement.columns().length) return { toArray: () => statement.all(...args) };
    statement.run(...args);
  } } } };
  const env = { GOLSKY_TEST_REAL_DATA: "1", API_FOOTBALL_KEY: "fake" };
  let calls = 0;
  const upstream = () => { calls++; return new Response(null, { status: 204 }); };
  const controller = new GolskyTestControl(ctx, env, upstream);
  for (let i = 0; i < 5; i++) await controller.request("https://v3.football.api-sports.io/fixtures");
  const statusRequest = () => new Request("https://golsky.internal/status");
  const first = await (await controller.fetch(statusRequest())).json();
  assert.equal(first.consultasRealizadas, 0);
  assert.equal(first.cotaHomologacao.futebol.usadas, 5);
  assert.equal(first.cotaHomologacao.futebol.restantes, 0);
  const failure = await controller.fetch(new Request("https://golsky.internal/consultar", {
    method: "POST", body: JSON.stringify({ tipo: "eventos", valor: "42" }),
  }));
  assert.equal(failure.status, 503);
  assert.equal((await failure.json()).golsky.provedor.resultado, "limite_homologacao");
  const final = await (await controller.fetch(statusRequest())).json();
  assert.equal(final.provedor.resultado, "limite_homologacao");
  assert.equal(final.bloqueado, true);
  assert.equal(final.provedor.http, 429);
  assert.equal(calls, 5);
  const raised = new GolskyTestControl(ctx, { ...env, GOLSKY_TEST_FOOTBALL_DAILY_LIMIT: "8" }, upstream);
  const info = await (await raised.fetch(statusRequest())).json();
  assert.equal(info.cotaHomologacao.futebol.limite, 8);
  assert.equal(info.cotaHomologacao.futebol.usadas, 5);
  assert.equal(info.cotaHomologacao.futebol.restantes, 3);
  assert.equal(info.bloqueado, true);
  assert.equal(calls, 5);
});

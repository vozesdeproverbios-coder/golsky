import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import production, { GolskyControl } from "../worker.js";
import development from "../worker-local.js";

test("a entrada de produção ignora a variável antiga de simulação", async () => {
  const env = {
    GOLSKY_SIMULADO: "1",
    ASSETS: { fetch: () => new Response("Página de produção") },
  };
  const request = path => new Request("https://golsky.example" + path);
  assert.equal((await (await production.fetch(request("/api/status"), env)).json()).simulado, false);
  assert.equal((await production.fetch(request("/api/videos"), env)).status, 503);
  assert.equal(await (await production.fetch(request("/"), env)).text(), "Página de produção");
  assert.equal((await development.fetch(request("/api/videos"), env)).status, 404);
  const cloudRequest = new Request("http://localhost/api/videos", { headers: { "CF-Ray": "test" } });
  assert.equal((await development.fetch(cloudRequest, env)).status, 404);
});

test("32 pedidos de placar passam pela migração SQLite e compartilham uma chamada à API simulada", async () => {
  const database = new DatabaseSync(":memory:");
  try {
    database.exec(`CREATE TABLE controle (
      id INTEGER PRIMARY KEY, dia TEXT NOT NULL, consultas INTEGER NOT NULL,
      secundarias INTEGER NOT NULL, ultima INTEGER NOT NULL, bloqueio INTEGER NOT NULL
    )`);
    const sql = { exec(query, ...values) {
      const statement = database.prepare(query);
      if (/^\s*(SELECT|PRAGMA)\b/.test(query)) return { toArray: () => statement.all(...values) };
      statement.run(...values);
    } };
    let calls = 0;
    let finish;
    const upstream = new Promise(resolve => { finish = resolve; });
    const control = new GolskyControl({ storage: { sql } }, { API_FOOTBALL_KEY: "fake-key" },
      async (url, options) => {
        assert.equal(new URL(url).hostname, "v3.football.api-sports.io");
        assert.equal(options.redirect, "error");
        assert.equal(options.headers["x-apisports-key"], "fake-key");
        calls++;
        await upstream;
        return Response.json({ response: [{ league: { id: 71 }, fixture: { id: 42, status: { short: "2H" } } }] },
          { headers: { "x-ratelimit-requests-remaining": "99" } });
      }
    );
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
    const request = () => new Request("https://golsky.internal/consultar", {
      method: "POST", body: JSON.stringify({ tipo: "jogos", valor: date }),
    });
    const pending = Promise.all(Array.from({ length: 32 }, () => control.fetch(request())));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(calls, 1);
    finish();
    for (const response of await pending) {
      assert.equal(response.status, 200);
      const envelope = await response.json();
      assert.ok(envelope.golsky.cacheSegundos >= 120 && envelope.golsky.cacheSegundos <= 300);
      assert.equal(envelope.golsky.prioridade, "brasileirao");
      assert.equal(Date.parse(envelope.golsky.proximaConsultaEm) - Date.parse(envelope.golsky.atualizadoEm), envelope.golsky.cacheSegundos * 1000);
    }
    assert.equal(control.consultasPendentes.size, 0);
    assert.ok(database.prepare("SELECT ultimaPrimaria FROM controle").get().ultimaPrimaria > 0);
    assert.equal(database.prepare("SELECT consultas FROM controle").get().consultas, 1);
    const status = await (await control.fetch(new Request("https://golsky.internal/status"))).json();
    assert.equal(status.provedor.resultado, "sucesso");
    assert.equal(status.provedor.http, 200);
    assert.ok(Date.parse(status.provedor.ultimoSucessoEm) >= Date.parse(status.provedor.ultimaTentativaEm));
  } finally {
    database.close();
  }
});

test("cache da borda respeita o limite de validade da TV e normaliza a rota", async () => {
  const writes = [];
  const cache = globalThis.caches;
  globalThis.caches = { default: {
    match: async () => undefined,
    put: async (key, value) => writes.push([key.url, value.headers.get("Cache-Control")]),
  } };
  try {
    const pending = [];
    const env = { GOLSKY_CONTROL: {
      idFromName: () => "tv",
      get: () => ({ fetch: () => new Response("{}", {
        headers: { "Cache-Control": "public, max-age=3" },
      }) }),
    } };
    const response = await production.fetch(new Request("https://golsky.example/api/videos?variante=1"), env,
      { waitUntil: promise => pending.push(promise) });
    assert.equal(response.status, 200);
    await Promise.all(pending);
    assert.deepEqual(writes, [["https://golsky.example/api/videos", "public, max-age=3"]]);
    env.GOLSKY_CONTROL.get = () => ({ fetch: () => new Response("{}", {
      status: 202, headers: { "Retry-After": "15", "Cache-Control": "no-store" },
    }) });
    const loading = await production.fetch(new Request("https://golsky.example/api/videos"), env,
      { waitUntil: promise => pending.push(promise) });
    assert.equal(loading.status, 202);
    await Promise.all(pending);
    assert.equal(writes.length, 1);
  } finally {
    if (cache === undefined) delete globalThis.caches;
    else globalThis.caches = cache;
  }
});

test("bloqueio HTML do provedor não causa uma segunda consulta nem vaza o corpo", async () => {
  const database = new DatabaseSync(":memory:");
  try {
    const sql = { exec(query, ...values) {
      const statement = database.prepare(query);
      if (/^\s*(SELECT|PRAGMA)\b/.test(query)) return { toArray: () => statement.all(...values) };
      statement.run(...values);
    } };
    let calls = 0;
    const control = new GolskyControl({ storage: { sql } }, { API_FOOTBALL_KEY: "fake-key" }, async () => {
      calls++;
      return new Response("<html>provider internals</html>", { status: 403 });
    });
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
    const request = () => new Request("https://golsky.internal/consultar", {
      method: "POST", body: JSON.stringify({ tipo: "jogos", valor: date }),
    });
    const first = await control.fetch(request());
    const failure = (await first.json()).golsky;
    const retryAt = Date.parse(failure.proximaConsultaEm);
    assert.equal(first.status, 503);
    assert.deepEqual(failure.provedor, { resultado: "acesso_recusado", http: 403 });
    assert.ok(retryAt > Date.now() + 3590000);
    const storedAt = Date.now() - 2 * 3600000;
    database.prepare("INSERT INTO resultados VALUES (?, ?, ?, ?)").run(
      "jogos:" + date, JSON.stringify({ response: [], golsky: { atualizadoEm: new Date(storedAt).toISOString() } }),
      storedAt, storedAt + 180000
    );
    const second = await control.fetch(request());
    assert.equal(second.status, 200);
    const body = await second.text();
    assert.equal(JSON.parse(body).golsky.desatualizado, true);
    assert.deepEqual(JSON.parse(body).golsky.provedor, failure.provedor);
    assert.doesNotMatch(body, /provider internals/);
    assert.equal(Date.parse(JSON.parse(body).golsky.proximaConsultaEm), retryAt);
    assert.equal(calls, 1);
    const status = await (await control.fetch(new Request("https://golsky.internal/status"))).json();
    assert.equal(status.provedor.resultado, "acesso_recusado");
    assert.equal(status.provedor.http, 403);
    assert.equal(status.provedor.ultimoSucessoEm, null);
    assert.ok(Date.parse(status.provedor.ultimaTentativaEm) > storedAt);
  } finally {
    database.close();
  }
});


test("homologação distingue limite por minuto de cota diária sem expor texto externo", async t => {
  for (const [message, expected] of [
    ["Too many requests. You have exceeded the limit of requests per minute of your subscription.", "limite_minuto_provedor"],
    ["You have reached your daily request limit.", "limite_diario_provedor"],
  ]) {
    const db = new DatabaseSync(":memory:");
    try {
      const sql = { exec(query, ...values) {
        const statement = db.prepare(query);
        if (statement.columns().length) return { toArray: () => statement.all(...values) };
        statement.run(...values);
      }};
      const control = new GolskyControl({ storage: { sql } }, { API_FOOTBALL_KEY: "fake-key", GOLSKY_TEST_REAL_DATA: "1" },
        async () => Response.json({ errors: { requests: message }, response: [] }, { headers: { "x-ratelimit-requests-remaining": "98" } }));
      const date = new Intl.DateTimeFormat("en-CA", {timeZone:"America/Sao_Paulo"}).format(new Date());
      await control.fetch(new Request("https://golsky.internal/consultar", { method: "POST", body: JSON.stringify({tipo:"jogos", valor:date}) }));
      const status = await (await control.fetch(new Request("https://golsky.internal/status"))).json();
      assert.equal(status.provedor.resultado, expected);
      assert.equal(status.provedor.http, 200);
      assert.equal(status.bloqueado, true);
      assert.equal(JSON.stringify(status).includes(message), false);
    } finally { db.close(); }
  }
});

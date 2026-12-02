import assert from "node:assert/strict";
import { test } from "node:test";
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

test("pedidos simultâneos do mesmo placar compartilham a resposta", async () => {
  const state = { consultas: 0, secundarias: 0, ultima: 0, bloqueio: 0 };
  const control = new GolskyControl({ storage: { sql: {
    exec(query) {
      return { toArray: () => query.includes("SELECT * FROM controle") ? [state] : [] };
    },
  } } }, {});
  let calls = 0;
  let finish;
  const upstream = new Promise(resolve => { finish = resolve; });
  control.consultar = async () => {
    calls++;
    await upstream;
    return Response.json({ response: [] });
  };
  const request = () => new Request("https://golsky.internal/consultar", {
    method: "POST", body: JSON.stringify({ tipo: "jogos", valor: "2026-12-02" }),
  });
  const pending = Promise.all([control.fetch(request()), control.fetch(request())]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls, 1);
  finish();
  for (const response of await pending) assert.deepEqual(await response.json(), { response: [] });
  assert.equal(control.consultasPendentes.size, 0);
});

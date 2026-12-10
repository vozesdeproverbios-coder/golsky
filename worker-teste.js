import { GolskyControl as Control, handleRequest } from "./worker.js";
import { redactSimulatedHtml } from "./worker-local.js";
import { PRIMARY_LIMIT } from "./score-policy.js";
import * as simulation from "./mock-data.js";

const football = {
  name: "api-football", limit: 5, zone: "UTC",
  paths: new Set(["/fixtures", "/fixtures/events"]),
};
const youtube = {
  name: "youtube", limit: 80, zone: "America/Los_Angeles",
  paths: new Set(["/youtube/v3/channels", "/youtube/v3/playlistItems", "/youtube/v3/videos"]),
};
const providers = new Map([
  ["https://v3.football.api-sports.io", football],
  ["https://www.googleapis.com", youtube],
]);

function footballLimit(env) {
  const setting = env.GOLSKY_TEST_FOOTBALL_DAILY_LIMIT;
  const limit = /^\d{1,2}$/.test(setting ?? "") ? Number(setting) : NaN;
  return limit <= PRIMARY_LIMIT ? limit : football.limit;
}

export class GolskyTestControl extends Control {
  constructor(ctx, env, upstream = fetch) {
    const sql = ctx.storage.sql;
    sql.exec(`CREATE TABLE IF NOT EXISTS cota_homologacao (
      provedor TEXT PRIMARY KEY, dia TEXT NOT NULL, consultas INTEGER NOT NULL
    )`);

    super(ctx, env, (input, options) => {
      const url = new URL(input);
      const provider = providers.get(url.origin);
      if (!provider?.paths.has(url.pathname) || url.username || url.password ||
          url.searchParams.has("key") || (options?.method && options.method !== "GET")) {
        return new Response(null, { status: 403 });
      }

      const now = Date.now();
      const day = new Intl.DateTimeFormat("en-CA", { timeZone: provider.zone }).format(now);
      const limit = provider === football ? footballLimit(env) : provider.limit;
      const overLimit = () => {
        const next = new Date(now);
        next.setUTCHours(24, 0, 0, 0);
        const retryAfter = provider === football ? Math.ceil((next - now) / 1000) : 3600;
        return new Response(null, { status: 429, headers: { "Retry-After": String(retryAfter), "X-Golsky-Test-Quota": "exhausted" } });
      };
      if (limit === 0) return overLimit();
      const reserved = sql.exec(`
        INSERT INTO cota_homologacao VALUES (?, ?, 1)
        ON CONFLICT(provedor) DO UPDATE SET dia = excluded.dia,
          consultas = CASE WHEN dia = excluded.dia THEN consultas + 1 ELSE 1 END
        WHERE dia != excluded.dia OR consultas < ?
        RETURNING consultas
      `, provider.name, day, limit).toArray();
      if (!reserved.length) return overLimit();
      return upstream(url, { ...options, redirect: "error" });
    });
  }

  async fetch(request) {
    const response = await super.fetch(request);
    if (new URL(request.url).pathname !== "/status" || !response.ok) return response;
    const now = Date.now();
    const day = new Date(now).toISOString().slice(0, 10);
    const used = this.sql.exec("SELECT consultas FROM cota_homologacao WHERE provedor = ? AND dia = ?", football.name, day).toArray()[0]?.consultas ?? 0;
    const real = this.env.GOLSKY_TEST_REAL_DATA === "1";
    const limit = real ? footballLimit(this.env) : 0;
    const next = new Date(now);
    next.setUTCHours(24, 0, 0, 0);
    return Response.json({ ...await response.json(), cotaHomologacao: {
      futebol: { limite: limit, usadas: used, restantes: Math.max(0, limit - used), reiniciaEm: next.toISOString() },
    } }, response);
  }
}

async function authorized(header, password) {
  const presented = /^Basic ([A-Za-z0-9+/=]{1,160})$/i.exec(header ?? "")?.[1];
  if (!presented) return false;

  const encoder = new TextEncoder();
  const expected = btoa("golsky-teste:" + password);
  const [actualHash, expectedHash] = await Promise.all([presented, expected].map(async value =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)))
  ));
  let difference = 0;
  for (let i = 0; i < actualHash.length; i++) difference |= actualHash[i] ^ expectedHash[i];
  return difference === 0;
}

const noStore = "private, no-store";

export default {
  async fetch(request, env, ctx) {
    const password = env.GOLSKY_TEST_PASSWORD;
    const url = new URL(request.url);
    if (url.protocol !== "https:") {
      return new Response("A homologação exige HTTPS.", { status: 400, headers: { "Cache-Control": noStore } });
    }
    if (!/^[a-f0-9]{64}$/i.test(password ?? "")) {
      return new Response("Homologação indisponível.", { status: 503, headers: { "Cache-Control": noStore } });
    }
    if (!await authorized(request.headers.get("Authorization"), password)) {
      return new Response("Acesso restrito à homologação.", {
        status: 401,
        headers: { "WWW-Authenticate": 'Basic realm="golsky-teste"', "Cache-Control": noStore },
      });
    }

    const headers = new Headers(request.headers);
    headers.delete("Authorization");
    const real = env.GOLSKY_TEST_REAL_DATA === "1";
    const response = await handleRequest(new Request(request, { headers }), env, ctx, real ? undefined : simulation);
    let result = real ? response : redactSimulatedHtml(response);
    if (url.pathname === "/api/status" && response.ok) {
      result = Response.json({
        ...await result.json(),
        ambiente: "golsky-teste",
        cotaHomologacao: {
          futebol: real ? footballLimit(env) : 0,
          youtube: real ? youtube.limit : 0,
        },
      }, result);
    }
    const output = new Response(result.body, result);
    output.headers.set("Cache-Control", noStore);
    output.headers.set("X-Robots-Tag", "noindex, nofollow");
    return output;
  },
};

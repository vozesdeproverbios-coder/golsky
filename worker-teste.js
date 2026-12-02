import { GolskyControl as Control, handleRequest } from "./worker.js";
import { redactSimulatedHtml } from "./worker-local.js";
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

      const day = new Intl.DateTimeFormat("en-CA", { timeZone: provider.zone }).format(Date.now());
      const reserved = sql.exec(`
        INSERT INTO cota_homologacao VALUES (?, ?, 1)
        ON CONFLICT(provedor) DO UPDATE SET dia = excluded.dia,
          consultas = CASE WHEN dia = excluded.dia THEN consultas + 1 ELSE 1 END
        WHERE dia != excluded.dia OR consultas < ?
        RETURNING consultas
      `, provider.name, day, provider.limit).toArray();
      if (!reserved.length) {
        return new Response(null, { status: 429, headers: { "Retry-After": "3600" } });
      }
      return upstream(url, { ...options, redirect: "error" });
    });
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
    if (new URL(request.url).protocol !== "https:") {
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
    const result = real ? response : redactSimulatedHtml(response);
    const output = new Response(result.body, result);
    output.headers.set("Cache-Control", noStore);
    output.headers.set("X-Robots-Tag", "noindex, nofollow");
    return output;
  },
};

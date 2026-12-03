const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { build } = require("esbuild");
const { Miniflare, Response, convertV4MiniflareOptions } = require("miniflare");

const root = resolve(__dirname, "..");
const config = JSON.parse(readFileSync(resolve(root, "wrangler.jsonc"), "utf8"));
const providers = new Map([
  ["www.googleapis.com", {
    paths: new Set(["/youtube/v3/channels", "/youtube/v3/playlistItems", "/youtube/v3/videos"]),
    key: "YOUTUBE_API_KEY", header: "X-Goog-Api-Key",
  }],
  ["v3.football.api-sports.io", {
    paths: new Set(["/fixtures", "/fixtures/events"]),
    key: "API_FOOTBALL_KEY", header: "x-apisports-key",
  }],
]);

async function outbound(request) {
  const url = new URL(request.url);
  const provider = providers.get(url.host);
  const key = provider && process.env[provider.key];
  if (request.method !== "GET" || url.protocol !== "https:" || url.username || url.password
      || !provider?.paths.has(url.pathname) || !key || url.searchParams.has("key")) {
    return new Response(null, { status: 403 });
  }
  try {
    const res = await fetch(url, {
      headers: { [provider.header]: key },
      redirect: "error",
      signal: AbortSignal.timeout(provider.key === "YOUTUBE_API_KEY" ? 8000 : 15000),
    });
    return new Response(res.body, res);
  } catch {
    return new Response(null, { status: 502 });
  }
}

async function main() {
  const bindings = {};
  for (const { key } of providers.values()) {
    if (process.env[key]) bindings[key] = "configurada-no-processo-local";
  }
  const { outputFiles: [bundle] } = await build({
    entryPoints: [resolve(__dirname, "homologacao-worker.js")],
    bundle: true, write: false, format: "esm", target: "es2022",
  });
  const mf = new Miniflare(convertV4MiniflareOptions({
    host: process.env.GOLSKY_PREVIEW_AUTHENTICADO === "1" ? "0.0.0.0" : "127.0.0.1",
    port: 8791,
    cf: false,
    resourcePersistencePath: resolve(root, ".wrangler", "homologacao"),
    workers: [{
      compatibilityDate: config.compatibility_date,
      modules: true,
      script: bundle.text,
      bindings,
      durableObjects: { GOLSKY_CONTROL: { className: "GolskyControl", useSQLite: true } },
      serviceBindings: {
        HOMOLOGACAO_EGRESS: outbound,
        ASSETS: (request) => {
          const path = new URL(request.url).pathname;
          if (path === "/" || path === "/index.html") return new Response(readFileSync(resolve(root, "index.html")), {
            headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
          });
          if (path === "/live-match.js") return new Response(readFileSync(resolve(root, "live-match.js")), {
            headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" },
          });
          return new Response(null, { status: 404 });
        },
      }
    }],
  }));
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => void mf.dispose());
  }
  try {
    await mf.ready;
  } catch (error) {
    await mf.dispose().catch(() => {});
    throw error;
  }
  console.log("Homologação local disponível na porta 8791");
}

main().catch(error => {
  console.error("Falha na inicialização da homologação", error.name);
  process.exitCode = 1;
});

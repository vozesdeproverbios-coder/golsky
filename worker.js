import { TvFeed } from "./tv.js";
import { DAILY_LIMIT, SECONDARY_LIMIT, canSpendPrimary, planScores, providerRetry } from "./score-policy.js";

// GOLSKY WORKER 7.0
// CONTROLE INTELIGENTE DE API
const TIMEZONE = "America/Sao_Paulo";
const CACHE_SECONDS = 180;
const EVENTS_CACHE_SECONDS = 900;
const FUTURE_CACHE_SECONDS = 10800;
const YESTERDAY_CACHE_SECONDS = 21600;
const HISTORY_CACHE_SECONDS = 86400;
const BACKUP_SECONDS = 86400;

const MIN_INTERVAL = 15000;
const RETRY_SECONDS = 180;

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store"
    }
  });
}

function hojeBrasil() {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());

  const obter = tipo =>
    partes.find(p => p.type === tipo).value;

  return obter("year") + "-" +
    obter("month") + "-" +
    obter("day");
}

// CONTROLADOR CENTRAL

export class GolskyControl {

  constructor(ctx, env, request = fetch) {
    this.ctx = ctx;
    this.env = env;
    this.request = request;
    this.ocupado = false;
    this.consultasPendentes = new Map();
    this.tv = new TvFeed(ctx.storage, request);
    this.sql = ctx.storage.sql;

    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS controle (
        id INTEGER PRIMARY KEY,
        dia TEXT NOT NULL,
        consultas INTEGER NOT NULL,
        secundarias INTEGER NOT NULL,
        ultima INTEGER NOT NULL,
        bloqueio INTEGER NOT NULL
      )
    `);

    const columns = new Set(this.sql.exec("PRAGMA table_info(controle)").toArray().map(column => column.name));
    for (const [name, definition] of [
      ["ultimaPrimaria", "INTEGER NOT NULL DEFAULT 0"],
      ["resultadoProvedor", "TEXT"],
      ["httpProvedor", "INTEGER"],
      ["ultimoSucesso", "INTEGER"],
    ]) {
      if (!columns.has(name)) this.sql.exec(`ALTER TABLE controle ADD COLUMN ${name} ${definition}`);
    }

    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS resultados (
        chave TEXT PRIMARY KEY,
        dados TEXT NOT NULL,
        atualizado INTEGER NOT NULL,
        validade INTEGER NOT NULL
      )
    `);
  }

  estado() {
    const dia = new Date().toISOString().slice(0, 10);

    this.sql.exec(`
      INSERT OR IGNORE INTO controle (id, dia, consultas, secundarias, ultima, bloqueio)
      VALUES (1, ?, 0, 0, 0, 0)
    `, dia);

    this.sql.exec(`
      UPDATE controle
      SET dia = ?, consultas = 0, secundarias = 0
      WHERE id = 1 AND dia != ?
    `, dia, dia);

    return this.sql.exec(`
      SELECT * FROM controle WHERE id = 1
    `).toArray()[0];
  }

  async fetch(request) {

    const url = new URL(request.url);
    if (url.pathname === "/tv" || url.pathname === "/tv/diagnostico") {
      return this.tv.handle(this.env.YOUTUBE_API_KEY?.trim(), url.pathname.endsWith("/diagnostico"));
    }
    const estado = this.estado();

    if (url.pathname === "/status") {
      return json({
        sistema: "GOLSKY CONTROL 7.0",
        status: "online",
        diaUTC: estado.dia,
        consultasRealizadas: estado.consultas,
        consultasSecundarias: estado.secundarias,
        limiteInterno: DAILY_LIMIT,
        limitePlano: 100,
        saldoInterno: Math.max(
          0, DAILY_LIMIT - estado.consultas
        ),
        intervaloMinimoSegundos: MIN_INTERVAL / 1000,
        bloqueado: estado.bloqueio > Date.now(),
        bloqueadoAte: estado.bloqueio > Date.now()
          ? new Date(estado.bloqueio).toISOString()
          : null,
        consultaEmAndamento: this.ocupado,
        provedor: {
          ultimaTentativaEm: estado.ultima ? new Date(estado.ultima).toISOString() : null,
          ultimoSucessoEm: estado.ultimoSucesso ? new Date(estado.ultimoSucesso).toISOString() : null,
          resultado: estado.resultadoProvedor ?? null,
          http: estado.httpProvedor ?? null,
        }
      });
    }

    if (url.pathname !== "/consultar" ||
        request.method !== "POST") {
      return json({ erro: "Rota invalida" }, 404);
    }

    const entrada = await request.json();
    const tipo = entrada.tipo;
    const valor = String(entrada.valor || "");

    if (
      !["jogos", "eventos"].includes(tipo) ||
      (tipo === "eventos" &&
        !/^[1-9]\d{0,11}$/.test(valor)) ||
      (tipo === "jogos" &&
        !/^\d{4}-\d{2}-\d{2}$/.test(valor))
    ) {
      return json({ erro: "Consulta invalida" }, 400);
    }

    const chave = tipo + ":" + valor;
    let consulta = this.consultasPendentes.get(chave);
    if (!consulta) {
      consulta = this.consultar(tipo, valor, chave, estado)
        .finally(() => this.consultasPendentes.delete(chave));
      this.consultasPendentes.set(chave, consulta);
    }
    return (await consulta).clone();
  }

  async consultar(tipo, valor, chave, estado) {
    const agora = Date.now();

    const registro = this.sql.exec(`
      SELECT * FROM resultados WHERE chave = ?
    `, chave).toArray()[0];

    function entregar(registro, desatualizado, motivo, retryAt) {
      const dados = JSON.parse(registro.dados);

      dados.golsky = {
        ...dados.golsky,
        desatualizado,
        aviso: motivo || null,
        proximaConsultaEm: new Date(desatualizado ? retryAt : registro.validade).toISOString()
      };

      return json(dados);
    }

    function backup(motivo, retryAt = agora + 60000) {
      if (registro &&
          agora - registro.atualizado <=
          BACKUP_SECONDS * 1000) {
        return entregar(registro, true, motivo, retryAt);
      }

      return json({
        erro: motivo,
        response: [],
        golsky: {
          desatualizado: true,
          proximaConsultaEm: new Date(retryAt).toISOString()
        }
      }, 503);
    }

    if (registro && registro.validade > agora) {
      return entregar(registro, false, null);
    }

    const secundario =
      tipo === "eventos" || valor !== hojeBrasil();

    if (estado.bloqueio > agora) {
      return backup("API em espera de seguranca", estado.bloqueio);
    }

    if (!secundario && !canSpendPrimary(agora, estado.consultas, estado.secundarias, estado.ultimaPrimaria)) {
      return backup("Reserva diaria de placares");
    }

    if (estado.consultas >= DAILY_LIMIT) {
      return backup("Limite interno diario atingido");
    }

    if (secundario &&
        estado.secundarias >= SECONDARY_LIMIT) {
      return backup("Limite de consultas secundarias");
    }

    if (this.ocupado) {
      return backup("Atualizacao em andamento");
    }

    if (agora - estado.ultima < MIN_INTERVAL) {
      return backup("Intervalo de seguranca");
    }

    if (!this.env.API_FOOTBALL_KEY) {
      return backup("API nao configurada");
    }

    this.ocupado = true;
    let providerStatus = null;
    const registerFailure = (retryAt, outcome) => {
      this.sql.exec(
        "UPDATE controle SET bloqueio = ?, resultadoProvedor = ?, httpProvedor = ? WHERE id = 1",
        retryAt, outcome, providerStatus
      );
      return backup("API temporariamente indisponivel", retryAt);
    };

    try {

      this.sql.exec(`
        UPDATE controle
        SET consultas = consultas + 1,
            secundarias = secundarias + ?,
            ultima = ?,
            resultadoProvedor = NULL,
            httpProvedor = NULL,
            ultimaPrimaria = CASE WHEN ? THEN ultimaPrimaria ELSE ? END
        WHERE id = 1
      `, secundario ? 1 : 0, agora, secundario ? 1 : 0, agora);

      const endereco = new URL(
        tipo === "eventos"
          ? "https://v3.football.api-sports.io/fixtures/events"
          : "https://v3.football.api-sports.io/fixtures"
      );

      if (tipo === "eventos") {
        endereco.searchParams.set("fixture", valor);
      } else {
        endereco.searchParams.set("date", valor);
        endereco.searchParams.set("timezone", TIMEZONE);
      }

      const resposta = await this.request(endereco.toString(), {
        headers: {
          "x-apisports-key":
            this.env.API_FOOTBALL_KEY.trim()
        },
        redirect: "error",
        signal: AbortSignal.timeout(15000)
      });

      providerStatus = resposta.status;
      const saldoHeader = resposta.headers.get(
        "x-ratelimit-requests-remaining"
      );

      const saldoAPI = saldoHeader !== null
        ? Number(saldoHeader)
        : null;

      if (saldoAPI !== null &&
          Number.isFinite(saldoAPI)) {

        const consumidas = Math.max(
          0, 100 - saldoAPI
        );

        this.sql.exec(`
          UPDATE controle
          SET consultas = MAX(consultas, ?)
          WHERE id = 1
        `, consumidas);
      }

      if (!resposta.ok) {
        const retryAt = providerRetry(resposta.status, resposta.headers.get("Retry-After"), saldoAPI, Date.now());
        console.error("GOLSKY CONTROL: HTTP", resposta.status);
        const outcome = resposta.status === 401 || resposta.status === 403 ? "acesso_recusado"
          : resposta.status === 429 ? "limite_provedor" : "erro_http";
        return registerFailure(retryAt, outcome);
      }

      const dados = await resposta.json();
      if (
        Object.keys(dados.errors || {}).length > 0 ||
        !Array.isArray(dados.response)
      ) {
        console.error(
          "GOLSKY CONTROL:",
          resposta.status
        );

        const retryAt = providerRetry(dados.errors?.requests ? 429 : 503, null, saldoAPI, Date.now());
        return registerFailure(retryAt, dados.errors?.requests ? "limite_provedor" : "resposta_invalida");
      }

      let tempoCache = CACHE_SECONDS;
      let periodo = "hoje";
      let prioridade;

      if (tipo === "eventos") {

        tempoCache = EVENTS_CACHE_SECONDS;

      } else {

        const diferenca = Math.round(
          (
            Date.parse(valor + "T00:00:00Z") -
            Date.parse(hojeBrasil() + "T00:00:00Z")
          ) / 86400000
        );

        if (diferenca === -1) {
          tempoCache = YESTERDAY_CACHE_SECONDS;
          periodo = "ontem";
        } else if (diferenca < -1) {
          tempoCache = HISTORY_CACHE_SECONDS;
          periodo = "historico";
        } else if (diferenca > 0) {
          tempoCache = FUTURE_CACHE_SECONDS;
          periodo = "futuro";
        } else {

          const plano = planScores(dados.response, Date.now(), Math.max(
            estado.consultas + 1, saldoAPI === null || !Number.isFinite(saldoAPI) ? 0 : 100 - saldoAPI
          ) - estado.secundarias);
          tempoCache = plano.seconds;
          prioridade = plano.mode;
        }
      }

      const atualizado = Date.now();

      dados.golsky = {
        atualizadoEm: new Date(atualizado).toISOString(),
        desatualizado: false,
        cacheSegundos: tempoCache,
        proximaConsultaEm: new Date(atualizado + tempoCache * 1000).toISOString(),
        ...(prioridade ? { prioridade } : {}),
        timezone: TIMEZONE,
        ...(tipo === "eventos"
          ? { partida: valor }
          : { data: valor, periodo })
      };

      this.sql.exec(`
        INSERT INTO resultados
        (chave, dados, atualizado, validade)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(chave) DO UPDATE SET
          dados = excluded.dados,
          atualizado = excluded.atualizado,
          validade = excluded.validade
      `,
        chave,
        JSON.stringify(dados),
        atualizado,
        atualizado + tempoCache * 1000
      );

      this.sql.exec(`
        DELETE FROM resultados
        WHERE atualizado < ?
      `, atualizado - 7 * 86400000);

      this.sql.exec(
        "UPDATE controle SET resultadoProvedor = ?, httpProvedor = ?, ultimoSucesso = ? WHERE id = 1",
        "sucesso", providerStatus, atualizado
      );
      return json(dados);

    } catch {

      console.error("GOLSKY: falha na consulta de futebol");

      const retryAt = Date.now() + RETRY_SECONDS * 1000;
      return registerFailure(retryAt, providerStatus === null ? "falha_rede" : "resposta_invalida");

    } finally {
      this.ocupado = false;
    }
  }
}

// SERVIDOR PRINCIPAL

export default {
  fetch: (request, env, ctx) => handleRequest(request, env, ctx),
};

export async function handleRequest(request, env, ctx, simulation) {

  const url = new URL(request.url);

  const simulated = Boolean(simulation);

  // ESCUDOS

  if (/^\/escudos\/\d{1,12}\.png$/.test(url.pathname)) {

    if (simulated) return simulation.mockCrest();

    const id = url.pathname.split("/").pop();

    return edgeCache(request, ctx, url.pathname, 86400, async () => {
      try {
        const image = await fetch("https://media.api-sports.io/football/teams/" + id, {
          redirect: "error", signal: AbortSignal.timeout(5000),
        });
        if (!image.ok) return new Response("Escudo indisponível", { status: 404 });
        return new Response(image.body, {
          headers: { "Content-Type": "image/png", "X-Content-Type-Options": "nosniff",
            "Cache-Control": "public, max-age=86400" },
        });
      } catch {
        return new Response("Falha ao carregar escudo", { status: 502 });
      }
    });
  }

  // VIDEOS

  if (url.pathname === "/api/videos" || url.pathname === "/api/videos/diagnostico") {
    const diagnostic = url.pathname.endsWith("/diagnostico");
    if (simulated) return json(simulation.mockVideos(diagnostic));
    if (!env.GOLSKY_CONTROL) return json({ erro: "Controlador ainda nao configurado" }, 503);
    const id = env.GOLSKY_CONTROL.idFromName("golsky-tv-14");
    try {
      const load = () => env.GOLSKY_CONTROL.get(id).fetch(
        "https://golsky.internal/tv" + (diagnostic ? "/diagnostico" : "")
      );
      if (diagnostic) return await load();
      return await edgeCache(request, ctx, "/api/videos", 60, load);
    } catch {
      return json({ erro: "Vídeos temporariamente indisponíveis" }, 503);
    }
  }

  // STATUS

  if (url.pathname === "/api/status") {

    return json({
      sistema: "GOLSKY",
      status: "online",
      versao: "7.0",
      simulado: simulated,
      apiConfigurada: !simulated && Boolean(env.API_FOOTBALL_KEY),
      controleCentral: Boolean(env.GOLSKY_CONTROL),
      cacheSegundos: CACHE_SECONDS,
      cacheEventos: EVENTS_CACHE_SECONDS,
      cacheFuturo: FUTURE_CACHE_SECONDS,
      cacheOntem: YESTERDAY_CACHE_SECONDS,
      cacheHistorico: HISTORY_CACHE_SECONDS,
      timezone: TIMEZONE,
      modo: "calendario-mundial",
      calendario: true,
      eventos: true,
      limiteInterno: DAILY_LIMIT
    });
  }

  // ROTAS DE FUTEBOL

  if ([
    "/api/jogos",
    "/api/eventos",
    "/api/controle"
  ].includes(url.pathname)) {

    if (!env.GOLSKY_CONTROL) {
      return json({
        erro: "Controlador ainda nao configurado"
      }, 503);
    }

    const id = env.GOLSKY_CONTROL.idFromName(
      "golsky-central-global"
    );

    const central = env.GOLSKY_CONTROL.get(id);

    if (url.pathname === "/api/controle") {
      return central.fetch(
        "https://golsky.internal/status"
      );
    }

    let tipo;
    let valor;

    if (url.pathname === "/api/eventos") {

      tipo = "eventos";
      valor = url.searchParams.get("id");

      if (!valor ||
          !/^[1-9]\d{0,11}$/.test(valor)) {
        return json({
          erro: "ID da partida invalido"
        }, 400);
      }

    } else {

      tipo = "jogos";

      valor =
        url.searchParams.get("data") ??
        url.searchParams.get("date") ??
        hojeBrasil();

      if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
        return json({
          erro: "Data invalida. Use AAAA-MM-DD"
        }, 400);
      }

      const data = new Date(
        valor + "T00:00:00Z"
      );

      if (
        !Number.isFinite(data.getTime()) ||
        data.toISOString().slice(0, 10) !== valor
      ) {
        return json({
          erro: "Data inexistente"
        }, 400);
      }

      const diferenca = Math.round(
        (
          data.getTime() -
          Date.parse(
            hojeBrasil() + "T00:00:00Z"
          )
        ) / 86400000
      );

      if (diferenca < -365 || diferenca > 90) {
        return json({
          erro: "Data fora do periodo permitido",
          limitePassado: 365,
          limiteFuturo: 90
        }, 400);
      }
    }

    if (simulated) {
      return json(tipo === "eventos" ? simulation.mockEvents(valor) : simulation.mockFixtures(valor, hojeBrasil()));
    }

    try {

      const load = () => central.fetch(
        "https://golsky.internal/consultar",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            tipo,
            valor
          })
        }
      );
      if (tipo === "jogos" && valor === hojeBrasil()) {
        return await edgeCache(request, ctx, "/api/jogos?data=" + valor, 10, load);
      }
      return await load();

    } catch {

      console.error("GOLSKY CENTRAL: falha no controlador");

      return json({
        erro: "Central temporariamente indisponivel",
        response: []
      }, 503);
    }
  }

  // SITE PRINCIPAL

  return env.ASSETS.fetch(request);
}

async function edgeCache(request, ctx, path, seconds, load) {
  if (request.method !== "GET" || !ctx || !globalThis.caches?.default) return load();
  const cache = caches.default;
  const key = new Request(new URL(path, request.url));
  const hit = await cache.match(key).catch(() => undefined);
  if (hit) return hit;
  const response = await load();
  const upstreamAge = /(?:^|,)\s*max-age=(\d+)/i.exec(response.headers.get("Cache-Control") ?? "");
  const ttl = upstreamAge ? Math.min(seconds, Number(upstreamAge[1])) : seconds;
  if (response.ok && ttl > 0) {
    const copy = new Response(response.clone().body, response);
    copy.headers.set("Cache-Control", "public, max-age=" + ttl);
    ctx.waitUntil(cache.put(key, copy).catch(() => {}));
  }
  return response;
}

import { TvFeed } from "./tv.js";
import {
  DAILY_LIMIT, SECONDARY_LIMIT, FULL_AGENDA_SECONDS, LIVE_EVENTS_CACHE_MS,
  canSpendPrimary, liveBatch, mergeScoreBatch, planScores, providerRetry,
} from "./score-policy.js";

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
      "Cache-Control": "no-store",
      ...(data.golsky?.proximaConsultaEm ? { "X-Golsky-Refresh-At": data.golsky.proximaConsultaEm } : {}),
    }
  });
}

function hojeBrasil(now = Date.now()) {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date(now));

  const obter = tipo =>
    partes.find(p => p.type === tipo).value;

  return obter("year") + "-" +
    obter("month") + "-" +
    obter("day");
}

// Homologação: converte erros do fornecedor em rótulos fixos, nunca em texto bruto.
function categoriaErroHomologacao(erros) {
  const entradas = Object.entries(erros || {});
  const chaves = new Set(entradas.map(([chave]) => chave.toLowerCase().replace(/[^a-z0-9]/g, "")));
  const tem = (...nomes) => nomes.some(nome => chaves.has(nome));
  const mensagem = entradas.map(([, valor]) => typeof valor === "string" ? valor.slice(0, 500) : "").join(" ").toLowerCase();
  if (!entradas.length) return "formato_invalido";
  if (/suspend|multi.account|multiple accounts/.test(mensagem) || tem("suspended", "suspension")) return "conta_suspensa";
  if (tem("ip", "domain", "allowedip", "alloweddomain") || /(?:ip address|domain).*(?:not allowed|blocked|restricted)/.test(mensagem)) return "ip_ou_dominio_recusado";
  if (tem("requests", "ratelimit", "quota", "limit") || /too many requests|rate.limit|limit of requests|quota exceeded/.test(mensagem)) {
    if (/per.minute|requests.min|minute.limit/.test(mensagem)) return "limite_minuto_provedor";
    if (/per.day|daily|day.limit/.test(mensagem)) return "limite_diario_provedor";
    return "limite_provedor";
  }
  if (tem("headers", "header") || /header.*(?:not allowed|invalid|missing|unsupported)|(?:invalid|missing|unsupported).*header/.test(mensagem)) return "cabecalho_recusado";
  if (tem("token", "key", "apikey") || /(?:invalid|missing|expired|incorrect|wrong).*(?:api.key|token)|(?:api.key|token).*(?:invalid|missing|expired|incorrect)/.test(mensagem)) return "chave_recusada";
  if (tem("plan", "subscription") || /subscription|free plan/.test(mensagem)) return "plano_restrito";
  if (tem("timezone", "date", "parameters", "parameter", "ids", "id")) return "parametro_recusado";
  if (tem("access", "authorization", "authentication", "forbidden") || /unauthorized|forbidden|access denied/.test(mensagem)) return "acesso_recusado";
  if (tem("server", "internal", "maintenance") || /internal server error|maintenance/.test(mensagem)) return "erro_servidor_provedor";
  return "erro_provedor";
}

function matchDetails(game) {
  return { fixture: game.fixture, goals: game.goals, golsky: game.golsky };
}

function nextUtcBoundary(now, nextDay) {
  const date = new Date(now);
  date.setUTCHours(nextDay ? 24 : date.getUTCHours() + 1, 0, 0, 0);
  return date.getTime();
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
      ["loteRecusadoDia", "TEXT"],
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
      return this.tv.handle(
        this.env.YOUTUBE_API_KEY?.trim(), url.pathname.endsWith("/diagnostico"), this.ctx.waitUntil?.bind(this.ctx)
      );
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

    const dataHoje = hojeBrasil(agora);
    const previous = registro ? JSON.parse(registro.dados) : null;

    if (tipo === "eventos") {
      const agenda = this.sql.exec("SELECT dados FROM resultados WHERE chave = ?", "jogos:" + dataHoje).toArray()[0];
      const combined = agenda && JSON.parse(agenda.dados).response.find(
        game => String(game.fixture.id) === valor && Array.isArray(game.events)
      );
      const at = Date.parse(combined?.golsky?.eventosVerificadosEm);
      if (combined && at > (registro?.atualizado ?? 0) && agora - at < LIVE_EVENTS_CACHE_MS) {
        return json({
          response: combined.events, partidaAtualizada: matchDetails(combined),
          golsky: { atualizadoEm: new Date(at).toISOString(), desatualizado: false, cacheSegundos: LIVE_EVENTS_CACHE_MS / 1000,
            proximaConsultaEm: new Date(at + LIVE_EVENTS_CACHE_MS).toISOString() },
        });
      }
    }

    function entregar(registro, desatualizado, motivo, retryAt, provedor) {
      const dados = JSON.parse(registro.dados);

      dados.golsky = {
        ...dados.golsky,
        desatualizado,
        aviso: motivo || null,
        ...(provedor ? { provedor } : {}),
        proximaConsultaEm: new Date(desatualizado ? retryAt : registro.validade).toISOString()
      };

      return json(dados);
    }

    function backup(motivo, retryAt = agora + 60000, provedor) {
      if (registro &&
          agora - registro.atualizado <=
          BACKUP_SECONDS * 1000) {
        return entregar(registro, true, motivo, retryAt, provedor);
      }

      return json({
        erro: motivo,
        response: [],
        golsky: {
          desatualizado: true,
          ...(provedor ? { provedor } : {}),
          proximaConsultaEm: new Date(retryAt).toISOString()
        }
      }, 503);
    }

    const invalidForToday = tipo === "jogos" && valor === dataHoje &&
      previous?.golsky?.periodo === "futuro";
    if (registro && registro.validade > agora && !invalidForToday) {
      return entregar(registro, false, null);
    }

    const secundario = tipo === "eventos" || valor !== dataHoje;
    const games = !secundario ? previous?.response ?? [] : [];
    const lastAgenda = Date.parse(previous?.golsky?.agendaConsultadaEm);
    const batch = !secundario && estado.loteRecusadoDia !== estado.dia &&
        agora - lastAgenda < FULL_AGENDA_SECONDS * 1000
      ? liveBatch(games, agora) : [];

    if (estado.bloqueio > agora) {
      return backup("API em espera de segurança", estado.bloqueio, {
        resultado: estado.resultadoProvedor ?? null, http: estado.httpProvedor ?? null,
      });
    }

    if (!secundario && !canSpendPrimary(agora, estado.consultas, estado.secundarias, estado.ultimaPrimaria)) {
      const spent = estado.consultas - estado.secundarias;
      return backup("Reserva diaria de placares", nextUtcBoundary(agora, spent >= DAILY_LIMIT - SECONDARY_LIMIT));
    }

    if (estado.consultas >= DAILY_LIMIT) {
      return backup("Limite interno diario atingido", nextUtcBoundary(agora, true));
    }

    if (secundario &&
        estado.secundarias >= SECONDARY_LIMIT) {
      return backup("Limite de consultas secundarias", nextUtcBoundary(agora, true));
    }

    if (this.ocupado) {
      return backup("Atualizacao em andamento");
    }

    if (agora - estado.ultima < MIN_INTERVAL) {
      return backup("Intervalo de seguranca", estado.ultima + MIN_INTERVAL);
    }

    if (!this.env.API_FOOTBALL_KEY) {
      return backup("API nao configurada");
    }

    this.ocupado = true;
    let providerStatus = null;
    let fase = "preparacao";
    const diagnostico = this.env.GOLSKY_TEST_REAL_DATA === "1";
    const resultadoInvalido = (categoria) => diagnostico ? categoria : "resposta_invalida";
    const registerFailure = (retryAt, outcome) => {
      this.sql.exec(
        "UPDATE controle SET bloqueio = ?, resultadoProvedor = ?, httpProvedor = ? WHERE id = 1",
        retryAt, outcome, providerStatus
      );
      return backup("API temporariamente indisponível", retryAt, { resultado: outcome, http: providerStatus });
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

      const endereco = new URL("https://v3.football.api-sports.io/fixtures");
      endereco.searchParams.set("timezone", TIMEZONE);
      if (tipo === "eventos") endereco.searchParams.set("id", valor);
      else if (batch.length) endereco.searchParams.set("ids", batch.join("-"));
      else endereco.searchParams.set("date", valor);

      const disableBatch = () => {
        this.sql.exec(
          "UPDATE controle SET loteRecusadoDia = ?, resultadoProvedor = ?, httpProvedor = ? WHERE id = 1",
          estado.dia, "lote_indisponivel", providerStatus
        );
        return backup("Atualização em lote indisponível. Próxima consulta pela agenda.", agora + MIN_INTERVAL);
      };

      fase = "rede";
      const resposta = await this.request(endereco.toString(), {
        headers: {
          "x-apisports-key":
            this.env.API_FOOTBALL_KEY.trim()
        },
        redirect: "error",
        signal: AbortSignal.timeout(15000)
      });

      providerStatus = resposta.status;
      fase = "cabecalhos";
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
        if (batch.length && resposta.status === 400) return disableBatch();
        const retryAt = providerRetry(resposta.status, resposta.headers.get("Retry-After"), saldoAPI, Date.now());
        console.error("GOLSKY CONTROL: HTTP", resposta.status);
        const outcome = diagnostico && resposta.status === 429 && resposta.headers.get("X-Golsky-Test-Quota") === "exhausted"
          ? "limite_homologacao"
          : resposta.status === 401 || resposta.status === 403 ? "acesso_recusado"
          : resposta.status === 429 ? "limite_provedor" : "erro_http";
        return registerFailure(retryAt, outcome);
      }

      fase = "json";
      const dados = await resposta.json();
      fase = "validacao";
      if (batch.length && (dados.errors?.plan || dados.errors?.ids)) return disableBatch();
      if (
        Object.keys(dados.errors || {}).length > 0 ||
        !Array.isArray(dados.response)
      ) {
        console.error(
          "GOLSKY CONTROL:",
          resposta.status
        );

        if (diagnostico) {
          const categoria = categoriaErroHomologacao(dados.errors);
          const retryAt = providerRetry(categoria.startsWith("limite_") ? 429 : 503, resposta.headers.get("Retry-After"), saldoAPI, Date.now());
          return registerFailure(retryAt, categoria);
        }
        const retryAt = providerRetry(dados.errors?.requests ? 429 : 503, null, saldoAPI, Date.now());
        const erros = dados.errors || {};
        const categoria = erros.token || erros.key || erros.apikey || erros.api_key
          ? "chave_recusada"
          : erros.plan ? "plano_restrito"
          : erros.timezone || erros.date || erros.parameters ? "parametro_recusado"
          : Object.keys(erros).length ? "erro_provedor" : "formato_invalido";
        return registerFailure(retryAt, erros.requests ? "limite_provedor" : resultadoInvalido(categoria));
      }

      fase = "processamento";
      const atualizado = Date.now();
      let tempoCache = CACHE_SECONDS;
      let agendaConsultadaEm;
      let partidaAtualizada;
      let periodo = "hoje";
      let prioridade;

      if (tipo === "eventos") {

        const game = dados.response.find(item => String(item.fixture?.id) === valor);
        if (!game || !Array.isArray(game.events)) {
          return backup("Lances indisponíveis na resposta da partida", agora + 120000);
        }
        const utc = new Date(atualizado).toISOString();
        partidaAtualizada = matchDetails({ ...game, golsky: { verificadoEm: utc, minutoDesde: utc } });
        dados.response = game.events;
        dados.results = game.events.length;
        tempoCache = liveBatch([game], atualizado).length ? LIVE_EVENTS_CACHE_MS / 1000 : EVENTS_CACHE_SECONDS;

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

          const result = mergeScoreBatch(games, dados.response, atualizado, batch.length > 0);
          dados.response = result;
          dados.results = result.length;
          const entireBatch = batch.length > 0 && batch.every(id =>
            result.some(game => game.fixture.id === id && Date.parse(game.golsky?.verificadoEm) === atualizado)
          );
          agendaConsultadaEm = batch.length
            ? (entireBatch ? previous.golsky.agendaConsultadaEm : null)
            : new Date(atualizado).toISOString();
          const plano = planScores(result, Date.now(), Math.max(
            estado.consultas + 1, saldoAPI === null || !Number.isFinite(saldoAPI) ? 0 : 100 - saldoAPI
          ) - estado.secundarias);
          tempoCache = plano.seconds;
          if (entireBatch && plano.mode !== "reserva") {
            tempoCache = Math.max(MIN_INTERVAL / 1000, Math.min(tempoCache,
              Math.ceil((lastAgenda + FULL_AGENDA_SECONDS * 1000 - atualizado) / 1000)));
          }
          prioridade = plano.mode;
        }
      }

      if (partidaAtualizada) dados.partidaAtualizada = partidaAtualizada;
      dados.golsky = {
        atualizadoEm: new Date(atualizado).toISOString(),
        desatualizado: false,
        cacheSegundos: tempoCache,
        proximaConsultaEm: new Date(atualizado + tempoCache * 1000).toISOString(),
        ...(prioridade ? { prioridade, agendaConsultadaEm } : {}),
        timezone: TIMEZONE,
        ...(tipo === "eventos"
          ? { partida: valor }
          : { data: valor, periodo })
      };

      fase = "cache";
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
      return registerFailure(retryAt, providerStatus === null ? "falha_rede" : resultadoInvalido({
        cabecalhos: "falha_cabecalhos",
        json: "json_invalido",
        validacao: "formato_invalido",
        processamento: "falha_processamento",
        cache: "falha_cache",
      }[fase] || "resposta_invalida"));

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
      youtubeConfigurado: !simulated && Boolean(env.YOUTUBE_API_KEY),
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
      if (tipo === "jogos") {
        const isToday = valor === hojeBrasil();
        const cachePath = "/api/jogos?data=" + valor + (isToday ? "&periodo=hoje" : "");
        return await edgeCache(request, ctx, cachePath, isToday ? 10 : 60, load);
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
  const refreshAt = Date.parse(response.headers.get("X-Golsky-Refresh-At"));
  const ttl = Math.min(
    upstreamAge ? Math.min(seconds, Number(upstreamAge[1])) : seconds,
    Number.isFinite(refreshAt) ? Math.floor((refreshAt - Date.now()) / 1000) : Infinity
  );
  if (response.status === 200 && ttl > 0) {
    const copy = new Response(response.clone().body, response);
    copy.headers.set("Cache-Control", "public, max-age=" + ttl);
    ctx.waitUntil(cache.put(key, copy).catch(() => {}));
  }
  return response;
}

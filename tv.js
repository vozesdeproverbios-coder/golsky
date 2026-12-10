import { clubChannelIds, clubs, findClubs, normalize } from "./brasileirao.js";

export const TV_NAME = "GOLSKY TV 14.0";

// Source denotes an official reference for the identifier.
// Other handles are candidates, resolved by exact handle without name search.
const tnt = "UCs-6sCz2LJm1PrWQN4ErsPw";
const uefa = "UCyGa1YEx9ST66rYrJTGIKOw";
const core = [
  ["Mirassol", "@CanalMirassolFC", "https://mirassolfc.com.br/"],
  ["ge", "@geglobo"],
  ["CazéTV", "@CazeTV"],
  ["SporTV", "@sportv"],
  ["ESPN Brasil", "@ESPNBrasil", null, ["https://www.espn.com.br/", "https://www.youtube.com/espnbrasil"]],
  ["CBF", "@CBF"],
  ["TNT Sports Brasil", tnt, "https://www.youtube.com/@tntsportsbr"],
];

const rotation = [
  [
    ["Palmeiras", "user:palmeirascombr", "https://www.palmeiras.com.br/"],
    ["Corinthians", "@corinthians"],
    ["São Paulo", "@saopaulofc", null, ["https://www.saopaulofc.net/", "https://www.youtube.com/spfctv"]],
    ["Santos", "user:santostvoficial", "https://www.santosfc.com.br/"],
    ["Novorizontino", "user:gremionovorizontino1", "https://gremionovorizontino.com.br/"],
    ["Athletico-PR", "@athleticoparanaense"],
    ["Coritiba", "@Coritiba"],
    ["Red Bull Bragantino", "@massabrutatv", null, ["https://www.redbullbragantino.com.br/", "https://www.youtube.com/redbullbragantinotvoficial"]],
    ["Cruzeiro", "@cruzeiro"],
    ["Atlético-MG", "@atletico", "https://atletico.com.br/"],
    ["UEFA", uefa, "https://www.youtube.com/@uefa"],
  ],
  [
    ["Flamengo", "@flamengo"],
    ["Fluminense", "@fluminensefc", null, ["https://www.fluminense.com.br/", "https://www.youtube.com/fluminensefc"]],
    ["Botafogo", "@BotafogoTV", "https://www.botafogo.com.br/"],
    ["Vasco", "@vascodagama2108"],
    ["Grêmio", "@gremio"],
    ["Internacional", "@SCInternacional"],
    ["Bahia", "@TvBahea", "https://www.esporteclubebahia.com.br/"],
    ["Vitória", "@tvvitoria1899", "https://ecvitoria.com.br/"],
    ["Fortaleza", "user:siteoficialfortaleza", "https://fortaleza1918.com.br/"],
    ["Ceará", "@CearaSC"],
    ["Goiás", "UCDoUNRSo1gArmS2ygB2uBaA", "https://www.goiasec.com.br/"],
  ],
  [
    ["Chapecoense", "UC5of5voGUqec9K9JqL9al4Q", "https://chapecoense.com/"],
    ["Remo", "@RemotV", "https://clubedoremo.com.br/"],
    ["Sport Recife", "@tvsportrecife", "https://sportrecife.com.br/"],
    ["CONMEBOL", "@CONMEBOL"],
    ["Barcelona", "user:fcbarcelona", "https://www.fcbarcelona.com/"],
    ["Real Madrid", "@realmadrid", null, ["https://www.realmadrid.com/", "https://www.youtube.com/realmadrid"]],
    ["Liverpool", "@LiverpoolFC", null, ["https://www.liverpoolfc.com/", "https://www.youtube.com/liverpoolfc"]],
    ["Manchester City", "UCkzCjdRMrW2vXLx8mvPVLdQ", "https://www.mancity.com/"],
    ["Manchester United", "@ManchesterUnited", null, ["https://www.manutd.com/", "https://www.youtube.com/manutd"]],
    ["Arsenal", "@Arsenal"],
  ],
  [
    ["Chelsea", "@ChelseaFC", null, ["https://www.chelseafc.com/", "https://www.youtube.com/chelseafc"]],
    ["PSG", "@PSG", null, ["https://www.psg.fr/", "https://www.youtube.com/PSGofficiel"]],
    ["Bayern", "@FCBayern", null, ["https://fcbayern.com/", "https://www.youtube.com/fcbayern"]],
    ["Juventus", "@juventus"],
    ["LaLiga", "user:laliga", "https://www.laliga.com/"],
    ["Premier League", "@premierleague", null, ["https://www.premierleague.com/", "https://www.youtube.com/premierleague"]],
    ["Bundesliga", "@Bundesliga"],
    ["Serie A", "@seriea"],
  ],
];

const allChannels = [...core, ...rotation.flat()];
const hour = 3600000;
const retry = 15 * 60000;
const firstResponseDeadline = 8000;
const maxAge = 6 * hour;
const day = 24 * hour;
const videoId = /^[\w-]{11}$/;
const channelId = /^UC[\w-]{22}$/;
const uploadsId = /^UU[\w-]{22}$/;
const stateKey = "tv14";
const uploadsPerChannel = 16;
const officialRefs = new Set(allChannels.filter(([, , source]) => source).map(([, ref]) => ref));
const officialIds = new Set(Object.values(clubChannelIds));
const coreRefs = new Set(core.map(([, ref]) => ref));
const expandedUploadLimits = new Map([[tnt, 50], [uefa, 40]]);
const uploadLimit = ref => expandedUploadLimits.get(ref) ?? (coreRefs.has(ref) ? 24 : uploadsPerChannel);
const quotaLimit = 8000;
const quotas = new Set(["quotaExceeded", "dailyLimitExceeded", "dailyLimitExceededUnreg"]);
const credentialErrors = new Set(["keyInvalid", "accessNotConfigured", "ipRefererBlocked", "API_KEY_INVALID", "API_KEY_SERVICE_BLOCKED", "SERVICE_DISABLED"]);
const highlights = /\b(highlights?|goals?|gols?|goles?|resumen|melhores momentos|resumo|resum|golazos?|tore|buts|reti)\b/;
const exclude = /\b(preview|training|treinos?|entrevistas?|interviews?|react|reaction|simulacao|simulado|gameplay|efootball|pre jogo|ao vivo|live stream|palpites?|enquetes?|bastidores|behind the scenes|polls?|podcasts?|coletivas?|press conference|de placa|prorrogacao)\b/;
const brasil = /\b(brasileirao|campeonato brasileiro|brasileiro serie a|brasileiro betano)\b/;
const otherCompetition = /\b(copinha|copa sao paulo|copa do brasil|libertadores|sul americana|paulistao|carioca|gauchao|copa sul|sub ?\d{2}|feminino|feminina|serie [bcd])\b/;
const champions = /\b(uefa champions league|champions league|uefachampionsleague|championsleague|champions|ucl|liga dos campeoes)\b/;
const otherChampions = /\b(concacaf|afc|caf|ofc|feminina|feminino|women|uwcl|youth league|sub ?\d{2})\b/;
const score = /\b\d+\s*x\s*\d+\b/;
const clips = /\b(melhores momentos|highlights?|resumo|resumen)\b/;

function summaryText(description) {
  // Competition names in broadcaster promos and subscription footers are not tags.
  const opening = normalize(String(description ?? "").split(/\r?\n\s*\r?\n/, 1)[0]).slice(0, 350);
  return opening.startsWith("assista a todos os jogos ao vivo") || opening.startsWith("subscribe to ") ? "" : opening;
}

function competition(title, summary) {
  if (brasil.test(title)) return otherCompetition.test(title) ? null : "a";
  if (champions.test(title)) return otherChampions.test(title + " " + summary) ? null : "champions";
  if (brasil.test(summary) && !otherCompetition.test(title + " " + summary)) return "a";
  if (champions.test(summary) && !otherChampions.test(title + " " + summary)) return "champions";
  return null;
}

function isHighlight(title, description = "") {
  if (exclude.test(title)) return false;
  // Some rights holders use only the score in the title.
  return highlights.test(title) || (score.test(title) && clips.test(description));
}

function expiresAt(publishedAt, league) {
  return Date.parse(publishedAt) + (league === "champions" ? 14 : 7) * day;
}

function isRecent(publishedAt, league, now) {
  return Date.parse(publishedAt) <= now && now < expiresAt(publishedAt, league);
}

function isVerified(video, now) {
  return now < video.verificadoAte && isRecent(video.publicadoEm, video.campeonato, now);
}

export function selectVideo(item, expectedChannels, now) {
  const { id, status, snippet, contentDetails } = item;
  if (!videoId.test(id ?? "") || status?.embeddable !== true ||
      status.privacyStatus !== "public" || status.uploadStatus !== "processed" ||
      !snippet || !expectedChannels.has(snippet.channelId) ||
      snippet.liveBroadcastContent === "live" || snippet.liveBroadcastContent === "upcoming" ||
      contentDetails?.contentRating?.ytRating === "ytAgeRestricted") return null;

  const region = contentDetails?.regionRestriction;
  if (region?.blocked?.includes("BR") || (region?.allowed && !region.allowed.includes("BR"))) return null;

  const title = normalize(snippet.title);
  const description = summaryText(snippet.description);
  const league = competition(title, description);
  if (!isRecent(snippet.publishedAt, league, now) || !isHighlight(title, description)) return null;
  return {
    id,
    titulo: snippet.title,
    canal: snippet.channelTitle,
    canalId: snippet.channelId,
    publicadoEm: snippet.publishedAt,
    imagem: snippet.thumbnails?.high?.url || snippet.thumbnails?.medium?.url || "",
    player: "https://www.youtube.com/embed/" + id,
    campeonato: league,
    clubes: findClubs(snippet.title),
  };
}

export function rankVideos(videos) {
  const mirassol = video => /\bmirassol\b/.test(normalize(
    [video.titulo, video.canal, video.canalCatalogo].join(" ")
  ));
  const ordered = [...videos].sort((a, b) =>
    Number(mirassol(b)) - Number(mirassol(a)) ||
    Number(b.campeonato === "a") - Number(a.campeonato === "a") ||
    Number(Boolean(b.fonteOficial)) - Number(Boolean(a.fonteOficial)) ||
    Date.parse(b.publicadoEm) - Date.parse(a.publicadoEm) || a.id.localeCompare(b.id)
  );
  const ids = new Set();
  const matches = new Map();
  const distinct = ordered.filter(video => {
    if (ids.has(video.id)) return false;
    ids.add(video.id);
    const title = normalize(video.titulo);
    // Avoid collapsing generic “gol da rodada” titles or separate goals from the same match.
    if (!clips.test(title) || !score.test(title)) return true;
    const previous = matches.get(title) ?? [];
    const date = Date.parse(video.publicadoEm);
    if (previous.some(time => Math.abs(time - date) < day)) return false;
    matches.set(title, [...previous, date]);
    return true;
  });
  const representatives = new Set(clubs.map(([name]) => distinct.find(video =>
    video.campeonato === "a" && video.clubes?.includes(name)
  )).filter(Boolean));
  const championsVideo = distinct.find(video => video.campeonato === "champions");
  if (championsVideo) representatives.add(championsVideo);
  const extras = distinct.filter(video => !representatives.has(video)).slice(0, 100 - representatives.size);
  const kept = new Set([...representatives, ...extras]);
  return distinct.filter(video => kept.has(video));
}

function response(state, now, diagnostic) {
  if (diagnostic) {
    return Response.json({
      sistema: TV_NAME,
      atualizadoEm: state.updatedAt ? new Date(state.updatedAt).toISOString() : null,
      cota: {
        unidadesEstimadasHoje: state.day === quotaDay(now) ? state.units : 0,
        limiteInterno: quotaLimit,
      },
      canais: allChannels.map(([nome, identificador, fonte, referencia]) => {
        const channel = state.channels[identificador] ?? {};
        return {
          nome, identificador, fonte: fonte ?? null,
          verificacao: fonte ? "referencia_oficial" : referencia ? "link_oficial_pendente_id" : "candidato",
          paginaOficial: referencia?.[0] ?? fonte ?? null,
          linkOficial: referencia?.[1] ?? null,
          canalId: channel.identity?.id ?? null,
          idFixado: clubChannelIds[nome] ?? null,
          playlist: channel.identity?.uploads ?? null,
          estado: channel.status ?? "aguardando_rodizio",
          consultadoEm: channel.attemptedAt ? new Date(channel.attemptedAt).toISOString() : null,
          candidatos: channel.candidates ?? 0,
          videosDisponiveis: now - channel.verifiedAt < maxAge ? (channel.videos?.length ?? 0) : 0,
        };
      }),
    }, { headers: { "Cache-Control": "no-store" } });
  }

  const active = Object.values(state.channels).filter(channel =>
    channel.verifiedAt && now - channel.verifiedAt < maxAge
  );
  const videos = (state.catalog ?? []).filter(video => isVerified(video, now));
  const unavailable = !active.length;
  const maximumAge = videos.reduce((seconds, video) => Math.min(seconds, Math.max(0, Math.floor(
    (Math.min(video.verificadoAte, expiresAt(video.publicadoEm, video.campeonato)) - now) / 1000
  ))), 300);
  return Response.json({
    sistema: TV_NAME,
    fonte: "YouTube",
    atualizadoEm: state.updatedAt ? new Date(state.updatedAt).toISOString() : null,
    canaisConsultados: active.length,
    clubesBrasileirao: clubs.map(([name]) => name),
    total: videos.length,
    videos,
    ...(unavailable ? { erro: "Vídeos temporariamente indisponíveis" } : {}),
  }, {
    status: unavailable ? 503 : 200,
    headers: { "Cache-Control": unavailable ? "no-store" : "public, max-age=" + maximumAge },
  });
}

function quotaDay(now) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(now);
}

async function refresh(state, storage, key, now, request) {
  const today = quotaDay(now);
  if (state.day !== today) Object.assign(state, { day: today, units: 0 });
  const scheduled = [...core, ...rotation[state.rotation]];
  // Reserve the maximum for this run before making external requests. A restart
  // cannot repeatedly spend quota before saving the next refresh timestamp.
  const maxUploads = scheduled.reduce((total, [, ref]) => total + uploadLimit(ref), 0);
  const reserved = scheduled.length * 2 + Math.ceil(maxUploads / 50);
  if (state.units + reserved > quotaLimit) {
    state.next = now + hour;
    await storage.put(stateKey, state);
    return;
  }
  const previousUnits = state.units;
  state.units += reserved;
  state.next = now + retry;
  await storage.put(stateKey, state);

  let units = 0;
  let stop = false;
  let limited = false;
  async function query(endpoint, params) {
    if (stop) throw new Error("consulta_pausada");
    units++;
    const url = new URL("https://www.googleapis.com/youtube/v3/" + endpoint);
    url.search = new URLSearchParams(params);
    try {
      const result = await request(url.toString(), {
        headers: { "X-Goog-Api-Key": key },
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });
      const body = await result.json().catch(() => ({}));
      if (result.ok && Array.isArray(body.items)) return body.items;
      const reason = body.error?.errors?.[0]?.reason ?? body.error?.details?.find(detail => detail.reason)?.reason;
      limited ||= quotas.has(reason) || result.status === 429;
      stop ||= limited || credentialErrors.has(reason) || result.status === 401;
      throw new Error(limited ? "cota_indisponivel" : stop ? "credencial_indisponivel" : "falha_api");
    } catch (error) {
      if (["cota_indisponivel", "credencial_indisponivel", "falha_api"].includes(error.message)) throw error;
      throw new Error("falha_api");
    }
  }

  const candidates = new Map();
  const ready = new Map();
  for (let index = 0; index < scheduled.length && !stop; index += 4) {
    await Promise.all(scheduled.slice(index, index + 4).map(async ([name, ref]) => {
      const channel = state.channels[ref] ??= {};
      if (!channel.identity && channel.status === "canal_nao_encontrado" &&
          now - channel.attemptedAt < day) return;
      channel.attemptedAt = now;
      try {
        if (!channel.identity || now >= channel.identity.expires ||
            (clubChannelIds[name] && channel.identity.id !== clubChannelIds[name])) {
          const oldId = channel.identity?.id;
          const pinned = clubChannelIds[name];
          const lookup = pinned ? { id: pinned } : ref.startsWith("@") ? { forHandle: ref }
            : ref.startsWith("user:") ? { forUsername: ref.slice(5) } : { id: ref };
          const [found] = await query("channels", {
            ...lookup, part: "contentDetails", fields: "items(id,contentDetails/relatedPlaylists/uploads)",
          });
          const uploads = found?.contentDetails?.relatedPlaylists?.uploads;
          if (!channelId.test(found?.id ?? "") || !uploadsId.test(uploads ?? "") ||
              (lookup.id && lookup.id !== found.id)) {
            Object.assign(channel, { status: "canal_nao_encontrado", identity: null, candidates: 0, videos: [] });
            return;
          }
          if (oldId && oldId !== found.id) Object.assign(channel, { videos: [], verifiedAt: null });
          channel.identity = { id: found.id, uploads, expires: now + 14 * day };
        }
        const items = await query("playlistItems", {
          part: "snippet,contentDetails", playlistId: channel.identity.uploads, maxResults: String(uploadLimit(ref)),
          fields: "items(snippet(title,description),contentDetails(videoId,videoPublishedAt))",
        });
        const ids = new Set(items.slice(0, uploadLimit(ref)).filter(item => {
          const title = normalize(item.snippet?.title);
          const summary = summaryText(item.snippet?.description);
          return videoId.test(item.contentDetails?.videoId ?? "") &&
            isRecent(item.contentDetails.videoPublishedAt, competition(title, summary), now) &&
            isHighlight(title, summary);
        }).map(item => item.contentDetails.videoId));
        channel.candidates = ids.size;
        ready.set(ref, { name, channel, ids });
        for (const id of ids) {
          if (!candidates.has(id)) candidates.set(id, new Set());
          candidates.get(id).add(channel.identity.id);
        }
      } catch (error) {
        channel.status = error.message;
      }
    }));
  }

  const ids = [...candidates.keys()];
  const checked = new Set();
  const playable = new Map();
  for (let index = 0; index < ids.length && !stop; index += 50) {
    const batch = ids.slice(index, index + 50);
    try {
      const items = await query("videos", {
        id: batch.join(","), part: "snippet,status,contentDetails",
        fields: "items(id,snippet(title,description,channelTitle,channelId,publishedAt,liveBroadcastContent,thumbnails),status(embeddable,privacyStatus,uploadStatus),contentDetails(regionRestriction,contentRating))",
      });
      const requested = new Set(batch);
      for (const item of items) {
        if (!requested.has(item.id)) continue;
        const video = selectVideo(item, candidates.get(item.id), now);
        if (video) playable.set(item.id, video);
      }
      for (const id of batch) checked.add(id);
    } catch {
      // Other channels can still use batches that were successfully verified.
    }
  }

  let refreshed = 0;
  for (const [ref, { name, channel, ids }] of ready) {
    if ([...ids].some(id => !checked.has(id))) {
      channel.status = "verificacao_incompleta";
      // Drop past entries whose current permissions are known to have changed.
      channel.videos = (channel.videos ?? []).filter(video =>
        !checked.has(video.id) || playable.get(video.id)?.canalId === channel.identity.id
      );
      continue;
    }
    channel.videos = [...ids].map(id => playable.get(id))
      .filter(video => video?.canalId === channel.identity.id)
      .map(video => ({
        ...video, canalCatalogo: name, clubes: findClubs(video.titulo, name),
        fonteOficial: officialIds.has(video.canalId) || officialRefs.has(ref),
      }));
    channel.verifiedAt = now;
    channel.status = "consultado";
    refreshed++;
  }

  if (refreshed) {
    state.updatedAt = now;
    state.rotation = (state.rotation + 1) % rotation.length;
  }
  state.catalog = rankVideos(Object.values(state.channels).flatMap(channel =>
    (channel.videos ?? []).map(video => ({ ...video, verificadoAte: channel.verifiedAt + maxAge }))
  ).filter(video => isVerified(video, now)));
  state.units = previousUnits + units;
  state.next = now + (limited ? hour : refreshed ? hour : retry);
  await storage.put(stateKey, state);
}

export class TvFeed {
  constructor(storage, request = fetch, clock = Date.now, firstWait = firstResponseDeadline) {
    this.storage = storage;
    this.request = request;
    this.clock = clock;
    this.firstWait = firstWait;
  }

  async handle(key, diagnostic, keepAlive) {
    if (diagnostic) return response(await this.read(), this.clock(), true);
    if (!key) return Response.json({ erro: "YouTube API não configurada" }, {
      status: 503, headers: { "Cache-Control": "no-store" },
    });
    // Concurrent visitors reuse the same refresh through the Durable Object.
    if (!this.pending) {
      this.pending = this.load(key).finally(() => { this.pending = null; });
    }
    const pending = this.pending;
    if (!keepAlive) return response(await pending, this.clock(), false);
    keepAlive(pending.catch(() => {}));

    const state = await this.read();
    const now = this.clock();
    if (state.catalog?.some(video => isVerified(video, now))) {
      return response(state, now, false);
    }

    let timer;
    try {
      const updated = await Promise.race([
        pending,
        new Promise(resolve => { timer = setTimeout(resolve, this.firstWait); }),
      ]);
      if (updated) return response(updated, this.clock(), false);
      return Response.json({ atualizando: true, videos: [] }, {
        status: 202,
        headers: { "Cache-Control": "no-store", "Retry-After": "15" },
      });
    } finally {
      clearTimeout(timer);
    }
  }

  async read() {
    return await this.storage.get(stateKey) ?? { rotation: 0, channels: {}, units: 0, next: 0 };
  }

  async load(key) {
    const now = this.clock();
    const state = await this.read();
    if (now >= state.next) await refresh(state, this.storage, key, now, this.request);
    return state;
  }
}

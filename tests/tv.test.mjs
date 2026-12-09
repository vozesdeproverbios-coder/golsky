import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { rankVideos, selectVideo, TvFeed } from "../tv.js";

const now = Date.parse("2026-12-02T17:00:00Z");
const hour = 3600000;
const published = new Date(now - hour).toISOString();
const channel = "UCiz7EFM1alBWxE2hM8k4f4Q";
const uploads = "UU" + "A".repeat(22);
const id = "mirassol001";
const title = "Mirassol 2 x 1 Palmeiras | Melhores momentos do Brasileirão";

function video() {
  return {
    id,
    snippet: { title, channelId: channel, publishedAt: published, channelTitle: "Mirassol FC" },
    status: { embeddable: true, privacyStatus: "public", uploadStatus: "processed" },
    contentDetails: {},
  };
}

test("valida a elegibilidade do YouTube e a origem de cada vídeo", () => {
  const expected = new Set([channel]);
  assert.equal(selectVideo(video(), expected, now).campeonato, "a");
  for (const edit of [
    item => { item.id = "inválido"; },
    item => { item.status.embeddable = false; },
    item => { item.status.privacyStatus = "unlisted"; },
    item => { item.status.uploadStatus = "rejected"; },
    item => { item.contentDetails.regionRestriction = { blocked: ["BR"] }; },
    item => { item.contentDetails.regionRestriction = { allowed: ["US"] }; },
    item => { item.contentDetails.contentRating = { ytRating: "ytAgeRestricted" }; },
    item => { item.snippet.liveBroadcastContent = "live"; },
    item => { item.snippet.title = "Entrevista sobre os gols do Mirassol"; },
    item => { item.snippet.channelId = "UC" + "B".repeat(22); },
    item => { item.snippet.publishedAt = "2026-11-20"; },
    item => { item.snippet.publishedAt = "inválido"; },
  ]) {
    const sample = video();
    edit(sample);
    assert.equal(selectVideo(sample, expected, now), null);
  }
  const sample = video();
  sample.snippet.title = "Mirassol 2 x 1 Palmeiras";
  sample.snippet.description = "Melhores momentos do Brasileirão";
  assert.equal(selectVideo(sample, expected, now).campeonato, "a");
  sample.snippet.title = "Melhores momentos | Corinthians x Bragantino | Copinha F 2026";
  assert.equal(selectVideo(sample, expected, now).campeonato, null);
  sample.snippet.title = "Mirassol 3 x 0 Athletico | Melhores momentos | Brasileirão 2026";
  assert.equal(selectVideo(sample, expected, now).campeonato, "a");
});

test("prioriza Mirassol e Brasileirão e deduplica sem juntar gols distintos", () => {
  const mirassol = selectVideo(video(), new Set([channel]), now);
  const moreRecent = new Date(now - 60000).toISOString();
  const base = { publicadoEm: moreRecent, canal: "TV", campeonato: "a" };
  const duplicated = { ...mirassol, id: "duplicate01", publicadoEm: moreRecent };
  const collection = rankVideos([
    { ...base, id: "internat001", titulo: "Highlights", campeonato: null },
    { ...base, id: "brasilei001", titulo: "Gols do Brasileirão" },
    { ...base, id: "golparte001", titulo: "Gol do Mirassol" },
    { ...base, id: "golparte002", titulo: "Gol do Mirassol" },
    mirassol, mirassol, duplicated,
  ]);
  assert.equal(collection.length, 5);
  assert.ok(collection[0].titulo.includes("Mirassol"));
  assert.equal(collection.filter(item => item.titulo === title).length, 1);
  assert.deepEqual(collection.slice(-2).map(item => item.id), ["brasilei001", "internat001"]);
});

function memoryStorage() {
  let state;
  return {
    async get() { return structuredClone(state); },
    async put(key, value) { state = structuredClone(value); },
  };
}

test("compartilha a atualização, mantém cache após reiniciar e consulta outros clubes no rodízio", async () => {
  let clock = now;
  const calls = [];
  const storage = memoryStorage();
  function fakeFetch(input, options) {
    assert.equal(options.headers["X-Goog-Api-Key"], "test-key");
    assert.equal(options.redirect, "error");
    const url = new URL(input);
    assert.equal(url.searchParams.has("key"), false);
    const type = url.pathname.split("/").pop();
    const ref = url.searchParams.get("forHandle") ?? url.searchParams.get("id");
    calls.push({ type, ref });
    if (type === "channels" && ref === channel) {
      return Response.json({ items: [{ id: channel, contentDetails: { relatedPlaylists: { uploads } } }] });
    }
    if (type === "playlistItems") {
      return Response.json({ items: [
        { snippet: { title }, contentDetails: { videoId: id, videoPublishedAt: published } },
        { snippet: { title }, contentDetails: { videoId: id, videoPublishedAt: published } },
      ] });
    }
    if (type === "videos") {
      assert.equal(url.searchParams.get("id"), id);
      return Response.json({ items: [video()] });
    }
    return Response.json({ items: [] });
  }

  const feed = new TvFeed(storage, fakeFetch, () => clock);
  const before = await (await feed.handle("test-key", true)).json();
  assert.equal(before.canais[0].estado, "aguardando_rodizio");
  assert.equal(calls.length, 0);
  const responses = await Promise.all(Array.from({ length: 8 }, () => feed.handle("test-key", false)));
  for (const response of responses) {
    assert.equal(response.status, 200);
    assert.equal((await response.json()).total, 1);
  }
  assert.equal(calls.filter(call => call.type === "videos").length, 1);
  assert.ok(calls.length <= 44);
  const diagnostic = await (await feed.handle("test-key", true)).json();
  assert.equal(diagnostic.cota.unidadesEstimadasHoje, calls.length);
  assert.equal(diagnostic.canais[0].canalId, channel);
  assert.equal(diagnostic.canais[0].estado, "consultado");
  assert.equal(diagnostic.canais[0].videosDisponiveis, 1);
  assert.equal(diagnostic.canais.find(item => item.nome === "ge").estado, "canal_nao_encontrado");

  const afterRestart = new TvFeed(storage, fakeFetch, () => clock);
  const count = calls.length;
  assert.equal((await afterRestart.handle("test-key", false)).status, 200);
  assert.equal(calls.length, count);
  clock += hour;
  assert.equal((await afterRestart.handle("test-key", false)).status, 200);
  assert.ok(calls.some(call => call.ref === "UCOa-WaNwQaoyFHLCDk7qKIw"));
  assert.equal(calls.filter(call => call.ref === channel).length, 1);
  assert.equal(calls.filter(call => call.ref === "@geglobo").length, 1);
});

test("protege a cota em caso de quotaExceeded e aplica intervalo antes de tentar de novo", async () => {
  let count = 0;
  let clock = now;
  const storage = memoryStorage();
  const feed = new TvFeed(storage, async () => {
    count++;
    return Response.json({ error: { errors: [{ reason: "quotaExceeded" }] } }, { status: 403 });
  }, () => clock);
  assert.equal((await feed.handle("test-key", false)).status, 503);
  assert.equal(count, 4);
  clock += hour / 2;
  assert.equal((await feed.handle("test-key", false)).status, 503);
  assert.equal(count, 4);
  const report = await (await feed.handle("test-key", true)).json();
  assert.equal(report.canais[0].estado, "cota_indisponivel");
  assert.equal(report.cota.unidadesEstimadasHoje, 4);
});

test("atualização lenta do catálogo mantém os vídeos verificados e sinaliza espera sem cache", async () => {
  let clock = now;
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const storage = memoryStorage();
  await storage.put("tv14", {
    next: now, rotation: 0, units: 0,
    channels: { example: { verifiedAt: now, videos: [video()] } },
    catalog: [{ id, publicadoEm: published, verificadoAte: now + 2000 }],
  });
  const background = new Set();
  const keepAlive = promise => background.add(promise);
  let calls = 0;
  const feed = new TvFeed(storage, async () => {
    calls++;
    await gate;
    return Response.json({ items: [] });
  }, () => clock, 1);

  try {
    const cached = await feed.handle("test-key", false, keepAlive);
    assert.equal(cached.status, 200);
    assert.equal((await cached.json()).total, 1);
    assert.equal(calls, 4);

    clock += 2000;
    for (const result of await Promise.all(Array.from({ length: 3 }, () => feed.handle("test-key", false, keepAlive)))) {
      assert.equal(result.status, 202);
      assert.equal(result.headers.get("Retry-After"), "15");
      assert.equal(result.headers.get("Cache-Control"), "no-store");
      assert.deepEqual(await result.json(), { atualizando: true, videos: [] });
    }
    assert.equal(calls, 4);
  } finally {
    release();
    await Promise.all(background);
  }
});

test("compila todos os scripts inline da página", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  assert.ok(scripts.length >= 10);
  scripts.forEach(([, attributes, js], index) => {
    if (attributes.includes('type="module"')) {
      execFileSync(process.execPath, ["--input-type=module", "--check"], { input: js });
    } else {
      new vm.Script(js, { filename: "index.html script " + (index + 1) });
    }
  });
  assert.equal((html.match(/readGolskyJson\("\/api\/videos"\)/g) || []).length, 1);
});

test("o cache HTTP do catálogo termina antes da expiração da verificação", async () => {
  const storage = memoryStorage();
  await storage.put("tv14", {
    next: now + hour,
    channels: { example: { verifiedAt: now - 6 * hour + 3500 } },
    catalog: [{ id, publicadoEm: published, verificadoAte: now + 3500 }],
  });
  const feed = new TvFeed(storage, () => assert.fail("o catálogo ainda está em cache"), () => now);
  const response = await feed.handle("test-key", false);
  assert.equal(response.headers.get("Cache-Control"), "public, max-age=3");
  assert.equal((await response.json()).total, 1);
});

test("prioriza canal oficial para duplicatas e mantém as prioridades do Brasileirão", () => {
  const selected = selectVideo(video(), new Set([channel]), now);
  const official = { ...selected, fonteOficial: true };
  const newer = { ...selected, id: "duplicate01", publicadoEm: new Date(now).toISOString() };
  const international = { ...official, id: "internat001", titulo: "Highlights", campeonato: null };
  assert.deepEqual(rankVideos([newer, official, international]).map(item => item.id), [id, international.id]);
});

test("usa a competição do clipe em vez da publicidade e filtra conteúdo editorial", () => {
  const sample = video();
  const expected = new Set([channel]);
  const promo = "Assista a todos os jogos ao vivo da Champions League só na HBO Max.";
  sample.snippet.title = "VASCO 3X0 VITÓRIA";
  sample.snippet.description = "Veja os melhores momentos da última rodada do Campeonato Brasileiro!\n\n" + promo;
  const selected = selectVideo(sample, expected, now);
  assert.equal(selected.campeonato, "a");
  assert.deepEqual(selected.clubes, ["Vasco", "Vitória"]);
  sample.snippet.title = "Olha o gol do Vasco #shorts";
  sample.snippet.description = promo;
  assert.equal(selectVideo(sample, expected, now).campeonato, null);
  for (const title of ["Bastidores dos gols do Vasco", "Enquete dos melhores gols", "De Placa: melhores momentos da rodada"]) {
    sample.snippet.title = title;
    assert.equal(selectVideo(sample, expected, now), null);
  }
  sample.snippet.title = "CONCACAF Champions League highlights";
  assert.equal(selectVideo(sample, expected, now).campeonato, null);
});

test("verifica clipes da Champions com até 14 dias e reserva espaço no catálogo", async () => {
  const sample = video();
  const source = "UCyGa1YEx9ST66rYrJTGIKOw";
  const description = "#ChampionsLeague #UEFA #Soccer";
  sample.snippet = {
    ...sample.snippet, channelId: source, title: "Every Neymar Goal 🇧🇷", description,
    publishedAt: new Date(now - 9 * 24 * hour).toISOString(),
  };
  const calls = [];
  const feed = new TvFeed(memoryStorage(), async input => {
    const url = new URL(input);
    const type = url.pathname.split("/").pop();
    calls.push(type);
    if (type === "channels" && url.searchParams.get("id") === source) {
      return Response.json({ items: [{ id: source, contentDetails: { relatedPlaylists: { uploads } } }] });
    }
    if (type === "playlistItems") {
      assert.equal(url.searchParams.get("maxResults"), "40");
      return Response.json({ items: [{
        snippet: sample.snippet,
        contentDetails: { videoId: id, videoPublishedAt: sample.snippet.publishedAt },
      }] });
    }
    return Response.json({ items: type === "videos" ? [sample] : [] });
  }, () => now);
  const response = await feed.handle("test-key", false);
  assert.equal(response.status, 200);
  const [selected] = (await response.json()).videos;
  assert.equal(selected.campeonato, "champions");
  assert.equal(selected.fonteOficial, true);
  assert.equal(calls.filter(type => type === "videos").length, 1);
  const crowded = Array.from({ length: 101 }, (_, index) => ({
    id: "br-" + index, titulo: "Gols da rodada", campeonato: "a", publicadoEm: published,
  }));
  assert.ok(rankVideos([...crowded, selected]).includes(selected));
  sample.contentDetails.regionRestriction = { blocked: ["BR"] };
  assert.equal(selectVideo(sample, new Set([source]), now), null);
  delete sample.contentDetails.regionRestriction;
  assert.equal(selectVideo(sample, new Set([source]), now + 5 * 24 * hour), null);
});

test("gol da vitória do Napoli na Champions não pertence ao futebol brasileiro", () => {
  const sample = video();
  sample.snippet.title = "DE BRUYNE FAZ GOL DA VITÓRIA DO NAPOLI NA CHAMPIONS | NAPOLI 2X1 CLUB BRUGGE";
  sample.snippet.channelTitle = "TNT Sports Brasil";
  const selected = selectVideo(sample, new Set([channel]), now);
  assert.equal(selected.campeonato, "champions");
  assert.deepEqual(selected.clubes, []);
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const classifier = html.slice(html.indexOf("const ligas = [", html.indexOf("gtv-liga-grid")), html.indexOf("const ordem = [", html.indexOf("gtv-liga-grid")));
  const classify = vm.runInNewContext(classifier + "\nclassificar");
  const makeCard = (title, clubs = "") => ({ dataset: { clubes: clubs }, querySelector(selector) { return { textContent: selector === "strong" ? title : "TNT Sports Brasil" }; } });
  assert.equal(classify(makeCard(sample.snippet.title))[0], "champions");
  assert.equal(classify(makeCard("GOL DA VITÓRIA DO NAPOLI"))[0], "outros");
  assert.equal(classify(makeCard("Melhores momentos do Vitória", "Vitória"))[0], "brasil-outros");
});



test("favoritos da TV preservam o nome do time sem jogos carregados e aceitam outras competições", () => {
  const html=readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const storage=new Map([["golsky_favoritos", JSON.stringify([98765])]]);
  const context=vm.createContext({localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)},allGames:[{teams:{home:{id:98765,name:"SE Palmeiras"},away:{id:999,name:"Toluca"}}}]});
  const persistence=html.slice(html.indexOf("const golskyFavoriteTeamNames"),html.indexOf("(function(){",html.indexOf("const golskyFavoriteTeamNames")));
  const matcher=html.slice(html.indexOf("const knownTeams="),html.indexOf("function update(){",html.indexOf("function favoriteNames(){")));
  vm.runInContext(persistence+"\n"+matcher,context);
  assert.ok(vm.runInContext("favoriteNames().includes('palmeiras')",context));
  context.allGames=[];
  assert.ok(vm.runInContext("favoriteNames().includes('palmeiras')",context));
  assert.equal(JSON.parse(storage.get("golsky_favoritos_nomes"))[98765],"SE Palmeiras");
  const card={dataset:{clubes:"Palmeiras",campeonato:"mundial"},querySelector:selector=>({textContent:selector==="strong"?"MELHORES MOMENTOS: PALMEIRAS 2 X 1 TOLUCA":"CazéTV"})};
  context.card=card;
  assert.ok(vm.runInContext("favoriteVideoMatches(card,favoriteNames())",context));
  card.querySelector=()=>({textContent:"Gols da rodada"});
  assert.ok(vm.runInContext("favoriteVideoMatches(card,favoriteNames())",context));
  storage.set("golsky_favoritos","[]");
  assert.equal(vm.runInContext("favoriteVideoMatches(card,favoriteNames())",context),false);
  storage.set("golsky_favoritos","[121]");
  assert.ok(vm.runInContext("favoriteVideoMatches(card,favoriteNames())",context));
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { GoalTracker } from "../live-match.js";
import { GolskyControl } from "../worker.js";
import { mergeScoreBatch } from "../score-policy.js";

const start = Date.parse("2026-12-03T00:30:00Z");
const id = 1492488;
const goal = elapsed => ({
  type: "Goal", detail: "Normal Goal", time: { elapsed }, team: { id: 128 },
  player: { id: 8251, name: "Everton" },
});
function match(elapsed, home, events) {
  return {
    fixture: { id, date: new Date(start).toISOString(), status: { short: "1H", elapsed } },
    league: { id: 71 }, teams: { home: { id: 128 }, away: { id: 120 } },
    goals: { home, away: 0 },
    ...(events ? { events } : {}),
  };
}

function sqliteContext(db) {
  return { storage: { sql: { exec(query, ...args) {
    const statement = db.prepare(query);
    return statement.columns().length ? { toArray: () => statement.all(...args) } : statement.run(...args);
  } } } };
}

test("Santos segue 0×0, 1×0 aos 4, 2×0 aos 17 e 3×0 aos 27; cada gol alerta uma vez", () => {
  const tracker = new GoalTracker();
  const all = [goal(4), goal(17), goal(27)];
  const results = [];
  for (const elapsed of [0, 4, 8, 11, 14, 17, 21, 24, 27]) {
    const events = all.filter(item => item.time.elapsed <= elapsed);
    const state = match(elapsed, events.length, events);
    const at = start + elapsed * 60000;
    const metadata = { at, now: at };
    results.push(...tracker.observe(state, metadata));
    assert.deepEqual(tracker.observe(state, metadata), []);
  }
  assert.deepEqual(results, [
    { side: 0, minute: 4 },
    { side: 0, minute: 17 },
    { side: 0, minute: 27 },
  ]);
});

test("aguarda o avanço do minuto quando os lances já mostram o gol aos 17", () => {
  const tracker = new GoalTracker();
  const observe = (seconds, state, stale = false) => {
    const at = start + seconds * 1000;
    return tracker.observe(state, { at, now: at, stale });
  };
  assert.deepEqual(observe(0, match(11, 1, [goal(4)])), []);
  assert.deepEqual(observe(120, match(11, 1, [goal(4), goal(17)])), []);
  assert.deepEqual(observe(240, match(11, 2, [goal(4), goal(17)])), []);
  assert.deepEqual(observe(360, match(18, 2, [goal(4), goal(17)])), [{ side: 0, minute: 17 }]);
});

test("suprime reposição de gol anulado, lances antigos e alertas após uma lacuna", () => {
  const tracker = new GoalTracker();
  const observe = (minutes, state, stale = false) => {
    const at = start + minutes * 60000;
    return tracker.observe(state, { at, now: at, stale });
  };
  const varEvent = { ...goal(18), type: "Var", detail: "Goal cancelled" };
  assert.deepEqual(observe(16, match(16, 1, [goal(4)])), []);
  assert.deepEqual(observe(18, match(18, 1, [goal(4), goal(17), varEvent])), []);
  assert.deepEqual(observe(19, match(19, 2, [goal(4), goal(17), varEvent])), []);
  assert.deepEqual(observe(20, match(20, 1, [goal(4)]), true), []);
  assert.deepEqual(observe(35, match(35, 3, [goal(4), goal(27), goal(34)])), []);
  assert.deepEqual(observe(37, match(37, 4, [goal(4), goal(27), goal(34), goal(36)])), [{ side: 0, minute: 36 }]);
});

test("sem lances, placar precisa persistir e relógio avançar antes do alerta", () => {
  const tracker = new GoalTracker();
  const observe = (poll, minute, score) => tracker.observe(match(minute, score), {
    at: start + poll * 60000, now: start + poll * 60000,
  });
  assert.deepEqual(observe(0, 10, 0), []);
  assert.deepEqual(observe(1, 11, 1), []);
  assert.deepEqual(observe(2, 11, 1), []);
  assert.deepEqual(observe(3, 12, 0), []);
  assert.deepEqual(observe(4, 13, 1), []);
  assert.deepEqual(observe(5, 14, 1), [{ side: 0, minute: null }]);
  assert.deepEqual(observe(6, 15, 1), []);
});

test("uma agenda antiga não regride o minuto de um placar recém-sincronizado", () => {
  const [newer] = mergeScoreBatch([], [match(17, 2, [goal(4), goal(17)])], start, false);
  const [older] = mergeScoreBatch([newer], [match(11, 1)], start + 120000, false);
  assert.equal(older.fixture.status.elapsed, 17);
  assert.equal(older.goals.home, 2);
  assert.equal(older.golsky.verificadoEm, newer.golsky.verificadoEm);
});

test("o tempo de permanência no mesmo minuto sobrevive a uma nova consulta", () => {
  const [first] = mergeScoreBatch([], [match(11, 1)], start, false);
  const [again] = mergeScoreBatch([first], [match(11, 1)], start + 240000, true);
  assert.equal(again.golsky.verificadoEm, new Date(start + 240000).toISOString());
  assert.equal(again.golsky.minutoDesde, first.golsky.minutoDesde);
});

test("placares e lances do mesmo lote usam uma única chamada para cada atualização", async t => {
  const db = new DatabaseSync(":memory:");
  let time = Date.now();
  const before = time;
  t.mock.method(Date, "now", () => time);
  try {
    const sequence = [match(0, 0, []), match(4, 1, [goal(4)]), match(17, 2, [goal(4), goal(17)]),
      match(27, 3, [goal(4), goal(17), goal(27)])];
    const calls = [];
    const controller = new GolskyControl(sqliteContext(db), { API_FOOTBALL_KEY: "test-key" }, async input => {
      const url = new URL(input);
      const game = sequence[calls.length];
      calls.push(url);
      game.fixture.date = new Date(before).toISOString();
      return Response.json({ response: [game] });
    });
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
    const request = (tipo, valor) => controller.fetch(new Request("https://golsky.internal/consultar", {
      method: "POST", body: JSON.stringify({ tipo, valor }),
    }));

    for (let score = 0; score <= 3; score++) {
      const response = await request("jogos", date);
      assert.equal(response.status, 200);
      const data = await response.json();
      assert.equal(data.response[0].goals.home, score);
      assert.equal(data.response[0].fixture.status.elapsed, sequence[score].fixture.status.elapsed);
      if (score === 0) {
        assert.equal(calls.length, 1);
        time = Date.parse(data.golsky.proximaConsultaEm) + 10;
        continue;
      }
      const events = await (await request("eventos", String(id))).json();
      assert.equal(events.response.length, score);
      assert.equal(events.partidaAtualizada.goals.home, score);
      assert.equal(events.partidaAtualizada.fixture.status.elapsed, sequence[score].fixture.status.elapsed);
      assert.equal(calls.length, score + 1);
      time = Date.parse(data.golsky.proximaConsultaEm) + 10;
    }
    assert.equal(calls[0].searchParams.get("date"), date);
    assert.equal(calls[1].searchParams.get("ids"), String(id));
    assert.ok(calls.every(url => url.pathname === "/fixtures"));
  } finally {
    db.close();
  }
});

test("revalida como Hoje uma agenda futura ao virar o dia em São Paulo", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  let time = Date.parse("2026-12-03T02:59:00Z");
  t.mock.method(Date, "now", () => time);
  let calls = 0;
  const controller = new GolskyControl(sqliteContext(db), { API_FOOTBALL_KEY: "test-key" }, async () => {
    calls++;
    return Response.json({ response: [] });
  });
  const query = async () => (await controller.fetch(new Request("https://golsky.internal/consultar", {
    method: "POST", body: JSON.stringify({ tipo: "jogos", valor: "2026-12-03" }),
  }))).json();

  const future = await query();
  assert.equal(future.golsky.periodo, "futuro");
  time += 120000;
  assert.ok(Date.parse(future.golsky.proximaConsultaEm) > time);
  assert.equal((await query()).golsky.periodo, "hoje");
  assert.equal(calls, 2);
});

test("agenda preserva lances recentes com o mesmo placar e não renova a idade dos lances", () => {
  const [live] = mergeScoreBatch([match(4, 1)], [match(4, 1, [goal(4)])], start, true);
  const [agenda] = mergeScoreBatch([live], [match(5, 1, [])], start + 30000, false);
  assert.deepEqual(agenda.events, [goal(4)]);
  assert.equal(agenda.golsky.eventosVerificadosEm, new Date(start).toISOString());
  assert.equal(agenda.golsky.verificadoEm, new Date(start + 30000).toISOString());
  const [newScore] = mergeScoreBatch([live], [match(17, 2, [])], start + 45000, false);
  assert.equal(newScore.events, undefined);
  const [expired] = mergeScoreBatch([live], [match(7, 1)], start + 121000, false);
  assert.equal(expired.events, undefined);
});

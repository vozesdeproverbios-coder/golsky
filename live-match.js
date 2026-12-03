const live = new Set(["1H", "2H", "HT", "ET", "BT", "LIVE"]);
const ended = new Set(["FT", "AET", "PEN"]);
const recentGap = 8 * 60000;

function scoreOf(game) {
  const { home, away } = game.goals ?? {};
  if (Number.isInteger(home) && Number.isInteger(away) && home >= 0 && away >= 0) return [home, away];
  return game.fixture?.status?.short === "NS" ? [0, 0] : null;
}

function minute(event) {
  return (event.time?.elapsed ?? 0) + (event.time?.extra ?? 0);
}

function goalsFor(events, team, opponent) {
  const goals = [];
  const ids = new Set();
  for (const event of events) {
    const own = /own goal/i.test(event.detail ?? "");
    if (event.team?.id !== (own ? opponent : team)) continue;
    if (event.type === "Var" && /goal cancelled|goal disallowed|gol anulado/i.test(event.detail ?? "")) {
      const index = goals.findLastIndex(goal => {
        const delay = minute(event) - minute(goal.event);
        if (event.player?.id && goal.event.player?.id) {
          return delay >= 0 && delay <= 6 && event.player.id === goal.event.player.id;
        }
        return delay >= 0 && delay <= 3;
      });
      if (index >= 0) goals.splice(index, 1);
      continue;
    }
    if (event.type !== "Goal" || !/^(Normal Goal|Own Goal|Penalty)$/i.test(event.detail ?? "")) continue;
    const key = [event.team?.id, event.time?.elapsed, event.time?.extra ?? 0, event.player?.id ?? event.player?.name, event.detail].join(":");
    if (ids.has(key)) continue;
    ids.add(key);
    goals.push({ key, event });
  }
  return goals;
}

export class GoalTracker {
  #matches = new Map();

  observe(game, { at, now = Date.now(), stale = false }) {
    const score = scoreOf(game);
    const code = game.fixture?.status?.short;
    if (!score || !Number.isFinite(at) || !game.fixture?.id) return [];
    const id = game.fixture.id;
    const previous = this.#matches.get(id);
    if (previous && at <= previous.at) return [];
    const expired = stale || now - at > recentGap || (previous && at - previous.at > recentGap);
    const current = {
      at, score, elapsed: game.fixture.status.elapsed, committed: [...(previous?.committed ?? score)],
      seen: previous?.seen ?? [new Set(), new Set()],
      pending: [null, null],
      canAlert: !stale && now - at <= recentGap && (live.has(code) || code === "NS"),
    };
    this.#matches.set(id, current);
    const canAlert = !expired && previous?.canAlert && (live.has(code) || ended.has(code));
    const teams = [game.teams?.home?.id, game.teams?.away?.id];
    const alerts = [];
    const events = Array.isArray(game.events) ? [...game.events].sort((a, b) => minute(a) - minute(b)) : null;

    for (let side = 0; side < 2; side++) {
      const count = score[side];
      const committed = current.committed[side];
      if (!canAlert || count < committed) current.committed[side] = count;
      const seen = current.seen[side];

      if (events && teams[side] != null) {
        const goals = goalsFor(events, teams[side], teams[1 - side]);
        // Feed pode chegar com VAR ou placar ainda em processamento.
        if (goals.length !== count) continue;
        const lastMinute = code === "AET" || code === "PEN" ? 120 : 90;
        const matchMinute = (game.fixture.status.elapsed ??
          (ended.has(code) ? Math.max(lastMinute, ...goals.map(goal => minute(goal.event))) : 0)) +
          (game.fixture.status.extra ?? 0);
        if (canAlert && live.has(code) && goals.some(goal => minute(goal.event) > matchMinute)) continue;
        for (const [index, goal] of goals.entries()) {
          const age = matchMinute - minute(goal.event);
          if (canAlert && index >= committed && !seen.has(goal.key) && age >= 0 && age <= 6) {
            alerts.push({ side, minute: minute(goal.event) });
          }
          seen.add(goal.key);
        }
        current.committed[side] = count;
        continue;
      }

      // Sem lances, exige duas observações distintas com o mesmo aumento.
      if (canAlert && count > committed) {
        if (previous.pending[side] === count && (ended.has(code) || current.elapsed > previous.elapsed)) {
          alerts.push({ side, minute: null });
          current.committed[side] = count;
        } else {
          current.pending[side] = count;
        }
      }
    }
    return alerts.sort((a, b) => (a.minute ?? Infinity) - (b.minute ?? Infinity));
  }
}

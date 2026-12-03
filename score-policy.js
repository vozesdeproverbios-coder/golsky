export const DAILY_LIMIT = 90;
export const SECONDARY_LIMIT = 20;
export const PRIMARY_LIMIT = DAILY_LIMIT - SECONDARY_LIMIT;

export const LIVE_EVENTS_CACHE_MS = 120000;

const live = new Set(["1H", "HT", "2H", "ET", "BT", "P", "LIVE"]);
const HOUR = 3600000;

export function planScores(fixtures, now, primaryUsed) {
  const beginHour = Math.floor(now / HOUR) * HOUR;
  const untilHour = Math.ceil((beginHour + HOUR - now) / 1000);
  const hoursRemaining = 23 - new Date(now).getUTCHours();
  const budget = Math.max(0, PRIMARY_LIMIT - primaryUsed);
  const reserve = Math.min(hoursRemaining, budget);
  if (!budget || budget <= reserve) {
    return { seconds: untilHour, mode: "reserva" };
  }

  let active = false;
  let brazil = false;
  let kickoff = Infinity;
  let brazilKickoff = Infinity;
  for (const game of fixtures) {
    const code = game.fixture?.status?.short;
    if (live.has(code)) {
      active = true;
      brazil ||= game.league?.id === 71;
    }
    if (code === "NS") {
      const start = Date.parse(game.fixture.date);
      if (start >= now - 15 * 60000) {
        kickoff = Math.min(kickoff, start);
        if (game.league?.id === 71) brazilKickoff = Math.min(brazilKickoff, start);
      }
    }
  }
  if (brazil) {
    const openSlots = budget - reserve;
    // Prioritize a two-hour prime-time window without spending other hours' reserve.
    const seconds = Math.max(120, Math.min(300, Math.ceil(7200 / openSlots)));
    return { seconds, mode: "brasileirao" };
  }
  const toBrazilKickoff = Math.ceil((brazilKickoff - now) / 1000);
  if (active && toBrazilKickoff >= 720) return { seconds: 720, mode: "ao_vivo" };
  const toKickoff = Math.ceil((kickoff - now) / 1000);
  if (toKickoff <= 3600) return { seconds: Math.max(60, toKickoff), mode: "inicio_proximo" };
  return { seconds: 3600, mode: "agenda" };
}

export function canSpendPrimary(now, total, secondary, lastPrimary) {
  const used = total - secondary;
  if (used >= PRIMARY_LIMIT) return false;
  const hour = Math.floor(now / HOUR);
  const remaining = 23 - new Date(now).getUTCHours();
  return PRIMARY_LIMIT - used > remaining || Math.floor(lastPrimary / HOUR) < hour;
}

export function providerRetry(status, retryAfter, remaining, now) {
  const seconds = retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter) : null;
  const until = seconds === null ? Date.parse(retryAfter ?? "") : now + seconds * 1000;
  const minimum = status === 401 || status === 403 ? HOUR : status === 429 ? 15 * 60000 : 180000;
  const nextUTC = new Date(now);
  nextUTC.setUTCHours(24, 0, 0, 0);
  return Math.max(now + minimum, Number.isFinite(until) ? until : 0, remaining === 0 ? nextUTC.getTime() : 0);
}

export const FULL_AGENDA_SECONDS = 600;

export function liveBatch(fixtures, now) {
  const hot = fixtures.filter(game => {
    const id = game.fixture?.id;
    if (!Number.isSafeInteger(id) || id < 1) return false;
    const status = game.fixture.status?.short;
    const sinceKickoff = now - Date.parse(game.fixture.date);
    return live.has(status) || (status === "NS" && sinceKickoff >= -60000 && sinceKickoff <= 15 * 60000);
  });
  hot.sort((a, b) => Number(b.league?.id === 71) - Number(a.league?.id === 71));
  return [...new Set(hot.map(game => game.fixture.id))].slice(0, 20);
}

export function mergeScoreBatch(previous, received, now, partial) {
  const observedAt = new Date(now).toISOString();
  const old = new Map(previous.map(game => [game.fixture.id, game]));
  const updated = new Map(received.map(game => {
    const { lineups, statistics, players, ...compact } = game;
    const last = old.get(game.fixture.id);
    const status = game.fixture.status;
    const sameMinute = last?.fixture.status.short === status.short &&
      last.fixture.status.elapsed === status.elapsed && last.fixture.status.extra === status.extra;
    const previousStatus = last?.fixture.status;
    if (previousStatus?.short === status.short && ["1H", "2H", "ET"].includes(status.short) &&
        Number.isInteger(previousStatus.elapsed) && Number.isInteger(status.elapsed) &&
        status.elapsed < previousStatus.elapsed) return [game.fixture.id, last];
    const eventsAt = last?.golsky?.eventosVerificadosEm;
    const repeatScore = last?.goals && game.goals &&
      last.goals.home === game.goals.home && last.goals.away === game.goals.away;
    const hasEvents = Array.isArray(game.events) && (partial || game.events.length > 0);
    const reuseEvents = !hasEvents && repeatScore && Array.isArray(last.events) &&
      now - Date.parse(eventsAt) < LIVE_EVENTS_CACHE_MS;
    if (!hasEvents) {
      if (reuseEvents) compact.events = last.events;
      else delete compact.events;
    }
    return [game.fixture.id, {
      ...compact,
      golsky: {
        verificadoEm: observedAt,
        minutoDesde: sameMinute ? last.golsky?.minutoDesde ?? observedAt : observedAt,
        ...(hasEvents ? { eventosVerificadosEm: observedAt } : reuseEvents ? { eventosVerificadosEm: eventsAt } : {}),
      },
    }];
  }));
  return partial ? previous.map(game => updated.get(game.fixture.id) ?? game) : [...updated.values()];
}

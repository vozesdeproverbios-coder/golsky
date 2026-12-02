export const DAILY_LIMIT = 90;
export const SECONDARY_LIMIT = 20;
export const PRIMARY_LIMIT = DAILY_LIMIT - SECONDARY_LIMIT;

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
  if (brazil) return { seconds: 180, mode: "brasileirao" };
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

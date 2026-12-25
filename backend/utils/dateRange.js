const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RANGE_DAYS = 366;

function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

function getDefaultUtcDateRange(days = 30, now = new Date()) {
  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - days + 1);
  const end = new Date(today);
  end.setUTCHours(23, 59, 59, 999);

  return {
    from: formatDate(start),
    to: formatDate(end),
    start,
    end,
  };
}

function parseUtcDateRange(query = {}) {
  const hasFrom = Object.prototype.hasOwnProperty.call(query, "from");
  const hasTo = Object.prototype.hasOwnProperty.call(query, "to");
  if (!hasFrom && !hasTo) return { range: null, error: null };

  const { from, to } = query;
  if (
    typeof from !== "string" ||
    typeof to !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(from) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(to)
  ) {
    return { range: null, error: "Both from and to must be dates in YYYY-MM-DD format." };
  }

  const start = new Date(`${from}T00:00:00.000Z`);
  const end = new Date(`${to}T23:59:59.999Z`);
  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    formatDate(start) !== from ||
    formatDate(end) !== to
  ) {
    return { range: null, error: "The selected date range contains an invalid date." };
  }

  const days = Math.floor((end.getTime() - start.getTime()) / DAY_MS) + 1;
  if (days < 1) {
    return { range: null, error: "The start date must not be after the end date." };
  }
  if (days > MAX_RANGE_DAYS) {
    return { range: null, error: `Date ranges cannot exceed ${MAX_RANGE_DAYS} days.` };
  }

  return { range: { from, to, start, end, days }, error: null };
}

module.exports = { getDefaultUtcDateRange, parseUtcDateRange };

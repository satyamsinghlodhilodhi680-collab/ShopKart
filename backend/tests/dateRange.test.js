const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  getDefaultUtcDateRange,
  parseUtcDateRange,
} = require("../utils/dateRange");

test("date range parser accepts inclusive UTC calendar-day bounds", () => {
  const result = parseUtcDateRange({
    from: "2024-02-28",
    to: "2024-02-29",
  });

  assert.equal(result.error, null);
  assert.equal(result.range.days, 2);
  assert.equal(result.range.start.toISOString(), "2024-02-28T00:00:00.000Z");
  assert.equal(result.range.end.toISOString(), "2024-02-29T23:59:59.999Z");
});

test("date range parser rejects invalid dates, reversed ranges, and more than 366 days", () => {
  assert.match(
    parseUtcDateRange({ from: "2025-02-30", to: "2025-03-01" }).error,
    /invalid date/i
  );
  assert.match(
    parseUtcDateRange({ from: "2025-03-02", to: "2025-03-01" }).error,
    /start date/i
  );
  assert.match(
    parseUtcDateRange({ from: "2024-01-01", to: "2025-01-01" }).error,
    /cannot exceed/i
  );
});

test("default UTC range contains the requested number of days", () => {
  const range = getDefaultUtcDateRange(30, new Date("2025-03-01T12:00:00.000Z"));

  assert.equal(range.from, "2025-01-31");
  assert.equal(range.to, "2025-03-01");
  assert.equal(range.end.toISOString(), "2025-03-01T23:59:59.999Z");
});

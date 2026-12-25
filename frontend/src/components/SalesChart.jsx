function formatCurrency(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN")}`;
}

export default function SalesChart({ dailySales = [] }) {
  if (!dailySales.length) {
    return (
      <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
        No sales data is available for this range.
      </p>
    );
  }

  const width = 720;
  const height = 220;
  const left = 42;
  const right = width - 12;
  const top = 12;
  const bottom = height - 30;
  const maxRevenue = Math.max(
    1,
    ...dailySales.map((day) => Number(day.placedOrderValue || 0))
  );
  const points = dailySales
    .map((day, index) => {
      const x =
        left +
        (index / Math.max(1, dailySales.length - 1)) * (right - left);
      const y =
        bottom -
        (Number(day.placedOrderValue || 0) / maxRevenue) * (bottom - top);
      return { x, y, day };
    });

  return (
    <div className="min-w-0">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Daily placed order value from ${dailySales[0].date} to ${dailySales[dailySales.length - 1].date}, shown in Indian rupees`}
        className="h-auto w-full overflow-visible"
      >
        <line
          x1={left}
          y1={bottom}
          x2={right}
          y2={bottom}
          stroke="#cbd5e1"
          strokeWidth="1"
        />
        <line
          x1={left}
          y1={top}
          x2={left}
          y2={bottom}
          stroke="#cbd5e1"
          strokeWidth="1"
        />
        <text x="4" y={top + 5} fontSize="11" fill="#64748b">
          {formatCurrency(maxRevenue)}
        </text>
        <text x="4" y={bottom} fontSize="11" fill="#64748b">
          ₹0
        </text>
        <polyline
          points={points.map(({ x, y }) => `${x},${y}`).join(" ")}
          fill="none"
          stroke="#e97424"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {points.map(({ x, y, day }) => (
          <circle key={day.date} cx={x} cy={y} r="2.5" fill="#14283f">
            <title>
              {day.date}: {formatCurrency(day.placedOrderValue)} · {day.orders}{" "}
              orders · {day.orderedUnits} units
            </title>
          </circle>
        ))}
        <text x={left} y={height - 6} fontSize="11" fill="#64748b">
          {dailySales[0].date}
        </text>
        <text
          x={right}
          y={height - 6}
          textAnchor="end"
          fontSize="11"
          fill="#64748b"
        >
          {dailySales[dailySales.length - 1].date}
        </text>
      </svg>
      <p className="mt-1 text-xs text-slate-500">
        Order value from eligible order lines; dates are UTC.
      </p>
    </div>
  );
}

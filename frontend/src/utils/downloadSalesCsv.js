export function downloadSalesCsv(dailySales, filename) {
  const rows = [
    ["Date (UTC)", "Orders", "Ordered units", "Placed order value (INR)"],
    ...dailySales.map((day) => [
      day.date,
      day.orders,
      day.orderedUnits,
      day.placedOrderValue,
    ]),
  ];
  const csv = rows
    .map((row) =>
      row
        .map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`)
        .join(",")
    )
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

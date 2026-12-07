// Admin dashboard ka PDF report (jo numbers screen par hain, wahi filters ke saath).
// jsPDF lazy load hota hai taake baqi app ka bundle bhaari na ho.
import { formatCurrency, formatNumber } from "./format";

const pkr = (n) => formatCurrency(n).replace(/ /g, " "); // jsPDF ke font mein non-breaking space nahi hota

export async function downloadDashboardPdf(data, filters = {}) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 40;
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = margin;

  doc.setFont("helvetica", "bold").setFontSize(18).text("Sahulat marketplace report", margin, y);
  y += 18;
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(110);
  const applied = [
    filters.from || filters.to ? `Dates: ${filters.from || "start"} to ${filters.to || "today"}` : "Dates: all time",
    `Category: ${filters.category || "all"}`,
    `Area: ${filters.area || "all"}`,
  ].join("   |   ");
  doc.text(applied, margin, y);
  y += 12;
  doc.text(`Generated ${new Date().toLocaleString("en-GB", { timeZone: "Asia/Karachi" })} (PKT). Revenue is simulated.`, margin, y);
  doc.setTextColor(0);
  y += 14;

  const table = (title, head, body) => {
    if (y > pageHeight - 120) {
      doc.addPage();
      y = margin;
    }
    doc.setFont("helvetica", "bold").setFontSize(11).text(title, margin, y + 8);
    doc.setFont("helvetica", "normal");
    autoTable(doc, {
      startY: y + 14,
      head: [head],
      body: body.length ? body : [[{ content: "No data", colSpan: head.length }]],
      margin: { left: margin, right: margin },
      styles: { fontSize: 9, cellPadding: 4 },
      headStyles: { fillColor: [17, 24, 39] },
    });
    y = doc.lastAutoTable.finalY + 18;
  };

  const { bookings: b, revenue: r, users: u } = data;
  table("Summary", ["Metric", "Value"], [
    ["Revenue (succeeded payments)", pkr(r.total)],
    ["Payments", formatNumber(r.payments)],
    ["Average ticket", pkr(r.averageTicket)],
    ["Refunded", `${pkr(r.refunded.amount)} (${formatNumber(r.refunded.count)})`],
    ["Fraud-flagged payments", `${formatNumber(r.flaggedFraud.count)} (${pkr(r.flaggedFraud.amount)})`],
    ["Bookings", formatNumber(b.total)],
    ["Customers", formatNumber(u.customers)],
    ["Providers (verified / pending / rejected)", ["verified", "pending", "rejected"].map((s) => formatNumber(u.providers[s] || 0)).join(" / ")],
  ]);

  const counts = (obj) => Object.entries(obj).sort((x, z) => z[1] - x[1]).map(([k, v]) => [k, formatNumber(v)]);
  table("Bookings by status", ["Status", "Bookings"], counts(b.byStatus));
  table("Bookings by category", ["Category", "Bookings"], counts(b.byCategory));
  table("Bookings by area", ["Area", "Bookings"], counts(b.byArea));
  table("Bookings by month", ["Month", "Bookings"], b.byMonth.map((m) => [m.label, formatNumber(m.count)]));
  table("Top services", ["Service", "Bookings"], b.topServices.map((s) => [s.label, formatNumber(s.count)]));
  table("Top providers (completed jobs)", ["Provider", "Completed", "Rating"], b.topProviders.map((p) => [p.businessName || "-", formatNumber(p.completed), Number(p.ratingAvg || 0).toFixed(1)]));
  table("Revenue by month", ["Month", "Revenue"], r.byMonth.map((m) => [m.label, pkr(m.revenue)]));
  table("Revenue by category", ["Category", "Revenue"], r.byCategory.map((m) => [m.label, pkr(m.revenue)]));
  table("Revenue by area", ["Area", "Revenue"], r.byArea.map((m) => [m.label, pkr(m.revenue)]));
  table("Revenue by payment method", ["Method", "Payments", "Revenue"], r.byMethod.map((m) => [m.label, formatNumber(m.count), pkr(m.revenue)]));

  // Har page par page number
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8).setTextColor(130);
    doc.text(`Page ${i} of ${pages}`, doc.internal.pageSize.getWidth() - margin, pageHeight - 20, { align: "right" });
  }

  doc.save(`sahulat-report-${new Date().toISOString().slice(0, 10)}.pdf`);
}

import bookingModel from "../models/booking.model.js";
import paymentModel from "../models/payment.model.js";
import providerProfileModel from "../models/providerProfile.model.js";
import userModel from "../models/user.model.js";
import { AREAS, BOOKING_STATUS, SERVICE_CATEGORIES } from "../config/catalog.js";
import { ROLES } from "../config/roles.js";

const canonicalArea = (a) => AREAS.find((x) => x.toLowerCase() === String(a).toLowerCase()) || a;
// Charts ke liye: har known key 0 ke saath, phir actual counts
const toObj = (rows, keys = []) => ({
  ...Object.fromEntries(keys.map((k) => [k, 0])),
  ...Object.fromEntries(rows.map((r) => [r._id ?? "unknown", r.count])),
});

// Query string se common filters (dashboard + CSV dono)
function readFilters(q) {
  const range = {};
  if (q.from) range.$gte = new Date(`${q.from}T00:00:00+05:00`);
  if (q.to) range.$lte = new Date(`${q.to}T23:59:59+05:00`);
  const hasRange = Object.keys(range).length > 0;

  const booking = {};
  if (hasRange) booking.createdAt = range;
  if (q.category) booking["service.category"] = q.category;
  if (q.area) booking.area = canonicalArea(q.area);
  if (q.status) booking.status = { $in: String(q.status).split(",") };
  if (q.service) booking["service.code"] = String(q.service).toUpperCase();

  const payment = {};
  if (hasRange) payment.paidAt = range;
  if (q.category) payment["snapshot.category"] = q.category;
  if (q.area) payment["snapshot.area"] = canonicalArea(q.area);
  if (q.service) payment["snapshot.serviceCode"] = String(q.service).toUpperCase();
  return { booking, payment };
}

// GET /api/admin/dashboard?from=2026-01-01&to=2026-12-31&category=Health&area=DHA
export async function getDashboard(req, res) {
  const f = readFilters(req.query);

  const [bookingStats] = await bookingModel.aggregate([
    { $match: f.booking },
    {
      $facet: {
        total: [{ $count: "count" }],
        byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }, { $sort: { count: -1 } }],
        byCategory: [{ $group: { _id: "$service.category", count: { $sum: 1 } } }, { $sort: { count: -1 } }],
        byArea: [{ $group: { _id: "$area", count: { $sum: 1 } } }, { $sort: { count: -1 } }],
        byService: [
          { $group: { _id: "$service.name", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 10 },
        ],
        byChannel: [{ $group: { _id: "$channel", count: { $sum: 1 } } }],
        byMonth: [
          { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: "+05:00" } }, count: { $sum: 1 } } },
          { $sort: { _id: 1 } },
        ],
        topProviders: [
          { $match: { status: "Completed" } },
          { $group: { _id: "$providerProfile", completed: { $sum: 1 } } },
          { $sort: { completed: -1 } },
          { $limit: 5 },
          { $lookup: { from: "providerprofiles", localField: "_id", foreignField: "_id", as: "p" } },
          { $project: { completed: 1, businessName: { $first: "$p.businessName" }, ratingAvg: { $first: "$p.ratingAvg" } } },
        ],
      },
    },
  ]);

  const [paymentStats] = await paymentModel.aggregate([
    { $match: f.payment },
    {
      $facet: {
        succeeded: [
          { $match: { status: "succeeded" } },
          { $group: { _id: null, revenue: { $sum: "$amount" }, count: { $sum: 1 }, avg: { $avg: "$amount" } } },
        ],
        refunded: [{ $match: { status: "refunded" } }, { $group: { _id: null, amount: { $sum: "$amount" }, count: { $sum: 1 } } }],
        byMonth: [
          { $match: { status: "succeeded" } },
          { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$paidAt", timezone: "+05:00" } }, revenue: { $sum: "$amount" } } },
          { $sort: { _id: 1 } },
        ],
        byCategory: [
          { $match: { status: "succeeded" } },
          { $group: { _id: "$snapshot.category", revenue: { $sum: "$amount" } } },
          { $sort: { revenue: -1 } },
        ],
        byArea: [
          { $match: { status: "succeeded" } },
          { $group: { _id: "$snapshot.area", revenue: { $sum: "$amount" } } },
          { $sort: { revenue: -1 } },
        ],
        byMethod: [
          { $match: { status: "succeeded" } },
          { $group: { _id: "$method", revenue: { $sum: "$amount" }, count: { $sum: 1 } } },
          { $sort: { revenue: -1 } },
        ],
        flagged: [{ $match: { isFlaggedFraud: true } }, { $group: { _id: null, count: { $sum: 1 }, amount: { $sum: "$amount" } } }],
      },
    },
  ]);

  const [customers, providersByStatus] = await Promise.all([
    userModel.countDocuments({ role: ROLES.CUSTOMER }),
    providerProfileModel.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
  ]);

  const succeeded = paymentStats.succeeded[0] || {};
  const pick = (rows, key = "revenue") => rows.map((r) => ({ label: r._id ?? "unknown", [key]: r[key], ...(r.count !== undefined && key !== "count" ? { count: r.count } : {}) }));

  res.json({
    filters: req.query,
    bookings: {
      total: bookingStats.total[0]?.count || 0,
      byStatus: toObj(bookingStats.byStatus, Object.values(BOOKING_STATUS)),
      byCategory: toObj(bookingStats.byCategory, SERVICE_CATEGORIES),
      byArea: toObj(bookingStats.byArea, AREAS),
      byChannel: toObj(bookingStats.byChannel),
      topServices: pick(bookingStats.byService, "count"),
      byMonth: pick(bookingStats.byMonth, "count"),
      topProviders: bookingStats.topProviders,
    },
    revenue: {
      note: "Simulated revenue: sum of succeeded payments (PKR)",
      total: succeeded.revenue || 0,
      payments: succeeded.count || 0,
      averageTicket: Math.round(succeeded.avg || 0),
      refunded: paymentStats.refunded[0] || { amount: 0, count: 0 },
      byMonth: pick(paymentStats.byMonth),
      byCategory: pick(paymentStats.byCategory),
      byArea: pick(paymentStats.byArea),
      byMethod: pick(paymentStats.byMethod),
      flaggedFraud: paymentStats.flagged[0] ? { count: paymentStats.flagged[0].count, amount: paymentStats.flagged[0].amount } : { count: 0, amount: 0 },
    },
    users: { customers, providers: toObj(providersByStatus) },
  });
}

// ---------------- CSV export (stretch) ----------------
const csvCell = (v) => {
  if (v === null || v === undefined) return "";
  let s = v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@]/.test(s)) s = `'${s}`; // Excel formula injection se bachao
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

async function streamCsv(res, filename, header, cursor, toRow) {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.write("\uFEFF" + header.join(",") + "\n"); // BOM: Excel mein Urdu/UTF-8 theek dikhe
  for await (const doc of cursor) res.write(toRow(doc).map(csvCell).join(",") + "\n");
  res.end();
}

// GET /api/admin/reports/bookings.csv?from=&to=&status=&category=&area=
export async function exportBookingsCsv(req, res) {
  const { booking } = readFilters(req.query);
  const cursor = bookingModel
    .find(booking)
    .select("trackingNumber legacyId service area status quotedPrice paymentStatus channel scheduledFor createdAt cancelReason")
    .sort({ createdAt: -1 })
    .lean()
    .cursor();
  await streamCsv(
    res,
    `sahulat-bookings-${new Date().toISOString().slice(0, 10)}.csv`,
    ["tracking_number", "legacy_id", "service_code", "service", "category", "area", "status", "quoted_price_pkr", "payment_status", "channel", "scheduled_for", "booked_at", "cancel_reason"],
    cursor,
    (b) => [b.trackingNumber, b.legacyId, b.service.code, b.service.name, b.service.category, b.area, b.status, b.quotedPrice, b.paymentStatus, b.channel, b.scheduledFor, b.createdAt, b.cancelReason]
  );
}

// GET /api/admin/reports/payments.csv?from=&to=&category=&area=
export async function exportPaymentsCsv(req, res) {
  const { payment } = readFilters(req.query);
  if (req.query.flagged === "true") payment.isFlaggedFraud = true;
  const cursor = paymentModel.find(payment).sort({ paidAt: -1 }).lean().cursor();
  await streamCsv(
    res,
    `sahulat-payments-${new Date().toISOString().slice(0, 10)}.csv`,
    ["receipt_number", "legacy_id", "tracking_number", "service", "category", "area", "method", "amount_pkr", "status", "paid_at", "is_flagged_fraud"],
    cursor,
    (p) => [p.receiptNumber, p.legacyId, p.snapshot?.trackingNumber, p.snapshot?.serviceName, p.snapshot?.category, p.snapshot?.area, p.method, p.amount, p.status, p.paidAt, p.isFlaggedFraud ? 1 : 0]
  );
}

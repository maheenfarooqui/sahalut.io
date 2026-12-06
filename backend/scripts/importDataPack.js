// Usage: npm run import:data   (pehle `npm run seed:users` chalao, admin chahiye)
// Sahulat Data Pack (clean/) ko MongoDB mein import karta hai:
//   customers.csv  -> users (role customer)
//   providers.json -> users (role provider) + ProviderProfile (verified flag ke mutabiq)
//   bookings.csv   -> bookings (tracking number SH-YYYY-NNNN, booked_at ke order mein)
//   payments.csv   -> payments (revenue dashboard) + booking.paymentStatus = "paid"
//   reviews.csv    -> reviews + provider ratingAvg/ratingCount (reviews se dobara calculate)
//   provider_availability.csv -> provider calendars (slots)
// Dobara chalana safe hai: jo record pehle se hai (externalId / legacyId) woh dubara nahi banta.
import "../src/config/env.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import connectDb from "../src/db/db.js";
import userModel from "../src/models/user.model.js";
import providerProfileModel from "../src/models/providerProfile.model.js";
import bookingModel from "../src/models/booking.model.js";
import Counter, { formatTrackingNumber } from "../src/models/counter.model.js";
import paymentModel from "../src/models/payment.model.js";
import reviewModel from "../src/models/review.model.js";
import availabilityModel from "../src/models/availability.model.js";
import { AREAS, BOOKING_STATUS as S, PROVIDER_STATUS, getService } from "../src/config/catalog.js";
import { ROLES } from "../src/config/roles.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_PACK_DIR || path.resolve(__dirname, "../../Sahulat_Data_Pack/clean");

// ---------- chhota CSV parser (quotes ke andar comma support) ----------
function parseCsv(file) {
  const text = fs.readFileSync(path.join(DATA_DIR, file), "utf8").replace(/^﻿/, "");
  const rows = [];
  let row = [], field = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [header, ...data] = rows;
  return data.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

const pkDate = (d, t = "00:00:00") => new Date(`${d}T${t}+05:00`); // Karachi time
const parseDateTime = (s) => { const [d, t] = s.split(" "); return pkDate(d, t || "00:00:00"); };
const canonicalArea = (a) => AREAS.find((x) => x.toLowerCase() === a.toLowerCase()) || a;
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "");

const STATUS_MAP = {
  Pending: S.REQUESTED,
  "In Progress": S.IN_PROGRESS,
  Completed: S.COMPLETED,
  Cancelled: S.CANCELLED,
  "No-show": S.CANCELLED, // paper ki list mein No-show nahi, isliye Cancelled + reason
};

// Pehle ki provider categories (slug) -> service codes (purana demo profile migrate karne ke liye)
const OLD_SLUG_TO_CODE = {
  "ac-repair": "S001", electrician: "S002", plumbing: "S003", cleaning: "S004", carpentry: "S005",
  "pest-control": "S006", doctor: "S007", "lab-test": "S008", physiotherapy: "S009", tutoring: "S015",
};

async function main() {
  if (!fs.existsSync(DATA_DIR)) throw new Error(`Data pack folder nahi mila: ${DATA_DIR}`);
  const password = process.env.SEED_PASSWORD;
  if (!password) throw new Error("SEED_PASSWORD .env mein set karo");

  await connectDb();
  const admin = await userModel.findOne({ role: ROLES.ADMIN, email: "admin@sahulat.test" });
  if (!admin) throw new Error("Pehle `npm run seed:users` chalao (admin@sahulat.test chahiye)");

  // Sab imported accounts ka ek hi hash (bcrypt slow hai, 1380 baar hash karna zaroori nahi)
  const hash = await bcrypt.hash(password, 12);
  const now = new Date();

  // ---------- 0. Purane demo provider profile ko services par migrate ----------
  const oldProfiles = await providerProfileModel.collection
    .find({ services: { $exists: false } })
    .toArray();
  for (const p of oldProfiles) {
    const services = [...new Set((p.categories || []).map((c) => OLD_SLUG_TO_CODE[c]).filter(Boolean))];
    if (!services.length) services.push("S003");
    const categories = [...new Set(services.map((c) => getService(c).category))];
    await providerProfileModel.collection.updateOne({ _id: p._id }, { $set: { services, categories } });
  }
  if (oldProfiles.length) console.log(`Migrated ${oldProfiles.length} old provider profile(s) to service codes`);

  // ---------- 1. Customers ----------
  const customers = parseCsv("customers.csv");
  await userModel.collection.bulkWrite(
    customers.map((c) => ({
      updateOne: {
        filter: { externalId: c.customer_id },
        update: {
          $setOnInsert: {
            externalId: c.customer_id,
            username: `${c.email.split("@")[0]}`,
            email: c.email.toLowerCase(),
            password: hash,
            role: ROLES.CUSTOMER,
            fullName: c.full_name,
            phone: c.phone,
            area: canonicalArea(c.area),
            isActive: true,
            avatar: "",
            cart: [],
            createdAt: pkDate(c.signup_date),
            updatedAt: now,
          },
        },
        upsert: true,
      },
    })),
    { ordered: false }
  );
  console.log(`Customers: ${customers.length}`);

  // ---------- 2. Providers (user + profile) ----------
  const providers = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "providers.json"), "utf8"));
  await userModel.collection.bulkWrite(
    providers.map((p) => ({
      updateOne: {
        filter: { externalId: p.provider_id },
        update: {
          $setOnInsert: {
            externalId: p.provider_id,
            username: `${slug(p.provider_name)}.${p.provider_id.toLowerCase()}`,
            email: `${p.provider_id.toLowerCase()}@provider.sahulat.test`,
            password: hash,
            role: ROLES.PROVIDER,
            fullName: p.provider_name,
            phone: "",
            area: canonicalArea(p.areas_served.split(";")[0] || ""),
            isActive: true,
            avatar: "",
            cart: [],
            createdAt: pkDate(p.joined_date),
            updatedAt: now,
          },
        },
        upsert: true,
      },
    })),
    { ordered: false }
  );
  const providerUsers = await userModel.find({ externalId: { $in: providers.map((p) => p.provider_id) } }).select("externalId");
  const providerUserId = Object.fromEntries(providerUsers.map((u) => [u.externalId, u._id]));

  await providerProfileModel.collection.bulkWrite(
    providers.map((p) => {
      const joined = pkDate(p.joined_date);
      const status = p.verified ? PROVIDER_STATUS.VERIFIED : PROVIDER_STATUS.PENDING;
      const history = [{ status: PROVIDER_STATUS.PENDING, by: providerUserId[p.provider_id], reason: "Imported from data pack", at: joined }];
      if (p.verified) history.push({ status: PROVIDER_STATUS.VERIFIED, by: admin._id, reason: "Verified in data pack", at: joined });
      return {
        updateOne: {
          filter: { externalId: p.provider_id },
          update: {
            $setOnInsert: {
              externalId: p.provider_id,
              user: providerUserId[p.provider_id],
              businessName: p.provider_name,
              bio: `${p.service_name} - ${p.years_experience} years experience`,
              services: [p.service_id],
              categories: [p.category],
              areas: p.areas_served.split(";").map((a) => canonicalArea(a.trim())).filter(Boolean),
              experienceYears: p.years_experience,
              hourlyRate: p.min_price_pkr,
              documents: [],
              status,
              rejectionReason: "",
              ...(p.verified ? { reviewedBy: admin._id, reviewedAt: joined } : {}),
              reviewHistory: history,
              ratingAvg: p.rating_avg,
              ratingCount: 0,
              createdAt: joined,
              updatedAt: now,
            },
          },
          upsert: true,
        },
      };
    }),
    { ordered: false }
  );
  const profiles = await providerProfileModel.find({ externalId: { $in: providers.map((p) => p.provider_id) } }).select("externalId");
  const profileId = Object.fromEntries(profiles.map((p) => [p.externalId, p._id]));
  console.log(`Providers: ${providers.length} (verified: ${providers.filter((p) => p.verified).length})`);

  // ---------- 3. Bookings ----------
  const customerUsers = await userModel.find({ externalId: { $in: customers.map((c) => c.customer_id) } }).select("externalId");
  const customerId = Object.fromEntries(customerUsers.map((u) => [u.externalId, u._id]));
  const paidBookings = new Set(parseCsv("payments.csv").map((p) => p.booking_id));

  const existing = new Set(
    (await bookingModel.collection.find({ legacyId: { $exists: true } }, { projection: { legacyId: 1 } }).toArray()).map((b) => b.legacyId)
  );
  const rows = parseCsv("bookings.csv")
    .filter((b) => !existing.has(b.booking_id))
    .sort((a, b) => a.booked_at.localeCompare(b.booked_at) || a.booking_id.localeCompare(b.booking_id));

  // Har saal ka counter: jahan tak pehle pohncha tha wahan se aage
  const seqByYear = {};
  const nextTn = async (year) => {
    if (seqByYear[year] === undefined) {
      seqByYear[year] = (await Counter.findById(`booking-${year}`))?.seq || 0;
    }
    return formatTrackingNumber(year, ++seqByYear[year]);
  };

  const docs = [];
  let skipped = 0;
  for (const b of rows) {
    const service = getService(b.service_id);
    if (!service || !customerId[b.customer_id] || !providerUserId[b.provider_id]) { skipped++; continue; }
    const bookedAt = parseDateTime(b.booked_at);
    const scheduled = pkDate(b.scheduled_for);
    const status = STATUS_MAP[b.status] || S.REQUESTED;
    const noShow = b.status === "No-show";

    const history = [{ status: S.REQUESTED, at: bookedAt, byRole: "system", note: "Imported from data pack" }];
    if (status !== S.REQUESTED) {
      history.push({
        status,
        at: scheduled > bookedAt ? scheduled : bookedAt,
        byRole: "system",
        note: noShow ? "Provider no-show (data pack)" : "Final status from data pack",
      });
    }

    docs.push({
      trackingNumber: await nextTn(bookedAt.getFullYear()),
      legacyId: b.booking_id,
      customer: customerId[b.customer_id],
      provider: providerUserId[b.provider_id],
      providerProfile: profileId[b.provider_id],
      service: { code: service.code, name: service.name, category: service.category, minPrice: service.minPrice, maxPrice: service.maxPrice },
      area: canonicalArea(b.area),
      address: "",
      scheduledFor: scheduled,
      slot: "",
      notes: "",
      channel: b.channel,
      quotedPrice: Number(b.quoted_price_pkr),
      priceConfirmed: status !== S.REQUESTED,
      status,
      statusHistory: history,
      cancelledBy: status === S.CANCELLED ? "system" : "",
      cancelReason: noShow ? "Provider no-show" : status === S.CANCELLED ? "Cancelled (data pack)" : "",
      ...(status === S.COMPLETED ? { completedAt: scheduled } : {}),
      paymentStatus: paidBookings.has(b.booking_id) ? "paid" : "unpaid",
      createdAt: bookedAt,
      updatedAt: now,
    });
  }

  for (let i = 0; i < docs.length; i += 1000) {
    await bookingModel.collection.insertMany(docs.slice(i, i + 1000), { ordered: false });
  }
  for (const [year, seq] of Object.entries(seqByYear)) {
    await Counter.updateOne({ _id: `booking-${year}` }, { $max: { seq } }, { upsert: true });
  }
  console.log(`Bookings: ${docs.length} imported, ${existing.size} already present, ${skipped} skipped (missing refs)`);
  console.log("Counters:", JSON.stringify(seqByYear));

  // ---------- 4. Payments, reviews, availability ----------
  const bookingByLegacy = new Map(
    (await bookingModel.collection
      .find({ legacyId: { $exists: true } }, { projection: { legacyId: 1, customer: 1, provider: 1, providerProfile: 1, trackingNumber: 1, service: 1, area: 1 } })
      .toArray()).map((b) => [b.legacyId, b])
  );

  const payRows = parseCsv("payments.csv");
  const payOps = [];
  for (const p of payRows) {
    const b = bookingByLegacy.get(p.booking_id);
    if (!b) continue;
    payOps.push({
      updateOne: {
        filter: { legacyId: p.payment_id },
        update: {
          $setOnInsert: {
            legacyId: p.payment_id,
            receiptNumber: p.payment_id, // data pack ka id (app ki receipts RC-YYYY-NNNN)
            booking: b._id,
            customer: b.customer,
            provider: b.provider,
            amount: Number(p.amount_pkr),
            method: p.method,
            status: "succeeded",
            paidAt: parseDateTime(p.paid_at),
            snapshot: { trackingNumber: b.trackingNumber, serviceCode: b.service.code, serviceName: b.service.name, category: b.service.category, area: b.area },
            isFlaggedFraud: p.is_flagged_fraud === "1",
            createdAt: parseDateTime(p.paid_at),
            updatedAt: now,
          },
        },
        upsert: true,
      },
    });
  }
  for (let i = 0; i < payOps.length; i += 1000) await paymentModel.collection.bulkWrite(payOps.slice(i, i + 1000), { ordered: false });
  console.log(`Payments: ${payOps.length} (flagged fraud: ${payRows.filter((p) => p.is_flagged_fraud === "1").length})`);

  const reviewRows = parseCsv("reviews.csv");
  const reviewOps = [];
  for (const r of reviewRows) {
    const b = bookingByLegacy.get(r.booking_id);
    if (!b) continue;
    reviewOps.push({
      updateOne: {
        filter: { legacyId: r.review_id },
        update: {
          $setOnInsert: {
            legacyId: r.review_id,
            booking: b._id,
            customer: b.customer,
            provider: b.provider,
            providerProfile: b.providerProfile,
            rating: Number(r.rating),
            comment: r.comment,
            createdAt: pkDate(r.reviewed_at),
            updatedAt: now,
          },
        },
        upsert: true,
      },
    });
  }
  for (let i = 0; i < reviewOps.length; i += 1000) await reviewModel.collection.bulkWrite(reviewOps.slice(i, i + 1000), { ordered: false });
  // Rating aggregation: har provider ki avg/count reviews se
  const ratings = await reviewModel.aggregate([{ $group: { _id: "$providerProfile", avg: { $avg: "$rating" }, count: { $sum: 1 } } }]);
  await providerProfileModel.collection.bulkWrite(
    ratings.map((r) => ({ updateOne: { filter: { _id: r._id }, update: { $set: { ratingAvg: Math.round(r.avg * 100) / 100, ratingCount: r.count } } } }))
  );
  console.log(`Reviews: ${reviewOps.length}, ratings recomputed for ${ratings.length} providers`);

  const slotsByDay = new Map();
  for (const a of parseCsv("provider_availability.csv")) {
    if (!profileId[a.provider_id]) continue;
    const key = `${a.provider_id}|${a.date}`;
    if (!slotsByDay.has(key)) slotsByDay.set(key, new Set());
    slotsByDay.get(key).add(a.slot.padStart(5, "0"));
  }
  await availabilityModel.collection.bulkWrite(
    [...slotsByDay].map(([key, slots]) => {
      const [pid, date] = key.split("|");
      return {
        updateOne: {
          filter: { providerProfile: profileId[pid], date },
          update: { $setOnInsert: { providerProfile: profileId[pid], date, slots: [...slots].sort(), createdAt: now, updatedAt: now } },
          upsert: true,
        },
      };
    }),
    { ordered: false }
  );
  console.log(`Availability: ${slotsByDay.size} provider-days`);

  // Indexes ensure (naye models ke)
  await Promise.all(
    [userModel, providerProfileModel, bookingModel, paymentModel, reviewModel, availabilityModel].map((m) => m.syncIndexes())
  );
  console.log("Import done. Imported users ka password = SEED_PASSWORD");
}

try {
  await main();
} catch (err) {
  console.error("Import failed:", err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

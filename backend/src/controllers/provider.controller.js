import mongoose from "mongoose";
import providerProfileModel from "../models/providerProfile.model.js";
import {
  SERVICES,
  SERVICE_CODES,
  SERVICE_CATEGORIES,
  PROVIDER_STATUS,
  DOCUMENT_TYPES,
  getService,
} from "../config/catalog.js";
import { uploadFile, deleteFile } from "../services/storage.service.js";
import { appEvents, EVENTS } from "../services/events.js";
import { bookableProviderUsers } from "../services/providerFilter.js";

// Public ko kabhi documents (CNIC) ya admin notes nahi dikhne chahiye
const PUBLIC_FIELDS =
  "user businessName bio services categories areas experienceYears hourlyRate status ratingAvg ratingCount createdAt";

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// multipart se list aa sakti hai: "a,b" ya ["a","b"] ya '["a","b"]'
function parseList(value) {
  if (value == null || value === "") return [];
  if (Array.isArray(value)) return value.flatMap(parseList);
  const str = String(value).trim();
  if (str.startsWith("[")) {
    try {
      return parseList(JSON.parse(str));
    } catch {
      /* comma split par chalo */
    }
  }
  return str.split(",").map((s) => s.trim()).filter(Boolean);
}

function pagination(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 12));
  return { page, limit, skip: (page - 1) * limit };
}

// Body se profile fields nikalo + validate. partial=true par sirf jo aaye woh.
function readProfileFields(body, { partial = false } = {}) {
  const out = {};
  const errors = [];

  if (!partial || body.businessName !== undefined) {
    out.businessName = String(body.businessName || "").trim();
    if (!out.businessName) errors.push("businessName is required");
  }
  if (body.bio !== undefined) out.bio = String(body.bio).trim();

  // services: data pack codes, jaise "S003,S002"
  if (!partial || body.services !== undefined) {
    out.services = [...new Set(parseList(body.services).map((c) => c.toUpperCase()))];
    const bad = out.services.filter((c) => !SERVICE_CODES.includes(c));
    if (!out.services.length) errors.push("At least one service is required (e.g. S003)");
    if (bad.length) errors.push(`Unknown services: ${bad.join(", ")}`);
    // findOneAndUpdate par model hook nahi chalta, isliye categories yahin bana lo
    out.categories = [...new Set(out.services.map((c) => getService(c)?.category).filter(Boolean))];
  }
  if (body.areas !== undefined) out.areas = [...new Set(parseList(body.areas))];

  for (const key of ["experienceYears", "hourlyRate"]) {
    if (body[key] !== undefined && body[key] !== "") {
      const n = Number(body[key]);
      if (!Number.isFinite(n) || n < 0) errors.push(`${key} must be a positive number`);
      else out[key] = n;
    }
  }
  return { fields: out, errors };
}

// ================= Provider (khud) =================

// POST /api/providers/apply   (multipart: fields + cnicFront, cnicBack, certificate)
// Naya application ya reject hone ke baad dobara apply. Verified provider dobara apply nahi kar sakta.
export async function applyAsProvider(req, res) {
  const existing = await providerProfileModel.findOne({ user: req.user.id });
  if (existing?.status === PROVIDER_STATUS.VERIFIED) {
    return res.status(409).json({ message: "You are already verified. Use PATCH /api/providers/me to update." });
  }

  const { fields, errors } = readProfileFields(req.body);

  // Required documents: naye file aaye ho ya pehle se saved ho
  const files = req.files || {};
  for (const [type, cfg] of Object.entries(DOCUMENT_TYPES)) {
    const hasOld = existing?.documents.some((d) => d.type === type);
    if (cfg.required && !files[type]?.[0] && !hasOld) errors.push(`${cfg.label} (${type}) is required`);
  }
  if (errors.length) return res.status(400).json({ message: errors.join("; "), errors });

  // Files upload karo
  const uploaded = await Promise.all(
    Object.entries(files).map(async ([type, [file]]) => {
      const r = await uploadFile(file.buffer, file.originalname, `provider-docs/${req.user.id}`);
      return { type, url: r.url, fileId: r.fileId, originalName: file.originalname, mimeType: file.mimetype };
    })
  );

  const newTypes = new Set(uploaded.map((d) => d.type));
  const replaced = (existing?.documents || []).filter((d) => newTypes.has(d.type));
  const kept = (existing?.documents || []).filter((d) => !newTypes.has(d.type));

  const profile = existing || new providerProfileModel({ user: req.user.id });
  profile.set(fields);
  profile.documents = [...kept, ...uploaded];
  profile.status = PROVIDER_STATUS.PENDING;
  profile.rejectionReason = "";
  profile.reviewHistory.push({
    status: PROVIDER_STATUS.PENDING,
    by: req.user.id,
    reason: existing ? "Re-applied" : "Applied",
  });

  try {
    await profile.save();
  } catch (err) {
    // DB fail hua to abhi upload ki hui files bhi hata do (storage mein kachra na bache)
    await Promise.all(uploaded.map((d) => deleteFile(d.fileId)));
    throw err;
  }
  await Promise.all(replaced.map((d) => deleteFile(d.fileId)));

  res.status(existing ? 200 : 201).json({
    message: "Application submitted. An admin will review your documents.",
    profile,
  });
}

// GET /api/providers/me   (apna profile, documents ke saath)
export async function getMyProviderProfile(req, res) {
  const profile = await providerProfileModel.findOne({ user: req.user.id });
  if (!profile) {
    return res.status(404).json({ message: "You have not applied yet", status: "not_applied" });
  }
  res.json({ profile });
}

// PATCH /api/providers/me   (bio, rate, areas waghera. Status aur documents yahan se nahi badalte)
export async function updateMyProviderProfile(req, res) {
  const { fields, errors } = readProfileFields(req.body, { partial: true });
  if (errors.length) return res.status(400).json({ message: errors.join("; "), errors });
  if (!Object.keys(fields).length) return res.status(400).json({ message: "Nothing to update" });

  const profile = await providerProfileModel.findOneAndUpdate(
    { user: req.user.id },
    { $set: fields },
    { returnDocument: "after", runValidators: true }
  );
  if (!profile) return res.status(404).json({ message: "You have not applied yet" });
  res.json({ message: "Profile updated", profile });
}

// ================= Public (customers) =================

// GET /api/providers?service=S003&category=Health&area=DHA&q=ali&page=1
// Sirf VERIFIED providers dikhte hain, verified badge (isVerified) ke saath
export async function listVerifiedProviders(req, res) {
  const { page, limit, skip } = pagination(req.query);
  const filter = { status: PROVIDER_STATUS.VERIFIED, user: await bookableProviderUsers() };
  if (req.query.service) filter.services = String(req.query.service).toUpperCase();
  if (req.query.category) filter.categories = String(req.query.category);
  if (req.query.area) filter.areas = new RegExp(`^${escapeRegex(req.query.area)}$`, "i");
  if (req.query.q) filter.businessName = new RegExp(escapeRegex(req.query.q), "i");

  const sort = req.query.sort === "rate" ? { hourlyRate: 1 } : { ratingAvg: -1, createdAt: -1 };

  const [providers, total] = await Promise.all([
    providerProfileModel
      .find(filter)
      .select(PUBLIC_FIELDS)
      .populate("user", "username avatar")
      .sort(sort)
      .skip(skip)
      .limit(limit),
    providerProfileModel.countDocuments(filter),
  ]);
  res.json({ providers, total, page, pages: Math.ceil(total / limit) });
}

// GET /api/providers/categories   (services ki list, category ke hisaab se)
export function listCategories(req, res) {
  res.json({
    categories: SERVICE_CATEGORIES.map((category) => ({
      category,
      services: SERVICES.filter((s) => s.category === category),
    })),
  });
}

// GET /api/providers/:id   (sirf verified ka public profile)
export async function getVerifiedProvider(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid ID" });
  const profile = await providerProfileModel
    .findOne({ _id: req.params.id, status: PROVIDER_STATUS.VERIFIED, user: await bookableProviderUsers() })
    .select(PUBLIC_FIELDS)
    .populate("user", "username avatar");
  if (!profile) return res.status(404).json({ message: "Provider not found" });
  res.json({ profile });
}

// ================= Admin =================

// GET /api/providers/admin/applications?status=pending&category=&q=&page=
export async function listApplications(req, res) {
  const { page, limit, skip } = pagination(req.query);
  const filter = {};
  if (req.query.status) {
    if (!Object.values(PROVIDER_STATUS).includes(req.query.status)) {
      return res.status(400).json({ message: "Invalid status filter" });
    }
    filter.status = req.query.status;
  }
  if (req.query.service) filter.services = String(req.query.service).toUpperCase();
  if (req.query.category) filter.categories = String(req.query.category);
  if (req.query.q) filter.businessName = new RegExp(escapeRegex(req.query.q), "i");

  const [applications, total, counts] = await Promise.all([
    providerProfileModel
      .find(filter)
      .populate("user", "username email phone area isActive")
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit),
    providerProfileModel.countDocuments(filter),
    providerProfileModel.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
  ]);

  res.json({
    applications,
    total,
    page,
    pages: Math.ceil(total / limit),
    countsByStatus: Object.fromEntries(counts.map((c) => [c._id, c.count])),
  });
}

// GET /api/providers/admin/:id   (documents + review history ke saath)
export async function getApplication(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid ID" });
  const profile = await providerProfileModel
    .findById(req.params.id)
    .populate("user", "username email phone area isActive")
    .populate("reviewHistory.by", "username role");
  if (!profile) return res.status(404).json({ message: "Application not found" });
  res.json({ profile });
}

// Status badalna atomic hai: sirf tab update ho jab current status allowed list mein ho
// (do admin ek saath click karein to bhi double update nahi hoga)
async function changeStatus(req, res, { to, allowedFrom, reason }) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid ID" });

  const now = new Date();
  const profile = await providerProfileModel
    .findOneAndUpdate(
      { _id: req.params.id, status: { $in: allowedFrom } },
      {
        $set: {
          status: to,
          rejectionReason: to === PROVIDER_STATUS.REJECTED ? reason : "",
          reviewedBy: req.user.id,
          reviewedAt: now,
        },
        $push: { reviewHistory: { status: to, by: req.user.id, reason, at: now } },
      },
      { returnDocument: "after" }
    )
    .populate("user", "username email");

  if (!profile) {
    const exists = await providerProfileModel.findById(req.params.id).select("status");
    if (!exists) return res.status(404).json({ message: "Application not found" });
    return res
      .status(409)
      .json({ message: `Cannot change status from "${exists.status}" to "${to}"` });
  }

  appEvents.emit(EVENTS.PROVIDER_REVIEWED, { profile, by: req.user });
  res.json({ message: `Provider ${to}`, profile });
}

// PATCH /api/providers/admin/:id/verify
export function verifyProvider(req, res) {
  return changeStatus(req, res, {
    to: PROVIDER_STATUS.VERIFIED,
    allowedFrom: [PROVIDER_STATUS.PENDING],
    reason: String(req.body?.note || "").trim(),
  });
}

// PATCH /api/providers/admin/:id/reject   body: { reason }
// Pending reject ho sakta hai, ya verified ka badge wapas liya ja sakta hai
export function rejectProvider(req, res) {
  const reason = String(req.body?.reason || "").trim();
  if (reason.length < 3) return res.status(400).json({ message: "A rejection reason is required" });
  return changeStatus(req, res, {
    to: PROVIDER_STATUS.REJECTED,
    allowedFrom: [PROVIDER_STATUS.PENDING, PROVIDER_STATUS.VERIFIED],
    reason,
  });
}

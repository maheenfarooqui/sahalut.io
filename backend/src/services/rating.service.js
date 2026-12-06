import mongoose from "mongoose";
import reviewModel from "../models/review.model.js";
import providerProfileModel from "../models/providerProfile.model.js";

// Provider ki rating hamesha reviews se dobara calculate (drift nahi hota)
export async function recomputeRating(providerProfileId) {
  const [agg] = await reviewModel.aggregate([
    { $match: { providerProfile: new mongoose.Types.ObjectId(String(providerProfileId)) } },
    { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  const ratingAvg = agg ? Math.round(agg.avg * 100) / 100 : 0;
  const ratingCount = agg?.count || 0;
  await providerProfileModel.updateOne({ _id: providerProfileId }, { $set: { ratingAvg, ratingCount } });
  return { ratingAvg, ratingCount };
}

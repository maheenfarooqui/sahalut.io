import userModel from "../models/user.model.js";
import { ROLES } from "../config/roles.js";

// Customer ko sirf woh provider dikhe jise booking backend accept bhi kare:
// profile verified + user account mojood + blocked nahi. Warna list mein dikhta hai
// aur booking par "Provider not found or not verified" aata hai.
export async function bookableProviderUsers() {
  const ids = await userModel.distinct("_id", { role: ROLES.PROVIDER, isActive: { $ne: false } });
  return { $in: ids };
}

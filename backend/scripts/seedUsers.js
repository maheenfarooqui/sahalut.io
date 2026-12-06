// Usage: npm run seed:users
// Har role ka ek demo user banata/update karta hai (customer, provider, admin).
// Password .env ke SEED_PASSWORD se aata hai. Yeh sirf DEMO accounts hain, asli password kabhi commit mat karo.
import "../src/config/env.js";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import connectDb from "../src/db/db.js";
import userModel from "../src/models/user.model.js";
import { ROLES } from "../src/config/roles.js";
import { Wallet, WalletTransaction } from "../src/models/wallet.model.js";

const password = process.env.SEED_PASSWORD;
if (!password || password.length < 6) {
  console.error("SEED_PASSWORD .env mein set karo (kam az kam 6 characters)");
  process.exit(1);
}

const seedUsers = [
  { username: "sahulat_admin", email: "admin@sahulat.test", role: ROLES.ADMIN, area: "Gulshan-e-Iqbal" },
  { username: "sahulat_provider", email: "provider@sahulat.test", role: ROLES.PROVIDER, area: "Clifton", phone: "03000000001" },
  { username: "sahulat_customer", email: "customer@sahulat.test", role: ROLES.CUSTOMER, area: "DHA", phone: "03000000002" },
];

await connectDb();

// Purane "user" role wale documents ko customer bana do (migration)
const migrated = await userModel.collection.updateMany({ role: "user" }, { $set: { role: ROLES.CUSTOMER } });
if (migrated.modifiedCount) console.log(`Migrated ${migrated.modifiedCount} old "user" accounts -> customer`);

const hash = await bcrypt.hash(password, 12);
for (const u of seedUsers) {
  const user = await userModel.findOneAndUpdate(
    { email: u.email },
    { $set: { ...u, password: hash, isActive: true } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true, runValidators: true }
  );
  console.log(`  ${user.role.padEnd(8)} -> ${user.email}`);
}

// Demo customer ko wallet opening balance (sirf pehli dafa)
const demoCustomer = await userModel.findOne({ email: "customer@sahulat.test" });
if (!(await Wallet.exists({ user: demoCustomer._id }))) {
  await Wallet.create({ user: demoCustomer._id, balance: 25000 });
  await WalletTransaction.create({
    user: demoCustomer._id, type: "topup", direction: "credit", amount: 25000, balanceAfter: 25000,
    idempotencyKey: `seed:${demoCustomer._id}`, description: "Demo opening balance",
  });
  console.log("  customer wallet -> PKR 25000");
}

console.log("Seed done. Login with the emails above and SEED_PASSWORD.");
await mongoose.disconnect();

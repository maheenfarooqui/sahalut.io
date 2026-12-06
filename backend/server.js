// Local / normal server entry (npm run dev, npm start)
import { env } from "./src/config/env.js";
import app from "./src/app.js";
import connectDb from "./src/db/db.js";

try {
  await connectDb();
  app.listen(env.port, () => {
    console.log(`Server running on http://localhost:${env.port}`);
  });
} catch (err) {
  console.error("Startup failed:", err.message);
  process.exit(1);
}

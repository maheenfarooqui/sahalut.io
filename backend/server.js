// Local / normal server entry (npm run dev, npm start)
// Express + Socket.IO ek hi HTTP server par chalte hain.
import http from "http";
import { env } from "./src/config/env.js";
import app from "./src/app.js";
import connectDb from "./src/db/db.js";
import { initSocket } from "./src/socket/index.js";

try {
  await connectDb();
  const server = http.createServer(app);
  initSocket(server);
  server.listen(env.port, () => {
    console.log(`Server running on http://localhost:${env.port}`);
  });
} catch (err) {
  console.error("Startup failed:", err.message);
  process.exit(1);
}

import dotenv from "dotenv";

// Sabse pehle load hona chahiye (isliye app.js / passport.js isay pehle import karte hain)
dotenv.config();

const clientUrls = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((s) => s.trim().replace(/\/$/, ""))
  .filter(Boolean);

export const env = {
  isProd: process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL),
  port: process.env.PORT || 5000,
  mongoUri: process.env.MONGO_URI,
  // JWTSECRECT_KEY purana (typo wala) naam bhi chalta hai
  jwtSecret: process.env.JWT_SECRET || process.env.JWTSECRECT_KEY,
  clientUrls,
  clientUrl: clientUrls[0],
  // CORS + Socket.IO: CLIENT_URL wale origins. Development mein localhost/127.0.0.1 ka koi bhi port bhi chalega
  // (Vite 5173 busy ho to 5174 par khulta hai; tab "Cannot reach the server" na aaye).
  isAllowedOrigin(origin) {
    if (!origin || clientUrls.includes(origin)) return true;
    const isProd = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
    return !isProd && /^http:\/\/(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(origin);
  },
  googleSuccessPath: process.env.GOOGLE_SUCCESS_PATH || "/auth/google/success",
  googleFailurePath: process.env.GOOGLE_FAILURE_PATH || "/login",
  // Frontend alag domain par ho to cookie block ho sakti hai, isliye token query mein bhi bheja jata hai
  googleRedirectWithToken: process.env.GOOGLE_REDIRECT_WITH_TOKEN !== "false",
  // Admin signup sirf is secret code se hota hai (code set na ho to admin signup band)
  adminSignupCode: process.env.ADMIN_SIGNUP_CODE,
  google: {
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL,
  },
  ai: {
    // AI_PROVIDER=gemini | claude. Set na ho to jis ki key mili wahi use hoga.
    provider: (
      process.env.AI_PROVIDER ||
      (process.env.GEMINI_API_KEY ? "gemini" : process.env.ANTHROPIC_API_KEY ? "claude" : "")
    ).toLowerCase(),
    geminiKey: process.env.GEMINI_API_KEY,
    // 3.8-flash bohat busy/slow tha (38s+ ya 503), isliye tez model default hai
    geminiModel: process.env.GEMINI_MODEL || "gemini-3.5-flash",
    // Pehla model busy/slow ho to yeh try hote hain (comma separated)
    geminiFallbackModels: (process.env.GEMINI_FALLBACK_MODELS || "gemini-flash-lite-latest,gemini-3.1-flash-lite")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    anthropicKey: process.env.ANTHROPIC_API_KEY,
    claudeModel: process.env.CLAUDE_MODEL || "claude-haiku-5-5",
    appName: process.env.APP_NAME || "Bazaarly",
  },
  imagekit: {
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
    folder: process.env.IMAGEKIT_FOLDER || "/hackathon-project",
  },
};

if (!env.jwtSecret) console.warn("[env] JWT_SECRET missing hai (.env check karo)");
if (!env.mongoUri) console.warn("[env] MONGO_URI missing hai (.env check karo)");

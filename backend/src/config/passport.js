import "./env.js";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import userModel from "../models/user.model.js";
import { env } from "./env.js";

export const googleEnabled = Boolean(
  env.google.clientID && env.google.clientSecret && env.google.callbackURL
);

if (googleEnabled) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: env.google.clientID,
        clientSecret: env.google.clientSecret,
        callbackURL: env.google.callbackURL,
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value?.toLowerCase();
          if (!email) return done(null, false);

          let user = await userModel.findOne({
            $or: [{ googleId: profile.id }, { email }],
          });

          if (!user) {
            user = await userModel.create({
              username: `google_${profile.id}`,
              email,
              googleId: profile.id,
              avatar: profile.photos?.[0]?.value,
            });
          } else if (!user.googleId) {
            user.googleId = profile.id;
            user.avatar = user.avatar || profile.photos?.[0]?.value;
            await user.save({ validateModifiedOnly: true });
          }

          return done(null, user);
        } catch (error) {
          return done(error, null);
        }
      }
    )
  );
} else {
  console.warn("[passport] Google OAuth env vars missing, Google login disabled.");
}

export default passport;

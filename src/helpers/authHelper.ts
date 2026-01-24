import bcrypt from "bcryptjs";
import { Request } from "express";
import { ObjectId } from "mongodb";
import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";

import { getUsersCollection } from "../models/user.js";
import { User } from "../types/user.js";

const MAX_FAILED_ATTEMPTS = 3;
const BASE_DELAY_MS = 1000;

export const validatePasswordStrength = (password: string) => {
  if (password.length < 8) {
    return { valid: false, message: "Password must be at least 8 characters long" };
  }

  if (!/[a-z]/.test(password)) {
    return { valid: false, message: "Password must include a lowercase letter" };
  }

  if (!/[A-Z]/.test(password)) {
    return { valid: false, message: "Password must include an uppercase letter" };
  }

  if (!/\d/.test(password)) {
    return { valid: false, message: "Password must include a number" };
  }

  if (!/[^\w\s]/.test(password)) {
    return { valid: false, message: "Password must include a symbol" };
  }

  return { valid: true };
};

const computeLockDelay = (failedAttempts: number): number => {
  if (failedAttempts < MAX_FAILED_ATTEMPTS) {
    return 0;
  }

  const exponent = failedAttempts - MAX_FAILED_ATTEMPTS;
  return BASE_DELAY_MS * 2 ** exponent;
};

const updateLockout = async (userId: ObjectId, failedAttempts: number) => {
  const delay = computeLockDelay(failedAttempts);
  const lockUntil = delay > 0 ? new Date(Date.now() + delay) : null;

  const users = await getUsersCollection();
  await users.updateOne(
    { _id: userId },
    {
      $set: { lockUntil },
      $inc: { failedLoginAttempts: 1 },
    },
  );

  return lockUntil;
};

const resetLockoutAndStats = async (userId: ObjectId) => {
  const users = await getUsersCollection();
  await users.updateOne(
    { _id: userId },
    {
      $set: {
        failedLoginAttempts: 0,
        lockUntil: null,
        lastConnexionDate: new Date(),
      },
      $inc: { connexions: 1 },
    },
  );
};

export const configurePassport = () => {
  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        const users = await getUsersCollection();
        const user = await users.findOne({ username });

        if (!user) {
          return done(null, false, { message: "Invalid credentials" });
        }

        const failedAttempts = user.failedLoginAttempts ?? 0;
        if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
          const lockUntil = await updateLockout(user._id, failedAttempts + 1);
          return done(null, false, {
            message: `Account locked until ${lockUntil?.toISOString()}`,
          });
        }

        const passwordMatches = await bcrypt.compare(password, user.passwordHash);
        if (!passwordMatches) {
          const lockUntil = await updateLockout(user._id, failedAttempts + 1);
          if (lockUntil) {
            return done(null, false, {
              message: `Account locked until ${lockUntil.toISOString()}`,
            });
          }
          return done(null, false, { message: "Invalid credentials" });
        }

        await resetLockoutAndStats(user._id);
        return done(null, user);
      } catch (error) {
        return done(error as Error);
      }
    }),
  );

  passport.serializeUser((user, done) => {
    const typedUser = user as User;
    done(null, { id: typedUser._id?.toString(), passwordHash: typedUser.passwordHash });
  });

  passport.deserializeUser(
    async (payload: string | { id?: string; passwordHash?: string }, done) => {
      try {
        const userId = typeof payload === "string" ? payload : payload?.id;
        const sessionHash = typeof payload === "string" ? undefined : payload?.passwordHash;

        if (!userId) {
          return done(null, false);
        }

        const users = await getUsersCollection();
        const user = await users.findOne({ _id: new ObjectId(userId) });
        if (!user) {
          return done(null, false);
        }

        if (sessionHash && user.passwordHash !== sessionHash) {
          return done(null, false);
        }

        return done(null, user);
      } catch (error) {
        return done(error as Error);
      }
    },
  );
};

export const register = async (username: string, password: string) => {
  const users = await getUsersCollection();
  const existing = await users.findOne({ username });
  if (existing) {
    return { success: false, message: "Username already exists" };
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const user: User = { username, passwordHash, connexions: 0, lastConnexionDate: new Date(0) };
  const result = await users.insertOne(user);
  user._id = result.insertedId;
  return { success: true, message: "Registration successful", user };
};

export const logoutUser = (req: Request): Promise<void> =>
  new Promise((resolve, reject) => {
    req.logout((logoutError) => {
      if (logoutError) {
        return reject(logoutError);
      }

      if (!req.session) {
        return resolve();
      }

      req.session.destroy((sessionError) => {
        if (sessionError) {
          return reject(sessionError);
        }
        return resolve();
      });
    });
  });

export const deleteUserById = async (userId: string): Promise<boolean> => {
  const users = await getUsersCollection();
  const result = await users.deleteOne({ _id: new ObjectId(userId) });
  return result.deletedCount === 1;
};

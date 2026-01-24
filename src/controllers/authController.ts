import bcrypt from "bcryptjs";
import { NextFunction, Request, Response } from "express";
import passport from "passport";

import { validatePasswordStrength } from "../helpers/auth.js";
import { getUsersCollection } from "../models/user.js";
import { User } from "../types/user.js";

const sanitizeUser = (user: User) => ({
  id: user._id?.toString(),
  username: user.username,
  connexions: user.connexions,
  lastConnexionDate: user.lastConnexionDate,
});

export const login = (req: Request, res: Response, next: NextFunction) => {
  passport.authenticate("local", (error: never, user: User | false, info: { message: never }) => {
    if (error) {
      return next(error);
    }

    if (!user) {
      return res.status(401).json({ message: info?.message ?? "Unauthorized" });
    }

    return req.logIn(user, (loginError) => {
      if (loginError) {
        return next(loginError);
      }

      return res.status(200).json({ user: sanitizeUser(user) });
    });
  })(req, res, next);
};

export const register = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const username = typeof req.body.username === "string" ? req.body.username.trim() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (!username) {
      return res.status(400).json({ message: "Username is required" });
    }

    if (!password) {
      return res.status(400).json({ message: "Password is required" });
    }

    const passwordCheck = validatePasswordStrength(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({ message: passwordCheck.message });
    }

    const users = await getUsersCollection();
    const existing = await users.findOne({ username });
    if (existing) {
      return res.status(409).json({ message: "Username already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user: User = {
      username,
      passwordHash,
      connexions: 0,
      lastConnexionDate: new Date(0),
      failedLoginAttempts: 0,
      lockUntil: null,
    };

    const result = await users.insertOne(user);
    user._id = result.insertedId;

    return res.status(201).json({ user: sanitizeUser(user) });
  } catch (error) {
    return next(error);
  }
};

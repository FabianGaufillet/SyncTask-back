import { NextFunction, Request, Response } from "express";
import passport from "passport";
import * as authHelper from "../helpers/authHelper.js";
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

    const passwordCheck = authHelper.validatePasswordStrength(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({ message: passwordCheck.message });
    }

    const { success, message, user } = await authHelper.register(username, password);

    if (!success) {
      return res.status(400).json({ message });
    }

    return res.status(201).json({ user: sanitizeUser(<User>user) });
  } catch (error) {
    return next(error);
  }
};

export const logout = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await authHelper.logoutUser(req);
    res.clearCookie("connect.sid");
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
};

export const deleteAccount = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user as User | undefined;
    const userId = user?._id?.toString();

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const deleted = await authHelper.deleteUserById(userId);
    if (!deleted) {
      return res.status(404).json({ message: "User not found" });
    }

    await authHelper.logoutUser(req);
    res.clearCookie("connect.sid");
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
};

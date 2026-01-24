import { NextFunction, Request, Response } from "express";

export const requireValidSession = (req: Request, res: Response, next: NextFunction) => {
  const isAuthenticated =
    typeof req.isAuthenticated === "function" && req.isAuthenticated();

  if (isAuthenticated) {
    return next();
  }

  if (req.session?.passport?.user) {
    return req.session.destroy((error) => {
      if (error) {
        return next(error);
      }
      return res.status(401).json({ message: "Session expired" });
    });
  }

  return res.status(401).json({ message: "Unauthorized" });
};

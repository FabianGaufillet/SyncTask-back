import "dotenv/config";
import express, { Request, Response } from "express";
import session from "express-session";
import passport from "passport";
import morgan from "morgan";
import { connectDatabase } from "./config/database.js";
import { configurePassport } from "./helpers/authHelper.js";
import authRoutes from "./routes/auth.js";

const app = express();
const port = process.env.PORT ? Number(process.env.PORT) : 3000;
const sessionSecret = process.env.SESSION_SECRET || "dev-session-secret";

app.use(morgan("tiny"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  session({
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
  }),
);

configurePassport();
app.use(passport.initialize());
app.use(passport.session());
app.use((req, _res, next) => {
  if (req.session?.passport?.user && !req.user) {
    req.session.destroy((error) => {
      if (error) {
        return next(error);
      }
      return next();
    });
    return;
  }

  next();
});

app.use("/auth", authRoutes);

app.get("/health", (_req: Request, res: Response) => {
  res.status(200).json({ status: "ok" });
});

const startServer = async () => {
  await connectDatabase();
  app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
  });
};

try {
  await startServer();
} catch (error) {
  console.error("Failed to start server:", error);
  process.exit(1);
}

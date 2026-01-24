import { ObjectId } from "mongodb";

export interface User {
  _id?: ObjectId;
  username: string;
  passwordHash: string;
  connexions: number;
  lastConnexionDate: Date;
  failedLoginAttempts?: number;
  lockUntil?: Date | null;
}

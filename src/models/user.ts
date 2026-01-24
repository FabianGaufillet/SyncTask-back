import { Collection } from "mongodb";
import { getDatabase } from "../config/database.js";
import { User } from "../types/user.js";

export const userCollectionSchema = {
  bsonType: "object",
  required: ["username", "passwordHash", "connexions", "lastConnexionDate"],
  properties: {
    username: {
      bsonType: "string",
      description: "Unique username",
    },
    passwordHash: {
      bsonType: "string",
    },
    connexions: {
      bsonType: "int",
      minimum: 0,
    },
    lastConnexionDate: {
      bsonType: "date",
    },
    failedLoginAttempts: {
      bsonType: "int",
      minimum: 0,
    },
    lockUntil: {
      bsonType: ["date", "null"],
    },
  },
};

export const getUsersCollection = async (): Promise<Collection<User>> => {
  const db = await getDatabase();
  const existing = await db.listCollections({ name: "users" }).toArray();
  if (existing.length === 0) {
    await db.createCollection<User>("users", {
      validator: { $jsonSchema: userCollectionSchema },
      validationLevel: "moderate",
    });
  } else {
    await db.command({
      collMod: "users",
      validator: { $jsonSchema: userCollectionSchema },
      validationLevel: "moderate",
    });
  }

  const collection = db.collection<User>("users");
  await collection.createIndex({ username: 1 }, { unique: true });
  return collection;
};

import { Db, MongoClient } from "mongodb";

let client: MongoClient | null = null;

export const connectDatabase = async (): Promise<MongoClient> => {
  if (client) {
    return client;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set");
  }

  client = new MongoClient(uri);
  await client.connect();
  return client;
};

export const getDatabase = async (): Promise<Db> => {
  const databaseName = process.env.MONGODB_DB || "sync-task";
  const mongoClient = await connectDatabase();
  return mongoClient.db(databaseName);
};
